export function gbp(value: number, opts: { compact?: boolean } = {}): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    notation: opts.compact ? "compact" : "standard",
    maximumFractionDigits: opts.compact ? 1 : value >= 1000 ? 0 : 2,
  }).format(value);
}

export function pct(value: number, signed = true): string {
  const sign = signed && value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function relativeTime(iso: string, now = "2026-07-15T12:00:00Z"): string {
  const diffMs = new Date(now).getTime() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function gradeLabel(grade: number): string {
  if (grade >= 10) return "Gem Mint";
  if (grade >= 9.5) return "Gem Mint";
  if (grade >= 9) return "Mint";
  if (grade >= 8) return "Near Mint–Mint";
  if (grade >= 7) return "Near Mint";
  if (grade >= 6) return "Excellent–Mint";
  if (grade >= 5) return "Excellent";
  if (grade >= 4) return "Very Good–Excellent";
  if (grade >= 3) return "Very Good";
  if (grade >= 2) return "Good";
  return "Poor";
}

export function gradeColor(grade: number): string {
  if (grade >= 9.5) return "text-gold";
  if (grade >= 9) return "text-mint";
  if (grade >= 7) return "text-brand-300";
  if (grade >= 5) return "text-slate-300";
  return "text-danger";
}
