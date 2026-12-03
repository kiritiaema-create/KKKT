-- Apply after database/db.sql and database/gospel_catalog.sql.
-- Direct profile fields and private owner data stay owner-scoped; the public
-- profile view exposes only fields used for profile discovery.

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

-- Owner-scoped collections and personal tags. Public album readers only see
-- links to tracks that are themselves visible in the approved catalog.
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
      SELECT 1
      FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND (album.is_public IS TRUE OR album.owner_id = auth.uid())
    )
    AND EXISTS (
      SELECT 1
      FROM public.tracks AS track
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
      SELECT 1
      FROM public.albums AS album
      WHERE album.id = album_tracks.album_id
        AND (album.is_public IS TRUE OR album.owner_id = auth.uid())
    )
    AND EXISTS (
      SELECT 1
      FROM public.tracks AS track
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

CREATE OR REPLACE VIEW public.public_profiles
  WITH (security_barrier = true)
AS
  SELECT id, name, handle, avatar_url
  FROM public.profiles;

REVOKE ALL ON TABLE public.public_profiles FROM anon, authenticated;
GRANT SELECT ON TABLE public.public_profiles TO anon, authenticated;
