import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { PanelHeading } from "@/components/layout/panel-shell";
import { ListingWizard } from "@/components/listing/listing-wizard";
import { PostingGate } from "@/components/listing/posting-gate";
import { emptyValues, getWizardData, loadListingForForm, postingGate, toValues } from "@/lib/data/listing-form";

export async function generateMetadata() {
  const t = await getTranslations("listing");
  return { title: t("newTitle") };
}

export default async function NewListingPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const user = await requireUser("/dashboard/listings/new");
  const t = await getTranslations("listing");
  const { from } = await searchParams;
  const gate = await postingGate(user.id);

  if (gate.reason) {
    return (
      <>
        <PanelHeading title={t("newTitle")} />
        <PostingGate reason={gate.reason as "phone" | "limit" | "suspended"} max={gate.max} />
      </>
    );
  }

  const [data, source] = await Promise.all([getWizardData(), from ? loadListingForForm(from, user.id) : null]);
  const initial = source ? toValues(source, true) : emptyValues(gate.me);
  return (
    <>
      <PanelHeading title={source ? t("duplicateTitle") : t("newTitle")} subtitle={t("newSubtitle")} />
      <ListingWizard initial={initial} {...data} />
    </>
  );
}
