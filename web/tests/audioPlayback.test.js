const {
  seekAudioBy,
  startAudioSource,
} = require("../components/wave/audioPlayback");

test("switches tracks on the same audio element after stopping the current source", async () => {
  const calls = [];
  const audio = {
    paused: false,
    src: "first.mp3",
    pause: jest.fn(() => calls.push("pause")),
    load: jest.fn(() => calls.push(`load:${audio.src}`)),
    play: jest.fn(() => {
      calls.push(`play:${audio.src}`);
      return Promise.resolve();
    }),
  };

  await startAudioSource(audio, "second.mp3");

  expect(calls).toEqual([
    "pause",
    "load:second.mp3",
    "play:second.mp3",
  ]);
});

test("seeks by ten seconds and clamps at the track duration", () => {
  const audio = { currentTime: 52, duration: 60 };

  seekAudioBy(audio, 10);

  expect(audio.currentTime).toBe(60);
});

test("rewind clamps at the beginning and ignores non-finite offsets", () => {
  const audio = { currentTime: 4, duration: 60 };

  seekAudioBy(audio, -10);
  expect(audio.currentTime).toBe(0);

  seekAudioBy(audio, Number.NaN);
  expect(audio.currentTime).toBe(0);
});

test("seek is not capped while duration metadata is unavailable", () => {
  const audio = { currentTime: 10, duration: Number.NaN };

  seekAudioBy(audio, 10);

  expect(audio.currentTime).toBe(20);
});
