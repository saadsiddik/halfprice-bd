import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Role } from "../lib/generated/prisma/client";
import { siteConfig } from "../config/site";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

type Attr = { key: string; name: string; nameBn: string; type: "text" | "number" | "select" | "date"; required?: boolean; options?: string[] };

const A = {
  brand: { key: "brand", name: "Brand", nameBn: "ব্র্যান্ড", type: "text" },
  model: { key: "model", name: "Model", nameBn: "মডেল", type: "text" },
  ram: { key: "ram", name: "RAM", nameBn: "র‍্যাম", type: "select", options: ["2GB", "3GB", "4GB", "6GB", "8GB", "12GB", "16GB"] },
  storage: { key: "storage", name: "Storage", nameBn: "স্টোরেজ", type: "select", options: ["32GB", "64GB", "128GB", "256GB", "512GB", "1TB"] },
  warranty: { key: "warranty", name: "Warranty", nameBn: "ওয়ারেন্টি", type: "text" },
  year: { key: "year", name: "Year", nameBn: "বছর", type: "number" },
  kmRun: { key: "km_run", name: "Km run", nameBn: "কিমি চলেছে", type: "number" },
  material: { key: "material", name: "Material", nameBn: "উপাদান", type: "text" },
  size: { key: "size", name: "Size", nameBn: "সাইজ", type: "text" },
  colour: { key: "colour", name: "Colour", nameBn: "রং", type: "text" },
  ageRange: { key: "age_range", name: "Age range", nameBn: "বয়সসীমা", type: "select", options: ["0-1", "1-3", "3-6", "6-12", "12+"] },
  expiry: { key: "expiry_date", name: "Expiry date", nameBn: "মেয়াদ শেষের তারিখ", type: "date", required: true },
  conditionNotes: { key: "condition_notes", name: "Condition notes", nameBn: "অবস্থার বিবরণ", type: "text" },
  qtyUnit: { key: "quantity_unit", name: "Quantity unit", nameBn: "পরিমাণের একক", type: "select", options: ["piece", "kg", "ton", "litre", "box", "set"] },
  validUntil: { key: "valid_until", name: "Valid until", nameBn: "মেয়াদ পর্যন্ত", type: "date" },
} satisfies Record<string, Attr>;

const categories: {
  name: string; nameBn: string; slug: string; icon: string;
  subs: [string, string, string][]; attrs: Attr[];
}[] = [
  { name: "Mobiles", nameBn: "মোবাইল", slug: "mobiles", icon: "Smartphone",
    subs: [["Mobile phones", "মোবাইল ফোন", "mobile-phones"], ["Tablets", "ট্যাবলেট", "tablets"], ["Accessories", "এক্সেসরিজ", "mobile-accessories"], ["Smart watches", "স্মার্ট ওয়াচ", "smart-watches"]],
    attrs: [A.brand, A.model, A.ram, A.storage, A.warranty] },
  { name: "Electronics", nameBn: "ইলেকট্রনিক্স", slug: "electronics", icon: "Laptop",
    subs: [["Laptops", "ল্যাপটপ", "laptops"], ["Desktops", "ডেস্কটপ", "desktops"], ["TVs", "টিভি", "tvs"], ["Cameras", "ক্যামেরা", "cameras"], ["Audio", "অডিও", "audio"], ["Gaming consoles", "গেমিং কনসোল", "gaming-consoles"], ["ACs", "এসি", "acs"], ["Fridges", "ফ্রিজ", "fridges"]],
    attrs: [A.brand, A.model, A.warranty] },
  { name: "Vehicles", nameBn: "যানবাহন", slug: "vehicles", icon: "Bike",
    subs: [["Motorbikes", "মোটরবাইক", "motorbikes"], ["Cars", "গাড়ি", "cars"], ["Bicycles", "সাইকেল", "bicycles"], ["Parts and accessories", "যন্ত্রাংশ ও এক্সেসরিজ", "vehicle-parts"]],
    attrs: [A.brand, A.model, A.year, A.kmRun] },
  { name: "Home and Living", nameBn: "ঘর ও জীবনযাপন", slug: "home-living", icon: "Sofa",
    subs: [["Furniture", "আসবাবপত্র", "furniture"], ["Kitchen", "রান্নাঘর", "kitchen"], ["Décor", "সাজসজ্জা", "decor"], ["Bedding", "বিছানাপত্র", "bedding"], ["Home appliances", "গৃহস্থালি যন্ত্র", "home-appliances"]],
    attrs: [A.material, A.size] },
  { name: "Men's Fashion", nameBn: "ছেলেদের ফ্যাশন", slug: "mens-fashion", icon: "Shirt",
    subs: [["Shirts", "শার্ট", "shirts"], ["Panjabi", "পাঞ্জাবি", "panjabi"], ["Pants", "প্যান্ট", "pants"], ["Shoes", "জুতা", "mens-shoes"], ["Watches", "ঘড়ি", "mens-watches"], ["Bags", "ব্যাগ", "mens-bags"]],
    attrs: [A.size, A.colour] },
  { name: "Women's Fashion", nameBn: "মেয়েদের ফ্যাশন", slug: "womens-fashion", icon: "Gem",
    subs: [["Saree", "শাড়ি", "saree"], ["Three-piece", "থ্রি-পিস", "three-piece"], ["Kurti", "কুর্তি", "kurti"], ["Shoes", "জুতা", "womens-shoes"], ["Jewellery", "গহনা", "jewellery"], ["Bags", "ব্যাগ", "womens-bags"]],
    attrs: [A.size, A.colour] },
  { name: "Kids and Baby", nameBn: "শিশু ও বাচ্চা", slug: "kids-baby", icon: "Baby",
    subs: [["Toys", "খেলনা", "toys"], ["Clothing", "পোশাক", "kids-clothing"], ["Baby care", "শিশু যত্ন", "baby-care"], ["School items", "স্কুলের জিনিস", "school-items"]],
    attrs: [A.ageRange] },
  { name: "Health and Beauty", nameBn: "স্বাস্থ্য ও সৌন্দর্য", slug: "health-beauty", icon: "Sparkles",
    subs: [["Skincare", "স্কিনকেয়ার", "skincare"], ["Makeup", "মেকআপ", "makeup"], ["Fragrance", "সুগন্ধি", "fragrance"], ["Personal care", "ব্যক্তিগত যত্ন", "personal-care"]],
    attrs: [A.expiry] },
  { name: "Sports and Hobbies", nameBn: "খেলাধুলা ও শখ", slug: "sports-hobbies", icon: "Dumbbell",
    subs: [["Fitness", "ফিটনেস", "fitness"], ["Sports gear", "খেলার সরঞ্জাম", "sports-gear"], ["Musical instruments", "বাদ্যযন্ত্র", "musical-instruments"], ["Books", "বই", "books"]],
    attrs: [A.conditionNotes] },
  { name: "Food and Grocery", nameBn: "খাবার ও মুদি", slug: "food-grocery", icon: "ShoppingBasket",
    subs: [["Packaged food", "প্যাকেটজাত খাবার", "packaged-food"], ["Beverages", "পানীয়", "beverages"], ["Household supplies", "গৃহস্থালি সামগ্রী", "household-supplies"]],
    attrs: [A.expiry] },
  { name: "Pets and Animals", nameBn: "পোষা প্রাণী", slug: "pets-animals", icon: "PawPrint",
    subs: [["Pet food", "পোষা প্রাণীর খাবার", "pet-food"], ["Accessories", "এক্সেসরিজ", "pet-accessories"], ["Livestock", "গবাদি পশু", "livestock"]],
    attrs: [] },
  { name: "Agriculture", nameBn: "কৃষি", slug: "agriculture", icon: "Sprout",
    subs: [["Seeds", "বীজ", "seeds"], ["Tools", "যন্ত্রপাতি", "agri-tools"], ["Fertiliser", "সার", "fertiliser"], ["Machinery", "কৃষি যন্ত্র", "agri-machinery"]],
    attrs: [] },
  { name: "Business and Industry", nameBn: "ব্যবসা ও শিল্প", slug: "business-industry", icon: "Factory",
    subs: [["Office equipment", "অফিস সরঞ্জাম", "office-equipment"], ["Machinery", "যন্ত্রপাতি", "industrial-machinery"], ["Raw materials", "কাঁচামাল", "raw-materials"]],
    attrs: [A.qtyUnit] },
  { name: "Services and Vouchers", nameBn: "সেবা ও ভাউচার", slug: "services-vouchers", icon: "Ticket",
    subs: [["Courses", "কোর্স", "courses"], ["Salon", "সেলুন", "salon"], ["Travel", "ভ্রমণ", "travel"], ["Restaurant vouchers", "রেস্টুরেন্ট ভাউচার", "restaurant-vouchers"]],
    attrs: [A.validUntil] },
];

const scoreRules = [
  { key: "name", label: "Name added", labelBn: "নাম যোগ করা" },
  { key: "avatar", label: "Profile picture", labelBn: "প্রোফাইল ছবি" },
  { key: "bio", label: "Bio added", labelBn: "বায়ো যোগ করা" },
  { key: "phone_verified", label: "Phone verified", labelBn: "ফোন যাচাই" },
  { key: "email_verified", label: "Email verified", labelBn: "ইমেইল যাচাই" },
  { key: "facebook", label: "Facebook step", labelBn: "ফেসবুক ধাপ" },
  { key: "first_listing_approved", label: "First listing approved", labelBn: "প্রথম লিস্টিং অনুমোদিত" },
  { key: "location", label: "Location added", labelBn: "লোকেশন যোগ করা" },
  { key: "first_sale", label: "First completed sale", labelBn: "প্রথম সম্পন্ন বিক্রি" },
  { key: "id_verified", label: "ID verified (optional)", labelBn: "আইডি যাচাই (ঐচ্ছিক)" },
];

const defaultSettings: Record<string, unknown> = {
  facebook_step_mode: "connect", // connect | follow_click | off
  facebook_page_url: "",
  require_phone_verified_to_post: true,
  maintenance_mode: false,
  commission_default_percent: 0,
};

async function main() {
  // 1. Discount tiers
  for (const t of siteConfig.tiersFallback) {
    await prisma.discountTier.upsert({
      where: { percent: t.percent },
      update: { label: t.label, labelBn: t.labelBn, name: t.name, nameBn: t.nameBn, color: t.color },
      create: { ...t, active: true },
    });
  }

  // 2. Categories, subcategories, attributes
  for (const [i, c] of categories.entries()) {
    const parent = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, nameBn: c.nameBn, icon: c.icon, order: i },
      create: { name: c.name, nameBn: c.nameBn, slug: c.slug, icon: c.icon, order: i, active: true },
    });
    for (const [j, [name, nameBn, slug]] of c.subs.entries()) {
      await prisma.category.upsert({
        where: { slug },
        update: { name, nameBn, parentId: parent.id, order: j },
        create: { name, nameBn, slug, parentId: parent.id, order: j, active: true },
      });
    }
    for (const [k, a] of c.attrs.entries()) {
      const data = { name: a.name, nameBn: a.nameBn, type: a.type, required: a.required ?? false, options: a.options ?? undefined, order: k };
      await prisma.categoryAttribute.upsert({
        where: { categoryId_key: { categoryId: parent.id, key: a.key } },
        update: data,
        create: { ...data, key: a.key, categoryId: parent.id },
      });
    }
  }

  // 3. Score rules (10 × 10%)
  for (const [i, r] of scoreRules.entries()) {
    await prisma.scoreRule.upsert({
      where: { key: r.key },
      update: { label: r.label, labelBn: r.labelBn, order: i },
      create: { ...r, points: 10, active: true, order: i },
    });
  }

  // 4. Settings (do not overwrite admin changes)
  for (const [key, value] of Object.entries(defaultSettings)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value: value as never } });
  }

  // 5. Admin account from env
  const { ADMIN_EMAIL, ADMIN_PHONE, ADMIN_PASSWORD, ADMIN_NAME } = process.env;
  if (!ADMIN_PASSWORD || (!ADMIN_EMAIL && !ADMIN_PHONE)) {
    throw new Error("Set ADMIN_PASSWORD and ADMIN_EMAIL or ADMIN_PHONE in .env");
  }
  await upsertUser({ name: ADMIN_NAME ?? "Admin", email: ADMIN_EMAIL, phone: ADMIN_PHONE, password: ADMIN_PASSWORD, role: Role.ADMIN });

  // 6. Optional demo accounts for testing role checks
  if (process.env.SEED_DEMO === "true") {
    await upsertUser({ name: "Demo Moderator", email: "moderator@halfprice.local", phone: "01700000001", password: "Moderator@123", role: Role.MODERATOR });
    await upsertUser({ name: "Demo User", email: "user@halfprice.local", phone: "01700000002", password: "User@12345", role: Role.USER });
  }

  const counts = {
    tiers: await prisma.discountTier.count(),
    categories: await prisma.category.count({ where: { parentId: null } }),
    subcategories: await prisma.category.count({ where: { NOT: { parentId: null } } }),
    attributes: await prisma.categoryAttribute.count(),
    scoreRules: await prisma.scoreRule.count(),
    users: await prisma.user.count(),
  };
  console.log("Seed complete:", counts);
}

async function upsertUser(u: { name: string; email?: string; phone?: string; password: string; role: Role }) {
  const passwordHash = await bcrypt.hash(u.password, 12);
  const now = new Date();
  const where = u.email ? { email: u.email } : { phone: u.phone! };
  await prisma.user.upsert({
    where,
    update: { role: u.role, name: u.name },
    create: {
      name: u.name, email: u.email, phone: u.phone, passwordHash, role: u.role,
      emailVerifiedAt: u.email ? now : null, phoneVerifiedAt: u.phone ? now : null,
    },
  });
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
