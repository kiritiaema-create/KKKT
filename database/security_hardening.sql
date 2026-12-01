-- Apply after database/db.sql and database/gospel_catalog.sql.
-- Private account fields remain available to their owner; the public view
-- intentionally exposes only fields used by profile discovery.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read their own profile" ON public.profiles;
CREATE POLICY "Users read their own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Restrict profile reads to the owner" ON public.profiles;
CREATE POLICY "Restrict profile reads to the owner"
  ON public.profiles AS RESTRICTIVE FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users create their own profile" ON public.profiles;
CREATE POLICY "Users create their own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND lower(email::text) = lower(auth.jwt() ->> 'email')
  );

DROP POLICY IF EXISTS "Restrict profile inserts to the owner" ON public.profiles;
CREATE POLICY "Restrict profile inserts to the owner"
  ON public.profiles AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND lower(email::text) = lower(auth.jwt() ->> 'email')
  );

DROP POLICY IF EXISTS "Users update their own profile" ON public.profiles;
CREATE POLICY "Users update their own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Restrict profile updates to the owner" ON public.profiles;
CREATE POLICY "Restrict profile updates to the owner"
  ON public.profiles AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT INSERT (id, email, name, handle, dob, bio, avatar_url)
  ON TABLE public.profiles TO authenticated;
GRANT UPDATE (name, handle, dob, bio, avatar_url)
  ON TABLE public.profiles TO authenticated;

CREATE OR REPLACE VIEW public.public_profiles
  WITH (security_barrier = true)
AS
  SELECT id, name, handle, avatar_url
  FROM public.profiles;

REVOKE ALL ON TABLE public.public_profiles FROM anon, authenticated;
GRANT SELECT ON TABLE public.public_profiles TO anon, authenticated;
