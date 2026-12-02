"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import Head from "next/head";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import { TrackCard } from "@/components/tracks/TrackCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Track, getApprovedTracks } from "@/supabase/queries/tracks";
import { getCachedApprovedCatalog, saveApprovedCatalog } from "@/supabase/offlineMusic";
import { Headphones, Music2, Search, Sparkles } from "lucide-react";

export default function CatalogPage() {
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("All styles");
  const deferredSearch = useDeferredValue(search);
  const deferredGenre = useDeferredValue(genre);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(true);
  const [refreshing, setRefreshing] = useState(true);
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
  const visibleTracks = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();
    return (tracks ?? []).filter((track) => {
      const matchesText =
        !query ||
        `${track.title} ${track.artist ?? ""} ${track.genre}`
          .toLowerCase()
          .includes(query);
      return (
        matchesText &&
        (deferredGenre === "All styles" || track.genre === deferredGenre)
      );
    });
  }, [deferredGenre, deferredSearch, tracks]);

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
                {tracks === null
                  ? "Loading reviewed music..."
                  : `${tracks.length} reviewed ${
                      tracks.length === 1 ? "track" : "tracks"
                    }`}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Headphones className="h-4 w-4" />
              Download songs to listen offline
            </div>
          </div>
          <div className="mb-4">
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
          </div>
          <div className="mb-8">
            <p id="catalog-style-label" className="mb-2 text-sm font-medium">
              Filter by style
            </p>
            <div
              role="group"
              aria-labelledby="catalog-style-label"
              className="flex gap-2 overflow-x-auto pb-2"
            >
              {genres.map((value) => (
                <Button
                  key={value}
                  type="button"
                  variant={genre === value ? "default" : "outline"}
                  aria-pressed={genre === value}
                  onClick={() => setGenre(value)}
                  className="min-h-11 shrink-0 rounded-full"
                >
                  {value}
                </Button>
              ))}
            </div>
          </div>
          {error && tracks !== null && (
            <div
              role="status"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-4 text-sm"
            >
              <p>{error}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void refreshCatalog()}
                disabled={refreshing}
                className="min-h-11"
              >
                {refreshing ? "Refreshing..." : "Try again"}
              </Button>
            </div>
          )}
          {tracks === null && refreshing ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <div
                  key={index}
                  aria-hidden="true"
                  className="space-y-4 rounded-2xl border border-border/70 bg-card/60 p-4"
                >
                  <Skeleton className="aspect-square rounded-xl" />
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-11 w-full rounded-lg" />
                </div>
              ))}
            </div>
          ) : tracks === null ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm"
            >
              <p>{error || "Catalog is unavailable."}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void refreshCatalog()}
                disabled={refreshing}
                className="min-h-11"
              >
                {refreshing ? "Refreshing..." : "Try again"}
              </Button>
            </div>
          ) : visibleTracks.length ? (
            <div
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              aria-live="polite"
              aria-busy={refreshing}
            >
              {visibleTracks.map((track) => (
                <div key={track.id} className="min-w-0">
                  <TrackCard track={track} onChanged={() => {}} />
                  {process.env.NEXT_PUBLIC_CHECKOUT_TEST_MODE === "true" &&
                    track.is_public &&
                    track.review_status === "approved" && (
                      <div className="px-4 pt-2">
                        <Button asChild size="sm" variant="outline" className="w-full">
                          <Link
                            href={{
                              pathname: "/checkout/test",
                              query: { trackId: track.id },
                            }}
                          >
                            Test checkout (no payment)
                          </Link>
                        </Button>
                      </div>
                    )}
                  <p className="px-4 pt-2 text-xs text-muted-foreground">
                    {track.genre || "Gospel"}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-border bg-muted/20 p-12 text-center">
              <Music2 className="mx-auto h-8 w-8 text-muted-foreground/70" />
              <h2 className="mt-3 text-lg font-semibold">
                {tracks.length === 0
                  ? "No approved songs yet"
                  : "No songs match these filters"}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {tracks.length === 0
                  ? "Approved songs will appear here after they are reviewed."
                  : "Try another search or style, or clear your filters."}
              </p>
              {tracks.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setGenre("All styles");
                  }}
                  className="mt-5 min-h-11"
                >
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </div>
      </AppLayout>
    </>
  );
}
