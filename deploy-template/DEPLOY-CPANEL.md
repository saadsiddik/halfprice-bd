# Deploy HalfPrice BD on cPanel (Node.js hosting)

This folder is **already built**. Don't run `npm install` or `npm run build` on the server.

## What you need
- cPanel with **Setup Node.js App**, offering **Node.js 20 or newer** (22 recommended).
- A **PostgreSQL** database. Check cPanel for **PostgreSQL Databases**.
  - If your cPanel has **no PostgreSQL**, create a free one at https://neon.tech and use its connection string as `DATABASE_URL`.

---

## Step 1: Create the database
1. cPanel → **PostgreSQL Databases**.
2. Create a database, e.g. `halfprice` (cPanel adds a prefix, e.g. `cpuser_halfprice`).
3. Create a user with a strong password and **add it to the database** (all privileges).
4. Write down the database name, user name and password.

Your `DATABASE_URL` will look like:
```
postgresql://cpuser_dbuser:YOURPASSWORD@localhost:5432/cpuser_halfprice?schema=public
```
If the password has symbols like `@ # / : ?`, replace them: `@`→`%40`, `#`→`%23`, `/`→`%2F`, `:`→`%3A`, `?`→`%3F`.

## Step 2: Create the tables and load the starter data
1. cPanel → **phpPgAdmin** → open your database → **SQL** tab.
2. Open `database/01-schema.sql` on your computer, copy **everything**, paste it, click **Execute**.
3. Do the same with `database/02-seed-data.sql`.
   This loads the 4 discount tiers, 14 categories + 62 subcategories, category fields, score rules and settings.

(With Neon instead: open Neon's **SQL Editor** and run both files the same way.)

## Step 3: Upload the files
1. cPanel → **File Manager**.
2. Make a folder **outside** `public_html`, e.g. `/home/cpuser/halfprice-bd`.
3. Upload `halfprice-bd-cpanel.zip` into it, right-click → **Extract**.
4. The folder should now contain `app.js`, `server.js`, `package.json`, `node_modules/`, `public/`, `.next/`, `database/`.
   `.next` is a hidden folder. Turn on File Manager → Settings → **Show Hidden Files** to see it.

## Step 4: Create the Node.js app
cPanel → **Setup Node.js App** → **Create Application**:

| Field | Value |
|---|---|
| Node.js version | 22.x (or the newest 20+ offered) |
| Application mode | Production |
| Application root | `halfprice-bd` (the folder from Step 3) |
| Application URL | your domain or subdomain, e.g. `halfprice.mdsiddik.com` |
| Application startup file | `app.js` |

Under **Environment variables**, add:

| Name | Value |
|---|---|
| `DATABASE_URL` | the connection string from Step 1 |
| `AUTH_SECRET` | a long random string (32+ characters), e.g. from https://generate-secret.vercel.app/32 |
| `AUTH_TRUST_HOST` | `true` |
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain` (no slash at the end). Used for links in emails, the sitemap, share images and payment callbacks |
| `NODE_ENV` | `production` |
| `UPLOAD_DIR` | a folder **outside** the app folder for uploaded photos, e.g. `/home/cpuser/halfprice-uploads` (create it in File Manager first) |
| `EMAIL_PROVIDER` | `smtp` to send real emails (see below), or `console` for test mode |
| `EMAIL_FROM` | `HalfPrice BD <no-reply@your-domain>` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` | from a mailbox you create in cPanel → **Email Accounts** (e.g. `no-reply@your-domain`). Usually host `mail.your-domain`, port `465`, secure `true` |
| `SMS_PROVIDER` | `console` (test mode: the code is shown on screen) until you have an SMS account, then `bulksmsbd` |
| `BULKSMSBD_API_KEY` / `BULKSMSBD_SENDER_ID` | from your BulkSMSBD account (only with `SMS_PROVIDER=bulksmsbd`) |

| `PAYMENT_PROVIDER` | `sslcommerz` for real online payments (bKash, Nagad, Rocket, cards), or leave empty to hide online payment. `mock` = fake test gateway, never on a live shop |
| `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` | from your SSLCommerz merchant panel (only with `PAYMENT_PROVIDER=sslcommerz`) |
| `SSLCOMMERZ_SANDBOX` | `true` while testing with SSLCommerz sandbox credentials, `false` for live payments |
| `MANUAL_PAYMENT_NUMBERS` | optional, e.g. `bKash 01XXXXXXXXX · Nagad 01XXXXXXXXX`. Shows the "Send money + TrxID" option. Empty = hidden |

> Payments: in the SSLCommerz merchant panel set the **IPN URL** to `https://your-domain/api/payments/ipn`. Every payment is double-checked with SSLCommerz's validation API before an order is marked paid, so a fake callback can't mark anything paid.

> Test mode warning: with `SMS_PROVIDER=console` anyone can verify any phone number, because the code is shown on screen. Switch to a real SMS gateway before launch.

Click **Create**, then **Restart**. **Don't click "Run NPM Install".**

## Step 5: Open the site and make yourself admin
1. Visit your domain. You should see the HalfPrice BD home page.
2. Click **Sign up** and register with your own email or phone.
3. In **phpPgAdmin → SQL**, run (with your email or phone):
   ```sql
   UPDATE "User" SET role = 'ADMIN' WHERE email = 'you@example.com';
   -- or: WHERE phone = '01XXXXXXXXX';
   ```
4. Wait 1 minute (or log out and back in). The **Admin** link appears in your account menu.

## Updating later
When a new phase is ready, upload the new zip over the old files, run any new `database/upgrade-*.sql` files it includes, then click **Restart** in Setup Node.js App.

### Upgrading from Phase 1 to Phase 2
1. phpPgAdmin → your database → **SQL**: paste and run `database/upgrade-phase2.sql` (only once). **Don't** run 01/02 again.
2. Create the uploads folder (e.g. `/home/cpuser/halfprice-uploads`) and add the new environment variables from Step 4 (`UPLOAD_DIR`, email and SMS).
3. Upload the new zip over the old files → **Extract** → overwrite all.
4. Setup Node.js App → **Restart**.

### Upgrading from Phase 2 to Phase 3
1. phpPgAdmin → your database → **SQL**: paste and run `database/upgrade-phase3.sql` (only once).
   Still on Phase 1? Run `upgrade-phase2.sql` first, then `upgrade-phase3.sql`.
2. Upload the new zip over the old files → **Extract** → overwrite all.
3. Setup Node.js App → **Restart**.

No new environment variables in Phase 3. Listing photos go into the same `UPLOAD_DIR` folder.
Deals that pass their end date are hidden automatically. No cron job needed.

### Upgrading from Phase 3 to Phase 4
1. phpPgAdmin → your database → **SQL**: paste and run `database/upgrade-phase4.sql` (only once; safe if run twice).
   On an older phase? Run the earlier upgrade files first, in order (phase2 → phase3 → phase4).
2. Upload the new zip over the old files → **Extract** → overwrite all.
3. Setup Node.js App → **Restart**.

No new environment variables in Phase 4. The search index makes the search box fast; without it search still works, just slower.

### Upgrading from Phase 4 to Phase 5
1. phpPgAdmin → your database → **SQL**: paste and run `database/upgrade-phase5.sql` (only once; safe if run twice).
   On an older phase? Run the earlier upgrade files first, in order (phase2 → phase3 → phase4 → phase5).
2. Setup Node.js App → add the payment variables from Step 4 (`PAYMENT_PROVIDER`, `SSLCOMMERZ_*`, `MANUAL_PAYMENT_NUMBERS`). Cash on delivery works without any of them.
3. Upload the new zip over the old files → **Extract** → overwrite all.
4. Setup Node.js App → **Restart**.

Auto-complete (3 days after delivery) and cancelling unpaid orders run automatically when people open order pages. No cron job needed.

### Upgrading from Phase 5 to Phase 6
1. phpPgAdmin → your database → **SQL**: paste and run `database/upgrade-phase6.sql` (only once; safe if run twice).
   On an older phase? Run the earlier upgrade files first, in order (phase2 → … → phase6).
2. Upload the new zip over the old files → **Extract** → overwrite all.
3. Setup Node.js App → **Restart**.

No new environment variables in Phase 6. New things to know:
- SMS, email and SSLCommerz keys can now be entered in **Admin → System settings → Integrations** instead of the environment variables. Saved keys win over the environment variables and are encrypted with `AUTH_SECRET`. **If you ever change `AUTH_SECRET`, enter the keys again.**
- If `PAYMENT_PROVIDER=mock` is still set from testing, **remove it** (Admin → System settings shows a warning while it is on).
- **Maintenance mode** (Admin → System settings) shows a "back soon" page to everyone except admins and moderators (they can still sign in).
- Resized photos are cached in `UPLOAD_DIR/.thumbs/`. You can delete that folder any time.
- Tell Google about the site: Google Search Console → add your domain → Sitemaps → `https://your-domain/sitemap.xml`.

## Launch checklist
Do these before you announce the site:
- [ ] `NEXT_PUBLIC_SITE_URL` is your real `https://` domain, and `https://your-domain/robots.txt` shows it.
- [ ] SSL is on (cPanel → **SSL/TLS Status** → AutoSSL), and `http://` redirects to `https://`.
- [ ] `AUTH_SECRET` is long and random, and kept somewhere safe.
- [ ] `SEED_DEMO=false`. No demo accounts or demo deals on the live database.
- [ ] Real SMS gateway (`bulksmsbd`) and real email (`smtp`) set, in env or Admin → Integrations. With `console`, anyone can verify any phone.
- [ ] `PAYMENT_PROVIDER` is `sslcommerz` (with `SSLCOMMERZ_SANDBOX=false`) or empty. **Never `mock`.** IPN URL set in the SSLCommerz panel.
- [ ] Admin → System settings: support phone, email and Facebook page filled in. Admin → CMS → Pages: read the Terms and Privacy text and adjust them for your business.
- [ ] Place one real order end to end (small amount), then refund it from Admin → Payments.
- [ ] Open the home page, a deal, search, checkout and your dashboard in both English and বাংলা on a phone.
- [ ] Back up the database (phpPgAdmin → Export) and the `UPLOAD_DIR` folder regularly (cPanel → Backup).
- [ ] Sitemap submitted in Google Search Console.

## Troubleshooting
- **"node_modules folder must not exist" / cPanel won't create the app:** some CloudLinux servers manage `node_modules` themselves. Tell Claude. A variant of the package for that setup is easy to make.
- **"Incomplete response" / 503:** open the app's log in Setup Node.js App (or `stderr.log` in the app folder) and send the last lines to Claude.
- **Database errors:** check `DATABASE_URL`. The user must be added to the database, and special characters in the password must be encoded (Step 1).
- **Unstyled pages:** the hidden `.next` folder wasn't extracted. Re-extract with hidden files shown.
