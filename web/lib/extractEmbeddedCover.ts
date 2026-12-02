export type EmbeddedCover = {
  format: string;
  data: Uint8Array;
};

export type EmbeddedCoverWorkerResponse =
  | { type: "cover"; format: string; data: Uint8Array }
  | { type: "none" };

export async function extractEmbeddedCover(
  file: Blob,
): Promise<EmbeddedCover | null> {
  const { parseBlob } = await import("music-metadata-browser");
  const picture = (await parseBlob(file)).common.picture?.[0];
  if (!picture) return null;

  const data = new Uint8Array(picture.data.byteLength);
  data.set(picture.data);
  return { format: picture.format, data };
}
