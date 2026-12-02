import { supabase } from "./client";

export async function exportTracks(trackIds: string[]): Promise<Blob> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error("Sign in to export tracks.");

  const response = await fetch("/api/zip-tracks", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ trackIds }),
  });

  if (!response.ok) {
    const result: unknown = await response.json().catch(() => null);
    const message =
      result &&
      typeof result === "object" &&
      "error" in result &&
      typeof result.error === "string"
        ? result.error
        : `Could not export tracks (HTTP ${response.status}).`;
    throw new Error(message);
  }

  return response.blob();
}
