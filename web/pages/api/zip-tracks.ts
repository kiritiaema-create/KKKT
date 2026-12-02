import type { NextApiRequest, NextApiResponse } from "next";
import { createClient } from "@supabase/supabase-js";
import JSZip from "jszip";

const MAX_TRACKS = 20;
const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ExportTrack = {
  id: string;
  owner_id: string;
  title: string;
  file_url: string;
  file_size: number | null;
  is_public: boolean;
  review_status: string;
};

function isExportTrack(value: unknown): value is ExportTrack {
  if (!value || typeof value !== "object") return false;
  const track = value as Record<string, unknown>;
  return (
    typeof track.id === "string" &&
    typeof track.owner_id === "string" &&
    typeof track.title === "string" &&
    typeof track.file_url === "string" &&
    typeof track.is_public === "boolean" &&
    typeof track.review_status === "string" &&
    (track.file_size === null ||
      (typeof track.file_size === "number" && Number.isFinite(track.file_size)))
  );
}

function safeFilename(title: string, id: string) {
  const safeTitle =
    title
      .replace(/[\\/:*?"<>|]+/g, "_")
      .replace(/\.\.+/g, "_")
      .trim()
      .slice(0, 100) || "track";
  return `${safeTitle}-${id.slice(0, 8)}.mp3`;
}

async function readBoundedBody(
  response: Response,
  remainingBytes: number,
): Promise<Uint8Array> {
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > remainingBytes) {
    throw new Error("The selected tracks exceed the export size limit.");
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("The track download returned no readable audio.");
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > remainingBytes) {
      await reader.cancel();
      throw new Error("The selected tracks exceed the export size limit.");
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authorization = req.headers.authorization;
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return res.status(401).json({ error: "Sign in to export tracks." });
  }

  const trackIds: unknown = req.body?.trackIds;
  if (
    !Array.isArray(trackIds) ||
    trackIds.length === 0 ||
    trackIds.length > MAX_TRACKS ||
    trackIds.some((id) => typeof id !== "string" || !UUID_PATTERN.test(id))
  ) {
    return res.status(400).json({
      error: `Select between 1 and ${MAX_TRACKS} valid tracks.`,
    });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return res.status(503).json({ error: "Track export is not configured." });
  }

  let supabase: ReturnType<typeof createClient>;
  try {
    supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  } catch {
    return res.status(503).json({ error: "Track export is not configured." });
  }

  let userData;
  let authError;
  try {
    ({ data: userData, error: authError } =
      await supabase.auth.getUser(accessToken));
  } catch {
    return res.status(502).json({ error: "Could not verify your session." });
  }
  if (authError || !userData.user) {
    return res.status(401).json({ error: "Your session is invalid. Sign in again." });
  }

  let tracks: ExportTrack[] = [];
  let tracksInvalid = false;
  try {
    const { data, error } = await supabase
      .from("tracks")
      .select("id,owner_id,title,file_url,file_size,is_public,review_status")
      .in("id", [...new Set(trackIds as string[])]);
    if (error || !Array.isArray(data)) {
      tracksInvalid = true;
    } else {
      const rows: unknown[] = data;
      const parsedTracks = rows.filter(isExportTrack);
      tracksInvalid = parsedTracks.length !== data.length;
      tracks = parsedTracks.filter(
        (track) =>
          (track.is_public && track.review_status === "approved") ||
          track.owner_id === userData.user.id,
      );
    }
  } catch {
    return res.status(502).json({ error: "Could not load selected tracks." });
  }

  if (tracksInvalid) {
    return res.status(502).json({ error: "Could not load approved tracks." });
  }
  if (!tracks.length || tracks.length !== new Set(trackIds).size) {
    return res.status(404).json({
      error: "One or more selected tracks are unavailable for export.",
    });
  }

  const knownBytes = tracks.reduce(
    (total, track) => total + (track.file_size ?? 0),
    0,
  );
  if (knownBytes > MAX_ARCHIVE_BYTES) {
    return res.status(413).json({ error: "The selected tracks exceed the export size limit." });
  }

  const zip = new JSZip();
  let downloadedBytes = 0;
  for (const track of tracks) {
    let signedData;
    let signedError;
    try {
      ({ data: signedData, error: signedError } = await supabase.storage
        .from("tracks")
        .createSignedUrl(track.file_url, 120));
    } catch {
      return res.status(502).json({ error: "Could not prepare an approved track." });
    }
    if (signedError || !signedData?.signedUrl) {
      return res.status(502).json({ error: "Could not prepare a selected track." });
    }

    try {
      const response = await fetch(signedData.signedUrl, {
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) {
        return res.status(502).json({ error: "Could not download a selected track." });
      }
      const audio = await readBoundedBody(
        response,
        MAX_ARCHIVE_BYTES - downloadedBytes,
      );
      downloadedBytes += audio.byteLength;
      zip.file(safeFilename(track.title, track.id), audio);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not download a selected track.";
      const tooLarge = message.includes("export size limit");
      return res.status(tooLarge ? 413 : 502).json({
        error: tooLarge ? message : "Could not download a selected track.",
      });
    }
  }

  try {
    const archive = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });
    res.setHeader("Content-Type", "application/zip");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="metawave-tracks.zip"',
    );
    return res.status(200).send(archive);
  } catch {
    return res.status(500).json({ error: "Could not create the track archive." });
  }
}
