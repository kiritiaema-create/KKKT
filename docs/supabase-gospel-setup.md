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
   `covers` buckets private, and installs admin-only storage policies.
4. Apply `database/security_hardening.sql`. It restricts direct profile reads
   and edits to the signed-in owner and exposes a separate
   `public_profiles` view containing only name, handle, and avatar for
   profile discovery. The migration does not expose email or date of birth
   through that public view.
5. Create an account through the app. In the SQL Editor, assign the initial
   administrator claim to that account, replacing the email:

   ```sql
   UPDATE auth.users
   SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb)
       || '{"role":"admin"}'::jsonb
   WHERE email = 'admin@example.com';
   ```

   Sign out and sign in again to refresh the JWT. `app_metadata` is
   administrator-managed; do not use user-editable `user_metadata` for roles.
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
