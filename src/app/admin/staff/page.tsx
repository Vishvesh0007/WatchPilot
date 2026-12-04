"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Users,
  Shield,
  UserPlus,
  Mail,
  Clock,
  CheckCircle2,
  AlertCircle,
  Ban,
  RotateCcw,
  Trash2,
  History,
} from "lucide-react";

interface StaffSummary {
  totalStaff: number;
  adminCount: number;
  editorCount: number;
  pendingInvitations: number;
  suspendedCount: number;
}

interface StaffMember {
  id: string;
  email: string;
  displayName: string | null;
  role: "OWNER" | "ADMIN" | "EDITOR" | "MODERATOR" | "USER";
  dbRole: string;
  status: "ACTIVE" | "SUSPENDED" | "REVOKED";
  isOwner: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

interface PendingInvite {
  id: string;
  email: string;
  name: string | null;
  role: "ADMIN" | "EDITOR";
  expiresAt: string;
  createdAt: string;
}

interface StaffAuditEntry {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string | null;
  createdAt: string;
}

export default function AdminStaffPage() {
  const [summary, setSummary] = useState<StaffSummary>({
    totalStaff: 0,
    adminCount: 0,
    editorCount: 0,
    pendingInvitations: 0,
    suspendedCount: 0,
  });
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [invitations, setInvitations] = useState<PendingInvite[]>([]);
  const [auditLogs, setAuditLogs] = useState<StaffAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<"EDITOR" | "ADMIN">("EDITOR");
  const [inviting, setInviting] = useState(false);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/staff", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Access restricted to primary owner.");
      }
      setSummary(data.summary);
      setStaff(data.staff || []);
      setInvitations(data.invitations || []);
      setAuditLogs(data.auditLogs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load staff");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch("/api/v1/admin/staff/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          ...(inviteName.trim() ? { name: inviteName.trim() } : {}),
          role: inviteRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to send invitation.");
      }
      setFeedback(data.message);
      setInviteEmail("");
      setInviteName("");
      await loadStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invitation failed");
    } finally {
      setInviting(false);
    }
  };

  const handleStaffAction = async (
    member: StaffMember,
    payload:
      | { action: "change_role"; role: "ADMIN" | "EDITOR" }
      | { action: "suspend" | "reactivate" | "revoke" }
  ) => {
    const confirmMsg =
      payload.action === "change_role"
        ? `Change ${member.email}'s role to ${payload.role}? Their active sessions will refresh.`
        : payload.action === "suspend"
          ? `Suspend ${member.email}? They will immediately lose admin & login access.`
          : payload.action === "revoke"
            ? `Permanently revoke staff access for ${member.email}?`
            : `Reactivate ${member.email}?`;

    if (!confirm(confirmMsg)) return;

    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/admin/staff/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Staff update failed.");
      }
      setFeedback(data.message);
      await loadStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed");
    }
  };

  const handleRevokeInvite = async (inv: PendingInvite) => {
    if (!confirm(`Revoke pending invitation for ${inv.email}?`)) return;
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/admin/staff/${inv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke_invite" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to revoke invitation.");
      }
      setFeedback(data.message);
      await loadStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke invitation");
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-6xl">
      {/* Header */}
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
          <Users className="w-6 h-6 text-accent" />
          <span>Staff &amp; Permissions</span>
        </h1>
        <p className="text-xs text-muted mt-1">
          Owner-controlled delegation. Invite administrators and editors, manage permissions, and audit staff activity.
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-card border border-success/40 bg-success/10 text-success text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-card border border-danger/40 bg-danger/10 text-danger text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: "Total Staff", value: summary.totalStaff },
          { label: "Administrators", value: summary.adminCount },
          { label: "Editors", value: summary.editorCount },
          { label: "Pending Invites", value: summary.pendingInvitations },
          { label: "Suspended", value: summary.suspendedCount },
        ].map((card) => (
          <div
            key={card.label}
            className="p-4 rounded-card border border-border bg-surface flex flex-col gap-1"
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {card.label}
            </span>
            <span className="font-display text-2xl font-bold text-text tabular-nums">
              {card.value}
            </span>
          </div>
        ))}
      </div>

      {/* Invite Staff Form */}
      <div className="p-5 rounded-card border border-border bg-surface flex flex-col gap-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-text">
          <UserPlus className="w-4 h-4 text-accent" />
          <span>Invite Staff Member</span>
        </div>
        <form onSubmit={handleInviteSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="flex flex-col gap-1">
            <label htmlFor="invite-email" className="text-[11px] font-semibold text-muted uppercase">
              Email Address
            </label>
            <input
              id="invite-email"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="staff@example.com"
              className="h-9 px-3 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="invite-name" className="text-[11px] font-semibold text-muted uppercase">
              Name (Optional)
            </label>
            <input
              id="invite-name"
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="e.g., Alex"
              className="h-9 px-3 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="invite-role" className="text-[11px] font-semibold text-muted uppercase">
              Assigned Role
            </label>
            <select
              id="invite-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as "ADMIN" | "EDITOR")}
              className="h-9 px-3 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            >
              <option value="EDITOR">EDITOR (Catalog &amp; Metadata)</option>
              <option value="ADMIN">ADMIN (Catalog &amp; Settings)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={inviting}
            className="h-9 px-4 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{inviting ? "Sending..." : "Send Invitation"}</span>
          </button>
        </form>
      </div>

      {/* Staff Table */}
      <div className="rounded-card border border-border bg-surface overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border bg-surface-2/60 text-muted text-[11px] font-semibold uppercase tracking-wider">
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Email</th>
              <th className="py-3 px-4">Assigned Role</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Date Added</th>
              <th className="py-3 px-4">Last Login</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-muted">
                  Loading staff records...
                </td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-muted">
                  No staff records found.
                </td>
              </tr>
            ) : (
              staff.map((m) => (
                <tr key={m.id} className="hover:bg-surface-2/30 transition-colors">
                  <td className="py-3 px-4 font-semibold text-text">
                    {m.displayName || m.email.split("@")[0]}
                  </td>
                  <td className="py-3 px-4 text-muted font-mono text-[11px]">{m.email}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-chip text-[10px] font-semibold ${
                        m.isOwner
                          ? "bg-accent/15 text-accent border border-accent/30"
                          : m.role === "ADMIN"
                            ? "bg-violet-500/15 text-violet-400 border border-violet-500/30"
                            : "bg-surface-2 text-text border border-border"
                      }`}
                    >
                      <Shield className="w-2.5 h-2.5" />
                      {m.role}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-chip text-[10px] font-semibold ${
                        m.status === "ACTIVE"
                          ? "bg-success/15 text-success"
                          : m.status === "SUSPENDED"
                            ? "bg-amber-500/15 text-amber-400"
                            : "bg-danger/15 text-danger"
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-muted tabular-nums">
                    {new Date(m.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 text-muted tabular-nums">
                    {m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleString() : "Never"}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {m.isOwner ? (
                      <span className="text-[11px] text-muted italic">Primary Owner</span>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        {m.status === "ACTIVE" && (m.role === "ADMIN" || m.role === "EDITOR") && (
                          <button
                            type="button"
                            onClick={() =>
                              handleStaffAction(m, {
                                action: "change_role",
                                role: m.role === "ADMIN" ? "EDITOR" : "ADMIN",
                              })
                            }
                            className="px-2 py-1 rounded border border-border hover:border-accent text-[11px] text-text"
                          >
                            Make {m.role === "ADMIN" ? "EDITOR" : "ADMIN"}
                          </button>
                        )}
                        {m.status === "ACTIVE" ? (
                          <button
                            type="button"
                            onClick={() => handleStaffAction(m, { action: "suspend" })}
                            className="px-2 py-1 rounded border border-border hover:border-amber-500 text-[11px] text-amber-400 inline-flex items-center gap-1"
                          >
                            <Ban className="w-3 h-3" />
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleStaffAction(m, { action: "reactivate" })}
                            className="px-2 py-1 rounded border border-border hover:border-success text-[11px] text-success inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reactivate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleStaffAction(m, { action: "revoke" })}
                          className="px-2 py-1 rounded border border-border hover:border-danger text-[11px] text-danger inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          Revoke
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

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <div className="p-4 rounded-card border border-border bg-surface flex flex-col gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-text">
            <Clock className="w-4 h-4 text-accent" />
            <span>Pending Staff Invitations ({invitations.length})</span>
          </div>
          <div className="divide-y divide-border/60 text-xs">
            {invitations.map((inv) => (
              <div key={inv.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex flex-col">
                  <span className="font-medium text-text">
                    {inv.email} {inv.name ? `(${inv.name})` : ""}
                  </span>
                  <span className="text-[11px] text-muted">
                    Role: {inv.role} · Expires: {new Date(inv.expiresAt).toLocaleString()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevokeInvite(inv)}
                  className="px-2.5 py-1 rounded border border-border hover:border-danger text-[11px] text-danger"
                >
                  Revoke Invite
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Staff Activity */}
      {auditLogs.length > 0 && (
        <div className="p-4 rounded-card border border-border bg-surface flex flex-col gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-text">
            <History className="w-4 h-4 text-accent" />
            <span>Recent Staff &amp; Security Activity</span>
          </div>
          <div className="divide-y divide-border/60 text-[11px]">
            {auditLogs.slice(0, 12).map((log) => (
              <div key={log.id} className="py-2 flex items-center justify-between gap-3">
                <span className="font-mono text-text">{log.action}</span>
                <span className="text-muted">
                  Actor: {log.actorId} · {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
