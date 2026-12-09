import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";

type Db = Pick<typeof prisma, "auditLog">;

/** Spec rule 9: every moderator/admin action is written to the audit log. Pass `tx` inside a transaction. */
export async function audit(
  actorId: string,
  action: string,
  entity: string,
  entityId: string,
  before?: Prisma.InputJsonValue | null,
  after?: Prisma.InputJsonValue | null,
  tx: Db = prisma,
) {
  await tx.auditLog.create({ data: { actorId, action, entity, entityId, before: before ?? undefined, after: after ?? undefined } });
}
