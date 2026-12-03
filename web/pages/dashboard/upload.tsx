"use client";

import { useEffect, useRef, useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { supabase } from "@/supabase/client";
import {
  createTrack,
  TrackCreationRollbackError,
} from "@/supabase/queries/tracks";
import { v4 as uuid } from "uuid";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import Head from "next/head";
import { useRouter } from "next/router";
import { useSessionProfile } from "@/hooks/useSessionProfile";
import { getAdminRouteAccess } from "@/lib/adminRouteAccess";
import type { EmbeddedCoverWorkerResponse } from "@/lib/extractEmbeddedCover";
import { getAudioFileError } from "@/lib/audioUploadValidation";
import { Info } from "lucide-react";

const genres = [
  "Gospel",
  "Contemporary Gospel",
  "Traditional Gospel",
  "Worship",
  "Choir",
];

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [genre, setGenre] = useState("Gospel");
  const [isPublic, setPublic] = useState(true);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const manualCoverSelected = useRef(false);
  const router = useRouter();
  const {
    profile,
    user,
    loading: loadingSession,
    isAdmin,
    profileError,
  } = useSessionProfile();

  const routeAccess = getAdminRouteAccess(
    loadingSession,
    Boolean(user),
    isAdmin,
  );

  useEffect(() => {
    if (routeAccess === "login") router.replace("/login");
    else if (routeAccess === "catalog") router.replace("/catalog");
  }, [routeAccess, router]);

  useEffect(() => {
    if (!file) {
      manualCoverSelected.current = false;
      setCoverFile(null);
      return;
    }

    if (manualCoverSelected.current) return;

    let active = true;
    const worker = new Worker(
      new URL("../../workers/embeddedCover.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = (event: MessageEvent<EmbeddedCoverWorkerResponse>) => {
      worker.terminate();
      if (
        !active ||
        manualCoverSelected.current ||
        event.data.type !== "cover"
      ) {
        return;
      }

      const imageData = new Uint8Array(event.data.data.byteLength);
      imageData.set(event.data.data);
      const blob = new Blob([imageData.buffer], { type: event.data.format });
      setCoverFile(
        new File(
          [blob],
          `embedded.${event.data.format.split("/")[1] || "jpg"}`,
          { type: event.data.format },
        ),
      );
    };
    worker.onerror = () => worker.terminate();
    worker.postMessage(file);

    return () => {
      active = false;
      worker.terminate();
    };
  }, [file]);

  const run = async () => {
    if (!file || !isAdmin || loading) return;
    setError("");
    setSuccess("");

    const fileError = getAudioFileError(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    if (coverFile && (!coverFile.type.startsWith("image/") || coverFile.size > 5 * 1024 * 1024)) {
      setError("Cover art must be an image no larger than 5 MB.");
      return;
    }

    setLoading(true);
    let audioPath: string | null = null;
    let coverPath: string | null = null;
    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) throw new Error("You must be logged in.");
      if (sessionData.session.user.app_metadata?.role !== "admin") {
        throw new Error("Only catalog administrators can upload music.");
      }

      const owner_id = sessionData.session.user.id;
      audioPath = `${owner_id}/${uuid()}.mp3`;
      const { error: audioError } = await supabase.storage
        .from("tracks")
        .upload(audioPath, file, { contentType: "audio/mpeg" });
      if (audioError) throw audioError;

      let cover_art_url: string | null = null;
      if (coverFile) {
        coverPath = `${owner_id}/covers/${uuid()}-${coverFile.name}`;
        const { error: coverError } = await supabase.storage
          .from("covers")
          .upload(coverPath, coverFile, { contentType: coverFile.type });
        if (coverError) throw coverError;
        cover_art_url = coverPath;
      }

      await createTrack({
        owner_id,
        title: title.trim() || file.name.replace(/\.mp3$/i, ""),
        artist: artist.trim() || null,
        album_id: null,
        track_date: null,
        file_url: audioPath,
        file_size: file.size,
        duration_secs: null,
        cover_art_url,
        is_public: isPublic,
        waveform_data: null,
        genre,
        review_status: "pending",
      });

      const message = "Submitted to the catalog review queue.";
      setSuccess(message);
      toast.success(message);
      setFile(null);
      setTitle("");
      setArtist("");
      setGenre("Gospel");
      setCoverFile(null);
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : "Upload failed. Try again.";
      setError(message);
      toast.error(message);

      if (!(caught instanceof TrackCreationRollbackError)) {
        const cleanupErrors: string[] = [];
        if (audioPath) {
          const { error: cleanupError } = await supabase.storage
            .from("tracks")
            .remove([audioPath]);
          if (cleanupError) cleanupErrors.push(cleanupError.message);
        }
        if (coverPath) {
          const { error: cleanupError } = await supabase.storage
            .from("covers")
            .remove([coverPath]);
          if (cleanupError) cleanupErrors.push(cleanupError.message);
        }
        if (cleanupErrors.length) {
          toast.error(
            `Could not clean up uploaded files: ${cleanupErrors.join("; ")}`,
          );
        }
      }
    } finally {
      setLoading(false);
    }
  };

  if (routeAccess !== "allowed") return null;

  return (
    <>
      <Head>
        <title>Submit Gospel Music - MetaWave Gospel</title>
        <meta
          name="description"
          content="Submit gospel music to the administrator review queue."
        />
      </Head>
      <AppLayout>
        {!isAdmin ? (
          <div className="mx-auto max-w-xl px-6 py-10">
            <h1 className="text-3xl font-bold">Admin access required</h1>
            <p className="mt-4 text-muted-foreground">
              Sign-in worked, but this account does not have the administrator
              claim needed to submit music. The required Supabase Auth
              `app_metadata` value is `role: admin`; a role in `user_metadata`
              does not grant access.
            </p>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
              <li>
                Ask the Supabase project owner to assign the admin role in
                `auth.users.raw_app_meta_data`.
              </li>
              <li>Sign out and sign back in to refresh your access token.</li>
              <li>
                Confirm the `database/gospel_catalog.sql` migration has been
                applied.
              </li>
            </ol>
            <pre className="mt-4 overflow-x-auto rounded-md bg-muted p-3 text-xs">
              <code>{`UPDATE auth.users
SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb)
    || '{"role":"admin"}'::jsonb
WHERE email = 'admin@example.com';`}</code>
            </pre>
            <p className="mt-2 text-xs text-muted-foreground">
              Run this in the Supabase SQL Editor as the project owner and
              replace the example email with the exact account email.
            </p>
            <p className="mt-4 text-sm">
              <a className="text-primary underline" href="/catalog">
                Return to the public catalog
              </a>
            </p>
          </div>
        ) : !profile ? (
          <div className="mx-auto max-w-xl px-6 py-10">
            <h1 className="text-3xl font-bold">Account setup incomplete</h1>
            <p role="alert" className="mt-4 text-destructive">
              {profileError ||
                "Your authenticated account has no MetaWave profile yet."}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Ask the project owner to verify the profiles table and
              `database/triggers.sql` setup.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-xl px-6 py-10">
            <h1 className="mb-2 text-3xl font-bold">Submit Gospel Music</h1>
            <p className="mb-6 text-muted-foreground">
              Admin uploads are private until approved for the public catalog.
            </p>
            <div className="space-y-5 rounded-2xl border border-border bg-card/60 p-6 backdrop-blur">
              <label className="block space-y-2 text-sm font-medium">
                MP3 audio{" "}
                <span className="text-muted-foreground">(max 50 MB)</span>
                <Input
                  type="file"
                  accept="audio/mpeg,.mp3"
                  onChange={(event) => {
                    const selectedFile = event.target.files?.[0] || null;
                    setError("");
                    const fileError = selectedFile
                      ? getAudioFileError(selectedFile)
                      : null;
                    if (fileError) {
                      setFile(null);
                      setError(fileError);
                      return;
                    }
                    if (!manualCoverSelected.current) setCoverFile(null);
                    setFile(selectedFile);
                  }}
                />
              </label>
              <label className="block space-y-2 text-sm font-medium">
                Song title
                <Input
                  placeholder="Title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <label className="block space-y-2 text-sm font-medium">
                Artist
                <Input
                  placeholder="Artist"
                  value={artist}
                  onChange={(event) => setArtist(event.target.value)}
                />
              </label>
              <label className="block space-y-2 text-sm font-medium">
                Gospel style
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={genre}
                  onChange={(event) => setGenre(event.target.value)}
                >
                  {genres.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium">
                  {isPublic
                    ? "List publicly after approval"
                    : "Keep unlisted after approval"}
                </span>
                <Switch checked={isPublic} onCheckedChange={setPublic} />
              </div>
              <label className="block space-y-2 text-sm font-medium">
                Cover art{" "}
                <span className="text-muted-foreground">
                  (optional, max 5 MB)
                </span>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    manualCoverSelected.current = true;
                    setCoverFile(event.target.files?.[0] || null);
                  }}
                />
              </label>
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                Submit only audio and artwork you are authorized to provide. A
                reviewer must approve each submission before it appears publicly.
              </p>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              {success && (
                <p
                  role="status"
                  className="text-sm text-emerald-700 dark:text-emerald-400"
                >
                  {success}
                </p>
              )}
              <Button
                disabled={!file || loading}
                onClick={run}
                className="w-full"
              >
                {loading ? "Uploading..." : "Submit for review"}
              </Button>
            </div>
          </div>
        )}
      </AppLayout>
    </>
  );
}
