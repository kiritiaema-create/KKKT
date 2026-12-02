"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Activity,
  ChevronDown,
  CircleAlert,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { seekAudioBy, startAudioSource } from "./audioPlayback";

export type AudioTrack = {
  id: string;
  src: string;
  title: string;
  artist?: string | null;
  coverArt?: string | null;
};

type PlaybackStatus = "idle" | "loading" | "buffering" | "ready" | "error";

type AudioPlayerContextValue = {
  track: AudioTrack | null;
  status: PlaybackStatus;
  playing: boolean;
  currentTime: number;
  duration: number;
  error: string;
  playTrack: (track: AudioTrack) => void;
  togglePlayback: () => void;
  seekTo: (time: number) => void;
  seekBy: (seconds: number) => void;
  isCurrentSource: (src: string) => boolean;
};

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackRef = useRef<AudioTrack | null>(null);
  const playAttemptRef = useRef(0);
  const [track, setTrack] = useState<AudioTrack | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>("idle");
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");

  const resumeAudio = useCallback((audio: HTMLAudioElement) => {
    if (audio.ended) audio.currentTime = 0;
    if (audio.error) audio.load();
    const attempt = ++playAttemptRef.current;
    setError("");
    setStatus("loading");
    void audio.play().catch((playError: unknown) => {
      if (attempt !== playAttemptRef.current) return;
      setStatus("error");
      setError(
        playError instanceof Error
          ? playError.message
          : "Playback could not start. Try again.",
      );
    });
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const onLoadStart = () => setStatus("loading");
    const onWaiting = () => setStatus("buffering");
    const onCanPlay = () => setStatus("ready");
    const onPlaying = () => {
      setStatus("ready");
      setPlaying(true);
      setError("");
    };
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      setCurrentTime(audio.duration || 0);
    };
    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onDurationChange = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    const onError = () => {
      setStatus("error");
      setPlaying(false);
      setError("Audio could not be loaded. Check your connection and try again.");
    };

    audio.addEventListener("loadstart", onLoadStart);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("durationchange", onDurationChange);
    audio.addEventListener("error", onError);

    return () => {
      audio.pause();
      audio.removeEventListener("loadstart", onLoadStart);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("durationchange", onDurationChange);
      audio.removeEventListener("error", onError);
      audio.removeAttribute("src");
      const currentSource = trackRef.current?.src;
      if (currentSource?.startsWith("blob:")) URL.revokeObjectURL(currentSource);
      audioRef.current = null;
    };
  }, []);

  const playTrack = useCallback((nextTrack: AudioTrack) => {
    const audio = audioRef.current;
    if (!audio || !nextTrack.src) return;

    if (trackRef.current?.id === nextTrack.id) {
      if (audio.paused) {
        resumeAudio(audio);
      } else {
        audio.pause();
      }
      return;
    }

    const previousSource = trackRef.current?.src;
    const attempt = ++playAttemptRef.current;
    const playback = startAudioSource(audio, nextTrack.src);
    trackRef.current = nextTrack;
    setTrack(nextTrack);
    setCurrentTime(0);
    setDuration(0);
    setError("");
    setStatus("loading");
    setPlaying(false);

    if (
      previousSource?.startsWith("blob:") &&
      previousSource !== nextTrack.src
    ) {
      URL.revokeObjectURL(previousSource);
    }

    void playback.catch((playError: unknown) => {
      if (attempt !== playAttemptRef.current) return;
      setStatus("error");
      setPlaying(false);
      setError(
        playError instanceof Error
          ? playError.message
          : "Playback could not start. Check your connection and try again.",
      );
    });
  }, [resumeAudio]);

  const togglePlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !trackRef.current) return;
    if (audio.paused) {
      resumeAudio(audio);
    } else {
      audio.pause();
    }
  }, [resumeAudio]);

  const seekTo = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    const end = Number.isFinite(audio.duration) ? audio.duration : time;
    audio.currentTime = Math.max(0, Math.min(time, end));
    setCurrentTime(audio.currentTime);
  }, []);

  const seekBy = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    seekAudioBy(audio, seconds);
    setCurrentTime(audio.currentTime);
  }, []);

  const isCurrentSource = useCallback(
    (src: string) => trackRef.current?.src === src,
    [],
  );

  return (
    <AudioPlayerContext.Provider
      value={{
        track,
        status,
        playing,
        currentTime,
        duration,
        error,
        playTrack,
        togglePlayback,
        seekTo,
        seekBy,
        isCurrentSource,
      }}
    >
      {children}
      <AudioPlayerDock />
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer() {
  const context = useContext(AudioPlayerContext);
  if (!context) {
    throw new Error("useAudioPlayer must be used within AudioPlayerProvider.");
  }
  return context;
}

function AudioPlayerDock() {
  const {
    track,
    status,
    playing,
    currentTime,
    duration,
    error,
    togglePlayback,
    seekTo,
    seekBy,
  } = useAudioPlayer();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    document.body.classList.toggle("has-audio-player", Boolean(track));
    return () => document.body.classList.remove("has-audio-player");
  }, [track]);

  if (!track) return null;

  const statusLabel =
    status === "loading"
      ? "Loading audio"
      : status === "buffering"
        ? "Buffering audio"
        : status === "error"
          ? "Playback error"
          : playing
            ? "Now playing"
            : "Paused";

  return (
    <>
      <aside
        data-global-audio-player
        aria-label="Audio player"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-background/95 pt-2 shadow-[0_-8px_28px_rgba(0,0,0,0.12)] backdrop-blur-xl"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 0.5rem)" }}
      >
        <div className="mx-auto max-w-7xl px-3 sm:px-6">
          <div className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3">
            <TrackArtwork track={track} size="small" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{track.title}</p>
              <p className="truncate text-xs text-muted-foreground">
                {track.artist || "Gospel"}
              </p>
              <p
                role="status"
                aria-live="polite"
                className={`mt-0.5 flex items-center gap-1 text-xs ${
                  status === "error" ? "text-destructive" : "text-muted-foreground"
                }`}
              >
                {status === "loading" || status === "buffering" ? (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden />
                ) : playing ? (
                  <Activity className="h-3.5 w-3.5 animate-pulse text-primary" aria-hidden />
                ) : status === "error" ? (
                  <CircleAlert className="h-3.5 w-3.5" aria-hidden />
                ) : null}
                <span>{error || statusLabel}</span>
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={togglePlayback}
                aria-label={playing ? "Pause audio" : "Play audio"}
                className="min-h-11 min-w-11"
              >
                {status === "loading" || status === "buffering" ? (
                  <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden />
                ) : playing ? (
                  <Pause className="h-5 w-5" aria-hidden />
                ) : (
                  <Play className="h-5 w-5" aria-hidden />
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setExpanded(true)}
                aria-label="Expand audio player"
                aria-expanded={expanded}
                className="min-h-11 min-w-11"
              >
                <ChevronDown className="h-5 w-5 rotate-180" aria-hidden />
              </Button>
            </div>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="w-9 text-right tabular-nums">{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={Math.max(duration, 1)}
              step={1}
              value={Math.min(currentTime, Math.max(duration, 1))}
              onChange={(event) => seekTo(Number(event.target.value))}
              disabled={!duration || status === "loading" || status === "buffering"}
              aria-label={`Seek in ${track.title}`}
              aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
              className="h-11 min-w-0 flex-1 cursor-pointer accent-primary disabled:cursor-not-allowed"
            />
            <span className="w-9 tabular-nums">{formatTime(duration)}</span>
          </div>
        </div>
      </aside>

      <Dialog open={expanded} onOpenChange={setExpanded}>
        <DialogContent
          showCloseButton={false}
          className="inset-0 left-0 top-0 flex h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-5 shadow-none sm:max-w-none"
          style={{
            paddingTop: "calc(env(safe-area-inset-top) + 1rem)",
            paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)",
          }}
        >
          <div className="mx-auto flex w-full max-w-3xl justify-end">
            <DialogClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close expanded player"
                className="min-h-11 min-w-11"
              >
                <X className="h-5 w-5" aria-hidden />
              </Button>
            </DialogClose>
          </div>
          <DialogTitle className="sr-only">
            Now playing: {track.title}
          </DialogTitle>
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6 overflow-y-auto py-4">
            <TrackArtwork track={track} size="large" />
            <div className="w-full text-center">
              <h2 className="truncate text-2xl font-bold">{track.title}</h2>
              <p className="mt-1 truncate text-base text-muted-foreground">
                {track.artist || "Gospel"}
              </p>
            </div>
            <div className="w-full">
              <input
                type="range"
                min={0}
                max={Math.max(duration, 1)}
                step={1}
                value={Math.min(currentTime, Math.max(duration, 1))}
                onChange={(event) => seekTo(Number(event.target.value))}
                disabled={!duration || status === "loading" || status === "buffering"}
                aria-label={`Seek in ${track.title}`}
                aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
                className="h-11 w-full cursor-pointer accent-primary disabled:cursor-not-allowed"
              />
              <div className="-mt-2 flex justify-between text-xs tabular-nums text-muted-foreground">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>
            <div className="flex items-center justify-center gap-4">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => seekBy(-10)}
                disabled={!duration}
                aria-label="Rewind 10 seconds"
                className="min-h-11 min-w-11"
              >
                <RotateCcw className="h-5 w-5" aria-hidden />
              </Button>
              <Button
                type="button"
                size="icon"
                onClick={togglePlayback}
                aria-label={playing ? "Pause audio" : "Play audio"}
                className="min-h-14 min-w-14"
              >
                {playing ? (
                  <Pause className="h-6 w-6" aria-hidden />
                ) : (
                  <Play className="h-6 w-6" aria-hidden />
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => seekBy(10)}
                disabled={!duration}
                aria-label="Forward 10 seconds"
                className="min-h-11 min-w-11"
              >
                <RotateCw className="h-5 w-5" aria-hidden />
              </Button>
            </div>
            <p
              role="status"
              aria-live="polite"
              className={`min-h-6 text-sm ${
                status === "error" ? "text-destructive" : "text-muted-foreground"
              }`}
            >
              {error || statusLabel}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function TrackArtwork({
  track,
  size,
}: {
  track: AudioTrack;
  size: "small" | "large";
}) {
  const className =
    size === "large"
      ? "aspect-square w-full max-w-sm rounded-3xl shadow-xl"
      : "h-11 w-11 rounded-lg";
  return track.coverArt ? (
    <img
      src={track.coverArt}
      alt=""
      className={`${className} bg-muted object-cover`}
    />
  ) : (
    <div
      aria-hidden="true"
      className={`${className} flex items-center justify-center bg-gradient-to-br from-primary/30 to-accent/30`}
    >
      <Activity className={size === "large" ? "h-20 w-20 text-primary" : "h-5 w-5 text-primary"} />
    </div>
  );
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}
