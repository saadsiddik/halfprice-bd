import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// Relative Location header: avoids building absolute URLs from the internal host behind cPanel's proxy.
const go = (path: string) => new Response(null, { status: 303, headers: { Location: path } });

/** Mark a notification read, then go to its link (same-site paths only). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const prefix = url.searchParams.get("locale") === "bn" ? "/bn" : "";
  const session = await auth();
  if (!session?.user) return go(`${prefix}/login`);
  const n = await prisma.notification.findFirst({ where: { id, userId: session.user.id } });
  if (!n) return go(`${prefix}/dashboard/notifications`);
  if (!n.readAt) await prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
  const link = n.link && n.link.startsWith("/") && !n.link.startsWith("//") ? n.link : "/dashboard/notifications";
  return go(`${prefix}${link}`);
}
