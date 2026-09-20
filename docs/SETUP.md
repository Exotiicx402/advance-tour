# Advance setup — Supabase and Vercel

The app uses Next.js, Supabase Postgres, Supabase Auth, and a private Supabase Storage bucket. The deployment configuration targets Vercel. No live Supabase or Vercel project is connected yet.

## Gavin’s experience

1. Open Advance and choose **Continue with Google** (or **Connect Google Calendar** in Settings).
2. Use the Google account that already has access to the Cassian calendar.
3. Approve read-only calendar access.
4. Choose the Cassian calendar, save, and sync.

No new email or service account is needed. A `@group.calendar.google.com` address is a calendar identifier, not a Google sign-in account. Workspace membership is required to access touring data.

## Supabase setup

1. Create/select a Supabase project.
2. Apply all migrations in `supabase/migrations/` in timestamp order. The first creates shows, notes/activity, file metadata, settings, membership policies, atomic show-update functions, and the private `tour-files` bucket. The second creates per-user encrypted Google connections; the third tightens privileges and moves privileged functions into a private schema.
3. Add the owner’s and Gavin’s real Google account emails to `public.workspace_members`, lowercase, with role `owner` for the people who configure the tour calendar and `team` for other touring users. Only project administrators manage this allowlist; API users cannot grant themselves membership.
4. Configure Google as an Auth provider (see next section). Google login creates an Auth identity, but an identity without a workspace membership has no tour access. Email magic-link fallback only works for existing invited Auth users.
5. Set the production **Site URL** to the Vercel URL and add `<vercel-origin>/auth/callback` to allowed redirect URLs. For local development also allow `http://127.0.0.1:5173/auth/callback`.
6. If using email invitations or magic links, configure the email template to point to `<site-origin>/auth/callback?token_hash={{ .TokenHash }}&type=email` (or `type=invite` for invitation templates), or use the default PKCE link on the same browser. Configure production SMTP before relying on email delivery.

## One-time Google app setup (developer/admin)

1. Create/select a Google Cloud project and enable Google Calendar API.
2. Configure Google Auth Platform branding and audience. For testing, add the owner and Gavin as test users. Broader rollout may require Google verification; testing-mode refresh tokens can expire after seven days for these scopes.
3. Request `openid`, email, profile, `https://www.googleapis.com/auth/calendar.events.readonly`, and `https://www.googleapis.com/auth/calendar.calendarlist.readonly`.
4. Create an OAuth **Web application** client. Add the Vercel origin to authorized JavaScript origins. Set the authorized redirect URI to the callback displayed by Supabase’s Google provider (usually `https://<project-ref>.supabase.co/auth/v1/callback`).
5. Set this client ID and secret in the Supabase Google provider and enable it.
6. Set the same client ID and secret in Vercel’s server environment so the app can refresh calendar access after sign-in.

Supabase handles the Google OAuth redirect, PKCE exchange, and app session. The server stores Google refresh tokens encrypted with AES-256-GCM, with the authenticated user ID bound to the ciphertext. Only that user can access their encrypted row, and the encryption key is kept outside Supabase. Calendar requests are read-only. Disconnect removes the app’s stored refresh token; users can also revoke Google consent through their Google account.

## Vercel setup

Import/link this repository as a Next.js project. `vercel.json` contains the build settings. Add the following environment variables to the selected deployment environments before building:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `GOOGLE_CLIENT_ID` (server only)
- `GOOGLE_CLIENT_SECRET` (server only)
- `CALENDAR_TOKEN_ENCRYPTION_KEY` (server only; exactly 32 random bytes, encoded as 64 hex characters)
- `GOOGLE_CALENDAR_ID` (optional default; the user-provided ID is saved in ignored `.env.local`)

An encryption key has been generated locally in ignored `.env.local`. Preserve the same key when deploying; replacing it makes existing calendar connections unreadable and requires users to reconnect. Do not commit or expose secrets. The Supabase service-role key is not required by the app: queries execute under the signed-in user and row-level security.

Uploads go directly from the browser to Supabase Storage with a signed upload token, then a small request records metadata. This avoids Vercel’s request-body limit while supporting files up to 15 MB. Each version gets an immutable object path; database versions and audit records are registered in a transaction.

## Behavior and current limits

Demo shows are illustrative and separate from live imported shows. Database-backed changes require a configured Supabase project and an invited account.

Google sync runs on demand and every five minutes while the dashboard is visible. It imports the past year through the next two years, expands recurring events, handles pagination, and hides cancelled shows without deleting their records. Changed calendar event details turn a show yellow and reset the first three confirmations. Revision checks prevent silent overwrite of simultaneous team edits. Sync does not yet run with the dashboard closed.

Tour team members can access the shared workspace. Per-venue permissions and venue invitations are not implemented. Advancing email drafts open the user’s email application; no email is sent automatically.

## Validation

`npm test` runs an embedded PostgreSQL migration test with Supabase auth/storage schemas modeled locally. It verifies team/outsider isolation, own-user calendar connection policies, advanced-checklist enforcement, transaction history, stale writes, file version registration, and owner-only calendar settings. Token tests verify authenticated encryption, user binding, tamper rejection, and key validation. These are local tests; live Supabase, Google consent, and Vercel deployment require account connections before end-to-end verification.

Sources: [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google), [Google OAuth web server flow](https://developers.google.com/identity/protocols/oauth2/web-server), [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs).
