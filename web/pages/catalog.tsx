"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import { AppLayout } from "@/components/layout/AppLayout";
import { TrackCard } from "@/components/tracks/TrackCard";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Track, getApprovedTracks } from "@/supabase/queries/tracks";
import { getCachedApprovedCatalog, saveApprovedCatalog } from "@/supabase/offlineMusic";
import { Headphones, Music2, Search, Sparkles } from "lucide-react";

export default function CatalogPage() {
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("All styles");
  const [error, setError] = useState("");
  const [online, setOnline] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cacheSaved, setCacheSaved] = useState(false);

  const refreshCatalog = useCallback(async () => {
    setRefreshing(true);
    try {
      const current = await getApprovedTracks();
      setTracks(current);
      setError("");
      try {
        await saveApprovedCatalog(current);
        setCacheSaved(true);
      } catch (cacheError) {
        setCacheSaved(false);
        setError(
          cacheError instanceof Error
            ? `Catalog loaded, but could not save an offline copy: ${cacheError.message}`
            : "Catalog loaded, but could not save an offline copy.",
        );
      }
    } catch (cause) {
      try {
        const cached = await getCachedApprovedCatalog();
        if (cached) {
          setTracks(cached);
          setCacheSaved(true);
          setError(
            "You are offline. Showing the saved catalog; only downloaded songs can play.",
          );
        } else {
          setError(
            cause instanceof Error
              ? `Catalog unavailable and no saved catalog was found: ${cause.message}`
              : "Catalog unavailable and no saved catalog was found.",
          );
        }
      } catch (cacheError) {
        setError(
          cacheError instanceof Error
            ? `Catalog unavailable and local storage could not be read: ${cacheError.message}`
            : "Catalog unavailable and local storage could not be read.",
        );
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      void refreshCatalog();
    };
    const handleOffline = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    void refreshCatalog();
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refreshCatalog]);

  const genres = useMemo(
    () => [
      "All styles",
      ...new Set((tracks ?? []).map((track) => track.genre || "Gospel")),
    ],
    [tracks],
  );
  const visibleTracks = (tracks ?? []).filter((track) => {
    const query = search.trim().toLowerCase();
    const matchesText =
      !query ||
      `${track.title} ${track.artist ?? ""} ${track.genre}`.toLowerCase().includes(query);
    return matchesText && (genre === "All styles" || track.genre === genre);
  });

  return (
    <>
      <Head>
        <title>Gospel Music Catalog - MetaWave Gospel</title>
        <meta
          name="description"
          content="Browse gospel music published in the MetaWave Gospel catalog."
        />
      </Head>
      <AppLayout>
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
          <section className="relative mb-10 overflow-hidden rounded-[2rem] border border-border/70 bg-gradient-to-br from-primary/10 via-card to-secondary/10 p-6 shadow-sm sm:p-10">
            <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
            <div className="relative grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background/70 px-3 py-1 text-xs font-semibold tracking-wide text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  A reviewed Gospel collection
                </span>
                <h1 className="mt-5 max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">
                  Gospel music, gathered in one place.
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                  Discover approved music, explore different styles, and keep
                  selected songs ready for offline listening.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
                  <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5">
                    <span
                      className={`h-2 w-2 rounded-full ${online ? "bg-emerald-500" : "bg-amber-500"}`}
                    />
                    {online ? "Online" : "Offline"}
                  </span>
                  <span role="status" className="text-muted-foreground">
                    {refreshing
                      ? "Refreshing catalog..."
                      : cacheSaved
                        ? "Catalog saved for offline browsing"
                        : "Offline catalog not saved yet"}
                  </span>
                </div>
              </div>
              <div className="hidden min-h-44 items-center justify-center rounded-3xl border border-border/60 bg-background/50 p-6 shadow-inner lg:flex">
                <div className="flex items-end gap-2">
                  {[24, 42, 30, 60, 38, 72, 46, 28, 54].map((height, index) => (
                    <span
                      key={index}
                      className="w-3 rounded-full bg-gradient-to-t from-primary/40 to-primary"
                      style={{ height: `${height}px` }}
                    />
                  ))}
                </div>
                <span className="sr-only">Decorative sound-wave graphic</span>
              </div>
            </div>
          </section>

          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Explore the catalog</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {tracks?.length ?? 0} reviewed{" "}
                {(tracks?.length ?? 0) === 1 ? "track" : "tracks"}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Headphones className="h-4 w-4" />
              Download songs to listen offline
            </div>
          </div>
          <div className="mb-8 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search gospel music"
                placeholder="Search title, artist, or style"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-11 rounded-xl bg-card pl-10 shadow-sm"
              />
            </div>
            <select
              aria-label="Filter by gospel style"
              className="h-11 rounded-xl border border-input bg-card px-3 text-sm shadow-sm"
              value={genre}
              onChange={(event) => setGenre(event.target.value)}
            >
              {genres.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          {error && (
            <p
              role="status"
              className="mb-6 rounded-xl border border-border bg-muted/30 p-4 text-sm"
            >
              {error}
            </p>
          )}
          {tracks === null && refreshing ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-80 rounded-xl" />
              ))}
            </div>
          ) : tracks === null ? (
            <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
              {error || "Catalog is unavailable."}
            </p>
          ) : visibleTracks.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleTracks.map((track) => (
                <div key={track.id}>
                  <TrackCard track={track} onChanged={() => {}} />
                  <p className="px-4 pt-2 text-xs text-muted-foreground">
                    {track.genre || "Gospel"}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-border bg-muted/20 p-12 text-center">
              <Music2 className="mx-auto h-8 w-8 text-muted-foreground/70" />
              <h2 className="mt-3 text-lg font-semibold">No music to show yet</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Try a different search, or visit again after music is reviewed.
              </p>
            </div>
          )}
        </div>
      </AppLayout>
    </>
  );
}
