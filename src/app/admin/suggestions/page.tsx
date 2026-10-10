"use client";

import { useState, useEffect } from "react";
import {
  Inbox,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  AlertCircle,
  X,
} from "lucide-react";

interface SuggestionItem {
  id: string;
  title: string;
  year?: number;
  type: string;
  reason?: string;
  submitterEmail?: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason?: string;
  createdAt: string;
}

export default function AdminSuggestionsInboxPage() {
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectModalId, setRejectModalId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("DUPLICATE");
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/suggestions");
      if (res.ok) {
        const data = await res.json();
        setSuggestions(data.suggestions || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApprove = async (id: string) => {
    try {
      const res = await fetch("/api/v1/admin/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "approve" }),
      });
      const data = await res.json();
      if (res.ok) {
        setActionFeedback(data.message);
        loadData();
        setTimeout(() => setActionFeedback(null), 3000);
      }
    } catch {
      //
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalId) return;

    try {
      const res = await fetch("/api/v1/admin/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rejectModalId, action: "reject", rejectionReason: rejectReason }),
      });
      const data = await res.json();
      if (res.ok) {
        setActionFeedback(data.message);
        setRejectModalId(null);
        loadData();
        setTimeout(() => setActionFeedback(null), 3000);
      }
    } catch {
      //
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
          <Inbox className="w-6 h-6 text-accent" />
          <span>User Suggestions Inbox</span>
        </h1>
        <p className="text-xs text-muted">
          Review community-submitted title proposals. Approving queues a metadata import job; rejecting notifies staff.
        </p>
      </div>

      {actionFeedback && (
        <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {/* Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-faint font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Proposed Title</th>
                <th className="py-3 px-4">Type & Year</th>
                <th className="py-3 px-4">User Impression / Note</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted">Loading suggestions...</td>
                </tr>
              ) : suggestions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted">No pending proposals in inbox.</td>
                </tr>
              ) : (
                suggestions.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-text">{s.title}</div>
                      <div className="text-[10px] text-faint">{s.submitterEmail || "Anonymous"}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-surface-2 text-muted border border-border">
                        {s.type} {s.year ? `(${s.year})` : ""}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs text-muted text-[11px]">
                      {s.reason || "—"}
                    </td>
                    <td className="py-3 px-4">
                      {s.status === "APPROVED" ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Approved
                        </span>
                      ) : s.status === "REJECTED" ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                          Rejected ({s.rejectionReason || "Declined"})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          Pending Review
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {s.status === "PENDING" && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleApprove(s.id)}
                            className="px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-[11px] font-medium transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => setRejectModalId(s.id)}
                            className="px-2.5 py-1 rounded bg-red-500/10 text-red-400 hover:bg-red-500/20 text-[11px] font-medium transition-colors"
                          >
                            Reject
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

      {/* Reject Modal */}
      {rejectModalId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-surface border border-border rounded-card p-6 max-w-sm w-full shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-semibold text-sm text-text">Select Rejection Reason</h2>
              <button onClick={() => setRejectModalId(null)} className="text-muted hover:text-text">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRejectSubmit} className="flex flex-col gap-3">
              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  Reason Code
                </label>
                <select
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                >
                  <option value="DUPLICATE">Already in Catalog (Duplicate)</option>
                  <option value="NOT_LICENSED">No Verified Streaming Licenses Available</option>
                  <option value="OUT_OF_SCOPE">Out of Platform Scope</option>
                  <option value="PROHIBITED_METADATA">Violates Metadata Quality Standards</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border mt-2">
                <button
                  type="button"
                  onClick={() => setRejectModalId(null)}
                  className="px-3 py-1.5 rounded-ctl bg-surface-2 text-muted text-xs hover:text-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-ctl bg-red-500 text-white font-medium text-xs hover:bg-red-600"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
