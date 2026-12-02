jest.mock("music-metadata-browser", () => ({
  parseBlob: jest.fn(),
}));

const { parseBlob } = require("music-metadata-browser");
const { extractEmbeddedCover } = require("../lib/extractEmbeddedCover");

describe("extractEmbeddedCover", () => {
  beforeEach(() => {
    parseBlob.mockReset();
  });

  test("parses the file as a Blob and returns embedded artwork", async () => {
    const file = new Blob(["audio"], { type: "audio/mpeg" });
    const pictureData = new Uint8Array([1, 2, 3]);
    parseBlob.mockResolvedValue({
      common: { picture: [{ format: "image/png", data: pictureData }] },
    });

    const result = await extractEmbeddedCover(file);

    expect(parseBlob).toHaveBeenCalledWith(file);
    expect(result).toEqual({ format: "image/png", data: pictureData });
    expect(result.data).not.toBe(pictureData);
  });

  test("returns null when the audio has no embedded artwork", async () => {
    parseBlob.mockResolvedValue({ common: { picture: [] } });

    await expect(
      extractEmbeddedCover(new Blob(["audio"], { type: "audio/mpeg" })),
    ).resolves.toBeNull();
  });
});
