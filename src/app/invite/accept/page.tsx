"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";

function AcceptInviteInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [checking, setChecking] = useState(true);
  const [inviteInfo, setInviteInfo] = useState<{ role: string; name?: string | null } | null>(null);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!token) {
        setError("Missing invitation token.");
        setChecking(false);
        return;
      }
      try {
        const res = await fetch(`/api/v1/auth/invite/accept?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (!res.ok) {
          if (active) setError(data.error?.message || "Invalid or expired invitation.");
        } else if (active) {
          setInviteInfo({ role: data.role, name: data.name });
          if (data.name) setDisplayName(data.name);
        }
      } catch {
        if (active) setError("Could not verify invitation token.");
      } finally {
        if (active) setChecking(false);
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/v1/auth/invite/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          email: email.trim(),
          password,
          ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message || "Failed to accept invitation.");
      } else {
        setSuccess(data.message);
      }
    } catch {
      setError("Network error while accepting invitation.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm rounded-dialog border border-border bg-surface p-6 sm:p-8 flex flex-col gap-5 shadow-xl">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-10 h-10 rounded-ctl bg-accent/15 text-accent flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-bold text-text">Accept Staff Invitation</h1>
          {inviteInfo && (
            <p className="text-xs text-muted">
              Invited role: <strong className="text-accent">{inviteInfo.role}</strong>
            </p>
          )}
        </div>

        {checking && <p className="text-xs text-muted text-center">Verifying invitation...</p>}

        {error && (
          <div className="p-3 rounded-ctl border border-danger/40 bg-danger/10 text-danger text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-3 rounded-ctl border border-success/40 bg-success/10 text-success text-xs flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{success}</span>
            </div>
            <Link href="/login" className="text-accent font-semibold hover:underline">
              Continue to Sign In
            </Link>
          </div>
        )}

        {!checking && inviteInfo && !success && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1">
              <label htmlFor="invite-accept-email" className="text-xs font-medium text-text">
                Invited Email Address
              </label>
              <input
                id="invite-accept-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your invited email"
                className="h-10 px-3 rounded-field bg-surface-2 border border-border text-sm text-text focus:outline-none focus:border-accent"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="invite-accept-name" className="text-xs font-medium text-text">
                Display Name (optional)
              </label>
              <input
                id="invite-accept-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-10 px-3 rounded-field bg-surface-2 border border-border text-sm text-text focus:outline-none focus:border-accent"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="invite-accept-pw" className="text-xs font-medium text-text">
                Create Password
              </label>
              <input
                id="invite-accept-pw"
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 10 chars (letters + numbers)"
                className="h-10 px-3 rounded-field bg-surface-2 border border-border text-sm text-text focus:outline-none focus:border-accent"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="invite-accept-pw2" className="text-xs font-medium text-text">
                Confirm Password
              </label>
              <input
                id="invite-accept-pw2"
                type="password"
                required
                minLength={10}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-10 px-3 rounded-field bg-surface-2 border border-border text-sm text-text focus:outline-none focus:border-accent"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50"
            >
              <span>{submitting ? "Activating..." : "Activate Staff Account"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-xs text-muted">Loading...</div>}>
      <AcceptInviteInner />
    </Suspense>
  );
}
