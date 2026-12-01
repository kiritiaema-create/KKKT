require("fake-indexeddb/auto");

jest.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: jest.fn(() => false),
    convertFileSrc: jest.fn((uri) => `webview:${uri}`),
  },
}));

jest.mock("@capacitor/filesystem", () => ({
  Directory: { Data: "DATA" },
  Filesystem: {
    downloadFile: jest.fn(),
    deleteFile: jest.fn().mockResolvedValue(undefined),
    getUri: jest.fn().mockResolvedValue({ uri: "file:///offline/song.mp3" }),
  },
}));

const { openDB } = require("idb");
const { Capacitor } = require("@capacitor/core");
const { Filesystem } = require("@capacitor/filesystem");
const offlineMusic = require("../supabase/offlineMusic");

const track = {
  id: "track-1",
  owner_id: "owner-1",
  title: "Test Gospel",
  artist: "Test Artist",
  album_id: null,
  track_date: null,
  file_url: "https://media.example.test/signed-song",
  file_size: 4,
  duration_secs: 30,
  cover_art_url: "https://media.example.test/signed-cover",
  is_public: true,
  waveform_data: null,
  genre: "Gospel",
  review_status: "approved",
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
};

let db;

beforeAll(async () => {
  db = await openDB("metawave-offline", 1, {
    upgrade(database) {
      database.createObjectStore("catalog");
      database.createObjectStore("downloads", { keyPath: "id" });
      database.createObjectStore("audio");
    },
  });
});

beforeEach(async () => {
  const transaction = db.transaction(
    ["catalog", "downloads", "audio"],
    "readwrite",
  );
  await Promise.all([
    transaction.objectStore("catalog").clear(),
    transaction.objectStore("downloads").clear(),
    transaction.objectStore("audio").clear(),
    transaction.done,
  ]);
  Capacitor.isNativePlatform.mockReturnValue(false);
  Filesystem.downloadFile.mockReset();
  Filesystem.deleteFile.mockReset().mockResolvedValue(undefined);
  Filesystem.getUri.mockReset().mockResolvedValue({
    uri: "file:///offline/song.mp3",
  });
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    blob: async () => new Blob(["song"], { type: "audio/mpeg" }),
  });
  Object.defineProperty(global.navigator, "storage", {
    configurable: true,
    value: { estimate: async () => ({ quota: 1000, usage: 100 }) },
  });
  URL.createObjectURL = jest.fn(() => "blob:offline-song");
});

afterAll(() => db.close());

describe("offline music storage", () => {
  test("downloads approved public audio into browser storage", async () => {
    await offlineMusic.downloadApprovedTrack(track);

    expect(await offlineMusic.getDownloadedTrackIds()).toEqual(["track-1"]);
    expect(global.fetch).toHaveBeenCalledWith(track.file_url);
    expect(await offlineMusic.getOfflineAudioUrl("track-1")).toBe(
      "blob:offline-song",
    );
  });

  test("uses the saved audio for offline playback", async () => {
    await offlineMusic.downloadApprovedTrack(track);

    const saved = await offlineMusic.getOfflineDownload("track-1");

    expect(saved.track.title).toBe(track.title);
    expect(saved.track.file_url).toBe("blob:offline-song");
  });

  test("refreshes the saved catalog without persisting expiring media URLs", async () => {
    await offlineMusic.saveApprovedCatalog([track]);
    await offlineMusic.saveApprovedCatalog([{ ...track, title: "Updated" }]);

    const cached = await offlineMusic.getCachedApprovedCatalog();

    expect(cached[0].title).toBe("Updated");
    expect(cached[0].file_url).toBe("");
    expect(cached[0].cover_art_url).toBeNull();
  });

  test("reports insufficient browser storage before downloading", async () => {
    Object.defineProperty(global.navigator, "storage", {
      configurable: true,
      value: { estimate: async () => ({ quota: 50, usage: 40 }) },
    });

    await expect(
      offlineMusic.downloadApprovedTrack({ ...track, file_size: 20 }),
    ).rejects.toThrow("not enough device storage");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("reports failed downloads and does not add them to saved songs", async () => {
    global.fetch.mockResolvedValue({ ok: false, status: 503 });

    await expect(offlineMusic.downloadApprovedTrack(track)).rejects.toThrow(
      "HTTP 503",
    );
    expect(await offlineMusic.getDownloadedTrackIds()).toEqual([]);
  });

  test("does not allow downloading private or unreviewed tracks", async () => {
    await expect(
      offlineMusic.downloadApprovedTrack({ ...track, is_public: false }),
    ).rejects.toThrow("Only approved public music");
    await expect(
      offlineMusic.downloadApprovedTrack({ ...track, review_status: "pending" }),
    ).rejects.toThrow("Only approved public music");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("stores native downloads as local files and converts their URIs for playback", async () => {
    Capacitor.isNativePlatform.mockReturnValue(true);
    Filesystem.downloadFile.mockResolvedValue({ path: "offline-audio/song.mp3" });

    await offlineMusic.downloadApprovedTrack(track);

    expect(Filesystem.downloadFile).toHaveBeenCalledWith(
      expect.objectContaining({
        url: track.file_url,
        path: expect.stringMatching(/^offline-audio\/track-1-/),
        directory: "DATA",
        recursive: true,
      }),
    );
    expect(await offlineMusic.getOfflineAudioUrl("track-1")).toBe(
      "webview:file:///offline/song.mp3",
    );
  });

  test("cleans up a failed native download and reports storage errors", async () => {
    Capacitor.isNativePlatform.mockReturnValue(true);
    Filesystem.downloadFile.mockRejectedValue(new Error("ENOSPC: no space"));

    await expect(offlineMusic.downloadApprovedTrack(track)).rejects.toThrow(
      "not enough device storage",
    );
    expect(Filesystem.deleteFile).toHaveBeenCalledWith(
      expect.objectContaining({
        path: expect.stringMatching(/^offline-audio\/track-1-/),
        directory: "DATA",
      }),
    );
    expect(await offlineMusic.getDownloadedTrackIds()).toEqual([]);
  });
});
