import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { siteConfig } from "@/config/site";
import { SiteHeader } from "@/components/layout/site-header";
import { BottomNav } from "@/components/layout/bottom-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { getCurrentUser } from "@/lib/session";
import { unreadMessages } from "@/lib/chat";
import { getBrand } from "@/lib/brand";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/bricolage-grotesque";
import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const brand = await getBrand(locale);
  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: t("title"), template: `%s · ${brand}` },
    description: t("description"),
    openGraph: { siteName: brand, locale: locale === "bn" ? "bn_BD" : "en_US", type: "website" },
  };
}

export const viewport: Viewport = {
  themeColor: siteConfig.colors.paper,
  width: "device-width",
  initialScale: 1,
};

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const user = await getCurrentUser();
  const unread = user ? await unreadMessages(user.id) : 0;

  return (
    <html lang={locale}>
      {locale === "bn" && (
        <head>
          {/* Bangla pages: start the font downloads with the HTML instead of after the CSS */}
          <link rel="preload" href="/fonts/hind-bn-400.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
          <link rel="preload" href="/fonts/hind-bn-700.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        </head>
      )}
      <body className="min-h-dvh">
        <NextIntlClientProvider>
          <div className="relative z-10 flex min-h-dvh flex-col">
            <SiteHeader />
            <main className="flex-1 pb-28 md:pb-0">{children}</main>
            <SiteFooter />
          </div>
          <BottomNav unread={unread} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
