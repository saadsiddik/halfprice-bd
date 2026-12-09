<!-- Extracted from HalfPrice_BD___Full_Build_Spec_for_Claude_Code.pdf (19 pages). The PDF is the source of truth for tables/diagram layout. -->

HalfPrice BD — Full Build Spec for Claude 
Code
Dec 9, 2026  ·  Siddik
Overview and core rules
Build a Bikroy-style marketplace for Bangladesh where every product sells at 50% off or
more, every account can both buy and sell, and a moderator verifies each discount before
the listing goes live.
How to use this spec with Claude Code: save this whole document as SPEC.md  in an
empty project folder, then tell Claude Code: "Read SPEC.md fully. Build Phase 1 only, run it,
then stop and show me." Continue phase by phase (see Build phases). "HalfPrice BD" is a
placeholder brand name; keep it in one config file so it can be changed.
Core rules (must never be broken):
1. Minimum discount is 50%. Discount tiers are 50%, 60%, 70%, 80% OFF. Tiers live in a
database table so admin can add one later (e.g. 90% Mega Deal).
2. Seller enters the original price (MRP) and the offer price. The system calculates the
real discount: discount = (original - offer) / original × 100 .
3. Seller picks a tier, but can only pick a tier equal to or lower than the calculated
discount. Below 50% → the form blocks submission.
4. Every new listing starts as Pending review. Nothing is public until a moderator
approves it.
5. A moderator can change the tier (e.g. seller claimed 80%, moderator sets 50%) and
can correct the "verified original price". The moderator's tier is what the public sees,
shown as a "Verified 50% OFF" badge.
6. One account = buyer and seller. No separate seller signup.
7. Buyers must log in to order. Checkout supports Cash on Delivery and Advance
payment.
8. Every seller has a Profile Score (0–100%) built from verification steps; higher score =
more trust and better ranking.
9. Every moderator/admin action is written to an audit log.
1 / 19

Tech stack and project structure
Use one full-stack Next.js app with PostgreSQL; it is fast to build, SEO-friendly for listing
pages, and handles the 3D front end well. Use the latest stable version of each tool.
Layer Choice Why
Framework Next.js (App Router) + TypeScript Server-rendered listing pages for
Google, API routes in the same
app
Styling Tailwind CSS + shadcn/ui (forms,
dialogs, tables)
Fast, consistent UI; panels built
quickly
3D Three.js via React Three Fiber +
@react-three/drei
Hero scene, discount orbs, 3D
score ring
Motion Framer Motion (Motion) + GSAP
ScrollTrigger + Lenis smooth scroll
Page transitions, scroll-driven 3D,
micro-interactions
Database PostgreSQL + Prisma ORM Relational data: users, listings,
orders, moderation
Auth Auth.js (NextAuth) — phone/email +
password, Google login
Sessions, roles
OTP / SMS Bangladeshi SMS gateway (e.g. SSL
Wireless, BulkSMSBD) behind an
SmsProvider  interface
Phone verification, order SMS
Email Resend or SMTP Email verification, order emails
Images Cloudflare R2 or Cloudinary,
compressed to WebP with sharp
Cheap storage, fast loading
Payments SSLCommerz (cards, bKash, Nagad,
Rocket) and/or bKash Checkout API,
behind a PaymentProvider  interface
Advance payment; your own
escrow gateway can be plugged in
later
Cache / rate
limit
Redis (Upstash) OTP limits, hot listings cache
Search Postgres full-text search first;
Meilisearch later if needed
Keyword + filter search
2 / 19

Folder structure:
/app
  /(public)        home, category, listing, seller profile, search
  /(auth)          login, register, verify-phone, verify-email
  /dashboard       user panel (buying + selling)
  /moderator       moderator panel
  /admin           admin panel
  /api             route handlers (payments webhooks, uploads, otp)
/components
  /3d              R3F scenes: HeroOrbs, ScoreRing, TierPortal
  /ui              shadcn components
  /listing /order /profile
/lib               auth, prisma, discount.ts, score.ts, payments/, sms/
/prisma            schema.prisma, seed.ts (categories, tiers, admin user)
/public/models     .glb 3D files (compressed with Draco)
/config/site.ts    brand name, colors, tiers fallback, social links
Put the discount maths in lib/discount.ts  and the score maths in lib/score.ts , and
always run them on the server; never trust numbers sent from the browser.
User roles and permissions
Four roles exist; a normal user is both buyer and seller, and staff roles are assigned only by
admin.
Layer Choice Why
Hosting Vercel + Neon/Supabase Postgres, or
a VPS with Docker
Easy deploy
Role Can do Cannot do
Guest Browse, search, filter by tier and
category, view listings and seller
profiles
Order, post a listing, chat, wishlist
3 / 19

Rules:
Enforce roles on the server (middleware + every API route), not only by hiding
buttons.
A moderator can never review their own listing.
Account states: active , suspended  (cannot post or order, listings hidden), banned
(cannot log in). Each change needs a reason and is logged.
Posting a listing requires a verified phone number (minimum trust gate). Admin can
change this gate in settings.
Profile Score system
Each user has a Profile Score from 0% to 100%, made of ten steps worth 10% each; it is
calculated on the server from real data, shown as a 3D ring, and used for trust badges and
search ranking.
Role Can do Cannot do
User (buyer +
seller)
Everything a guest can, plus: order,
wishlist, chat, review sellers, post
listings, manage own listings and
received orders, see own Profile
Score
See other users' private data,
approve own listings
Moderator Review queue: approve, reject,
request changes, change discount
tier, correct verified original price,
change category; handle reports;
warn or suspend users
(temporary)
Change site settings, payments,
roles, delete users permanently
Admin Everything: users, roles,
moderators, categories, tiers,
score rules, commission,
payments, payouts, banners,
settings, analytics, audit log
—
Step Points Counts as done when
Name added 10% Full name saved (min 3 characters)
4 / 19

Facebook "like our page" step — important: a website cannot check whether someone
liked a Facebook Page (Meta removed that API access), and Meta's rules forbid rewarding
people for liking a Page, so a scored "like" can get the Page restricted. Build this step as an
admin-selectable setting with three modes:
1. Connect Facebook (recommended): user adds their own Facebook profile or page
link (or logs in with Facebook). Real trust signal, no policy risk.
2. Follow click (honor system): button opens your Page in a new tab and marks the step
done on click. Cannot be verified; carries the Meta policy risk above.
3. Off: the 10% moves to another step (e.g. WhatsApp number verified).
Badges and effects:
Implementation rules:
Step Points Counts as done when
Profile picture 10% Photo uploaded and not the default avatar
Bio added 10% Bio of at least 30 characters
Phone verified 10% SMS OTP confirmed
Email verified 10% Email link clicked
Facebook step 10% See the note below
First listing approved 10% At least one listing approved by a moderator
Location added 10% Division + district + area saved
First completed sale 10% One order marked Completed
ID verified (optional) 10% NID/trade licence checked manually by admin
Score Badge Effect
0–49% New Seller Max 5 active listings
50–79% Trusted Seller Max 30 active listings, normal ranking
80–100% Verified Seller (gold) Unlimited listings, ranking boost, faster review
queue
5 / 19

Store points per step in a ScoreRule  table so admin can change points or switch
steps on/off; the total is always shown out of 100.
Recalculate the score on every relevant event (profile save, OTP verified, listing
approved, order completed) in lib/score.ts .
Dashboard shows a checklist: done steps ticked, missing steps as buttons that open
the exact form. When a step completes, animate "+10%" with a small confetti burst.
Listing flow, discount tiers and moderation
A seller posts in a 3-step wizard, the listing waits in the moderator queue, and the
moderator approves it with the seller's tier or a corrected lower tier.
Post-listing wizard (3 steps, progress bar on top):
1. Basics: title, category → subcategory, condition (New / Used / Refurbished), brand,
category-specific fields (e.g. Mobiles: model, RAM, storage).
2. Price and discount: original price (MRP), offer price, live-calculated discount %, tier
picker (four 3D tier cards; tiers above the real % are greyed out and locked), optional
proof of original price (receipt photo or product link), stock quantity, deal end date.
3. Photos and delivery: 3–10 photos (drag to reorder, first = cover), description, location
(division / district / area), delivery options (seller delivery, courier, pickup), delivery
charge inside / outside Dhaka, allowed payment methods (COD, advance, both).
Preview → Submit.
Tier logic ( lib/discount.ts ):
real = Math.floor((original - offer) / original * 100)
if (real < 50) reject("Minimum 50% discount required")
allowedTiers = tiers.filter(t => t.percent <= real)   // seller can pick only 
these
// moderator may set any tier <= real (based on verified original price)
Listing states: draft  → pending  → live  | changes_requested  | rejected . A live listing
can become paused  (by seller), sold_out  (stock 0), expired  (deal end date passed) or
removed  (by staff).
6 / 19

"Approve" covers both the seller's claimed tier and a moderator-lowered tier; any later
edit to price, title or photos sends a live listing back to Pending review.
Moderator review screen:
Left: photos, title, description. Right: seller's claimed tier, original and offer price,
calculated %, seller's Profile Score, seller history (approved / rejected count).
Quick-check buttons that open Google, Daraz and Bikroy searches for the product
title in a new tab, so the moderator can compare the real market price.
Actions: Approve as claimed · Approve with new tier (pick tier + optional corrected
original price + required reason) · Request changes (message) · Reject (reason from a
list + note).
Keyboard shortcuts (A approve, T change tier, R reject, N next) and a queue sorted
oldest first; Verified Sellers get priority.
After a tier change: the listing goes live with the moderator's tier, the seller gets an in-app
+ SMS/email notification ("Your listing is live as Verified 50% OFF — reason: …"), and the
seller may pause or withdraw it. If the seller edits price, title or photos after approval, the
listing returns to pending .
Every decision is stored in ModerationAction  (who, when, old tier, new tier, reason).
listing lifecycle · 1 review decision, 3 outcomes
7 / 19

Categories
Seed 14 main categories with subcategories like Bikroy.com; admin can add, rename,
reorder, hide and give each category its own extra fields and 3D icon.
Category Subcategories (seed) Extra fields
Mobiles Mobile phones, tablets, accessories,
smart watches
Brand, model, RAM, storage,
warranty
Electronics Laptops, desktops, TVs, cameras,
audio, gaming consoles, ACs, fridges
Brand, model, warranty
Vehicles Motorbikes, cars, bicycles, parts and
accessories
Brand, model, year, km run
Home and Living Furniture, kitchen, décor, bedding,
home appliances
Material, size
Men's Fashion Shirts, panjabi, pants, shoes, watches,
bags
Size, colour
Women's Fashion Saree, three-piece, kurti, shoes,
jewellery, bags
Size, colour
Kids and Baby Toys, clothing, baby care, school items Age range
Health and Beauty Skincare, makeup, fragrance, personal
care
Expiry date (required)
Sports and
Hobbies
Fitness, sports gear, musical
instruments, books
Condition notes
Food and Grocery Packaged food, beverages, household
supplies
Expiry date (required)
Pets and Animals Pet food, accessories, livestock —
Agriculture Seeds, tools, fertiliser, machinery —
Business and
Industry
Office equipment, machinery, raw
materials
Quantity unit
Services and
Vouchers
Courses, salon, travel, restaurant
vouchers
Valid until
8 / 19

Rules: categories are a tree ( parentId ) so sub-subcategories are possible; extra fields
are defined in CategoryAttribute  (text, number, select, date) and become filters on the
category page. Food, beauty and health items must show an expiry date, and moderators
reject expired stock.
Ordering, checkout and payments
A logged-in buyer orders straight from the listing page with name, phone and address,
then pays by Cash on Delivery or advance payment; the cart splits automatically into one
order per seller.
Checkout fields: full name, phone (pre-filled; OTP required on a buyer's first COD order to
stop fake orders), division → district → area dropdowns, full address, delivery note. Saved
addresses can be reused.
Payment options (seller decides which are allowed per listing):
Order statuses: placed  → confirmed  (by seller) → shipped  (tracking number optional)
→ delivered  → completed  (auto after 3 days with no complaint). Side paths: cancelled
(buyer before confirm, or seller with reason), return_requested  → returned  /
refunded .
Rules:
Stock decreases when an order is placed and returns if it is cancelled; stock 0 sets the
listing to sold_out .
Method How it works
Cash on Delivery Buyer pays the courier or seller on delivery.
Optional setting: delivery charge paid in advance
to reduce fake orders
Advance (online) Full payment via SSLCommerz / bKash Checkout.
Money is held by the platform and paid to the seller
after the order is marked Delivered (escrow style),
minus commission
Advance (manual bKash/Nagad) Fallback before a gateway is approved: buyer
sends money to the shown merchant number and
types the TrxID; seller or admin confirms it
9 / 19

Order price and tier are copied into OrderItem  at purchase time, so later edits never
change old orders.
Buyer and seller get in-app + SMS/email updates on each status change.
After completed , the buyer can rate the seller (1–5 stars + text); the rating shows on
the seller profile.
Commission: admin sets a percentage per category (default 0% at launch); payout
requests are approved by admin.
Later: courier APIs (Steadfast, Pathao, RedX) to book delivery and track parcels from
the seller panel.
User, moderator and admin panels
Three panels share one dashboard layout (sidebar on desktop, bottom tabs on mobile)
and differ only in menu items and permissions.
User panel ( /dashboard )
A big Buying / Selling toggle at the top switches the whole menu.
Overview: 3D Profile Score ring + missing-steps checklist, quick stats (active listings,
pending orders, earnings, unread messages), big "Post a Deal" button.
Selling: My listings (tabs: Live, Pending, Changes requested, Rejected, Paused, Sold
out, Expired) with edit / pause / duplicate; Add listing wizard; Orders received
(confirm, ship, cancel); Earnings and payout requests; Reviews received; moderator
notes on each listing.
Buying: My orders with status timeline; Wishlist; Saved searches with alerts ("notify
me when a 70%+ iPhone deal is posted"); Saved addresses; Reviews I wrote.
Shared: Messages (buyer–seller chat per listing, images allowed, phone numbers
hidden until an order exists); Notifications; Profile and verification (name, photo, bio,
phone OTP, email, Facebook link, location, ID upload); Settings (password, language
Bangla/English, notification preferences, delete account).
Moderator panel ( /moderator )
Review queue with counters (pending, changes requested, over 24 hours old) and the
review screen described in the listing section.
Reports queue: listings and users reported by buyers (fake discount, wrong item,
fraud, abuse) with actions: dismiss, remove listing, warn, suspend 7/30 days.
10 / 19

Live listing search: find any listing, change its tier or remove it with a reason.
My activity: decisions made today / this week.
Admin panel ( /admin )
Dashboard: new users, listings pending, orders, GMV, revenue, top categories,
moderator workload — charts by day/week/month.
Users: search, view profile and score, change role, verify ID, suspend, ban, reset score
steps.
Moderators: add/remove, see each moderator's decisions and average review time.
Listings and orders: full tables with filters and CSV export; resolve disputes and
refunds.
Payments and payouts: transactions, held balances, approve payouts, refunds.
Catalog settings: categories and extra fields, discount tiers (percent, label, colour,
active), profile score rules (points, on/off, Facebook mode).
Marketing / CMS: homepage hero text, banners, featured deals, flash-sale timer,
"Deal of the day", static pages (About, Terms, Privacy, Help).
System settings: brand name, logo, contact info, Facebook page URL, SMS / email /
payment API keys (stored encrypted), commission, posting rules, maintenance mode.
Audit log: every staff action, filterable by user, action and date.
Database schema
The core Prisma models are below; Claude Code should complete them with indexes,
timestamps ( createdAt , updatedAt ) and relations on both sides.
enum Role { USER MODERATOR ADMIN }
enum AccountStatus { ACTIVE SUSPENDED BANNED }
enum ListingStatus { DRAFT PENDING CHANGES_REQUESTED REJECTED LIVE PAUSED 
SOLD_OUT EXPIRED REMOVED }
enum OrderStatus { PLACED CONFIRMED SHIPPED DELIVERED COMPLETED CANCELLED 
RETURN_REQUESTED RETURNED REFUNDED }
enum PaymentMethod { COD ONLINE MANUAL_MFS }
model User {
  id String @id @default(cuid())
  name String?
  email String? @unique
11 / 19

  emailVerifiedAt DateTime?
  phone String? @unique
  phoneVerifiedAt DateTime?
  passwordHash String?
  avatarUrl String?
  bio String?
  facebookUrl String?
  facebookStepDone Boolean @default(false)
  division String?  district String?  area String?
  idVerifiedAt DateTime?
  role Role @default(USER)
  status AccountStatus @default(ACTIVE)
  profileScore Int @default(0)
  ratingAvg Float @default(0)
  ratingCount Int @default(0)
}
model ScoreRule { key String @id  label String  points Int  active Boolean }
model DiscountTier { id Int @id  percent Int @unique  label String  color 
String  active Boolean }
model Category {
  id String @id  name String  nameBn String  slug String @unique
  parentId String?  icon3dUrl String?  order Int  active Boolean
  attributes CategoryAttribute[]
}
model CategoryAttribute { id String @id  categoryId String  name String  type 
String  options Json?  required Boolean }
model Listing {
  id String @id  sellerId String  categoryId String
  title String  slug String @unique  description String  condition String  
brand String?
  originalPrice Int  offerPrice Int  realDiscount Int
  claimedTierId Int  approvedTierId Int?  verifiedOriginalPrice Int?
  stock Int  dealEndsAt DateTime?
  division String  district String  area String
  deliveryInsideDhaka Int  deliveryOutsideDhaka Int
  allowCod Boolean  allowAdvance Boolean
  status ListingStatus @default(PENDING)
  views Int @default(0)
  images ListingImage[]  attributes ListingAttributeValue[]
}
12 / 19

model ListingImage { id String @id  listingId String  url String  order Int }
model ListingAttributeValue { listingId String  attributeId String  value 
String  @@id([listingId, attributeId]) }
model ModerationAction {
  id String @id  listingId String  moderatorId String  action String
  oldTierId Int?  newTierId Int?  reason String?  createdAt DateTime 
@default(now())
}
model Order {
  id String @id  code String @unique  buyerId String  sellerId String
  status OrderStatus  paymentMethod PaymentMethod  paymentStatus String
  name String  phone String  division String  district String  area String  
address String  note String?
  subtotal Int  deliveryCharge Int  total Int  commission Int
  items OrderItem[]  events OrderEvent[]
}
model OrderItem { id String @id  orderId String  listingId String  
titleSnapshot String  priceSnapshot Int  tierSnapshot Int  qty Int }
model OrderEvent { id String @id  orderId String  status OrderStatus  
byUserId String  note String?  createdAt DateTime @default(now()) }
model Payment { id String @id  orderId String  provider String  amount Int  
trxId String?  status String  raw Json? }
model Payout { id String @id  sellerId String  amount Int  status String  
method String  account String }
model Address { id String @id  userId String  label String  name String  
phone String  division String  district String  area String  address String }
model Review { id String @id  orderId String @unique  sellerId String  
buyerId String  rating Int  text String? }
model Report { id String @id  reporterId String  listingId String?  userId 
String?  reason String  note String?  status String }
model Wishlist { userId String  listingId String  @@id([userId, listingId]) }
model SavedSearch { id String @id  userId String  query Json  notify Boolean 
}
model Conversation { id String @id  listingId String  buyerId String  
sellerId String }
model Message { id String @id  conversationId String  senderId String  text 
String?  imageUrl String?  readAt DateTime? }
model Notification { id String @id  userId String  type String  title String  
body String  link String?  readAt DateTime? }
model OtpCode { id String @id  target String  codeHash String  purpose String  
13 / 19

expiresAt DateTime  attempts Int }
model Setting { key String @id  value Json }
model Banner { id String @id  title String  imageUrl String  link String  
order Int  active Boolean }
model AuditLog { id String @id  actorId String  action String  entity String  
entityId String  before Json?  after Json?  createdAt DateTime 
@default(now()) }
Store money as whole taka ( Int ). Seed: the 4 tiers, 14 categories with subcategories,
score rules, and one admin account from environment variables.
Design system: 3D motion and UX
The visual concept is "Gravity Drop": prices fall, so everything on the site moves with
weight, falling, bouncing and snapping into place. It must feel like a premium 3D product,
not a classified-ads template, while staying fast on mid-range Android phones.
Visual identity
Token Value
Background (dark, default) Midnight #0B0B14  with a slow animated noise-
gradient shader
Background (light mode) Warm white #F7F5F0
50% OFF tier colour Electric Lime #C6FF3D
60% OFF tier colour Cyber Cyan #2EF2FF
70% OFF tier colour Hot Magenta #FF2E93
80% OFF tier colour Solar Orange #FF7A1A
Display font (numbers, headings) Unbounded or Clash Display, heavy weights
Body font Inter (English) + Hind Siliguri (Bangla)
Surfaces Frosted glass cards (backdrop blur 16px, 1px light
border), 20px radius
Discount badges Thick 3D-extruded stickers in the tier colour
14 / 19

Each tier colour is used everywhere that tier appears (badge, filter, card glow, orb), so
users learn "pink = 70% off" without reading.
Signature 3D and motion moments
1. Hero — "Discount Orbs": a React Three Fiber scene with four floating glass spheres
(MeshTransmissionMaterial, refraction), each holding a giant "50%", "60%", "70%",
"80%". They follow the mouse (or phone tilt via gyroscope) with gentle parallax.
Clicking an orb zooms the camera into it and opens that tier's deals. On scroll, the orbs
fall with spring physics and land as the sticky tier-filter bar.
2. Price-drop animation: on every product card the original price is struck through by an
animated line, then the offer price "drops" from above and the digits roll down like a
slot counter.
3. 3D tilt product cards: cards tilt toward the cursor (max 10°), the product photo lifts
forward in depth (translateZ), and the tier sticker peels slightly at the corner. On
mobile, a subtle tilt on scroll instead.
4. Category world: each category has a low-poly 3D icon (.glb, under 150 KB, Draco
compressed) on a rotating pedestal; hovering spins and lights it.
5. Tier portal picker (post-listing wizard): the four tiers are 3D cards; locked tiers look
frosted and shake when tapped, with a tooltip "Your real discount is 62% — max tier
60%".
6. Profile Score ring: a 3D torus that fills with glowing liquid; each completed step adds
a +10% splash and confetti.
7. Add to cart / order: the product thumbnail flies in an arc into the cart icon, which
bounces.
8. Page transitions: shared-element transitions (the card image grows into the listing
page hero); content falls in with staggered springs.
9. Magnetic buttons and cursor: primary buttons pull slightly toward the cursor; a
custom soft cursor glows in the colour of the hovered tier (desktop only).
10. Flash-sale strip: a 3D rotating countdown cube for time-limited deals.
Performance and accessibility guardrails
Real-time 3D only in the hero, score ring and tier picker; everything else uses CSS 3D
transforms and Framer Motion.
Lazy-load all 3D after first paint; show a static poster image until ready. Targets: LCP
under 2.5 s on 4G, Lighthouse performance 85+ on mobile.
15 / 19

Detect weak devices (detect-gpu, navigator.deviceMemory ) and swap the WebGL
scene for a pre-rendered video/Lottie or a static image.
Respect prefers-reduced-motion : turn off parallax, flying items and rolling
numbers.
Text contrast at least 4.5:1 on glass surfaces; never put body text on top of moving 3D.
UX rules
Mobile first. Bottom nav on mobile: Home · Categories · Post Deal (raised centre
button) · Chat · Account.
Search bar always visible at the top with suggestions and recent searches; filters (tier,
price, category, location, condition) open in a bottom sheet on mobile, sidebar on
desktop.
Bangla / English toggle on every page; all UI strings in translation files ( next-intl ).
Prices shown as ৳  with Bangla or English digits based on language.
Skeleton loaders shaped like cards; optimistic UI for wishlist and chat.
Every empty state has an illustration and one clear action ("No deals here yet — Post
the first one").
Forms: inline validation, autosave drafts for the listing wizard, max 3 steps.
Pages to build
Route Purpose
/ Hero orbs, tier filter bar, flash sale,
categories, trending deals, top verified
sellers
/deals/[tier] All live deals for 50 / 60 / 70 / 80% OFF
/category/[slug] Category page with attribute filters
/search Search results with filters and sort (newest,
highest discount, lowest price)
/listing/[slug] Gallery (zoom, swipe), price-drop block,
verified tier badge, seller card with score,
Buy Now / Add to cart, chat, report, similar
deals
16 / 19

Security, performance and SEO
Treat every number and role as untrusted until the server checks it; fake orders and fake
discounts are the two biggest risks for this site.
Security
Passwords hashed with argon2 or bcrypt; sessions in secure, httpOnly cookies.
Role checks in middleware and in every server action / API route.
Validate all input with Zod on the server; recalculate discount, totals, delivery charge
and score server-side.
OTP: 6 digits, hashed, 5-minute expiry, max 5 attempts, max 3 sends per phone per
hour (Redis rate limit); same limits on login.
Payment webhooks: verify signature / validate with the gateway's API before marking
an order paid; make handlers idempotent.
Image uploads: type and size check (max 5 MB), strip EXIF location data, re-encode to
WebP.
Hide seller and buyer phone numbers until an order exists; chat runs inside the site.
Basic fraud flags: many COD cancellations from one phone, many listings rejected for
fake discount, new account posting high-value items → sent to moderator queue.
API keys in environment variables or encrypted settings, never in client code.
Performance
Route Purpose
/seller/[id] Seller profile: avatar, bio, score ring, badge,
rating, live listings
/cart , /checkout , /order/[code] Ordering flow and order tracking
/login , /register , /verify-phone ,
/verify-email
Auth
/dashboard/... , /moderator/... ,
/admin/...
Panels
/help , /about , /terms , /privacy , /how-
discounts-are-verified
Static pages (CMS-editable)
17 / 19

Server-render listing, category and home pages; cache hot pages with ISR /
revalidation.
next/image with responsive sizes; blur placeholders; CDN for images and .glb models.
Paginate with infinite scroll (cursor-based); database indexes on status ,
categoryId , approvedTierId , createdAt , district .
SEO
Clean URLs ( /listing/iphone-13-128gb-70-off-dhaka ), unique title and meta
description per listing.
Product structured data (JSON-LD with price, original price, availability) on listing
pages.
XML sitemap for categories and live listings; Open Graph images auto-generated per
listing (product photo + tier sticker) for Facebook sharing.
Bangla and English versions with hreflang .
Build phases and acceptance checklist
Build in six phases and test each before starting the next; tell Claude Code one phase at a
time.
1. Foundation: Next.js + TypeScript + Tailwind + shadcn setup, Prisma schema, seed
data, Auth.js (register/login with phone or email), roles and middleware, base layout
with bottom nav, design tokens and fonts, Bangla/English setup.
2. Profiles and score: profile edit, avatar upload, phone OTP and email verification,
lib/score.ts , score checklist, 3D score ring, seller public page, badges.
3. Listings and moderation: 3-step listing wizard, discount maths and locked tiers,
image upload, moderator queue and review screen, tier change with reason,
notifications, audit log.
4. Browsing and the 3D front end: home page with hero orbs, tier pages, category
pages with filters, search, listing detail page, 3D tilt cards, price-drop animation, page
transitions, weak-device fallbacks.
5. Ordering and payments: cart split per seller, checkout, COD with first-order OTP,
SSLCommerz/bKash integration and manual TrxID fallback, order statuses and
timeline, seller order management, reviews, chat.
18 / 19

6. Admin and launch: admin dashboard and all admin sections, reports queue, payouts,
CMS banners and flash sales, SEO (sitemap, JSON-LD, OG images), security
hardening, Lighthouse pass, deploy.
Acceptance checklist (all must pass before launch):
A listing with less than 50% discount cannot be submitted.
A seller with a real 62% discount can pick 50% or 60%, never 70% or 80%.
A new listing is invisible to the public until a moderator approves it.
A moderator can approve an 80% claim as 50%; the public badge shows 50%, the
seller is notified with the reason, and the audit log records it.
Editing price or photos on a live listing sends it back to Pending.
Profile Score rises by exactly 10% for each completed step and reaches 100% with all
steps done.
One account can post a listing and place an order on someone else's listing.
A guest who clicks Buy Now is sent to login and returned to the same listing
afterwards.
COD and online advance payment both create correct orders; a fake webhook does
not mark an order paid.
Moderator cannot open admin settings; normal user cannot open moderator or admin
pages (checked by direct URL too).
Home page works with 3D on desktop, falls back cleanly on a low-end Android phone,
and respects reduced motion.
Lighthouse mobile performance 85+ on home and listing pages.
Every page works in both Bangla and English.
19 / 19