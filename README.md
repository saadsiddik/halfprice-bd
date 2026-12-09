# HalfPrice BD

A marketplace for Bangladesh where every deal is 50% off or more and a moderator verifies it before it goes live. The full spec is in [`SPEC.md`](./SPEC.md). The brand name is a placeholder kept in [`config/site.ts`](./config/site.ts).

**Status: all 6 phases done (Phase 6: admin, reports, payouts, CMS, SEO, security).** Ready to launch. See the launch checklist in [`deploy-template/DEPLOY-CPANEL.md`](./deploy-template/DEPLOY-CPANEL.md).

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
| `npx tsx scripts/demo-deals.ts` | **Local only.** Adds 4 demo sellers and 42 live demo deals so browse/search have content (`--clear` removes them). Never run on the live site. |

## Layout

```
app/[locale]/(public)     home, search, deals/[tier], category/[slug], listing/[slug], categories, seller/[id], static pages
app/[locale]/(auth)       login, register, verify-phone, verify-email
app/[locale]/dashboard    user panel (Buying / Selling toggle)
app/[locale]/moderator    moderator panel
app/[locale]/admin        admin panel
app/actions/auth.ts       register / login / logout server actions
app/actions/listing.ts    listing wizard save, uploads, pause / resume / delete
app/actions/deals.ts      load more (infinite scroll), wishlist toggle
app/actions/moderation.ts approve, approve with new tier, request changes, reject, remove
app/actions/profile.ts    profile edit, avatar, OTP, email verify, Facebook, ID doc, password
app/api/files/[...key]    serves uploads (ID documents: owner + admin only)
app/api/search/suggest    search box typeahead
app/api/listings/[id]/view view counter (feeds Trending)
app/api/og/listing/[slug] share image (1200×630) for each deal
app/api/admin/export/*    CSV exports (admin only, audited)
app/actions/admin.ts      user actions (role, suspend, ban, ID verify), payouts, refunds
app/actions/cms.ts        catalog, tiers, score rules, home/CMS, banners, pages, system + integrations
app/sitemap.ts, robots.ts sitemap with en/bn alternates; robots (both read the live domain per request)
lib/settings.ts           system settings (maintenance, contact…) cached in memory
lib/integrations.ts       SMS/email/payment keys saved from Admin, AES-encrypted with AUTH_SECRET
lib/rate-limit.ts         DB-backed rate limits (login, register, OTP, reports, chat)
lib/fraud.ts, reports.ts  fraud flags, report handling
lib/saved-searches.ts     saved-search alerts (run after approvals and sweeps; no cron)
components/deals/         deal card (tilt, price drop), grid, filters, gallery, search box
components/home/          3D tier orbs + CSS fallback
auth.ts, auth.config.ts   Auth.js (credentials: phone or email + password; Google if keys set)
proxy.ts                  role guard + locale routing (Next 16 renamed middleware → proxy)
lib/roles.ts              which role can open which area
lib/session.ts            requireRole() / requireUser() for layouts and actions
lib/score.ts              Profile Score maths + seller badge (server only)
lib/discount.ts           discount maths + tier lock (shared by client and server)
lib/listings.ts           listing statuses, slug, expiry sweep
lib/deal-query.ts         browse/search URL query (Zod)
lib/data/deals.ts         search engine: Postgres full-text, filters, sorts, keyset paging
lib/notify.ts             in-app + SMS + email notifications
lib/audit.ts              audit log writer (every staff action)
lib/otp.ts                hashed phone OTP + email tokens, rate limited
lib/storage.ts            image uploads → WebP, EXIF/GPS stripped (local disk, UPLOAD_DIR)
lib/sms, lib/email        providers: console (test mode) / BulkSMSBD / SMTP / Resend
lib/validators.ts         Zod schemas, BD phone normalisation
config/site.ts            brand, tier fallbacks
config/panels.ts          panel menus
messages/{en,bn}.json     all UI strings
prisma/schema.prisma      full data model for all phases
prisma/seed.ts            seed
```

## How roles are enforced

1. **`proxy.ts`** runs before every request. Guests are sent to `/login?callbackUrl=…`. A user without the right role gets a 403 page. `/api/admin/*` and `/api/moderator/*` return 401 or 403 JSON.
2. **Each panel layout and page** calls `requireRole()` again on the server.
3. **The JWT re-reads role and status from the database every 60 s**, so role changes and bans take effect quickly. A banned user's session ends.

## Notes

- **Design: "Paper & Ink"**, light only. Warm white background, coral brand colour, coloured icon tiles, pressable buttons, ticket-shaped discount tags. Tier names: 50 Half Price · 60 Super Saver · 70 Mega Deal · 80 Steal Deal.
- **Discount maths uses integers**: `floor((original - offer) * 100 / original)`. The spec's formula, `floor((original - offer) / original * 100)`, gets 117 price pairs under ৳3,000 wrong because of floating point (e.g. ৳100 → ৳42 gives 57% instead of 58%).
- **Listing rules**: the server re-checks everything. Below 50% is refused, a tier above the real discount is refused, photos must be uploaded by the same user (signed keys), and editing the title, prices, tier or photos of a live deal sends it back to review.
- **Moderators** never see or review their own listings. Every decision is stored in `ModerationAction` and `AuditLog`, and the seller gets an in-app notification plus SMS and email.
- **SMS and email run in test mode** (`console`) until a gateway is set in `.env`. In test mode the code or link is shown on screen.
- **The 3D score ring** loads only on devices with WebGL and 4 GB+ RAM that don't prefer reduced motion. Everyone else gets a flat SVG ring. A WebGL error also falls back to the SVG ring.

- **Cache Components is off.** Session-based role checks and next-intl both run per request.
- **Orders**: a cart is split into one order per seller under one `Checkout`. Stock is reserved with a guarded update when the order is placed, and given back on cancel or return. Status changes go through one table of allowed transitions (`lib/orders.ts`), guarded so a double click can't apply twice, and every change is an `OrderEvent` on the timeline.
- **Payments**: COD (first order on a phone needs an SMS code; 3 buyer cancellations in 30 days pause COD for that phone), online via SSLCommerz (covers bKash, Nagad, Rocket, cards), or manual "Send money + TrxID" checked by the seller or an admin. An online payment counts only after the gateway's validation API confirms the `val_id`, amount and currency; a `val_id` can be used once. `PAYMENT_PROVIDER=mock` gives a test gateway for local testing.
- **Lazy jobs**: no cron on cPanel, so order pages run a sweep at most once a minute: auto-complete 3 days after delivery, and cancel online checkouts unpaid after 30 minutes or manual ones without a TrxID after 24 hours.
- **Chat** polls every 4 s. Phone numbers (Latin or Bangla digits, with +880, spaces or dashes) are masked until the two people have an order together. Chat photos are private to the two people.
- **Search** uses PostgreSQL full-text search (`simple` config, prefix matching, GIN index) plus a title `ILIKE` fallback, so partial words and Bangla titles match. Paging uses keyset cursors, so infinite scroll never repeats or skips a deal when new deals are approved.
- **Recommended sort** puts Verified Sellers (score 80+) first, then search relevance, then the newest approval.
- **Deal cards** tilt toward the mouse (max 10°), the photo lifts and the tier sticker peels. The photo morphs into the listing page (React View Transitions). Touch screens and reduced motion get flat cards.
- **Home orbs** are WebGL only on capable devices (same check as the score ring, plus Data Saver and `?lite=1`). Everyone else gets matte CSS spheres that are plain links.
- **Every page still renders per request**, because the header reads the session. Moving the user menu to a client island (for ISR) is left for later; the pages are fast enough on cPanel at this size.
- **shadcn components are hand-written in shadcn style.** `ui.shadcn.com` was blocked in the build environment. `components.json` is set up, so `npx shadcn add <component>` works on a normal network.

### Phase 6 notes

- **Admin** has a dashboard (charts for 30 days), users (suspend / ban / role / ID verify, all audited and the person notified), moderators, listings and orders with CSV export, payouts and refunds, catalog (categories, attributes, tiers 50–95%, score rules), CMS (hero, featured, deal of the day, flash sale, banners, static pages in both languages) and system settings (maintenance mode, contact info, integration keys).
- **Integration keys** saved in Admin → System settings override `.env` and are encrypted with `AUTH_SECRET`. **Changing `AUTH_SECRET` makes saved keys unreadable** (and logs everyone out); re-enter them afterwards. Secret fields are never shown again or logged. `PAYMENT_PROVIDER=mock` is only accepted from `.env`, never from the admin form.
- **Security**: CSP and the usual headers (`next.config.ts`), DB-backed rate limits, maintenance mode in `proxy.ts` (staff can still sign in), CSV formula-injection guard, account deletion wipes personal data and files.
- **Images**: `/api/files/...?w=` serves resized copies, cached in `UPLOAD_DIR/.thumbs/`. Safe to delete; they're rebuilt on demand.
- **Fonts** are self-hosted (`public/fonts`, `public/og-fonts`, `app/fonts/taka-*.woff2` for the ৳ sign) so pages don't wait on Google Fonts.
- **Deal pages after a sale**: sold-out, expired and paused deals stay viewable (with a notice and no Buy button, not indexed by search engines), so links in old orders keep working. Deals that were never approved, or are back in review, stay hidden.
- **Language**: the language someone signs up in, and any switch they make in the header, is saved to their account. SMS, emails and notifications are sent in that language.
- **Lighthouse mobile performance** (median of 5): home EN 94, listing EN 92–95, home BN 87, listing BN 85. SEO and best practices 100.

