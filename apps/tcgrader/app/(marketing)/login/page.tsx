import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, Card, Input } from "@/components/ui";

export const metadata: Metadata = {
  title: "Log in",
};

export default function LoginPage() {
  return (
    <div className="relative flex min-h-[70vh] items-center justify-center bg-hero-glow px-4 py-16">
      <Card className="w-full max-w-md p-8">
        <h1 className="text-2xl font-extrabold text-white">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-400">
          Log in to grade cards, track your portfolio and manage alerts.
        </p>
        <form className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
              Email
            </label>
            <Input type="email" placeholder="you@example.com" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
              Password
            </label>
            <Input type="password" placeholder="••••••••" />
          </div>
          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-slate-400">
              <input type="checkbox" className="accent-brand-500" defaultChecked />
              Remember me
            </label>
            <Link href="#" className="font-semibold text-brand-300 hover:text-brand-400">
              Forgot password?
            </Link>
          </div>
          {/* Demo build: no real auth — continue straight to the dashboard. */}
          <ButtonLink href="/dashboard" variant="gradient" className="w-full">
            Log in
          </ButtonLink>
        </form>
        <p className="mt-6 text-center text-xs text-slate-500">
          New to TCGrader?{" "}
          <Link href="/sign-up" className="font-semibold text-brand-300 hover:text-brand-400">
            Create an account — get 1 free grade
          </Link>
        </p>
      </Card>
    </div>
  );
}
