import type { PortfolioPoint } from "@/lib/types";

function buildPath(
  points: PortfolioPoint[],
  w: number,
  h: number,
  pad: number
): { line: string; area: string; min: number; max: number } {
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = (w - pad * 2) / Math.max(1, points.length - 1);
  const y = (v: number) => h - pad - ((v - min) / span) * (h - pad * 2);
  const coords = points.map((p, i) => [pad + i * stepX, y(p.value)] as const);
  const line = coords
    .map(([x, cy], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${cy.toFixed(1)}`)
    .join(" ");
  const first = coords[0];
  const last = coords[coords.length - 1];
  const area = first && last
    ? `${line} L${last[0].toFixed(1)},${h - pad} L${first[0].toFixed(1)},${h - pad} Z`
    : "";
  return { line, area, min, max };
}

export function AreaChart({
  points,
  height = 240,
  id = "area",
}: {
  points: PortfolioPoint[];
  height?: number;
  id?: string;
}) {
  const w = 800;
  const pad = 12;
  const { line, area, min, max } = buildPath(points, w, height, pad);
  const gridLines = [0.25, 0.5, 0.75];
  return (
    <svg
      viewBox={`0 0 ${w} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label="Portfolio value chart"
    >
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgb(var(--brand-500))" stopOpacity="0.35" />
          <stop offset="100%" stopColor="rgb(var(--brand-500))" stopOpacity="0" />
        </linearGradient>
      </defs>
      {gridLines.map((g) => (
        <line
          key={g}
          x1={pad}
          x2={w - pad}
          y1={height * g}
          y2={height * g}
          stroke="rgb(var(--ink-700))"
          strokeOpacity="0.5"
          strokeDasharray="4 6"
        />
      ))}
      <path d={area} fill={`url(#${id}-fill)`} />
      <path
        d={line}
        fill="none"
        stroke="rgb(var(--brand-400))"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <text
        x={pad + 4}
        y={pad + 10}
        className="fill-slate-500"
        fontSize="11"
        fontFamily="inherit"
      >
        £{max.toLocaleString("en-GB")}
      </text>
      <text
        x={pad + 4}
        y={height - pad - 4}
        className="fill-slate-500"
        fontSize="11"
        fontFamily="inherit"
      >
        £{min.toLocaleString("en-GB")}
      </text>
    </svg>
  );
}

export function Sparkline({
  points,
  positive = true,
  width = 120,
  height = 36,
}: {
  points: PortfolioPoint[];
  positive?: boolean;
  width?: number;
  height?: number;
}) {
  const { line } = buildPath(points, width, height, 3);
  const color = positive ? "rgb(var(--mint))" : "rgb(var(--danger))";
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-9 w-[120px]" aria-hidden>
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SubGradeRing({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const frac = value / 10;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg viewBox="0 0 64 64" className="h-16 w-16">
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="rgb(var(--ink-700))"
          strokeWidth="5"
        />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={
            value >= 9.5
              ? "rgb(var(--gold))"
              : value >= 9
                ? "rgb(var(--mint))"
                : "rgb(var(--brand-400))"
          }
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`}
          transform="rotate(-90 32 32)"
        />
        <text
          x="32"
          y="37"
          textAnchor="middle"
          fontSize="16"
          fontWeight="800"
          className="fill-white"
        >
          {value}
        </text>
      </svg>
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </span>
    </div>
  );
}
