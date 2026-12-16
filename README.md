# Resident Hub

A web app for the residents of Brf Lindgården (7 floors, 28 flats): laundry booking, announcements, meetings, a building chat room (public channels and direct messages), contacts, fee information, and an admin area for the board. Swedish and English.

**Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS 4, Supabase (Postgres, Auth, Realtime, row-level security), next-intl, web push and email (Resend), deployed on Vercel.

**Contents:** [1 Requirements](#1-requirements) · [2 Secrets](#2-secrets-read-this-first) · [3 Supabase](#3-set-up-the-database-supabase) · [4 Run locally](#4-run-it-on-your-computer) · [5 Deploy](#5-deploy-to-vercel) · [6 Scheduled job](#6-the-scheduled-job) · [7 QR code](#7-qr-code-and-the-laundry-room-sign) · [Tests](#tests) · [Privacy](#privacy-by-design)

## 1. Requirements

- Node.js 22 and npm
- A free [Supabase](https://supabase.com) account (database, login, live chat)
- A free [Vercel](https://vercel.com) account (hosting)
- Optional: a [Resend](https://resend.com) account (email)

## 2. Secrets (read this first)

A **secret** is a key that gives access to something. Anyone who has it can act as the app, so it must never be public.

| Variable | Secret? | What it does |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | no | Address of the app (used for the QR code and links in emails) |
| `NEXT_PUBLIC_SUPABASE_URL` | no | Supabase project address |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | no | Supabase publishable key (`sb_publishable_…`). It is meant for the browser, and the database rules protect the data |
| `SUPABASE_SERVICE_ROLE_KEY` | **yes** | Supabase secret key (`sb_secret_…`). It **bypasses all database rules** |
| `CRON_SECRET` | **yes** | Password for `/api/cron/dispatch`, so only your scheduler can call it |
| `VAPID_PRIVATE_KEY` | **yes** | Signs web push messages. The public key `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_SUBJECT` are not secret |
| `RESEND_API_KEY` | **yes** | Lets the app send email through your Resend account. `EMAIL_FROM` is not secret |
| `TURNSTILE_SECRET_KEY` | **yes** | Sign-up bot check (optional). The site key is not secret |

**Rules**

1. Secrets live in only two places: the file `.env.local` on your computer, and **Vercel → Settings → Environment Variables**.
2. Never commit them. `.env.local` is already in `.gitignore`; check with `git status` before every commit.
3. A name starting with `NEXT_PUBLIC_` is sent to every visitor's browser. Never give a secret that name.
4. Never paste a secret in chat, email, slides, the report or a screenshot.
5. If a secret leaks, make a new one at once (Supabase: Project Settings → API Keys; Resend: API Keys; Vercel: edit the variable) and redeploy. The old one is then useless.

Make your own random values:

```bash
openssl rand -hex 32                 # for CRON_SECRET
npx web-push generate-vapid-keys     # for the two VAPID keys
```

## 3. Set up the database (Supabase)

You do this once per Supabase project. All tables, rules and functions are SQL files in `supabase/migrations`, and the Supabase CLI applies them for you in the right order.

1. Create a project at supabase.com. Remember the **database password** you choose.
2. Log in and link the folder to your project (the project ref is in the project's address, 20 letters):

   ```bash
   npx supabase@latest login
   npx supabase@latest link --project-ref <your-project-ref>
   ```

3. Create all tables, rules and functions:

   ```bash
   npx supabase@latest db push --remote
   ```

4. Add the base data (the 28 flats and the laundry time slots):

   ```bash
   npx supabase@latest db query --remote -f supabase/seed.sql
   ```

5. Demo content for **testing only**, never on a real production project:

   ```bash
   npx supabase@latest db query --remote -f supabase/demo.sql
   ```

6. In the Supabase dashboard open **Authentication → URL Configuration**. Set Site URL to your app address and add `<address>/auth/callback` to Redirect URLs.
7. In **Project Settings → API Keys** copy the project URL, the publishable key and the secret key into `.env.local` (section 4).

Already set the database up by hand in the SQL Editor? Then do not run step 3 again, because the migrations would run twice. Add only new migration files, one by one, with `npx supabase@latest db query --remote -f supabase/migrations/<file>.sql`.
   (The newest one, `20261216000000_service_role_execute.sql`, lets the scheduled job run; without it `/api/cron/dispatch` answers "permission denied for function run_laundry_jobs".)

**First administrator.** Sign up in the app, then make that account the admin:

```bash
npx supabase@latest db query --remote "update public.profiles set role = 'admin', status = 'active', approved_at = now() where email = 'your@email.com';"
```

## 4. Run it on your computer

```bash
npm install
npm run dev        # http://localhost:3000
```

Before `npm run dev`, create a file named `.env.local` in the project root with these lines (values from section 3 and the table in section 2):

```
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
CRON_SECRET=
```

Push and email are optional. Add `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `RESEND_API_KEY` and `EMAIL_FROM` when you want them. Without them the app still works and those messages are skipped.

## 5. Deploy to Vercel

1. Import the GitHub repository in Vercel.
2. Add every variable from section 2 under Settings → Environment Variables. Set `NEXT_PUBLIC_APP_URL` to the Vercel address.
3. Deploy. Redeploy after you change a variable, because changes only apply to new deployments.
4. Put the Vercel address in Supabase's URL Configuration (section 3, step 6).

## 6. The scheduled job

Notifications are first saved in a queue in the database. Something must call this address to release unused laundry times, queue reminders and send the waiting push messages and emails:

```
GET https://<your-app>/api/cron/dispatch
Authorization: Bearer <CRON_SECRET>
```

- `vercel.json` makes Vercel call it **once a day at 06:00 UTC**, which is the most the free plan allows. Email and push messages then arrive only at that time.
- For a call **every 5 minutes**, use a free service such as cron-job.org. Set the address above and add the `Authorization` header with your `CRON_SECRET`.
- Quiet hours 22:00–07:00 (Stockholm time) hold messages until the morning. A message that fails is tried up to 3 times.

If you get no email, see what happened to the queue:

```bash
npx supabase@latest db query --remote "select channel, status, error, created_at from notification_deliveries order by created_at desc limit 10;"
```

`queued` means the job has not run yet, `skipped` means `RESEND_API_KEY` is missing, and `failed` shows the error. Resend's test sender (`onboarding@resend.dev`) can only send to the email address of your own Resend account, until you verify a domain.

## 7. QR code and the laundry room sign

- House info → App shows a QR code for the app address (`NEXT_PUBLIC_APP_URL`). It is drawn on the server with the `qrcode` library.
- For the laundry room, make a QR code and an NFC tag that both open `https://<your-app>/scan`. Signed-in residents land on the check-in page.

## Tests

```bash
npm test                 # unit tests (Vitest)
npm run test:db          # database rules on a local PostgreSQL (needs psql)
npm run typecheck
npm run lint
npm run check:messages   # every text exists in Swedish and English
```

## Privacy by design

- Payment status is never shown to residents. Payment records are readable only by the treasurer, enforced in the database.
- Chats show flat numbers, never names. Direct messages are private; an admin can read one only after a flat has reported it to the board.
- Board contact details are stored only with consent (database constraint).
- Row-level security is on for every table.
