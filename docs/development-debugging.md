# Local and private staging debugging

The repository supports local debugging. No private staging environment is
deployed or configured by this change.

## Run locally

1. Install Node.js 20 or newer and clone/open this repository.
2. From the repository root in PowerShell, run:

   ```powershell
   Copy-Item .env.example web\.env.local
   ```

3. Edit `web\.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` from a **development or staging** Supabase
   project. These are public client values; never put a service-role key or a
   payment-provider secret in a `NEXT_PUBLIC_*` variable.
4. In PowerShell, run:

   ```powershell
   cd web
   npm.cmd ci --legacy-peer-deps
   npm.cmd run dev
   ```

5. Open `http://localhost:3000`. Use browser developer tools for client errors
   and the terminal running Next.js for server/API errors. API routes can be
   inspected in the Network panel; do not capture or share Authorization
   headers, recovery links, or personal profile data in bug reports.

## Private preview/staging

Before sharing a preview, create a **separate Supabase staging project** with
test-only accounts and data. Apply the documented SQL setup and configure the
staging Auth redirect URLs for the exact preview hostname. Keep its anon key
and URL in the hosting provider's Preview/Preview Environment settings, not in
committed files. Enable the hosting provider's access protection for preview
deployments and grant access only to testers. Verify the protection from a
signed-out browser before sharing the URL.

Do not point a preview build at production Supabase, enable public access to
staging storage, or use real payments. There is no configured staging URL,
preview protection, or staging backend in this repository yet; those require
manual hosting and Supabase project setup.

## Test and build

From `web`, run `npm.cmd test -- --runInBand` for the Jest suite and
`npm.cmd run build` for a production compilation. The repository has
unit/API tests but no automated browser-based end-to-end suite or live
Supabase integration environment.
