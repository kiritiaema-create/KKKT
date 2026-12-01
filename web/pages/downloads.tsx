"use client";

import { useCallback, useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import { TrackCard } from "@/components/tracks/TrackCard";
import { Button } from "@/components/ui/button";
import {
  getOfflineDownloads,
  removeOfflineDownload,
} from "@/supabase/offlineMusic";
import type { Track } from "@/supabase/queries/tracks";
import { Trash2 } from "lucide-react";

type OfflineDownload = { track: Track; audioUrl: string };

export default function DownloadsPage() {
  const [downloads, setDownloads] = useState<OfflineDownload[] | null>(null);
  const [error, setError] = useState("");

  const loadDownloads = useCallback(async () => {
    try {
      const saved = await getOfflineDownloads();
      setDownloads(saved);
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not read songs saved on this device.",
      );
      setDownloads([]);
    }
  }, []);

  useEffect(() => {
    void loadDownloads();
  }, [loadDownloads]);

  useEffect(
    () => () => {
      downloads?.forEach(({ audioUrl }) => {
        if (audioUrl.startsWith("blob:")) URL.revokeObjectURL(audioUrl);
      });
    },
    [downloads],
  );

  const removeDownload = async (id: string, audioUrl: string) => {
    try {
      await removeOfflineDownload(id);
      if (audioUrl.startsWith("blob:")) URL.revokeObjectURL(audioUrl);
      setDownloads((current) =>
        (current ?? []).filter(({ track }) => track.id !== id),
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not remove this offline song.",
      );
    }
  };

  return (
    <>
      <Head>
        <title>Offline downloads - MetaWave Gospel</title>
        <meta
          name="description"
          content="Play songs saved on this device without an internet connection."
        />
      </Head>
      <AppLayout>
        <div className="mx-auto max-w-7xl px-6 py-10">
          <div className="mb-8">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">
              MetaWave Gospel
            </p>
            <h1 className="mt-2 text-4xl font-bold">Offline downloads</h1>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Songs saved on this device are available without internet.
            </p>
          </div>
          {error && (
            <p role="alert" className="mb-6 rounded-lg border border-destructive/40 p-4 text-sm">
              {error}
            </p>
          )}
          {downloads === null ? (
            <p role="status">Loading saved songs...</p>
          ) : downloads.length ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {downloads.map(({ track, audioUrl }) => (
                <div key={track.id}>
                  <TrackCard track={track} onChanged={loadDownloads} />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mt-2 gap-2"
                    onClick={() => void removeDownload(track.id, audioUrl)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove download
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border p-12 text-center">
              <h2 className="text-lg font-semibold">No songs saved yet</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Connect to the internet, open the catalog, and save approved songs for offline listening.
              </p>
              <Button asChild className="mt-5">
                <Link href="/catalog">Browse catalog</Link>
              </Button>
            </div>
          )}
        </div>
      </AppLayout>
    </>
  );
}
