export function formatTrackDuration(seconds: number | null | undefined) {
  if (!seconds || !Number.isFinite(seconds)) return "–";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}
