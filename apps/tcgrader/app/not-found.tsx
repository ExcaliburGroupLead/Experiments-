import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-hero-glow px-4 text-center">
      <p className="text-6xl font-black text-brand-400">404</p>
      <h1 className="mt-3 text-xl font-extrabold text-white">
        This card slipped out of its sleeve
      </h1>
      <p className="mt-2 max-w-sm text-sm text-slate-400">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-400"
      >
        Back to home
      </Link>
    </div>
  );
}
