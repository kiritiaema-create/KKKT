# Supabase setup for MetaWave Gospel

The app uses Supabase Auth, Postgres, and private Storage buckets. It does not
ship with a configured Supabase project, and the repository does not include
music or make licensing claims.

## Configure a project

1. Create a Supabase project and open its SQL Editor.
   In **Authentication → URL Configuration**, set the Site URL to
   `http://localhost:3000` for local work and add
   `http://localhost:3000/reset-password?flow=recovery` to the Redirect URLs
   allowlist. Add the production site's
   `https://your-domain.example/reset-password?flow=recovery` URL there too
   after deployment. The app sends reset emails back to the current site's
   reset route with this recovery marker.
2. For a **new, empty** project only, apply `database/db.sql` once, followed by
   `database/triggers.sql`. `database/db.sql` drops and recreates tables; do
   not rerun it on a project with data.
3. Apply `database/gospel_catalog.sql`. It adds moderation metadata, restricts
   reads to approved public tracks (or catalog admins), makes the `tracks` and
   `covers` buckets private, and restricts track-media writes to admins while
   allowing album owners to manage covers only under their own album path.
4. Apply `database/security_hardening.sql`. It restricts direct profile reads
   and edits to the signed-in owner, scopes albums and their track lists to
   owners (while retaining public album reads of approved public tracks),
   scopes personal tags to their owner, and exposes a separate
   `public_profiles` view containing only name, handle, and avatar for
   profile discovery. The migration does not expose email or date of birth
   through that public view.
5. Create an account through the app. Admin status is a project-specific
   Supabase Auth `app_metadata.role` claim; the app does not grant admin roles
   during signup. To ensure only your own account is an administrator, follow
   the **Limit administrators to one account** procedure below separately in
   each Supabase project (staging and production).

6. Copy the repository-root `.env.example` to `web/.env.local` and set
   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from the
   Supabase project's API settings. Never put a service-role key in the web
   app or in a `NEXT_PUBLIC_*` variable.
7. From `web`, install dependencies and run the app with
   `npm.cmd ci --legacy-peer-deps` and
   `npm.cmd run dev` in Windows PowerShell.

For private staging and local debugging steps, see
[`development-debugging.md`](development-debugging.md). Apply the profile
security migration before deploying the client change that searches
`public_profiles`.

The app enforces a 50 MB MP3 limit and a 5 MB image limit; the migration also
sets those limits on the corresponding private buckets. Audio and covers are
stored as object paths and delivered as one-hour signed URLs. Admin upload and
review checks are enforced by database and Storage row-level security in
addition to the UI.

The migration recognizes existing public `tracks` and `covers` Storage URLs
and converts them to object paths. New moderation status defaults to pending,
so existing tracks must also be reviewed before appearing in the catalog.
Check the existing bucket names and policies before applying it to a populated
project. It does not create external cloud resources or configure a deployed
app.

## Limit administrators to one account

The app decides catalog-admin access only from the signed JWT's
`app_metadata.role = 'admin'` claim. The database RLS and Storage policies make
the same check for uploads, review updates, and moderation. The signup trigger
reads user-editable metadata only for display name and handle; it never copies
it to protected app metadata. Never use `user_metadata` for authorization.

Run this procedure as the project owner in the SQL Editor of **each** project,
selecting staging and production separately. Do not send your account email or
credentials to anyone. Replace the placeholder with your own exact account
email. The transaction aborts if that address does not match exactly one Auth
user, and it preserves all other app metadata while removing only the `role`
key from other accounts.

First, inspect the current admin list:

```sql
SELECT email, raw_app_meta_data ->> 'role' AS catalog_role
FROM auth.users
WHERE raw_app_meta_data ->> 'role' = 'admin'
ORDER BY email;
```

Then, only after selecting the intended Supabase project, run:

```sql
BEGIN;

DO $$
DECLARE
  target_email text := lower('YOUR-ACCOUNT-EMAIL@example.com');
  target_count integer;
BEGIN
  SELECT count(*)
  INTO target_count
  FROM auth.users
  WHERE lower(email) = target_email;

  IF target_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one Auth user for the specified email.';
  END IF;

  UPDATE auth.users
  SET raw_app_meta_data =
    COALESCE(raw_app_meta_data, '{}'::jsonb) - 'role'
  WHERE raw_app_meta_data ->> 'role' = 'admin'
    AND lower(email) <> target_email;

  UPDATE auth.users
  SET raw_app_meta_data =
    COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
  WHERE lower(email) = target_email;

  IF (
    SELECT count(*)
    FROM auth.users
    WHERE raw_app_meta_data ->> 'role' = 'admin'
  ) <> 1 OR NOT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE lower(email) = target_email
      AND raw_app_meta_data ->> 'role' = 'admin'
  ) THEN
    RAISE EXCEPTION 'Could not verify a single administrator account.';
  END IF;
END;
$$;

SELECT email, raw_app_meta_data ->> 'role' AS catalog_role
FROM auth.users
WHERE raw_app_meta_data ->> 'role' = 'admin';

COMMIT;
```

If anything errors, the transaction does not commit; stop and inspect before
retrying. Afterward, sign out and back in on your account so its token contains
the admin claim. Other users' already-issued access tokens can retain the old
claim until they expire; signing them out stops refresh, but allow the current
access-token lifetime to elapse before treating revocation as fully effective.

## Existing-project owner-table security patch

For an existing staging project where `db.sql`, `gospel_catalog.sql`, and the
previous `security_hardening.sql` are already applied, apply
[`database/owner_data_rls_patch.sql`](../database/owner_data_rls_patch.sql)
once in the **staging project's** SQL Editor. Confirm the selected project is
staging and that all four tables (`albums`, `album_tracks`, `tags`, and
`track_tags`) exist first. This additive, repeatable transaction does not drop
or rewrite data; it enables RLS, replaces only its named owner-scope policies,
and resets grants on those four tables to the minimum used by the app. It
grants anonymous reads only for public albums, their approved public tracks,
and the approved public catalog; tags and tag associations remain
authenticated and owner-scoped. Do not run `database/db.sql` on an existing
project.
