"use client";

import { useAudioPlayer, AudioTrack } from "./AudioPlayerProvider";
import { Button } from "@/components/ui/button";
import { Activity, LoaderCircle, Pause, Play } from "lucide-react";

export default function AudioPlayerWave({
  src,
  track,
  small = false,
  showPlayButton = true,
}: {
  src: string;
  track: Omit<AudioTrack, "src">;
  small?: boolean;
  showPlayButton?: boolean;
}) {
  const {
    track: currentTrack,
    status,
    playing,
    currentTime,
    duration,
    playTrack,
    togglePlayback,
    seekTo,
  } = useAudioPlayer();
  const isCurrent = currentTrack?.id === track.id;
  const isPlaying = isCurrent && playing;
  const isLoading =
    isCurrent && (status === "loading" || status === "buffering");
  const label = isCurrent
    ? isLoading
      ? status === "buffering"
        ? "Buffering audio"
        : "Loading audio"
      : status === "error"
        ? "Playback error"
        : isPlaying
          ? "Now playing"
          : "Paused"
    : "Tap play to listen";

  return (
    <div className={`flex items-center gap-3 p-2 ${small ? "min-h-16" : "min-h-20"}`}>
      {showPlayButton && (
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() =>
            isCurrent
              ? togglePlayback()
              : playTrack({
                  ...track,
                  src,
                })
          }
          disabled={!src}
          aria-label={`${isPlaying ? "Pause" : "Play"} ${track.title}`}
          className="min-h-11 min-w-11 shrink-0"
        >
          {isLoading ? (
            <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden />
          ) : isPlaying ? (
            <Pause className="h-5 w-5" aria-hidden />
          ) : (
            <Play className="h-5 w-5" aria-hidden />
          )}
        </Button>
      )}
      <div className="min-w-0 flex-1">
        {isCurrent ? (
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={Math.max(duration, 1)}
              step={1}
              value={Math.min(currentTime, Math.max(duration, 1))}
              disabled={!duration || isLoading}
              aria-label={`Seek in ${track.title}`}
              onChange={(event) => {
                const target = Number(event.target.value);
                if (Number.isFinite(target)) {
                  seekTo(target);
                }
              }}
              className="h-11 min-w-0 flex-1 cursor-pointer accent-primary disabled:cursor-not-allowed"
            />
            {isPlaying && (
              <Activity
                className="h-4 w-4 shrink-0 animate-pulse text-primary"
                aria-hidden="true"
              />
            )}
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full w-1/4 rounded-full bg-primary/40" />
          </div>
        )}
        <p
          role={isCurrent ? "status" : undefined}
          aria-live={isCurrent ? "polite" : undefined}
          className={`truncate text-xs ${
            isCurrent && status === "error"
              ? "text-destructive"
              : isCurrent && isPlaying
                ? "font-medium text-primary"
                : "text-muted-foreground"
          }`}
        >
          {label}
        </p>
      </div>
    </div>
  );
}
