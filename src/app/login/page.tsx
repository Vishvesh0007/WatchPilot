"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Film, ArrowRight, Shield } from "lucide-react";
import { brand } from "@/config/brand";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("USER");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const target = role === "ADMIN" ? "/admin" : "/";
    try {
      const res = await signIn("credentials", {
        email,
        role,
        callbackUrl: target,
        redirect: false,
      });
      if (res?.ok || !res?.error) {
        window.location.href = target;
        return;
      }
    } catch {
      // Fallback redirect
    }
    window.location.href = target;
  };

  return (
    <div className="flex-1 flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm rounded-dialog border border-border bg-surface p-6 sm:p-8 flex flex-col gap-6 shadow-xl">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-10 h-10 rounded-ctl bg-accent flex items-center justify-center text-accent-ink shadow-sm">
            <Film className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-bold tracking-tight text-text">
            Sign in to {brand.name}
          </h1>
          <p className="text-xs text-muted">
            Enter your email to receive a magic link or access your watchlist.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-xs font-medium text-text">
              Email address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-10 px-3 rounded-field bg-surface-2 border border-border text-sm text-text placeholder:text-faint focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="role" className="text-xs font-medium text-muted flex items-center justify-between">
              <span>Role (Local Test Mode)</span>
              <Shield className="w-3 h-3 text-accent" />
            </label>
            <select
              id="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="h-10 px-3 rounded-field bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            >
              <option value="USER">USER (Regular Watcher)</option>
              <option value="MODERATOR">MODERATOR (Community / Reports)</option>
              <option value="EDITOR">EDITOR (Content / Media)</option>
              <option value="ADMIN">ADMIN (Full Privileges)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <span>{loading ? "Authenticating..." : "Continue"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        <p className="text-[11px] text-faint text-center">
          By continuing, you agree to {brand.name}&apos;s{" "}
          <a href="/terms" className="text-cue hover:underline">
            Terms
          </a>{" "}
          and{" "}
          <a href="/privacy" className="text-cue hover:underline">
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </div>
  );
}
