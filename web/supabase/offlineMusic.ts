import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Track } from "./queries/tracks";

const DATABASE_NAME = "metawave-offline";
const DATABASE_VERSION = 1;
const CATALOG_KEY = "approved";
const DOWNLOAD_DIRECTORY = "offline-audio";

interface OfflineMusicDatabase extends DBSchema {
  catalog: {
    key: string;
    value: Track[];
  };
  downloads: {
    key: string;
    value: {
      id: string;
      track: Track;
      nativePath?: string;
    };
  };
  audio: {
    key: string;
    value: Blob;
  };
}

let databasePromise: Promise<IDBPDatabase<OfflineMusicDatabase>> | null = null;

function database() {
  if (!databasePromise) {
    databasePromise = openDB<OfflineMusicDatabase>(
      DATABASE_NAME,
      DATABASE_VERSION,
      {
        upgrade(db) {
          db.createObjectStore("catalog");
          db.createObjectStore("downloads", { keyPath: "id" });
          db.createObjectStore("audio");
        },
      },
    ).catch((error: unknown) => {
      databasePromise = null;
      throw storageError(error);
    });
  }
  return databasePromise;
}

function storageError(error: unknown): Error {
  const name =
    error && typeof error === "object" && "name" in error
      ? String(error.name)
      : "";
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED") {
    return new Error(
      "There is not enough device storage to save this song. Free up space and try again.",
    );
  }
  if (/no space|enospc|insufficient storage|quota/i.test(message)) {
    return new Error(
      "There is not enough device storage to save this song. Free up space and try again.",
    );
  }
  if (error instanceof Error) return error;
  return new Error("Offline storage is unavailable on this device.");
}

async function checkAvailableSpace(requiredBytes: number) {
  if (!requiredBytes || typeof navigator === "undefined") return;
  const estimate = await navigator.storage?.estimate?.();
  if (
    estimate?.quota !== undefined &&
    estimate.usage !== undefined &&
    estimate.quota - estimate.usage < requiredBytes
  ) {
    throw new Error(
      "There is not enough device storage to save this song. Free up space and try again.",
    );
  }
}

export async function saveApprovedCatalog(tracks: Track[]): Promise<void> {
  const db = await database();
  try {
    await db.put(
      "catalog",
      tracks.map((track) => ({
        ...track,
        file_url: "",
        cover_art_url: null,
      })),
      CATALOG_KEY,
    );
  } catch (error) {
    throw storageError(error);
  }
}

export async function getCachedApprovedCatalog(): Promise<Track[] | null> {
  const db = await database();
  return (await db.get("catalog", CATALOG_KEY)) ?? null;
}

export async function getDownloadedTrackIds(): Promise<string[]> {
  const db = await database();
  return (await db.getAllKeys("downloads")).map(String);
}

export async function downloadApprovedTrack(track: Track): Promise<void> {
  if (!track.is_public || track.review_status !== "approved") {
    throw new Error("Only approved public music can be downloaded.");
  }

  const db = await database();
  const existing = await db.get("downloads", track.id);

  if (Capacitor.isNativePlatform()) {
    const nativePath = `${DOWNLOAD_DIRECTORY}/${track.id}-${Date.now()}.mp3`;
    try {
      await Filesystem.downloadFile({
        url: track.file_url,
        path: nativePath,
        directory: Directory.Data,
        recursive: true,
      });
      await db.put("downloads", {
        id: track.id,
        track: { ...track, file_url: "", cover_art_url: null },
        nativePath,
      });
    } catch (error) {
      await Filesystem.deleteFile({
        path: nativePath,
        directory: Directory.Data,
      }).catch(() => undefined);
      throw storageError(error);
    }

    if (existing?.nativePath) {
      await Filesystem.deleteFile({
        path: existing.nativePath,
        directory: Directory.Data,
      }).catch(() => undefined);
    }
    return;
  }

  try {
    await checkAvailableSpace(track.file_size ?? 0);
    const response = await fetch(track.file_url);
    if (!response.ok) {
      throw new Error(`The song download failed (HTTP ${response.status}).`);
    }
    const audio = await response.blob();
    await checkAvailableSpace(audio.size);
    const transaction = db.transaction(["downloads", "audio"], "readwrite");
    await Promise.all([
      transaction.objectStore("audio").put(audio, track.id),
      transaction.objectStore("downloads").put({
        id: track.id,
        track: { ...track, file_url: "", cover_art_url: null },
      }),
      transaction.done,
    ]);
  } catch (error) {
    throw storageError(error);
  }
}

export async function getOfflineAudioUrl(id: string): Promise<string | null> {
  const db = await database();
  const download = await db.get("downloads", id);
  if (!download) return null;

  if (download.nativePath) {
    const { uri } = await Filesystem.getUri({
      path: download.nativePath,
      directory: Directory.Data,
    });
    return Capacitor.convertFileSrc(uri);
  }

  const audio = await db.get("audio", id);
  return audio ? URL.createObjectURL(audio) : null;
}

export async function getOfflineDownload(
  id: string,
): Promise<{ track: Track; audioUrl: string } | null> {
  const db = await database();
  const download = await db.get("downloads", id);
  if (!download) return null;
  const audioUrl = await getOfflineAudioUrl(id);
  if (!audioUrl) {
    throw new Error(
      `The saved audio for "${download.track.title}" is missing. Remove and download it again.`,
    );
  }
  return { track: { ...download.track, file_url: audioUrl }, audioUrl };
}

export async function getOfflineDownloads(): Promise<
  Array<{ track: Track; audioUrl: string }>
> {
  const db = await database();
  const downloads = await db.getAll("downloads");
  const results = await Promise.all(
    downloads.map(({ id }) => getOfflineDownload(id)),
  );
  return results.filter(
    (result): result is NonNullable<typeof result> => result !== null,
  );
}

export async function removeOfflineDownload(id: string): Promise<void> {
  const db = await database();
  const download = await db.get("downloads", id);
  const transaction = db.transaction(["downloads", "audio"], "readwrite");
  await Promise.all([
    transaction.objectStore("downloads").delete(id),
    transaction.objectStore("audio").delete(id),
    transaction.done,
  ]);
  if (download?.nativePath) {
    await Filesystem.deleteFile({
      path: download.nativePath,
      directory: Directory.Data,
    });
  }
}
