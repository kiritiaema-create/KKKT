"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Track } from "@/supabase/queries/tracks";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, HardDrive, Folder, RefreshCw } from "lucide-react";
import AudioPlayerWave from "@/components/wave/AudioPlayerWave";
import { OfflineDownloadButton } from "./OfflineDownloadButton";
import { getOfflineAudioUrl } from "@/supabase/offlineMusic";
import { useAudioPlayer } from "@/components/wave/AudioPlayerProvider";
import { formatTrackDuration } from "./trackCardUtils";

export function TrackCard({
  track,
  onChanged,
}: {
  track: Track;
  onChanged: () => void;
}) {
  const router = useRouter();
  const { isCurrentSource } = useAudioPlayer();
  const cardRef = useRef<HTMLDivElement>(null);
  const [audioSrc, setAudioSrc] = useState(track.file_url);
  const [duration, setDuration] = useState(
    formatTrackDuration(track.duration_secs),
  );
  const openTrack = () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    router.push(`/tracks/${track.id}`);
  };

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    getOfflineAudioUrl(track.id)
      .then((url) => {
        if (!active) {
          if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url?.startsWith("blob:") ? url : null;
        setAudioSrc(url ?? track.file_url);
      })
      .catch(() => setAudioSrc(track.file_url));
    return () => {
      active = false;
      if (objectUrl && !isCurrentSource(objectUrl)) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [track.id, track.file_url, isCurrentSource]);

  useEffect(() => {
    if (track.duration_secs || !audioSrc || !cardRef.current) return;

    let audio: HTMLAudioElement | null = null;
    let observer: IntersectionObserver | null = null;
    let onLoadedMetadata: (() => void) | null = null;
    const loadDuration = () => {
      if (audio) return;
      audio = new Audio();
      audio.preload = "metadata";
      onLoadedMetadata = () =>
        setDuration(formatTrackDuration(audio?.duration));
      audio.addEventListener("loadedmetadata", onLoadedMetadata);
      audio.src = audioSrc;
    };

    if (typeof IntersectionObserver === "undefined") {
      loadDuration();
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            loadDuration();
          }
        },
        { rootMargin: "200px" },
      );
      observer.observe(cardRef.current);
    }

    return () => {
      observer?.disconnect();
      if (audio) {
        if (onLoadedMetadata) {
          audio.removeEventListener("loadedmetadata", onLoadedMetadata);
        }
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
    };
  }, [audioSrc, track.duration_secs]);

  return (
    <div
      ref={cardRef}
      onClick={openTrack}
      className="block no-underline"
    >
      <Card className="group h-full w-full cursor-pointer overflow-hidden border-border/60 bg-card/70 backdrop-blur transition hover:border-primary hover:shadow-lg">
        {/* cover */}
        <CardHeader className="p-0 mt-2">
          <div className="relative">
            <div className="aspect-square w-full bg-gradient-to-br from-primary/30 to-accent/20 flex items-center justify-center">
              {track.cover_art_url ? (
                <img
                  src={track.cover_art_url}
                  alt={track.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-sm text-muted-foreground">No Cover</span>
              )}
            </div>
            <div className="absolute right-2 top-2 flex gap-1">
              <Badge variant={track.is_public ? "default" : "secondary"}>
                {track.is_public ? "Public" : "Private"}
              </Badge>
            </div>
          </div>
        </CardHeader>

        {/* body */}
        <CardContent className="space-y-3 pt-0 p-4">
          <h3 className="font-semibold leading-tight">{track.title}</h3>
          <p className="text-xs text-muted-foreground truncate max-w-[150px]">
            {track.artist || "—"}
          </p>

          {/* metadata */}
          <div className="mt-2 space-y-1 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              <span>
                {track.track_date
                  ? new Date(track.track_date).toLocaleDateString()
                  : "—"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              <span>{duration}</span>
            </div>
            <div className="flex items-center gap-1">
              <HardDrive className="h-4 w-4" />
              <span>
                {track.file_size
                  ? (track.file_size / 1024 / 1024).toFixed(2) + " MB"
                  : "—"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Folder className="h-4 w-4" />
              <span>{track.album_id ?? "—"}</span>
            </div>
            <div className="flex items-center gap-1">
              <RefreshCw className="h-4 w-4" />
              <span>{new Date(track.updated_at).toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              <span>{new Date(track.created_at).toLocaleString()}</span>
            </div>
          </div>

          {/* waveform - stop propagation so play clicks don't bubble */}
          <div
            className="rounded-md border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            {audioSrc ? (
              <AudioPlayerWave
                src={audioSrc}
                track={{
                  id: track.id,
                  title: track.title,
                  artist: track.artist,
                  coverArt: track.cover_art_url,
                }}
                small
              />
            ) : (
              <p className="p-3 text-xs text-muted-foreground">
                Download this song while online to play it offline.
              </p>
            )}
          </div>

          <div
            className="flex justify-end"
            onClick={(event) => event.stopPropagation()}
          >
            <OfflineDownloadButton track={track} />
          </div>

          {/* tags */}
          {track.tags?.length ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {track.tags.map((tag) => (
                <Badge
                  key={tag}
                  variant="secondary"
                  className="cursor-pointer bg-primary"
                >
                  {tag}
                </Badge>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
