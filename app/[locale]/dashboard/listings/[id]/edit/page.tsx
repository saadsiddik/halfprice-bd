import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { PanelHeading } from "@/components/layout/panel-shell";
import { ListingWizard } from "@/components/listing/listing-wizard";
import { getWizardData, loadListingForForm, toValues } from "@/lib/data/listing-form";

export async function generateMetadata() {
  const t = await getTranslations("listing");
  return { title: t("editTitle") };
}

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/listings/${id}/edit`);
  const t = await getTranslations("listing");
  const listing = await loadListingForForm(id, user.id);
  if (!listing || listing.status === "REMOVED") notFound();
  const data = await getWizardData();
  return (
    <>
      <PanelHeading title={t("editTitle")} subtitle={listing.title} />
      <ListingWizard initial={toValues(listing)} status={listing.status} moderatorNote={listing.moderatorNote} {...data} />
    </>
  );
}
