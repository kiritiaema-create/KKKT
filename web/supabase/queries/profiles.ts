import { supabase } from "../client";
import { z } from "zod";

const ProfileSchema = z.object({
  id: z.string(), // this is the auth.users.id
  email: z.string().email(),
  name: z.string(),
  dob: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  avatar_url: z.string().nullable().optional(),
  handle: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Profile = z.infer<typeof ProfileSchema>;

const PublicProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  avatar_url: z.string().nullable(),
  handle: z.string(),
});
export type PublicProfile = z.infer<typeof PublicProfileSchema>;

const CreateProfileSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  dob: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  avatar_url: z.string().nullable().optional(),
  handle: z.string(),
});
export type CreateProfileInput = z.infer<typeof CreateProfileSchema>;

const UpdateProfileSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  dob: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  avatar_url: z.string().nullable().optional(),
  handle: z.string().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export async function getProfileById(id: string): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return ProfileSchema.parse(data);
}

export async function createProfile(
  input: CreateProfileInput,
): Promise<Profile> {
  const payload = CreateProfileSchema.parse(input);
  const { data, error } = await supabase
    .from("profiles")
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return ProfileSchema.parse(data);
}

export async function updateProfile(
  input: UpdateProfileInput,
): Promise<Profile> {
  const { id, ...patch } = UpdateProfileSchema.parse(input);
  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return ProfileSchema.parse(data);
}

export async function searchPublicProfiles(query: string): Promise<PublicProfile[]> {
  const term = query.trim().replace(/[%_\\]/g, "").slice(0, 64);
  if (!term) return [];

  const pattern = `%${term}%`;
  const [nameResult, handleResult] = await Promise.all([
    supabase
      .from("public_profiles")
      .select("id,name,handle,avatar_url")
      .ilike("name", pattern)
      .limit(20),
    supabase
      .from("public_profiles")
      .select("id,name,handle,avatar_url")
      .ilike("handle", pattern)
      .limit(20),
  ]);
  if (nameResult.error) throw nameResult.error;
  if (handleResult.error) throw handleResult.error;

  const profiles = new Map<string, PublicProfile>();
  for (const row of [...(nameResult.data ?? []), ...(handleResult.data ?? [])]) {
    const profile = PublicProfileSchema.parse(row);
    profiles.set(profile.id, profile);
    if (profiles.size === 20) break;
  }
  return [...profiles.values()];
}
