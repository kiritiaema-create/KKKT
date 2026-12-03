-- Additive, repeatable hardening for projects that already applied
-- database/db.sql and database/gospel_catalog.sql. This preserves existing rows.
BEGIN;

DO $$
DECLARE
  missing_table text;
  required_policy text;
BEGIN
  FOREACH missing_table IN ARRAY ARRAY[
    'public.albums',
    'public.album_tracks',
    'public.tags',
    'public.track_tags',
    'public.tracks'
  ]
  LOOP
    IF to_regclass(missing_table) IS NULL THEN
      RAISE EXCEPTION 'Required table % is missing; apply the base schema first.', missing_table;
    END IF;
  END LOOP;

  IF to_regprocedure('public.is_catalog_admin()') IS NULL THEN
    RAISE EXCEPTION 'Catalog admin helper is missing; apply gospel_catalog.sql first.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'tracks'
      AND policyname = 'Restrict gospel catalog track reads'
  ) THEN
    RAISE EXCEPTION 'Track read policy is missing; apply gospel_catalog.sql first.';
  END IF;

  FOREACH required_policy IN ARRAY ARRAY[
    'Gospel catalog media is readable',
    'Restrict gospel catalog media reads',
    'Only admins upload gospel catalog media',
    'Restrict gospel catalog media inserts',
    'Only admins update gospel catalog media',
    'Restrict gospel catalog media updates',
    'Only admins delete gospel catalog media',
    'Restrict gospel catalog media deletes'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = required_policy
    ) THEN
      RAISE EXCEPTION 'Required Storage policy % is missing; apply gospel_catalog.sql first.', required_policy;
    END IF;
  END LOOP;
END;
$$;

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

ALTER TABLE public.tracks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Gospel catalog tracks are readable" ON public.tracks;
CREATE POLICY "Gospel catalog tracks are readable"
  ON public.tracks FOR SELECT
  USING (
    public.is_catalog_admin()
    OR owner_id = auth.uid()
    OR (review_status = 'approved' AND is_public IS TRUE)
  );
DROP POLICY IF EXISTS "Restrict gospel catalog track reads" ON public.tracks;
CREATE POLICY "Restrict gospel catalog track reads"
  ON public.tracks AS RESTRICTIVE FOR SELECT
  USING (
    public.is_catalog_admin()
    OR owner_id = auth.uid()
    OR (review_status = 'approved' AND is_public IS TRUE)
  );

ALTER TABLE public.albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.album_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.track_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Albums readable by owner or public" ON public.albums;
CREATE POLICY "Albums readable by owner or public"
  ON public.albums FOR SELECT TO anon, authenticated
  USING (is_public IS TRUE OR owner_id = auth.uid());
DROP POLICY IF EXISTS "Restrict album reads to owner or public" ON public.albums;
CREATE POLICY "Restrict album reads to owner or public"
  ON public.albums AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (is_public IS TRUE OR owner_id = auth.uid());

DROP POLICY IF EXISTS "Owners create albums" ON public.albums;
CREATE POLICY "Owners create albums"
  ON public.albums FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS "Restrict album inserts to owner" ON public.albums;
CREATE POLICY "Restrict album inserts to owner"
  ON public.albums AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Owners update albums" ON public.albums;
CREATE POLICY "Owners update albums"
  ON public.albums FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS "Restrict album updates to owner" ON public.albums;
CREATE POLICY "Restrict album updates to owner"
  ON public.albums AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Owners delete albums" ON public.albums;
CREATE POLICY "Owners delete albums"
  ON public.albums FOR DELETE TO authenticated
  USING (owner_id = auth.uid());
DROP POLICY IF EXISTS "Restrict album deletes to owner" ON public.albums;
CREATE POLICY "Restrict album deletes to owner"
  ON public.albums AS RESTRICTIVE FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "Album tracks readable with visible album and track" ON public.album_tracks;
CREATE POLICY "Album tracks readable with visible album and track"
  ON public.album_tracks FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND (album.is_public IS TRUE OR album.owner_id = auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.id = album_tracks.track_id
        AND (
          track.owner_id = auth.uid()
          OR (track.is_public IS TRUE AND track.review_status = 'approved')
        )
    )
  );
DROP POLICY IF EXISTS "Restrict album track reads to visible album and track" ON public.album_tracks;
CREATE POLICY "Restrict album track reads to visible album and track"
  ON public.album_tracks AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND (album.is_public IS TRUE OR album.owner_id = auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.id = album_tracks.track_id
        AND (
          track.owner_id = auth.uid()
          OR (track.is_public IS TRUE AND track.review_status = 'approved')
        )
    )
  );

DROP POLICY IF EXISTS "Owners add their tracks to albums" ON public.album_tracks;
CREATE POLICY "Owners add their tracks to albums"
  ON public.album_tracks FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND album.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.id = album_tracks.track_id
        AND track.owner_id = auth.uid()
    )
  );
DROP POLICY IF EXISTS "Restrict album track inserts to owners" ON public.album_tracks;
CREATE POLICY "Restrict album track inserts to owners"
  ON public.album_tracks AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND album.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.id = album_tracks.track_id
        AND track.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Owners reorder album tracks" ON public.album_tracks;
CREATE POLICY "Owners reorder album tracks"
  ON public.album_tracks FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND album.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND album.owner_id = auth.uid()
    )
  );
DROP POLICY IF EXISTS "Restrict album track reordering to owners" ON public.album_tracks;
CREATE POLICY "Restrict album track reordering to owners"
  ON public.album_tracks AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND album.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND album.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Owners remove album tracks" ON public.album_tracks;
CREATE POLICY "Owners remove album tracks"
  ON public.album_tracks FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND album.owner_id = auth.uid()
    )
  );
DROP POLICY IF EXISTS "Restrict album track removals to owners" ON public.album_tracks;
CREATE POLICY "Restrict album track removals to owners"
  ON public.album_tracks AS RESTRICTIVE FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND album.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users read their own tags" ON public.tags;
CREATE POLICY "Users read their own tags"
  ON public.tags FOR SELECT TO authenticated
  USING (owner_id = auth.uid());
DROP POLICY IF EXISTS "Restrict tag reads to owner" ON public.tags;
CREATE POLICY "Restrict tag reads to owner"
  ON public.tags AS RESTRICTIVE FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users create their own tags" ON public.tags;
CREATE POLICY "Users create their own tags"
  ON public.tags FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS "Restrict tag inserts to owner" ON public.tags;
CREATE POLICY "Restrict tag inserts to owner"
  ON public.tags AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users update their own tags" ON public.tags;
CREATE POLICY "Users update their own tags"
  ON public.tags FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS "Restrict tag updates to owner" ON public.tags;
CREATE POLICY "Restrict tag updates to owner"
  ON public.tags AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users delete their own tags" ON public.tags;
CREATE POLICY "Users delete their own tags"
  ON public.tags FOR DELETE TO authenticated
  USING (owner_id = auth.uid());
DROP POLICY IF EXISTS "Restrict tag deletes to owner" ON public.tags;
CREATE POLICY "Restrict tag deletes to owner"
  ON public.tags AS RESTRICTIVE FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "Users read their own visible track tags" ON public.track_tags;
CREATE POLICY "Users read their own visible track tags"
  ON public.track_tags FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tags AS tag
      WHERE tag.id = track_tags.tag_id
        AND tag.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.id = track_tags.track_id
        AND (
          track.owner_id = auth.uid()
          OR (track.is_public IS TRUE AND track.review_status = 'approved')
        )
    )
  );
DROP POLICY IF EXISTS "Restrict track tag reads to owner and visible track" ON public.track_tags;
CREATE POLICY "Restrict track tag reads to owner and visible track"
  ON public.track_tags AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tags AS tag
      WHERE tag.id = track_tags.tag_id
        AND tag.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.id = track_tags.track_id
        AND (
          track.owner_id = auth.uid()
          OR (track.is_public IS TRUE AND track.review_status = 'approved')
        )
    )
  );

DROP POLICY IF EXISTS "Users tag their visible tracks with own tags" ON public.track_tags;
CREATE POLICY "Users tag their visible tracks with own tags"
  ON public.track_tags FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tags AS tag
      WHERE tag.id = track_tags.tag_id
        AND tag.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.id = track_tags.track_id
        AND (
          track.owner_id = auth.uid()
          OR (track.is_public IS TRUE AND track.review_status = 'approved')
        )
    )
  );
DROP POLICY IF EXISTS "Restrict track tag inserts to owner and visible track" ON public.track_tags;
CREATE POLICY "Restrict track tag inserts to owner and visible track"
  ON public.track_tags AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tags AS tag
      WHERE tag.id = track_tags.tag_id
        AND tag.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.id = track_tags.track_id
        AND (
          track.owner_id = auth.uid()
          OR (track.is_public IS TRUE AND track.review_status = 'approved')
        )
    )
  );

DROP POLICY IF EXISTS "Users remove their own visible track tags" ON public.track_tags;
CREATE POLICY "Users remove their own visible track tags"
  ON public.track_tags FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tags AS tag
      WHERE tag.id = track_tags.tag_id
        AND tag.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.id = track_tags.track_id
        AND (
          track.owner_id = auth.uid()
          OR (track.is_public IS TRUE AND track.review_status = 'approved')
        )
    )
  );
DROP POLICY IF EXISTS "Restrict track tag deletes to owner and visible track" ON public.track_tags;
CREATE POLICY "Restrict track tag deletes to owner and visible track"
  ON public.track_tags AS RESTRICTIVE FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tags AS tag
      WHERE tag.id = track_tags.tag_id
        AND tag.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.id = track_tags.track_id
        AND (
          track.owner_id = auth.uid()
          OR (track.is_public IS TRUE AND track.review_status = 'approved')
        )
    )
  );

REVOKE ALL ON TABLE public.albums, public.album_tracks, public.tags, public.track_tags
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.albums TO anon, authenticated;
GRANT INSERT (owner_id, title, description, cover_art_url, is_public)
  ON TABLE public.albums TO authenticated;
GRANT UPDATE (title, description, cover_art_url, is_public)
  ON TABLE public.albums TO authenticated;
GRANT DELETE ON TABLE public.albums TO authenticated;
GRANT SELECT ON TABLE public.album_tracks TO anon, authenticated;
GRANT INSERT (album_id, track_id, position)
  ON TABLE public.album_tracks TO authenticated;
GRANT UPDATE (position) ON TABLE public.album_tracks TO authenticated;
GRANT DELETE ON TABLE public.album_tracks TO authenticated;
GRANT SELECT ON TABLE public.tags TO authenticated;
GRANT INSERT (owner_id, name, category) ON TABLE public.tags TO authenticated;
GRANT UPDATE (name, category) ON TABLE public.tags TO authenticated;
GRANT DELETE ON TABLE public.tags TO authenticated;
GRANT SELECT, DELETE ON TABLE public.track_tags TO authenticated;
GRANT INSERT (track_id, tag_id) ON TABLE public.track_tags TO authenticated;
GRANT SELECT ON TABLE public.tracks TO anon, authenticated;

ALTER POLICY "Gospel catalog media is readable"
ON storage.objects
USING (
  bucket_id IN ('tracks', 'covers')
  AND (
    public.is_catalog_admin()
    OR EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.review_status = 'approved'
        AND track.is_public = true
        AND (
          (bucket_id = 'tracks' AND track.file_url = name)
          OR (bucket_id = 'covers' AND track.cover_art_url = name)
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.tracks AS track
      WHERE track.owner_id = auth.uid()
        AND (
          (bucket_id = 'tracks' AND track.file_url = name)
          OR (bucket_id = 'covers' AND track.cover_art_url = name)
        )
    )
    OR (bucket_id = 'covers' AND public.can_read_album_cover(name))
    OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
  )
);

ALTER POLICY "Restrict gospel catalog media reads"
ON storage.objects
USING (
  bucket_id NOT IN ('tracks', 'covers')
  OR public.is_catalog_admin()
  OR EXISTS (
    SELECT 1 FROM public.tracks AS track
    WHERE track.review_status = 'approved'
      AND track.is_public = true
      AND (
        (bucket_id = 'tracks' AND track.file_url = name)
        OR (bucket_id = 'covers' AND track.cover_art_url = name)
      )
  )
  OR EXISTS (
    SELECT 1 FROM public.tracks AS track
    WHERE track.owner_id = auth.uid()
      AND (
        (bucket_id = 'tracks' AND track.file_url = name)
        OR (bucket_id = 'covers' AND track.cover_art_url = name)
      )
  )
  OR (bucket_id = 'covers' AND public.can_read_album_cover(name))
  OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
);

ALTER POLICY "Only admins upload gospel catalog media"
ON storage.objects
WITH CHECK (
  bucket_id IN ('tracks', 'covers')
  AND (
    public.is_catalog_admin()
    OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
  )
);
ALTER POLICY "Restrict gospel catalog media inserts"
ON storage.objects
WITH CHECK (
  bucket_id NOT IN ('tracks', 'covers')
  OR public.is_catalog_admin()
  OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
);

ALTER POLICY "Only admins update gospel catalog media"
ON storage.objects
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
ALTER POLICY "Restrict gospel catalog media updates"
ON storage.objects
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

ALTER POLICY "Only admins delete gospel catalog media"
ON storage.objects
USING (
  bucket_id IN ('tracks', 'covers')
  AND (
    public.is_catalog_admin()
    OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
  )
);
ALTER POLICY "Restrict gospel catalog media deletes"
ON storage.objects
USING (
  bucket_id NOT IN ('tracks', 'covers')
  OR public.is_catalog_admin()
  OR (bucket_id = 'covers' AND public.is_owner_album_cover_path(name))
);

COMMIT;
