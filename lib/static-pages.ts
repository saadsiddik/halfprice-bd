/** Starting text for the static pages. Admins replace it in Admin → Marketing / CMS → Pages. */
export const DEFAULT_PAGES: Record<"about" | "help" | "terms" | "privacy" | "how", { en: string; bn: string }> = {
  about: {
    en: `HalfPrice BD is a marketplace for Bangladesh where every deal is at least 50% off the real price.

## Why we are different
- A real moderator checks every listing before it goes live.
- The seller shows proof of the original price: a shop link or a receipt.
- If the discount isn't real, the deal doesn't go live.

## Who sells here
Shops, brands and people with new or nearly-new items they want to sell fast. Sellers build a Profile Score by verifying their phone, email and ID, and by completing sales.

Questions? See [Help](/help) or [how discounts are verified](/how-discounts-are-verified).`,
    bn: `HalfPrice BD বাংলাদেশের একটি মার্কেটপ্লেস, যেখানে প্রতিটি ডিলে আসল দামের চেয়ে কমপক্ষে ৫০% ছাড়।

## আমরা কেন আলাদা
- লাইভ হওয়ার আগে একজন মডারেটর প্রতিটি লিস্টিং নিজে যাচাই করেন।
- বিক্রেতা আসল দামের প্রমাণ দেন: দোকানের লিংক বা রসিদ।
- ছাড় সত্যি না হলে ডিল লাইভ হয় না।

## কারা বিক্রি করেন
দোকান, ব্র্যান্ড এবং যাঁরা নতুন বা প্রায় নতুন জিনিস দ্রুত বিক্রি করতে চান। ফোন, ইমেইল ও আইডি যাচাই এবং বিক্রি সম্পন্ন করে বিক্রেতারা প্রোফাইল স্কোর বাড়ান।

প্রশ্ন আছে? [সাহায্য](/bn/help) বা [ছাড় কীভাবে যাচাই হয়](/bn/how-discounts-are-verified) দেখুন।`,
  },
  how: {
    en: `Every deal on HalfPrice BD is checked by a person before anyone can buy it.

## The steps
1. The seller enters the original price and the offer price. We work out the real discount.
2. The seller picks a discount tier (50%, 60%, 70% or 80%). The real discount must reach it.
3. The seller adds proof: a link to the same item in a shop, or a photo of the receipt.
4. A moderator compares the proof, photos and price. They approve, ask for changes, move it to the right tier, or reject it.
5. Only approved deals go live, with the checked tier sticker.

## After it goes live
Buyers can report a deal with a fake discount. A moderator looks at every report and can remove the deal or suspend the seller.`,
    bn: `HalfPrice BD-এর প্রতিটি ডিল কেউ কেনার আগে একজন মানুষ যাচাই করেন।

## ধাপগুলো
1. বিক্রেতা আসল দাম ও অফার দাম দেন। আমরা আসল ছাড় হিসাব করি।
2. বিক্রেতা একটি ছাড়ের স্তর বেছে নেন (৫০%, ৬০%, ৭০% বা ৮০%)। আসল ছাড় অবশ্যই সেই স্তরে পৌঁছাতে হবে।
3. বিক্রেতা প্রমাণ দেন: দোকানে একই পণ্যের লিংক, অথবা রসিদের ছবি।
4. একজন মডারেটর প্রমাণ, ছবি ও দাম মিলিয়ে দেখেন। তিনি অনুমোদন দেন, পরিবর্তন চান, সঠিক স্তরে সরান অথবা বাতিল করেন।
5. শুধু অনুমোদিত ডিলই যাচাইকৃত স্তরের স্টিকারসহ লাইভ হয়।

## লাইভ হওয়ার পর
ভুয়া ছাড় দেখলে ক্রেতারা রিপোর্ট করতে পারেন। মডারেটর প্রতিটি রিপোর্ট দেখেন এবং ডিল সরাতে বা বিক্রেতাকে সাসপেন্ড করতে পারেন।`,
  },
  help: {
    en: `## Buying
- **How do I pay?** Cash on delivery, online payment, or bKash/Nagad, depending on what the seller allows.
- **Where is my order?** Open [My orders](/dashboard/orders). You'll also get an SMS when it ships.
- **Something is wrong with my item.** Open the order and request a return within 3 days of delivery.

## Selling
- **How do I post?** Verify your phone, then use [Add listing](/dashboard/listings/new).
- **Why was my deal rejected?** The moderator's reason is shown on the listing. Fix it and send it again.
- **When do I get paid?** After the order is completed, request a payout from [Earnings](/dashboard/earnings).

## Safety
Never pay outside the site to a number sent in chat. Report anything suspicious with the Report button.`,
    bn: `## কেনাকাটা
- **কীভাবে টাকা দেব?** বিক্রেতা যা অনুমতি দেন: ক্যাশ অন ডেলিভারি, অনলাইন পেমেন্ট, বা bKash/Nagad।
- **আমার অর্ডার কোথায়?** [আমার অর্ডার](/bn/dashboard/orders) খুলুন। পাঠানো হলে SMS-ও পাবেন।
- **পণ্যে সমস্যা আছে।** অর্ডার খুলে ডেলিভারির ৩ দিনের মধ্যে রিটার্ন চান।

## বিক্রি
- **কীভাবে পোস্ট করব?** ফোন যাচাই করে [লিস্টিং যোগ করুন](/bn/dashboard/listings/new)।
- **ডিল কেন বাতিল হলো?** মডারেটরের কারণ লিস্টিংয়ে দেখানো থাকে। ঠিক করে আবার পাঠান।
- **টাকা কবে পাব?** অর্ডার সম্পন্ন হলে [আয়](/bn/dashboard/earnings) থেকে পেআউট চান।

## নিরাপত্তা
চ্যাটে পাঠানো কোনো নম্বরে সাইটের বাইরে টাকা দেবেন না। সন্দেহজনক কিছু দেখলে রিপোর্ট বাটন ব্যবহার করুন।`,
  },
  terms: {
    en: `By using HalfPrice BD you agree to these terms.

## Listings
- Every listing must be at least 50% below the real original price, with honest proof.
- Fake discounts, counterfeit goods, and illegal or dangerous items are not allowed.
- Moderators may change a listing's tier, ask for changes, reject or remove it.

## Orders and payments
- The contract of sale is between the buyer and the seller.
- Online payments are held until the order is completed, then paid out to the seller minus any commission.
- Returns can be requested within 3 days of delivery.

## Accounts
We may warn, suspend or ban accounts that break these rules or harm other users.`,
    bn: `HalfPrice BD ব্যবহার করে আপনি এই শর্তগুলোতে সম্মত হচ্ছেন।

## লিস্টিং
- প্রতিটি লিস্টিং আসল দামের চেয়ে কমপক্ষে ৫০% কম হতে হবে, সৎ প্রমাণসহ।
- ভুয়া ছাড়, নকল পণ্য এবং অবৈধ বা বিপজ্জনক পণ্য নিষিদ্ধ।
- মডারেটর লিস্টিংয়ের স্তর বদলাতে, পরিবর্তন চাইতে, বাতিল বা সরাতে পারেন।

## অর্ডার ও পেমেন্ট
- বিক্রয় চুক্তি ক্রেতা ও বিক্রেতার মধ্যে।
- অনলাইন পেমেন্ট অর্ডার সম্পন্ন হওয়া পর্যন্ত আটকে থাকে, তারপর কমিশন বাদে বিক্রেতাকে দেওয়া হয়।
- ডেলিভারির ৩ দিনের মধ্যে রিটার্ন চাওয়া যায়।

## অ্যাকাউন্ট
নিয়ম ভাঙলে বা অন্য ব্যবহারকারীর ক্ষতি করলে আমরা অ্যাকাউন্ট সতর্ক, সাসপেন্ড বা নিষিদ্ধ করতে পারি।`,
  },
  privacy: {
    en: `## What we collect
Your name, phone, email, delivery addresses, listings, orders and messages. If you upload an ID document, only you and our admins can see it.

## How we use it
To run your account, deliver orders, check deals, prevent fraud, and send the notifications you chose in Settings.

## What others see
Buyers see a seller's name, area, rating and Profile Score. Phone numbers are shared only between a buyer and seller with an order.

## Your choices
Change notification settings or delete your account any time in [Settings](/dashboard/settings). Deleting removes your personal data; order records are kept as the law requires.`,
    bn: `## আমরা কী সংগ্রহ করি
আপনার নাম, ফোন, ইমেইল, ডেলিভারি ঠিকানা, লিস্টিং, অর্ডার ও মেসেজ। আইডি ডকুমেন্ট আপলোড করলে শুধু আপনি ও আমাদের অ্যাডমিন দেখতে পান।

## আমরা কীভাবে ব্যবহার করি
আপনার অ্যাকাউন্ট চালাতে, অর্ডার পৌঁছাতে, ডিল যাচাই করতে, প্রতারণা ঠেকাতে এবং সেটিংসে আপনার বেছে নেওয়া নোটিফিকেশন পাঠাতে।

## অন্যরা কী দেখেন
ক্রেতারা বিক্রেতার নাম, এলাকা, রেটিং ও প্রোফাইল স্কোর দেখেন। ফোন নম্বর শুধু অর্ডার থাকা ক্রেতা-বিক্রেতার মধ্যে দেখানো হয়।

## আপনার পছন্দ
[সেটিংস](/bn/dashboard/settings)-এ যেকোনো সময় নোটিফিকেশন বদলাতে বা অ্যাকাউন্ট মুছতে পারেন। মুছলে আপনার ব্যক্তিগত তথ্য সরে যায়; আইন অনুযায়ী অর্ডারের রেকর্ড রাখা হয়।`,
  },
};
