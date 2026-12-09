import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PanelHeading } from "@/components/layout/panel-shell";
import { AddressCard, AddressEditor } from "@/components/orders/account-forms";

export async function generateMetadata() {
  return { title: (await getTranslations("panel"))("addresses") };
}

export default async function Addresses() {
  const user = await requireUser("/dashboard/addresses");
  const locale = await getLocale();
  const t = await getTranslations("addresses");
  const tp = await getTranslations("panel");
  const [list, me] = await Promise.all([
    prisma.address.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    prisma.user.findUnique({ where: { id: user.id }, select: { name: true, phone: true, division: true, district: true, area: true } }),
  ]);
  return (
    <div className="space-y-6">
      <PanelHeading title={tp("addresses")} subtitle={t("subtitle")} />
      <div className="grid gap-4 md:grid-cols-2">{list.map((a) => <AddressCard key={a.id} a={a} locale={locale} />)}</div>
      {list.length < 10 && (
        <section className="card space-y-4 p-5">
          <h2 className="font-display text-lg font-extrabold">{t("add")}</h2>
          <AddressEditor locale={locale} initial={{ label: list.length ? "" : "Home", name: me?.name ?? "", phone: me?.phone ?? "", division: me?.division ?? "", district: me?.district ?? "", area: me?.area ?? "", address: "" }} />
        </section>
      )}
    </div>
  );
}
