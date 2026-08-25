"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";

const PERKS = [
  "25 AI grade credits included",
  "Centering, corners, edges & surface report",
  "PSA grade probability estimate",
  "Collection tracking and price alerts",
];

export default function SignUpPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/sign-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-up failed.");
        return;
      }
      router.push(data.user?.role === "admin" ? "/admin" : "/dashboard");
      router.refresh();
    } catch {
      setError("Network error — try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-[70vh] items-center justify-center bg-hero-glow px-4 py-16">
      <div className="grid w-full max-w-4xl gap-8 lg:grid-cols-2">
        <div className="hidden flex-col justify-center lg:flex">
          <h1 className="text-3xl font-extrabold leading-tight text-white">
            Grade your first card <span className="text-brand-400">free</span>.
          </h1>
          <p className="mt-3 text-sm text-slate-400">
            Join collectors using AI to grade, track and sell trading cards.
          </p>
          <ul className="mt-6 space-y-3">
            {PERKS.map((perk) => (
              <li key={perk} className="flex items-start gap-2.5 text-sm text-slate-300">
                <Check size={16} className="mt-0.5 shrink-0 text-mint" />
                {perk}
              </li>
            ))}
          </ul>
        </div>
        <Card className="p-8">
          <h2 className="text-xl font-extrabold text-white">Create your account</h2>
          <form className="mt-6 space-y-4" onSubmit={submit}>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Username
              </label>
              <Input
                placeholder="cardshark_uk"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Email
              </label>
              <Input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Password
              </label>
              <Input
                type="password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>
            {error && (
              <p className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                {error}
              </p>
            )}
            <Button type="submit" variant="gradient" className="w-full" disabled={busy}>
              {busy && <Loader2 size={15} className="animate-spin" />}
              {busy ? "Creating account…" : "Sign up & start grading"}
            </Button>
          </form>
          <p className="mt-4 text-center text-[11px] text-slate-500">
            By signing up you agree to the Terms of Service and Privacy Policy.
          </p>
          <p className="mt-4 text-center text-xs text-slate-500">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-brand-300 hover:text-brand-400">
              Log in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
