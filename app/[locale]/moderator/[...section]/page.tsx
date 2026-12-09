import { PanelPlaceholder } from "@/components/layout/panel-placeholder";

export default async function Section({ params }: { params: Promise<{ section: string[] }> }) {
  const { section } = await params;
  return <PanelPlaceholder href={`/moderator/${section.join("/")}`} />;
}
