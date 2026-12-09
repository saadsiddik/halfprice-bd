/** Bangladesh: 8 divisions → 64 districts. English value is stored; Bangla is for display. Area is free text. */
export type District = { en: string; bn: string };
export type Division = { en: string; bn: string; districts: District[] };

const d = (pairs: [string, string][]): District[] => pairs.map(([en, bn]) => ({ en, bn }));

export const DIVISIONS: Division[] = [
  { en: "Barishal", bn: "বরিশাল", districts: d([["Barguna", "বরগুনা"], ["Barishal", "বরিশাল"], ["Bhola", "ভোলা"], ["Jhalokati", "ঝালকাঠি"], ["Patuakhali", "পটুয়াখালী"], ["Pirojpur", "পিরোজপুর"]]) },
  { en: "Chattogram", bn: "চট্টগ্রাম", districts: d([["Bandarban", "বান্দরবান"], ["Brahmanbaria", "ব্রাহ্মণবাড়িয়া"], ["Chandpur", "চাঁদপুর"], ["Chattogram", "চট্টগ্রাম"], ["Cox's Bazar", "কক্সবাজার"], ["Cumilla", "কুমিল্লা"], ["Feni", "ফেনী"], ["Khagrachhari", "খাগড়াছড়ি"], ["Lakshmipur", "লক্ষ্মীপুর"], ["Noakhali", "নোয়াখালী"], ["Rangamati", "রাঙ্গামাটি"]]) },
  { en: "Dhaka", bn: "ঢাকা", districts: d([["Dhaka", "ঢাকা"], ["Faridpur", "ফরিদপুর"], ["Gazipur", "গাজীপুর"], ["Gopalganj", "গোপালগঞ্জ"], ["Kishoreganj", "কিশোরগঞ্জ"], ["Madaripur", "মাদারীপুর"], ["Manikganj", "মানিকগঞ্জ"], ["Munshiganj", "মুন্সিগঞ্জ"], ["Narayanganj", "নারায়ণগঞ্জ"], ["Narsingdi", "নরসিংদী"], ["Rajbari", "রাজবাড়ী"], ["Shariatpur", "শরীয়তপুর"], ["Tangail", "টাঙ্গাইল"]]) },
  { en: "Khulna", bn: "খুলনা", districts: d([["Bagerhat", "বাগেরহাট"], ["Chuadanga", "চুয়াডাঙ্গা"], ["Jashore", "যশোর"], ["Jhenaidah", "ঝিনাইদহ"], ["Khulna", "খুলনা"], ["Kushtia", "কুষ্টিয়া"], ["Magura", "মাগুরা"], ["Meherpur", "মেহেরপুর"], ["Narail", "নড়াইল"], ["Satkhira", "সাতক্ষীরা"]]) },
  { en: "Mymensingh", bn: "ময়মনসিংহ", districts: d([["Jamalpur", "জামালপুর"], ["Mymensingh", "ময়মনসিংহ"], ["Netrokona", "নেত্রকোনা"], ["Sherpur", "শেরপুর"]]) },
  { en: "Rajshahi", bn: "রাজশাহী", districts: d([["Bogura", "বগুড়া"], ["Chapai Nawabganj", "চাঁপাইনবাবগঞ্জ"], ["Joypurhat", "জয়পুরহাট"], ["Naogaon", "নওগাঁ"], ["Natore", "নাটোর"], ["Pabna", "পাবনা"], ["Rajshahi", "রাজশাহী"], ["Sirajganj", "সিরাজগঞ্জ"]]) },
  { en: "Rangpur", bn: "রংপুর", districts: d([["Dinajpur", "দিনাজপুর"], ["Gaibandha", "গাইবান্ধা"], ["Kurigram", "কুড়িগ্রাম"], ["Lalmonirhat", "লালমনিরহাট"], ["Nilphamari", "নীলফামারী"], ["Panchagarh", "পঞ্চগড়"], ["Rangpur", "রংপুর"], ["Thakurgaon", "ঠাকুরগাঁও"]]) },
  { en: "Sylhet", bn: "সিলেট", districts: d([["Habiganj", "হবিগঞ্জ"], ["Moulvibazar", "মৌলভীবাজার"], ["Sunamganj", "সুনামগঞ্জ"], ["Sylhet", "সিলেট"]]) },
];

export function isValidLocation(division: string, district: string) {
  return !!DIVISIONS.find((v) => v.en === division)?.districts.some((x) => x.en === district);
}

export function locationLabel(division?: string | null, district?: string | null, area?: string | null, locale = "en") {
  const div = DIVISIONS.find((v) => v.en === division);
  const dis = div?.districts.find((x) => x.en === district);
  const parts = [area, locale === "bn" ? dis?.bn ?? district : district, locale === "bn" ? div?.bn ?? division : division];
  return parts.filter(Boolean).join(", ");
}
