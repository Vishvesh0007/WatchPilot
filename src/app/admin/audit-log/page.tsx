"use client";

import { useState, useEffect, useCallback } from "react";
import { History, Shield, Filter, RefreshCw, Clock, User, CheckCircle } from "lucide-react";

interface AuditLogItem {
  id: string;
  actorId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  meta: Record<string, any> | null;
  createdAt: string;
}

export default function AdminAuditLogPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterAction, setFilterAction] = useState("");

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const url = filterAction
        ? `/api/v1/admin/audit-log?action=${encodeURIComponent(filterAction)}`
        : "/api/v1/admin/audit-log";
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      }
    } finally {
      setLoading(false);
    }
  }, [filterAction]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return (
    <div className="flex flex-col gap-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <History className="w-6 h-6 text-accent" />
            <span>Staff Action & Security Audit Log</span>
          </h1>
          <p className="text-xs text-muted">
            Immutable chronological record of catalog mutations, availability additions, and
            compliance actions.
          </p>
        </div>

        <button
          onClick={fetchLogs}
          disabled={loading}
          className="px-3 py-1.5 rounded-ctl border border-border bg-surface hover:bg-surface-2 text-xs text-muted hover:text-text flex items-center gap-1.5 self-start sm:self-auto transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-3">
        <Filter className="w-4 h-4 text-faint" />
        <select
          value={filterAction}
          onChange={(e) => setFilterAction(e.target.value)}
          className="px-3 py-2 rounded-ctl bg-surface border border-border text-xs text-text focus:outline-none focus:border-accent"
        >
          <option value="">All Audit Actions</option>
          <option value="MEDIA_UPDATE">MEDIA_UPDATE</option>
          <option value="MEDIA_MERGE">MEDIA_MERGE</option>
          <option value="AVAILABILITY_CREATE">AVAILABILITY_CREATE</option>
          <option value="AVAILABILITY_DELETE">AVAILABILITY_DELETE</option>
          <option value="AVAILABILITY_CSV_IMPORT">AVAILABILITY_CSV_IMPORT</option>
          <option value="AVAILABILITY_RECHECK">AVAILABILITY_RECHECK</option>
          <option value="BANNER_CREATE">BANNER_CREATE</option>
          <option value="HOMEPAGE_LAYOUT_UPDATE">HOMEPAGE_LAYOUT_UPDATE</option>
          <option value="REPORT_RESOLVED">REPORT_RESOLVED</option>
          <option value="SETTING_UPDATE">SETTING_UPDATE</option>
          <option value="PROVIDER_DOMAIN_ADD">PROVIDER_DOMAIN_ADD</option>
          <option value="ASSET_UPLOAD">ASSET_UPLOAD</option>
        </select>
      </div>

      {/* Logs Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-faint font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Staff Actor</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Target Resource</th>
                <th className="py-2.5 px-4">Event Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-muted">
                    Loading audit trail...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-muted">
                    No audit records found matching criteria.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const dateStr = new Date(log.createdAt).toLocaleString();

                  return (
                    <tr key={log.id} className="hover:bg-surface-2/40 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-faint whitespace-nowrap">
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-3 h-3 text-faint" />
                          <span>{dateStr}</span>
                        </span>
                      </td>

                      <td className="py-2.5 px-4">
                        <span className="flex items-center gap-1.5 text-text font-medium text-[11px]">
                          <User className="w-3 h-3 text-accent" />
                          <span>{log.actorId || "system"}</span>
                        </span>
                      </td>

                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-accent/10 text-accent border border-accent/20">
                          {log.action}
                        </span>
                      </td>

                      <td className="py-2.5 px-4">
                        <div className="text-[11px] text-text font-medium">
                          {log.targetType || "System"}
                        </div>
                        {log.targetId && (
                          <div className="text-[10px] text-faint font-mono truncate max-w-[150px]">
                            {log.targetId}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-4">
                        <pre className="text-[10px] font-mono bg-surface-2 px-2 py-1 rounded max-w-sm overflow-x-auto text-muted">
                          {log.meta ? JSON.stringify(log.meta) : "{}"}
                        </pre>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
