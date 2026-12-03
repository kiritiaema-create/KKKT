"use client";

import { useCallback, useEffect, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSessionProfile } from "@/hooks/useSessionProfile";
import {
  getPendingTracks,
  Track,
  updateTrack,
} from "@/supabase/queries/tracks";
import { toast } from "sonner";
import { getAdminRouteAccess } from "@/lib/adminRouteAccess";

export default function ReviewPage() {
  const router = useRouter();
  const { profile, loading: sessionLoading, isAdmin } = useSessionProfile();
  const routeAccess = getAdminRouteAccess(
    sessionLoading,
    Boolean(profile),
    isAdmin,
  );
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [busyTrack, setBusyTrack] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setTracks(await getPendingTracks());
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not load submissions.",
      );
      setTracks([]);
    }
  }, []);

  useEffect(() => {
    if (routeAccess === "login") router.replace("/login");
    else if (routeAccess === "catalog") router.replace("/catalog");
    else if (routeAccess === "allowed") load();
  }, [routeAccess, router, load]);

  const review = async (track: Track, status: "approved" | "rejected") => {
    setBusyTrack(track.id);
    setError("");
    try {
      await updateTrack({
        id: track.id,
        review_status: status,
      });
      toast.success(status === "approved" ? "Music approved" : "Submission rejected");
      await load();
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Could not update review status.";
      setError(message);
      toast.error(message);
    } finally {
      setBusyTrack("");
    }
  };

  if (routeAccess !== "allowed") return null;

  return (
    <>
      <Head>
        <title>Review Submissions - MetaWave Gospel</title>
        <meta
          name="description"
          content="Review gospel music submissions before catalog publication."
        />
      </Head>
      <AppLayout>
        <div className="mx-auto max-w-5xl px-6 py-10">
          <h1 className="text-3xl font-bold">Review submissions</h1>
          <p className="mb-8 mt-2 text-muted-foreground">
            Only approved submissions can be read from the public catalog.
          </p>
          {error && (
            <p role="alert" className="mb-6 rounded-lg border border-destructive/40 p-4 text-sm">
              {error}
            </p>
          )}
          {tracks === null ? (
            <div className="space-y-4">
              <Skeleton className="h-56 rounded-xl" />
              <Skeleton className="h-56 rounded-xl" />
            </div>
          ) : tracks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-12 text-center">
              <h2 className="text-lg font-semibold">Review queue is clear</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                New submissions will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {tracks.map((track) => (
                <article
                  key={track.id}
                  className="grid gap-5 rounded-2xl border border-border bg-card/60 p-5 md:grid-cols-[minmax(0,1fr)_16rem]"
                >
                  <div className="space-y-3">
                    <div>
                      <h2 className="text-xl font-semibold">{track.title}</h2>
                      <p className="text-sm text-muted-foreground">
                        {track.artist || "Artist not specified"} · {track.genre || "Gospel"}
                      </p>
                    </div>
                    <audio controls preload="none" src={track.file_url} className="w-full" />
                    {track.cover_art_url && (
                      <img
                        src={track.cover_art_url}
                        alt={`${track.title} cover art`}
                        className="h-28 w-28 rounded-lg object-cover"
                      />
                    )}
                    <p className="text-xs text-muted-foreground">
                      Submitted {new Date(track.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex flex-col gap-3">
                    <Button
                      disabled={busyTrack === track.id}
                      onClick={() => review(track, "approved")}
                    >
                      {busyTrack === track.id ? "Saving..." : "Approve"}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busyTrack === track.id}
                      onClick={() => review(track, "rejected")}
                    >
                      Reject
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </AppLayout>
    </>
  );
}
