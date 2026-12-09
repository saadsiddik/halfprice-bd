#!/usr/bin/env bash
# Build a ready-to-upload cPanel package: deploy/halfprice-bd-cpanel.zip
# Usage: npm run package:cpanel
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=deploy/halfprice-bd-cpanel
npm run build
rm -rf deploy && mkdir -p "$OUT/database"
cp -a .next/standalone/. "$OUT/"
rm -f "$OUT"/.env*                       # never ship secrets
cp -a .next/static "$OUT/.next/static"
cp -a public "$OUT/public"
cp deploy-template/{app.js,package.json,.env.example,DEPLOY-CPANEL.md} "$OUT/"
cp deploy-template/02-seed-data.sql "$OUT/database/02-seed-data.sql"
cat prisma/migrations/*/migration.sql > "$OUT/database/01-schema.sql"
(cd "$OUT" && zip -qr ../halfprice-bd-cpanel.zip .)
echo "Created deploy/halfprice-bd-cpanel.zip"
