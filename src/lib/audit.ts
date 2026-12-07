import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export async function logAudit(params: {
  actor: string;
  actorRole?: string;
  action: string;
  target?: string;
  details?: string;
  ipAddress?: string;
}) {
  try {
    await db.insert(auditLogs).values({
      actor: params.actor || "Sistem",
      actorRole: params.actorRole || "admin",
      action: params.action,
      target: params.target || "",
      details: params.details || "",
      ipAddress: params.ipAddress || "127.0.0.1",
    });
  } catch {
    // Audit logging should never block primary business operations
  }
}
