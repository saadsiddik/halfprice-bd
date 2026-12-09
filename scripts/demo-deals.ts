/**
 * DEV ONLY — fills the local database with demo sellers and live deals so the browse,
 * search and home pages have something to show. Safe to re-run: it replaces its own demo data.
 *   npx tsx scripts/demo-deals.ts          (add --clear to only remove the demo data)
 * Never run this on the live site.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { realDiscount, allowedTiers } from "../lib/discount";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
const DEMO_DOMAIN = "@demo.halfprice.local";

// `score` must match the steps the seller really has (the admin can recalculate everyone at any time):
// name, phone, email, location, first approved listing = 50%; + bio 10%; + Facebook 10%; + ID 10%.
const SELLERS = [
  { name: "Gadget Ghor", district: "Dhaka", division: "Dhaka", score: 80, bio: "Official gadgets, sealed boxes, warranty cards.", facebook: true, id: true },
  { name: "Chittagong Outlet", district: "Chattogram", division: "Chattogram", score: 80, bio: "Brand overstock and display units from Chattogram.", facebook: true, id: true },
  { name: "Rahim Traders", district: "Sylhet", division: "Sylhet", score: 60, bio: "Home and kitchen goods at clearance prices.", facebook: false, id: false },
  { name: "Nusrat's Closet", district: "Dhaka", division: "Dhaka", score: 50, bio: null, facebook: false, id: false },
];

// title, leaf category, brand, original price, offer price, condition, seller index, attributes (key → value), views
type Row = [string, string, string | null, number, number, string, number, Record<string, string>, number];
const DEALS: Row[] = [
  ["Samsung Galaxy A54 5G 8/256GB", "mobile-phones", "Samsung", 52000, 24990, "new", 0, { brand: "Samsung", model: "A54", ram: "8GB", storage: "256GB" }, 840],
  ["iPhone 13 128GB (official)", "mobile-phones", "Apple", 98000, 45000, "used", 0, { brand: "Apple", model: "iPhone 13", ram: "4GB", storage: "128GB" }, 1320],
  ["Xiaomi Redmi Note 12 6/128", "mobile-phones", "Xiaomi", 26000, 7500, "new", 1, { brand: "Xiaomi", model: "Note 12", ram: "6GB", storage: "128GB" }, 410],
  ["Realme C55 8/256GB sealed", "mobile-phones", "Realme", 24000, 11500, "new", 2, { brand: "Realme", model: "C55", ram: "8GB", storage: "256GB" }, 120],
  ["Samsung Galaxy Tab A8 LTE", "tablets", "Samsung", 34000, 13500, "refurbished", 0, { brand: "Samsung", model: "Tab A8", ram: "3GB", storage: "32GB" }, 260],
  ["Anker 20000mAh power bank", "mobile-accessories", "Anker", 5200, 990, "new", 1, { brand: "Anker" }, 530],
  ["Amazfit Bip 3 Pro smart watch", "smart-watches", "Amazfit", 9500, 3800, "new", 0, { brand: "Amazfit", model: "Bip 3 Pro" }, 300],
  ["Lenovo IdeaPad Slim 3 Ryzen 5", "laptops", "Lenovo", 78000, 38500, "new", 0, { brand: "Lenovo", model: "IdeaPad Slim 3" }, 690],
  ["HP Pavilion 15 i5 12th gen", "laptops", "HP", 92000, 36000, "refurbished", 1, { brand: "HP", model: "Pavilion 15" }, 380],
  ["Walton 43\" 4K Android TV", "tvs", "Walton", 52000, 15500, "new", 1, { brand: "Walton", model: "W43" }, 980],
  ["Sony WH-1000XM4 headphones", "audio", "Sony", 38000, 15900, "used", 0, { brand: "Sony", model: "WH-1000XM4" }, 760],
  ["Canon EOS 200D II + 18-55", "cameras", "Canon", 85000, 41000, "used", 2, { brand: "Canon", model: "200D II" }, 220],
  ["PlayStation 5 disc edition", "gaming-consoles", "Sony", 72000, 35500, "used", 0, { brand: "Sony", model: "PS5" }, 1500],
  ["Gree 1.5 ton inverter AC", "acs", "Gree", 82000, 16000, "new", 1, { brand: "Gree", model: "GS-18" }, 340],
  ["Singer frost-free fridge 280L", "fridges", "Singer", 68000, 30000, "new", 2, { brand: "Singer" }, 150],
  ["Yamaha FZS V3 2022", "motorbikes", "Yamaha", 290000, 140000, "used", 2, { brand: "Yamaha", model: "FZS V3", year: "2022", km_run: "8200" }, 640],
  ["Bajaj Pulsar N160 2023", "motorbikes", "Bajaj", 260000, 118000, "used", 1, { brand: "Bajaj", model: "N160", year: "2023", km_run: "3100" }, 450],
  ["Phoenix 26\" mountain bicycle", "bicycles", "Phoenix", 24000, 9500, "new", 3, { brand: "Phoenix", year: "2024" }, 90],
  ["Teak wood 3-seat sofa", "furniture", null, 85000, 34000, "new", 2, { material: "Teak wood", size: "3 seat" }, 510],
  ["Hatil study table with shelf", "furniture", "Hatil", 22000, 9900, "new", 1, { material: "Board", size: "4 ft" }, 200],
  ["Miyako 5-in-1 kitchen set", "kitchen", "Miyako", 9800, 3900, "new", 3, { material: "Steel" }, 170],
  ["Philips air fryer 4.1L", "home-appliances", "Philips", 18500, 7400, "new", 0, { material: "Plastic", size: "4.1L" }, 870],
  ["King-size cotton bed sheet set", "bedding", null, 6500, 1900, "new", 3, { material: "Cotton", size: "King" }, 140],
  ["Aarong cotton panjabi", "panjabi", "Aarong", 4800, 2200, "new", 3, { size: "L", colour: "White" }, 330],
  ["Formal shirt pack of 3", "shirts", null, 5400, 1050, "new", 1, { size: "M", colour: "Blue" }, 260],
  ["Bata leather formal shoes", "mens-shoes", "Bata", 7000, 3200, "new", 2, { size: "42", colour: "Black" }, 210],
  ["Casio Edifice chronograph", "mens-watches", "Casio", 18000, 7900, "new", 0, { colour: "Silver" }, 470],
  ["Jamdani saree (handwoven)", "saree", null, 22000, 9500, "new", 3, { colour: "Red" }, 390],
  ["Lawn three-piece (unstitched)", "three-piece", null, 4200, 1190, "new", 3, { colour: "Green" }, 280],
  ["Gold-plated jewellery set", "jewellery", null, 9000, 1700, "new", 3, { colour: "Gold" }, 160],
  ["LEGO Classic 900 pieces", "toys", "LEGO", 9500, 4200, "new", 1, { age_range: "3-6" }, 230],
  ["Baby stroller foldable", "baby-care", null, 14000, 3900, "used", 3, { age_range: "0-1" }, 110],
  ["CeraVe moisturising cream 454g", "skincare", "CeraVe", 4200, 1890, "new", 0, { expiry_date: "2027-10-01" }, 520],
  ["Maybelline makeup kit", "makeup", "Maybelline", 6500, 2900, "new", 3, { expiry_date: "2027-06-01" }, 180],
  ["Dior Sauvage EDT 100ml", "fragrance", "Dior", 19000, 9200, "new", 0, { expiry_date: "2028-01-01" }, 610],
  ["Adjustable dumbbell set 20kg", "fitness", null, 12000, 4800, "new", 2, {}, 140],
  ["Yamaha acoustic guitar F310", "musical-instruments", "Yamaha", 18000, 8500, "used", 1, {}, 190],
  ["Humayun Ahmed collection (10 books)", "books", null, 4500, 890, "used", 3, {}, 260],
  ["Royal Canin cat food 4kg", "pet-food", "Royal Canin", 7800, 3500, "new", 2, { expiry_date: "2027-08-01" }, 120],
  ["Sundarbans resort voucher (2 nights)", "travel", null, 24000, 9900, "new", 0, { valid_until: "2027-06-30" }, 450],
  ["Buffet for two — Gulshan restaurant", "restaurant-vouchers", null, 6000, 2700, "new", 1, { valid_until: "2027-03-31" }, 720],
  ["Office chair ergonomic mesh", "office-equipment", null, 16000, 4500, "new", 1, { quantity_unit: "piece" }, 210],
];

const PALETTES = [["#FFE8D6", "#FF7A45"], ["#E3F2FF", "#3B82F6"], ["#E9F9EE", "#22A06B"], ["#FFF4D1", "#E5A100"], ["#F3E8FF", "#8B5CF6"], ["#FFE4EC", "#E5487A"]];

async function demoImage(title: string, i: number, shot: number) {
  const [bg, fg] = PALETTES[(i + shot) % PALETTES.length];
  const words = title.split(" ").slice(0, 3).join(" ").replace(/[<&"]/g, "");
  const shapes = [
    `<rect x="300" y="240" width="400" height="480" rx="60" fill="${fg}" opacity=".92"/><rect x="340" y="290" width="320" height="360" rx="24" fill="#fff" opacity=".85"/>`,
    `<circle cx="500" cy="470" r="230" fill="${fg}" opacity=".9"/><circle cx="500" cy="470" r="120" fill="#fff" opacity=".8"/>`,
    `<path d="M260 680 L500 230 L740 680 Z" fill="${fg}" opacity=".9"/><circle cx="500" cy="540" r="80" fill="#fff" opacity=".8"/>`,
  ][shot % 3];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000">
    <rect width="1000" height="1000" fill="${bg}"/>
    <circle cx="850" cy="150" r="220" fill="${fg}" opacity=".12"/><circle cx="120" cy="900" r="260" fill="${fg}" opacity=".1"/>
    ${shapes}
    <text x="500" y="860" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="54" fill="#1f2937">${words}</text>
  </svg>`;
  const key = `listings/${randomBytes(12).toString("hex")}.webp`;
  const full = path.join(UPLOAD_DIR, key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, await sharp(Buffer.from(svg)).webp({ quality: 80 }).toBuffer());
  return key;
}

async function main() {
  await prisma.user.deleteMany({ where: { email: { endsWith: DEMO_DOMAIN } } }); // cascades to their listings
  if (process.argv.includes("--clear")) return console.log("demo data removed");

  const tiers = await prisma.discountTier.findMany({ where: { active: true } });
  const hash = await bcrypt.hash(randomBytes(16).toString("hex"), 10); // demo sellers can't log in
  const sellers = [];
  for (const [i, s] of SELLERS.entries()) {
    sellers.push(await prisma.user.create({
      data: {
        name: s.name, email: `seller${i + 1}${DEMO_DOMAIN}`, passwordHash: hash, phone: `+88017000000${i + 1}`,
        phoneVerifiedAt: new Date(), emailVerifiedAt: new Date(), division: s.division, district: s.district, area: "Demo area",
        profileScore: s.score, ratingAvg: 4 + (i % 2) * 0.6, ratingCount: 12 + i * 7, bio: s.bio,
        facebookStepDone: s.facebook, facebookUrl: s.facebook ? "https://facebook.com/halfprice.demo" : null, idVerifiedAt: s.id ? new Date() : null,
      },
    }));
  }
  const cats = new Map((await prisma.category.findMany({ include: { attributes: true } })).map((c) => [c.slug, c]));
  const parentAttrs = new Map((await prisma.categoryAttribute.findMany()).map((a) => [`${a.categoryId}:${a.key}`, a]));

  let n = 0;
  for (const [i, [title, catSlug, brand, original, offer, condition, sIdx, attrs, views]] of DEALS.entries()) {
    const cat = cats.get(catSlug);
    if (!cat) { console.warn("skip, no category", catSlug); continue; }
    const real = realDiscount(original, offer);
    const tier = allowedTiers(tiers, real).sort((a, b) => b.percent - a.percent)[0];
    if (!tier) { console.warn("skip, under 50%", title); continue; }
    const seller = sellers[sIdx];
    const approvedAt = new Date(Date.now() - (i * 5 + 1) * 3600_000);
    const attrRows = Object.entries(attrs).flatMap(([key, value]) => {
      const a = cat.attributes.find((x) => x.key === key) ?? (cat.parentId ? parentAttrs.get(`${cat.parentId}:${key}`) : undefined);
      return a ? [{ attributeId: a.id, value }] : [];
    });
    const images = [];
    for (let shot = 0; shot < 3; shot++) images.push({ url: await demoImage(title, i, shot), order: shot });
    await prisma.listing.create({
      data: {
        sellerId: seller.id, categoryId: cat.id, title, slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-demo${i}`,
        description: `${title}. Demo listing for local testing — ${condition === "new" ? "brand new, sealed box" : "well kept, fully working"}. Original price checked by our moderator.`,
        condition, brand, originalPrice: original, offerPrice: offer, realDiscount: real, claimedTierId: tier.id, approvedTierId: tier.id,
        verifiedOriginalPrice: original, stock: 1 + (i % 5), division: seller.division!, district: seller.district!, area: "Demo area",
        deliveryInsideDhaka: 80, deliveryOutsideDhaka: 150, allowCod: true, allowAdvance: i % 2 === 0, deliveryOptions: ["courier", "pickup"],
        status: "LIVE", submittedAt: approvedAt, approvedAt, views, createdAt: approvedAt,
        images: { create: images }, attributes: { create: attrRows },
      },
    });
    n++;
  }
  console.log(`created ${sellers.length} demo sellers and ${n} live deals`);
}

main().finally(() => prisma.$disconnect());
