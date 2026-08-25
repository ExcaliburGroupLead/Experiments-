import Link from "next/link";

export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2">
      <span
        className={`flex items-center justify-center rounded-lg bg-brand-gradient font-black text-white ${
          size === "lg" ? "h-10 w-10 text-lg" : "h-8 w-8 text-sm"
        }`}
      >
        TC
      </span>
      <span
        className={`font-extrabold tracking-tight text-white ${
          size === "lg" ? "text-2xl" : "text-lg"
        }`}
      >
        TC<span className="text-brand-400">Grader</span>
      </span>
    </Link>
  );
}
