# HalfPrice BD

A marketplace for Bangladesh where every deal is 50% off or more and a moderator verifies it before it goes live. The full spec is in [`SPEC.md`](./SPEC.md). The brand name is a placeholder kept in [`config/site.ts`](./config/site.ts).

**Status: Phase 1 (Foundation) done.** Phases 2–6 come next, one at a time.

## Stack

Next.js 16 (App Router, Turbopack) · TypeScript · Tailwind CSS v4 · shadcn-style UI · Prisma 7 + PostgreSQL · Auth.js v5 · next-intl (English / বাংলা) · Zod · Motion

## Quick start

```bash
cp .env.example .env              # then fill in DATABASE_URL, AUTH_SECRET, ADMIN_*
npm install                       # also runs `prisma generate`
npm run db:migrate                # create tables
npm run db:seed                   # 4 tiers, 14 categories + 62 subcategories, score rules, admin
npm run dev                       # http://localhost:3000
```

Generate `AUTH_SECRET` with `openssl rand -base64 32`.

### Seeded accounts

| Role | Login | Password |
|---|---|---|
| Admin | `ADMIN_EMAIL` / `ADMIN_PHONE` from `.env` | `ADMIN_PASSWORD` |
| Moderator (only when `SEED_DEMO=true`) | `moderator@halfprice.local` / `01700000001` | `Moderator@123` |
| User (only when `SEED_DEMO=true`) | `user@halfprice.local` / `01700000002` | `User@12345` |

Set `SEED_DEMO=false` in production.

## Scripts

| Script | What it does |
|---|---|
| `dev` / `build` / `start` | Next.js |
| `typecheck` / `lint` | `tsc --noEmit` / ESLint |
| `db:migrate` / `db:deploy` | Prisma migrate (dev / production) |
| `db:seed` | Seed data; safe to run again (upserts) |
| `db:studio` | Prisma Studio |

## Layout

```
app/[locale]/(public)     home, categories, static pages
app/[locale]/(auth)       login, register, verify-phone*, verify-email*
app/[locale]/dashboard    user panel (Buying / Selling toggle)
app/[locale]/moderator    moderator panel
app/[locale]/admin        admin panel
app/actions/auth.ts       register / login / logout server actions
auth.ts, auth.config.ts   Auth.js (credentials: phone or email + password; Google if keys set)
proxy.ts                  role guard + locale routing (Next 16 renamed middleware → proxy)
lib/roles.ts              which role can open which area
lib/session.ts            requireRole() / requireUser() for layouts and actions
lib/score.ts              Profile Score maths (server only)
lib/validators.ts         Zod schemas, BD phone normalisation
config/site.ts            brand, tier fallbacks
config/panels.ts          panel menus
messages/{en,bn}.json     all UI strings
prisma/schema.prisma      full data model for all phases
prisma/seed.ts            seed
```

\* placeholder until Phase 2.

## How roles are enforced

1. **`proxy.ts`** runs before every request. Guests are sent to `/login?callbackUrl=…`. A user without the right role gets a 403 page. `/api/admin/*` and `/api/moderator/*` return 401 or 403 JSON.
2. **Each panel layout and page** calls `requireRole()` again on the server.
3. **The JWT re-reads role and status from the database every 60 s**, so role changes and bans take effect quickly. A banned user's session ends.

## Notes

- **Cache Components is off.** Session-based role checks and next-intl both run per request.
- **Every page currently renders per request**, because the header reads the session. In Phase 4 the user menu moves to a client island so public pages can use ISR.
- **shadcn components are hand-written in shadcn style.** `ui.shadcn.com` was blocked in the build environment. `components.json` is set up, so `npx shadcn add <component>` works on a normal network.
