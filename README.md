# Resident Hub

A web app for the residents of Brf Lindgården (7 floors, 28 flats): laundry booking, notices, meetings, flat chat, contacts, fee information and an admin area for the board.

**Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS 4, Supabase (Postgres, Auth, Realtime, row-level security), next-intl (Swedish and English), web push and email (Resend), deployed on Vercel.

## 1. Run it on your computer

```bash
npm install
cp .env.example .env.local     # then fill in the values (see below)
npm run dev                    # http://localhost:3000
```

## 2. Set up Supabase (once per project: staging and production)

In **SQL Editor**, run these files in this order, each one as a new query:

1. `supabase/migrations/20261201000000_schema.sql`
2. `supabase/migrations/20261201000100_functions.sql`
3. `supabase/migrations/20261201000200_rls.sql`
4. `supabase/migrations/20261201000300_extras.sql`
5. `supabase/seed.sql`
6. `supabase/demo.sql` (staging only, never production)

Then:

- **Authentication → URL Configuration:** set Site URL to your app address and add `<address>/auth/callback` to Redirect URLs.
- **Project Settings → API Keys:** copy the project URL, the publishable key and the secret key into `.env.local` (see below).
- Sign up in the app, then make yourself the first admin in the SQL Editor:

```sql
update public.profiles set role = 'admin', status = 'active', approved_at = now()
where email = 'your@email.com';
```

## 3. Environment variables

| Variable | What | Secret? |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | The address of the app | no |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | no |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable key (`sb_publishable_…`) | no |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key (`sb_secret_…`) | **yes** |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web push (`npx web-push generate-vapid-keys`) | private key: **yes** |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email (optional) | key: **yes** |
| `CRON_SECRET` | Protects `/api/cron/dispatch` | **yes** |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Bot check on sign-up (optional) | secret: **yes** |

Secrets go only in `.env.local` (never committed) and in the Vercel project settings.

## 4. Deploy to Vercel

1. Import the GitHub repository in Vercel.
2. Add the environment variables above (Settings → Environment Variables).
3. Deploy. Then put the Vercel address in `NEXT_PUBLIC_APP_URL` and in Supabase's URL Configuration.

## 5. The scheduled job

Every 5 minutes something must call:

```
GET https://<your-app>/api/cron/dispatch
Authorization: Bearer <CRON_SECRET>
```

It releases unused laundry times, completes finished bookings, queues reminders and sends push and email. Vercel's free plan only runs cron once a day, so use a free service such as cron-job.org for the 5-minute schedule (add the Authorization header there).

## 6. The sign in the laundry room

Make a QR code and an NFC tag that both open `https://<your-app>/scan`. Signed-in residents land on the check-in page.

## Tests

```bash
npm test          # unit tests (Vitest)
npm run test:db   # database rules on a local PostgreSQL (needs psql)
npm run typecheck
npm run lint
npm run check:messages   # every text exists in Swedish and English
```

## Privacy by design

- Payment status is never shown to residents. Payment records are readable only by the treasurer, enforced in the database.
- Chats show flat numbers, never names.
- Board contact details are stored only with consent (database constraint).
- Row-level security is on for every table.
