-- Additive, repeatable patch for projects that already applied
-- database/gospel_catalog.sql. Run only after verifying the named policies exist.
-- This does not reset Storage bucket configuration.

BEGIN;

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

ALTER POLICY "Gospel catalog media is readable"
ON storage.objects
USING (
  bucket_id IN ('tracks', 'covers')
  AND (
    public.is_catalog_admin()
    OR EXISTS (
      SELECT 1
      FROM public.tracks AS track
      WHERE track.review_status = 'approved'
        AND track.is_public = true
        AND (
          (bucket_id = 'tracks' AND track.file_url = name)
          OR (bucket_id = 'covers' AND track.cover_art_url = name)
        )
    )
    OR EXISTS (
      SELECT 1
      FROM public.tracks AS track
      WHERE track.owner_id = auth.uid()
        AND (
          (bucket_id = 'tracks' AND track.file_url = name)
          OR (bucket_id = 'covers' AND track.cover_art_url = name)
        )
    )
    OR (bucket_id = 'covers' AND public.is_public_album_cover(name))
  )
);

ALTER POLICY "Restrict gospel catalog media reads"
ON storage.objects
USING (
  bucket_id NOT IN ('tracks', 'covers')
  OR public.is_catalog_admin()
  OR EXISTS (
    SELECT 1
    FROM public.tracks AS track
    WHERE track.review_status = 'approved'
      AND track.is_public = true
      AND (
        (bucket_id = 'tracks' AND track.file_url = name)
        OR (bucket_id = 'covers' AND track.cover_art_url = name)
      )
  )
  OR EXISTS (
    SELECT 1
    FROM public.tracks AS track
    WHERE track.owner_id = auth.uid()
      AND (
        (bucket_id = 'tracks' AND track.file_url = name)
        OR (bucket_id = 'covers' AND track.cover_art_url = name)
      )
  )
  OR (bucket_id = 'covers' AND public.is_public_album_cover(name))
);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tracks TO authenticated;

COMMIT;
