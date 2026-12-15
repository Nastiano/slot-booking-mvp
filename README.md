# Slot — booking demo

Project 04 of [Ignacio Hormazabal's portfolio](https://nastiano.github.io/work/slot/). A short, working demo: it is not a commercial product and holds only sample data.

## What it does

- Three services of different lengths (30, 45, 60 minutes)
- Free times for the next ten working days, Monday to Friday 09:00–13:00 and 14:00–18:00, in Santiago time (`America/Santiago`) whatever the visitor's own time zone
- Booking form with validation; new bookings start as *pending*
- Day view: bookings of a day as a timeline, with confirm and cancel; cancelling frees the time
- Overlapping bookings are refused, also when two visitors race for the same time (database exclusion constraint)
- English and Spanish interface; clients in the demo data are invented

## Data modes

| Mode | When | Where data lives |
| --- | --- | --- |
| Live database | `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are set | Supabase Postgres, one private workspace per anonymous visitor (row-level security) |
| Local demo | variables empty | this browser's `localStorage` |

The badge in the header says which mode is active.

### Supabase setup

1. Run `supabase/migrations/20261215030000_slot.sql` in the SQL Editor (it enables `btree_gist` in the `extensions` schema).
2. Enable **Anonymous sign-ins** under Authentication → Providers.
3. Set the two variables (repository **variables**, not secrets, for GitHub Pages). Only the publishable key belongs in the frontend; never a secret or service-role key.

Database rules enforced server-side: times stored as `timestamptz`; start in the future, on a 15-minute step, inside clinic hours in Santiago; end derived from the service; no overlap between live bookings (`exclude using gist`); status only moves pending → confirmed → cancelled; times cannot be edited; every row scoped to `auth.uid()`.

## Development

```bash
npm ci
npm run dev          # http://localhost:4177
npm run lint && npm run typecheck
npm test             # unit + component tests (Vitest)
npm run test:e2e     # Playwright: desktop, tablet, phone
npm run db:test      # migration + RLS tests on a local PostgreSQL 16
```

Stack: React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, supabase-js.

## Licence

MIT — see [LICENSE](LICENSE). Demo data and illustrations in this repository are invented.
