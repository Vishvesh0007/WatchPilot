import { db } from "@/lib/db";
import { logger } from "@/lib/logger";

export interface AuditLogEntry {
  actorId?: string;
  action: string;
  targetType: string;
  targetId?: string;
  meta?: Record<string, any>;
}

export async function logAuditAction(entry: AuditLogEntry) {
  try {
    await db.auditLog.create({
      data: {
        actorId: entry.actorId ?? "system",
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        meta: entry.meta ?? {},
      },
    });
  } catch (err) {
    // If DB is offline, log via structured logger
    logger.info("AUDIT_LOG_ENTRY", {
      actorId: entry.actorId ?? "system",
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      meta: entry.meta,
    });
  }
}
