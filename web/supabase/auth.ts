import { supabase } from "./client";

export async function requestPasswordReset(
  email: string,
  redirectTo: string,
): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });
  if (error) throw error;
}

export async function updateRecoveredPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export function isRecoveryRedirect(search: string, hash: string): boolean {
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(
    hash.startsWith("#") ? hash.slice(1) : hash,
  );
  return (
    query.get("flow") === "recovery" &&
    (fragment.get("type") === "recovery" || query.has("code"))
  );
}
