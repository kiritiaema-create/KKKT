import { useEffect, useState } from "react";
import { supabase } from "@/supabase/client";
import { getProfileById, Profile } from "@/supabase/queries";
import type { User } from "@supabase/supabase-js";

export function useSessionProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileError, setProfileError] = useState("");

  useEffect(() => {
    let mounted = true;

    (async () => {
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        if (mounted) {
          setProfileError(sessionError.message);
          setLoading(false);
        }
        return;
      }
      const user = data.session?.user;
      if (mounted) {
        setUser(user ?? null);
        setIsAdmin(user?.app_metadata?.role === "admin");
      }
      if (!user) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        const p = await getProfileById(user.id);
        if (mounted) setProfile(p);
      } catch (error) {
        if (mounted) {
          setProfileError(
            error instanceof Error ? error.message : "Could not load your profile.",
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  return { profile, user, loading, isAdmin, profileError };
}
