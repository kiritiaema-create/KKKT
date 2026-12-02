const MAX_AUDIO_FILE_SIZE = 50 * 1024 * 1024;

export function getAudioFileError(
  file: Pick<File, "name" | "type" | "size">,
): string | null {
  const isMp3 =
    file.name.toLowerCase().endsWith(".mp3") &&
    (!file.type || file.type === "audio/mpeg");
  if (!isMp3) return "Choose an MP3 audio file.";
  if (file.size > MAX_AUDIO_FILE_SIZE) {
    return "File too large: maximum 50 MB.";
  }
  return null;
}
