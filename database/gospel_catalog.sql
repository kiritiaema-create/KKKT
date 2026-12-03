-- Apply after the existing MetaWave schema. Admins must be assigned through
-- Supabase Auth app_metadata; clients cannot grant themselves this claim.

CREATE OR REPLACE FUNCTION public.is_catalog_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_public_album_cover(p_object_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.albums AS album
    WHERE album.cover_art_url = p_object_path
      AND album.is_public IS TRUE
  );
$$;

REVOKE ALL ON FUNCTION public.is_public_album_cover(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_album_cover(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.can_read_album_cover(p_object_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.albums AS album
    WHERE album.cover_art_url = p_object_path
      AND (
        album.owner_id = auth.uid()
        OR (
          album.is_public IS TRUE
          AND split_part(p_object_path, '/', 1) = 'albums'
          AND split_part(p_object_path, '/', 2) = album.id::text
          AND split_part(p_object_path, '/', 3) <> ''
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.can_read_album_cover(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_read_album_cover(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_owner_album_cover_path(p_object_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.albums AS album
    WHERE album.owner_id = auth.uid()
      AND split_part(p_object_path, '/', 1) = 'albums'
      AND split_part(p_object_path, '/', 2) = album.id::text
      AND split_part(p_object_path, '/', 3) <> ''
  );
$$;

REVOKE ALL ON FUNCTION public.is_owner_album_cover_path(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_owner_album_cover_path(text) TO anon, authenticated;

ALTER TABLE public.tracks
  ADD COLUMN IF NOT EXISTS genre text NOT NULL DEFAULT 'Gospel',
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending';

ALTER TABLE public.tracks
  DROP CONSTRAINT IF EXISTS tracks_review_status_check;

ALTER TABLE public.tracks
  ADD CONSTRAINT tracks_review_status_check
  CHECK (review_status IN ('pending', 'approved', 'rejected'));

ALTER TABLE public.tracks
  ALTER COLUMN review_status SET DEFAULT 'pending';

UPDATE public.tracks
SET file_url = regexp_replace(
  file_url,
  '^https?://[^/]+/storage/v1/object/public/tracks/',
  ''
)
WHERE file_url ~ '^https?://[^/]+/storage/v1/object/public/tracks/';

UPDATE public.tracks
SET cover_art_url = regexp_replace(
  cover_art_url,
  '^https?://[^/]+/storage/v1/object/public/covers/',
  ''
)
WHERE cover_art_url ~ '^https?://[^/]+/storage/v1/object/public/covers/';

UPDATE public.albums
SET cover_art_url = regexp_replace(
  cover_art_url,
  '^https?://[^/]+/storage/v1/object/public/covers/',
  ''
)
WHERE cover_art_url ~ '^https?://[^/]+/storage/v1/object/public/covers/';

ALTER TABLE public.tracks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Gospel catalog tracks are readable" ON public.tracks;
CREATE POLICY "Gospel catalog tracks are readable"
  ON public.tracks FOR SELECT
  USING (
    public.is_catalog_admin()
    OR owner_id = auth.uid()
    OR (review_status = 'approved' AND is_public = true)
  );

DROP POLICY IF EXISTS "Only admins add gospel catalog tracks" ON public.tracks;
CREATE POLICY "Only admins add gospel catalog tracks"
  ON public.tracks FOR INSERT
  WITH CHECK (public.is_catalog_admin());

DROP POLICY IF EXISTS "Only admins update gospel catalog tracks" ON public.tracks;
CREATE POLICY "Only admins update gospel catalog tracks"
  ON public.tracks FOR UPDATE
  USING (public.is_catalog_admin())
  WITH CHECK (public.is_catalog_admin());

DROP POLICY IF EXISTS "Only admins delete gospel catalog tracks" ON public.tracks;
CREATE POLICY "Only admins delete gospel catalog tracks"
  ON public.tracks FOR DELETE
  USING (public.is_catalog_admin());

DROP POLICY IF EXISTS "Restrict gospel catalog track reads" ON public.tracks;
CREATE POLICY "Restrict gospel catalog track reads"
  ON public.tracks AS RESTRICTIVE FOR SELECT
  USING (
    public.is_catalog_admin()
    OR owner_id = auth.uid()
    OR (review_status = 'approved' AND is_public = true)
  );

DROP POLICY IF EXISTS "Restrict gospel catalog track inserts" ON public.tracks;
CREATE POLICY "Restrict gospel catalog track inserts"
  ON public.tracks AS RESTRICTIVE FOR INSERT
  WITH CHECK (public.is_catalog_admin());

DROP POLICY IF EXISTS "Restrict gospel catalog track updates" ON public.tracks;
CREATE POLICY "Restrict gospel catalog track updates"
  ON public.tracks AS RESTRICTIVE FOR UPDATE
  USING (public.is_catalog_admin())
  WITH CHECK (public.is_catalog_admin());

DROP POLICY IF EXISTS "Restrict gospel catalog track deletes" ON public.tracks;
CREATE POLICY "Restrict gospel catalog track deletes"
  ON public.tracks AS RESTRICTIVE FOR DELETE
  USING (public.is_catalog_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tracks TO authenticated;
GRANT SELECT ON TABLE public.tracks TO anon;

INSERT INTO storage.buckets (id, name, public)
VALUES ('tracks', 'tracks', false), ('covers', 'covers', false)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 52428800;

UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
WHERE id = 'covers';

UPDATE storage.buckets
SET file_size_limit = 52428800,
    allowed_mime_types = ARRAY['audio/mpeg']
WHERE id = 'tracks';

DROP POLICY IF EXISTS "Gospel catalog media is readable" ON storage.objects;
CREATE POLICY "Gospel catalog media is readable"
  ON storage.objects FOR SELECT
  USING (
    bucket_id IN ('tracks', 'covers')
    AND (
      public.is_catalog_admin()
      OR EXISTS (
        SELECT 1
        FROM public.tracks t
        WHERE t.review_status = 'approved'
          AND t.is_public = true
          AND (
            (bucket_id = 'tracks' AND t.file_url = name)
            OR (bucket_id = 'covers' AND t.cover_art_url = name)
          )
      )
      OR EXISTS (
        SELECT 1
        FROM public.tracks t
        WHERE t.owner_id = auth.uid()
          AND (
            (bucket_id = 'tracks' AND t.file_url = name)
            OR (bucket_id = 'covers' AND t.cover_art_url = name)
          )
      )
      OR (bucket_id = 'covers' AND public.can_read_album_cover(name))
      OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
    )
  );

DROP POLICY IF EXISTS "Only admins upload gospel catalog media" ON storage.objects;
CREATE POLICY "Only admins upload gospel catalog media"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id IN ('tracks', 'covers')
    AND (
      public.is_catalog_admin()
      OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
    )
  );

DROP POLICY IF EXISTS "Only admins update gospel catalog media" ON storage.objects;
CREATE POLICY "Only admins update gospel catalog media"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id IN ('tracks', 'covers')
    AND (
      public.is_catalog_admin()
      OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
    )
  )
  WITH CHECK (
    bucket_id IN ('tracks', 'covers')
    AND (
      public.is_catalog_admin()
      OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
    )
  );

DROP POLICY IF EXISTS "Only admins delete gospel catalog media" ON storage.objects;
CREATE POLICY "Only admins delete gospel catalog media"
  ON storage.objects FOR DELETE
  USING (
    bucket_id IN ('tracks', 'covers')
    AND (
      public.is_catalog_admin()
      OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
    )
  );

DROP POLICY IF EXISTS "Restrict gospel catalog media reads" ON storage.objects;
CREATE POLICY "Restrict gospel catalog media reads"
  ON storage.objects AS RESTRICTIVE FOR SELECT
  USING (
    bucket_id NOT IN ('tracks', 'covers')
    OR public.is_catalog_admin()
    OR EXISTS (
      SELECT 1
      FROM public.tracks t
      WHERE t.review_status = 'approved'
        AND t.is_public = true
        AND (
          (bucket_id = 'tracks' AND t.file_url = name)
          OR (bucket_id = 'covers' AND t.cover_art_url = name)
        )
    )
    OR EXISTS (
      SELECT 1
      FROM public.tracks t
      WHERE t.owner_id = auth.uid()
        AND (
          (bucket_id = 'tracks' AND t.file_url = name)
          OR (bucket_id = 'covers' AND t.cover_art_url = name)
        )
    )
    OR (bucket_id = 'covers' AND public.can_read_album_cover(name))
    OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
  );

DROP POLICY IF EXISTS "Restrict gospel catalog media inserts" ON storage.objects;
CREATE POLICY "Restrict gospel catalog media inserts"
  ON storage.objects AS RESTRICTIVE FOR INSERT
  WITH CHECK (
    bucket_id NOT IN ('tracks', 'covers')
    OR public.is_catalog_admin()
    OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
  );

DROP POLICY IF EXISTS "Restrict gospel catalog media updates" ON storage.objects;
CREATE POLICY "Restrict gospel catalog media updates"
  ON storage.objects AS RESTRICTIVE FOR UPDATE
  USING (
    bucket_id NOT IN ('tracks', 'covers')
    OR public.is_catalog_admin()
    OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
  )
  WITH CHECK (
    bucket_id NOT IN ('tracks', 'covers')
    OR public.is_catalog_admin()
    OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
  );

DROP POLICY IF EXISTS "Restrict gospel catalog media deletes" ON storage.objects;
CREATE POLICY "Restrict gospel catalog media deletes"
  ON storage.objects AS RESTRICTIVE FOR DELETE
  USING (
    bucket_id NOT IN ('tracks', 'covers')
    OR public.is_catalog_admin()
    OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
  );

-- To keep one designated admin per project, follow the guarded procedure in
-- docs/supabase-gospel-setup.md as the Supabase project owner.
