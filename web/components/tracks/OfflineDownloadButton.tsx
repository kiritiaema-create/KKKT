"use client";

import { useEffect, useState } from "react";
import { Check, Download, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  downloadApprovedTrack,
  getDownloadedTrackIds,
} from "@/supabase/offlineMusic";
import type { Track } from "@/supabase/queries/tracks";

export function OfflineDownloadButton({ track }: { track: Track }) {
  const [downloaded, setDownloaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let active = true;
    const updateOnline = () => setOnline(navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    getDownloadedTrackIds()
      .then((ids) => {
        if (active) setDownloaded(ids.includes(track.id));
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Offline storage is unavailable.",
          );
        }
      });
    return () => {
      active = false;
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, [track.id]);

  if (!track.is_public || track.review_status !== "approved") return null;

  const onDownload = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (downloaded || loading) return;
    setLoading(true);
    try {
      await downloadApprovedTrack(track);
      setDownloaded(true);
      toast.success("Saved for offline listening.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save this song.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      size="sm"
      variant={downloaded ? "secondary" : "outline"}
      onClick={onDownload}
      disabled={loading || downloaded || !online}
      aria-label={
        downloaded ? `${track.title} saved offline` : `Download ${track.title}`
      }
      className="gap-2"
    >
      {loading ? (
        <LoaderCircle className="h-4 w-4 animate-spin" />
      ) : downloaded ? (
        <Check className="h-4 w-4" />
      ) : (
        <Download className="h-4 w-4" />
      )}
      {loading
        ? "Saving..."
        : downloaded
          ? "Saved offline"
          : online
            ? "Download"
            : "Connect to download"}
    </Button>
  );
}
