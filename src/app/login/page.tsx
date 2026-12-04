"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Film, ArrowRight, Lock, Mail, AlertCircle, CheckCircle2 } from "lucide-react";
import { brand } from "@/config/brand";

export default function LoginPage() {
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === "register") {
        const regRes = await fetch("/api/v1/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            password,
            ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
          }),
        });
        const regData = await regRes.json();
        if (!regRes.ok) {
          setError(regData.error?.message || "Unable to create account.");
          setLoading(false);
          return;
        }
        setNotice("Account created. Signing you in...");
      }

      const res = await signIn("credentials", {
        email: email.trim(),
        password,
        callbackUrl: "/",
        redirect: false,
      });

      if (res?.error) {
        setError("Invalid email or password.");
        setLoading(false);
        return;
      }

      window.location.href = res?.url || "/";
    } catch {
      setError("Authentication failed. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm rounded-dialog border border-border bg-surface p-6 sm:p-8 flex flex-col gap-6 shadow-xl">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-10 h-10 rounded-ctl bg-accent flex items-center justify-center text-accent-ink shadow-sm">
            <Film className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-bold tracking-tight text-text">
            {mode === "signin" ? `Sign in to ${brand.name}` : `Create a ${brand.name} account`}
          </h1>
          <p className="text-xs text-muted">
            {mode === "signin"
              ? "Sign in with your verified email and password."
              : "Create a member account to save watchlists and ratings."}
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-ctl border border-border bg-surface-2 p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
            className={`py-1.5 rounded font-medium transition-colors ${
              mode === "signin" ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`py-1.5 rounded font-medium transition-colors ${
              mode === "register" ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text"
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-ctl border border-danger/40 bg-danger/10 text-danger text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="p-3 rounded-ctl border border-success/40 bg-success/10 text-success text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {mode === "register" && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="displayName" className="text-xs font-medium text-text">
                Name (optional)
              </label>
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your display name"
                className="h-10 px-3 rounded-field bg-surface-2 border border-border text-sm text-text placeholder:text-faint focus:outline-none focus:border-accent"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-xs font-medium text-text flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-muted" />
              <span>Email address</span>
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-10 px-3 rounded-field bg-surface-2 border border-border text-sm text-text placeholder:text-faint focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-xs font-medium text-text flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-muted" />
                <span>Password</span>
              </label>
              {mode === "signin" && (
                <Link href="/reset-password" className="text-[11px] text-cue hover:underline">
                  Forgot / Set password?
                </Link>
              )}
            </div>
            <input
              id="password"
              type="password"
              required
              minLength={mode === "register" ? 10 : 1}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "At least 10 chars (letters + numbers)" : "Enter your password"}
              className="h-10 px-3 rounded-field bg-surface-2 border border-border text-sm text-text placeholder:text-faint focus:outline-none focus:border-accent"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <span>
              {loading
                ? "Authenticating..."
                : mode === "signin"
                  ? "Sign In"
                  : "Create Account"}
            </span>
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
