# Staging upload recovery

The catalog migration uses `public.is_public_album_cover(text)` in the Storage
read policies. The function checks only whether the supplied object path belongs
to a public album cover. It is `SECURITY DEFINER` with an empty `search_path`,
and client roles can execute it without receiving direct `SELECT` access to
`public.albums`. Execution is granted to `anon` as well as `authenticated`
because the Storage read policies also serve anonymous catalog visitors; the
function reveals only whether the supplied path is a public album cover.

For an existing staging database that already has the named catalog policies,
apply `database/gospel_catalog_upload_recovery_patch.sql` in the staging
project's SQL Editor. It is repeatable and does not change bucket settings. Do
not rerun the full `database/gospel_catalog.sql` just for this fix. The patch
includes the required `SELECT`, `INSERT`, `UPDATE`, and `DELETE` table grants
for authenticated clients; the existing RLS policies continue to limit writes
to catalog admins.

`createTrack()` removes the newly inserted track row if signed-URL creation
fails. If that row cannot be removed, the upload page keeps the uploaded files
and reports the track ID rather than leaving a database row pointing to files
that cleanup just removed.

## Checking for a row from an earlier failed staging upload

In the staging Supabase SQL Editor only, first identify the exact failed test
upload using its track ID and staging admin user ID. Do not delete by title,
date range, or owner alone.

```sql
SELECT
  t.id,
  t.owner_id,
  t.title,
  t.review_status,
  t.created_at,
  t.file_url,
  t.cover_art_url,
  EXISTS (
    SELECT 1
    FROM storage.objects AS o
    WHERE o.bucket_id = 'tracks'
      AND o.name = t.file_url
  ) AS audio_object_exists,
  CASE
    WHEN t.cover_art_url IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM storage.objects AS o
      WHERE o.bucket_id = 'covers'
        AND o.name = t.cover_art_url
    )
  END AS cover_object_exists
FROM public.tracks AS t
WHERE t.id = '<confirmed failed track UUID>'::uuid
  AND t.owner_id = '<staging admin auth user UUID>'::uuid;
```

Only if the returned row is the known failed staging test upload, is still
pending, and both referenced Storage objects are absent, delete that exact row.
The guards below ensure it does nothing if the ID, owner, status, path, or
missing-object condition does not match. Run `BEGIN`, then the `DELETE`
statement, inspect its `RETURNING` row, and only then run `COMMIT` if it is the
exact intended row; otherwise run `ROLLBACK`. Do not run this against production
or for a real catalog track.

```sql
BEGIN;
```

```sql
DELETE FROM public.tracks AS t
WHERE t.id = '<confirmed failed track UUID>'::uuid
  AND t.owner_id = '<staging admin auth user UUID>'::uuid
  AND t.review_status = 'pending'
  AND t.file_url = '<exact audio object path from the inspection query>'
  AND NOT EXISTS (
    SELECT 1
    FROM storage.objects AS o
    WHERE o.bucket_id = 'tracks'
      AND o.name = t.file_url
  )
  AND (
    t.cover_art_url IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM storage.objects AS o
      WHERE o.bucket_id = 'covers'
        AND o.name = t.cover_art_url
    )
  )
RETURNING t.id, t.owner_id, t.title, t.file_url, t.cover_art_url;
```

```sql
COMMIT;
-- Instead of COMMIT, run ROLLBACK if the returned row is not the exact target.
```

If the exact row or missing-file conditions are unclear, stop and investigate;
do not broaden the `DELETE` filters.
