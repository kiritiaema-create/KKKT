import { supabase } from "../client";
import { z } from "zod";

const TrackSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  title: z.string(),
  artist: z.string().nullable().optional(),
  album_id: z.string().nullable().optional(),
  track_date: z.string().nullable().optional(),
  file_url: z.string(),
  file_size: z.number().int().nullable().optional(),
  duration_secs: z.number().int().nullable().optional(),
  cover_art_url: z.string().nullable().optional(),
  is_public: z.boolean(),
  waveform_data: z.unknown().nullable().optional(),
  genre: z.string(),
  review_status: z.enum(["pending", "approved", "rejected"]),
  created_at: z.string(),
  updated_at: z.string(),
  tags: z.array(z.string()).optional(),
});
export type Track = z.infer<typeof TrackSchema>;

const CreateTrackSchema = TrackSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
});
export type CreateTrackInput = z.infer<typeof CreateTrackSchema>;

const UpdateTrackSchema = CreateTrackSchema.partial().extend({
  id: z.string(),
});
export type UpdateTrackInput = z.infer<typeof UpdateTrackSchema>;

async function signMediaUrl(
  bucket: "tracks" | "covers",
  value: string | null | undefined,
): Promise<string | null | undefined> {
  if (!value || /^https?:\/\//i.test(value) || !value.includes("/")) {
    return value;
  }
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(value, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}

async function withSignedMedia(track: Track): Promise<Track> {
  const [file_url, cover_art_url] = await Promise.all([
    signMediaUrl("tracks", track.file_url),
    signMediaUrl("covers", track.cover_art_url),
  ]);
  return { ...track, file_url: file_url!, cover_art_url };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return String(error);
}

export class TrackCreationRollbackError extends Error {
  constructor(trackId: string, signingError: unknown, cleanupError: unknown) {
    super(
      `Track ${trackId} was saved, but media signing failed (${errorMessage(signingError)}) and the track row could not be removed (${errorMessage(cleanupError)}). Uploaded files were retained. Resolve this track before retrying.`,
    );
    this.name = "TrackCreationRollbackError";
  }
}

export async function getTracksByUser(user_id: string): Promise<Track[]> {
  const { data, error } = await supabase
    .from("tracks")
    .select("*")
    .eq("owner_id", user_id) // ← renamed
    .order("created_at", { ascending: false });
  if (error) throw error;
  const tracks = z.array(TrackSchema).parse(data);
  return Promise.all(tracks.map(withSignedMedia));
}

export async function getApprovedTracks(): Promise<Track[]> {
  const { data, error } = await supabase
    .from("tracks")
    .select("*")
    .eq("review_status", "approved")
    .eq("is_public", true)
    .order("created_at", { ascending: false });
  if (error) throw error;
  const tracks = z.array(TrackSchema).parse(data);
  return Promise.all(tracks.map(withSignedMedia));
}

export async function getApprovedTrackById(id: string): Promise<Track | null> {
  const { data, error } = await supabase
    .from("tracks")
    .select("*")
    .eq("id", id)
    .eq("review_status", "approved")
    .eq("is_public", true)
    .maybeSingle();
  if (error) throw error;
  return data ? withSignedMedia(TrackSchema.parse(data)) : null;
}

export async function getPendingTracks(): Promise<Track[]> {
  const { data, error } = await supabase
    .from("tracks")
    .select("*")
    .eq("review_status", "pending")
    .order("created_at", { ascending: true });
  if (error) throw error;
  const tracks = z.array(TrackSchema).parse(data);
  return Promise.all(tracks.map(withSignedMedia));
}

export async function getTrackById(id: string): Promise<Track> {
  const { data, error } = await supabase
    .from("tracks")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return withSignedMedia(TrackSchema.parse(data));
}

export async function getTracksByAlbum(album_id: string): Promise<Track[]> {
  const { data, error } = await supabase
    .from("album_tracks")
    .select("position, track:track_id (*)")
    .eq("album_id", album_id)
    .order("position", { ascending: true });

  if (error) throw error;

  const tracks = (data as any[]).map((row) => row.track);
  const parsed = z.array(TrackSchema).parse(tracks);
  return Promise.all(parsed.map(withSignedMedia));
}

export async function createTrack(input: CreateTrackInput): Promise<Track> {
  const payload = CreateTrackSchema.parse(input);
  const { data, error } = await supabase
    .from("tracks")
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  const track = TrackSchema.parse(data);
  try {
    return await withSignedMedia(track);
  } catch (signingError) {
    let cleanupError: unknown;
    try {
      const { data: deletedTrack, error: deleteError } = await supabase
        .from("tracks")
        .delete()
        .eq("id", track.id)
        .select("id")
        .maybeSingle();
      cleanupError =
        deleteError ??
        (deletedTrack ? null : new Error("The track row was not deleted."));
    } catch (caught) {
      cleanupError = caught;
    }

    if (cleanupError) {
      throw new TrackCreationRollbackError(track.id, signingError, cleanupError);
    }
    throw signingError;
  }
}

export async function updateTrack(input: UpdateTrackInput): Promise<Track> {
  const { id, ...patch } = UpdateTrackSchema.parse(input);
  const { data, error } = await supabase
    .from("tracks")
    .update(patch)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return withSignedMedia(TrackSchema.parse(data));
}

export async function deleteTrack(id: string): Promise<{ id: string }> {
  const { data, error } = await supabase
    .from("tracks")
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
  return z.object({ id: z.string() }).parse(data);
}

export async function updateTrackTags(
  track_id: string,
  tags: string[],
): Promise<string[]> {
  const { data, error } = await supabase
    .from("tracks")
    .update({ tags })
    .eq("id", track_id)
    .select("tags")
    .single();

  if (error) throw error;
  // supabase returns { tags: [...] }
  return (data as { tags: string[] }).tags;
}
