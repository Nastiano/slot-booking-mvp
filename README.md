# Slot

Appointment booking for a small practice. An independent portfolio project: a short, working demo application, not a commercial product.

**Live demo:** https://nastiano.github.io/slot-booking-mvp/
Published with GitHub Pages; the latest deployment finished successfully on 2026-12-15. Data mode of the published demo: Demo data in the visitor's browser (Supabase-ready).

## Purpose

Shows correct handling of time zones and a database constraint that makes double bookings impossible, even under concurrent requests.

## Key features

- Three services of different lengths (30, 45, 60 minutes).
- Free times for the next ten working days, Monday to Friday 09:00–13:00 and 14:00–18:00, in Santiago time (`America/Santiago`) whatever the visitor's time zone.
- Booking form with validation; new bookings start as *pending*.
- Day view: bookings as a timeline, with confirm and cancel; cancelling frees the time.
- English and Spanish; clients in the demo data are invented.

## Screenshot

![Slot demo](docs/screenshot.webp)

## Technology stack

- React 19, TypeScript, Vite
- Tailwind CSS 4
- TanStack Query
- Supabase (PostgreSQL, `btree_gist` exclusion constraint, Row Level Security)

## Architecture overview

- Times are stored as `timestamptz`; the browser converts wall-clock times in Santiago with `Intl`, including daylight-saving changes.
- Repository pattern with Supabase and local implementations.

## Requirements

- Node.js 22 or newer and npm
- For end-to-end tests: Playwright's Chromium (`npx playwright install chromium`)
- For database tests: PostgreSQL 16 server binaries

## Installation

```bash
git clone https://github.com/Nastiano/slot-booking-mvp.git
cd slot-booking-mvp
npm ci
```

## Local development

```bash
npm run dev          # http://localhost:5173/slot-booking-mvp/
```

## Environment variables

| Variable | Required | Value |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | No | Supabase project URL. Leave empty for the local demo. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | No | Supabase **publishable** key (public by design). Never a secret or service-role key. |

Copy `.env.example` to `.env` for local development; `.env` files are git-ignored. On GitHub Pages, set both as repository **variables** (Settings → Secrets and variables → Actions → Variables), not secrets.

## Backend configuration

Supabase: PostgreSQL with Row Level Security and anonymous sign-ins. The app also runs without it (local demo mode).

## Database configuration

The schema lives in `supabase/migrations/20261215030000_slot.sql`. Tables are in the `public` schema with an app prefix, protected by Row Level Security (`owner_id = auth.uid()`); the signed-out `anon` role has no access.

Rules enforced by the database: start in the future, on a 15-minute step, inside clinic hours in Santiago; end derived from the service; no overlap between live bookings (`exclude using gist`); status only moves pending → confirmed → cancelled; times cannot be edited.

**Set up a Supabase project (optional):**

1. Run the migration file in the Supabase SQL Editor.
2. Enable **Anonymous sign-ins** (Authentication → Sign In / Providers).
3. Set the two environment variables and rebuild.

Each visitor then signs in anonymously and gets a private copy of the demo data.

`npm run db:test` applies the migration to a throwaway local PostgreSQL 16 cluster with a stand-in for `auth.uid()`, then checks isolation between two users, the rules above and that `anon` has no access. It needs the PostgreSQL server binaries (`initdb`, `pg_ctl`).

## Testing

```bash
npm run lint && npm run typecheck
npm test             # unit and component tests (Vitest)
npm run build && npm run test:e2e   # Playwright on desktop, tablet and phone
npm run db:test      # migration and RLS tests on a local PostgreSQL 16
```

The GitHub Actions workflow runs lint, type checks and unit tests before every deployment.

## Production build

```bash
npm run build        # output in dist/, base path /slot-booking-mvp/
npm run preview
```

## Deployment

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main` (Settings → Pages → Source: **GitHub Actions**). Routes use the URL hash, so refreshing any page works on Pages without a server.

## Known limitations

- The published demo runs in local mode until the Supabase project is set up.
- One practitioner and fixed opening hours.
- No email confirmations.

## Future improvements

- Several practitioners and rooms
- Holidays and custom hours
- Email or calendar invitations

## License

MIT, see [LICENSE](LICENSE). Third-party packages, fonts and icons keep their own licences: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
