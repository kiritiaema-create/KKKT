type SeekableAudio = {
  currentTime: number;
  duration: number;
};

type AudioSourceElement = Pick<
  HTMLMediaElement,
  "pause" | "load" | "play" | "src"
>;

export function startAudioSource(
  audio: AudioSourceElement,
  src: string,
): Promise<void> {
  audio.pause();
  audio.src = src;
  audio.load();
  return audio.play();
}

export function seekAudioBy(audio: SeekableAudio, seconds: number): void {
  if (!Number.isFinite(seconds)) return;
  const end = Number.isFinite(audio.duration) ? audio.duration : Infinity;
  audio.currentTime = Math.max(0, Math.min(audio.currentTime + seconds, end));
}
