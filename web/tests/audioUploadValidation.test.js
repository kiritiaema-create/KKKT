const { getAudioFileError } = require("../lib/audioUploadValidation");

describe("getAudioFileError", () => {
  test("accepts MP3 files within the upload limit", () => {
    expect(
      getAudioFileError({
        name: "song.MP3",
        type: "audio/mpeg",
        size: 50 * 1024 * 1024,
      }),
    ).toBeNull();
  });

  test("rejects files that are not MP3 audio", () => {
    expect(
      getAudioFileError({
        name: "song.wav",
        type: "audio/wav",
        size: 1,
      }),
    ).toBe("Choose an MP3 audio file.");
  });

  test("rejects files above the upload limit before metadata parsing", () => {
    expect(
      getAudioFileError({
        name: "song.mp3",
        type: "audio/mpeg",
        size: 50 * 1024 * 1024 + 1,
      }),
    ).toBe("File too large: maximum 50 MB.");
  });
});
