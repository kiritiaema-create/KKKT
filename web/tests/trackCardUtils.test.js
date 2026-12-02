const { formatTrackDuration } = require("../components/tracks/trackCardUtils");

describe("formatTrackDuration", () => {
  test.each([
    [125, "2:05"],
    [60, "1:00"],
    [null, "–"],
    [undefined, "–"],
    [0, "–"],
    [Number.NaN, "–"],
  ])("formats %s as %s", (duration, expected) => {
    expect(formatTrackDuration(duration)).toBe(expected);
  });
});
