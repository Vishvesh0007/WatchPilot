"use client";

import { useState, useEffect } from "react";
import {
  Flag,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserX,
  ShieldAlert,
  MessageSquare,
  X,
} from "lucide-react";

interface ReportItem {
  id: string;
  targetType: string;
  targetId: string;
  targetTitle?: string;
  reason: string;
  status: "OPEN" | "RESOLVED" | "DISMISSED";
  createdAt: string;
  reporter?: { email?: string };
}

export default function AdminModerationPage() {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // User discipline modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [targetUserId, setTargetUserId] = useState("");
  const [userAction, setUserAction] = useState<"warn" | "suspend">("warn");
  const [actionReason, setActionReason] = useState("External link posting violation");

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/reports");
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleResolve = async (id: string, status: "RESOLVED" | "DISMISSED") => {
    try {
      const res = await fetch("/api/v1/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        setActionFeedback(`Report marked as ${status}.`);
        loadReports();
        setTimeout(() => setActionFeedback(null), 3000);
      }
    } catch {
      //
    }
  };

  const handleUserActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUserId) return;

    try {
      const res = await fetch(`/api/v1/admin/users/${targetUserId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: userAction, reason: actionReason }),
      });
      const data = await res.json();
      if (res.ok) {
        setActionFeedback(data.message || `User action '${userAction}' applied.`);
        setUserModalOpen(false);
        setTargetUserId("");
        setTimeout(() => setActionFeedback(null), 3000);
      }
    } catch {
      //
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <Flag className="w-6 h-6 text-accent" />
            <span>Community Moderation Queue</span>
          </h1>
          <p className="text-xs text-muted mt-1">
            Investigate user reports, moderate flagged impressions, and enforce platform zero-abuse policies.
          </p>
        </div>
        <button
          onClick={() => setUserModalOpen(true)}
          className="px-3.5 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text hover:bg-surface font-medium flex items-center gap-2 self-start sm:self-auto"
        >
          <UserX className="w-4 h-4 text-amber-400" />
          <span>User Discipline Action</span>
        </button>
      </div>

      {actionFeedback && (
        <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {/* Reports Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-faint font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Report Target</th>
                <th className="py-3 px-4">Reason / Complaint</th>
                <th className="py-3 px-4">Reporter</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted">Loading moderation reports...</td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted">No open reports in queue.</td>
                </tr>
              ) : (
                reports.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-text">{r.targetTitle || r.targetId}</div>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-surface-2 text-muted border border-border">
                        {r.targetType}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-sm text-muted text-[11px]">
                      {r.reason}
                    </td>
                    <td className="py-3 px-4 text-faint text-[11px]">
                      {r.reporter?.email || "Anonymous"}
                    </td>
                    <td className="py-3 px-4">
                      {r.status === "OPEN" ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          Open
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-2 text-faint border border-border">
                          {r.status}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {r.status === "OPEN" && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleResolve(r.id, "RESOLVED")}
                            className="px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-[11px] font-medium transition-colors"
                          >
                            Resolve
                          </button>
                          <button
                            onClick={() => handleResolve(r.id, "DISMISSED")}
                            className="px-2.5 py-1 rounded bg-surface-2 text-muted hover:text-text text-[11px] font-medium transition-colors"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Discipline Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-surface border border-border rounded-card p-6 max-w-sm w-full shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-semibold text-sm text-text flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-accent" />
                <span>Issue User Warning / Suspension</span>
              </h2>
              <button onClick={() => setUserModalOpen(false)} className="text-muted hover:text-text">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUserActionSubmit} className="flex flex-col gap-3">
              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  User ID / Email Identifier
                </label>
                <input
                  type="text"
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  placeholder="e.g. mock-user-id"
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  Discipline Action
                </label>
                <select
                  value={userAction}
                  onChange={(e) => setUserAction(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                >
                  <option value="warn">Formal Warning</option>
                  <option value="suspend">Temporary Suspension (30 Days)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  Reason for Action
                </label>
                <input
                  type="text"
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border mt-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-3 py-1.5 rounded-ctl bg-surface-2 text-muted text-xs hover:text-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-ctl bg-accent text-accent-contrast font-medium text-xs hover:opacity-90"
                >
                  Confirm Action
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
