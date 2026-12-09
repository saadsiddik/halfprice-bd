import "server-only";
import { prisma } from "@/lib/prisma";

export type FacebookMode = "connect" | "follow_click" | "off";

const DEFAULTS = {
  facebook_step_mode: "connect" as FacebookMode,
  facebook_page_url: "",
  require_phone_verified_to_post: true,
  maintenance_mode: false,
  commission_default_percent: 0,
};
export type Settings = typeof DEFAULTS;

export async function getSetting<K extends keyof Settings>(key: K): Promise<Settings[K]> {
  const row = await prisma.setting.findUnique({ where: { key } });
  return (row?.value as Settings[K] | undefined) ?? DEFAULTS[key];
}
