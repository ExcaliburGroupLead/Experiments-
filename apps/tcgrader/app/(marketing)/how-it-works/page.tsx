import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BadgeCheck,
  Camera,
  Check,
  Cpu,
  Crosshair,
  Download,
  Eye,
  FileText,
  Gauge,
  Layers,
  Microscope,
  Percent,
  QrCode,
  Ruler,
  Scan,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  Zap,
} from "lucide-react";
import type { GradedCard } from "@/lib/types";
import { CARDS, GAMES, GRADE_STEPS, SITE_STATS } from "@/lib/data";
import { gradeLabel } from "@/lib/format";
import {
  Badge,
  ButtonLink,
  Card,
  CardArt,
  GradeBadge,
  SectionHeading,
  Stat,
} from "@/components/ui";
import { SubGradeRing } from "@/components/charts";

export const metadata: Metadata = {
  title: "How TCGrader Works",
  description:
    "Photograph both sides of your card, let computer vision inspect centering, corners, edges and surface, and get a 1–10 grade with PSA probability estimates in around 30 seconds.",
};

/* ------------------------------------------------------------------ */
/* Static page data                                                    */
/* ------------------------------------------------------------------ */

const STEP_ICONS = [Camera, Cpu, FileText] as const;

const STEP_DETAILS: string[][] = [
  [
    "Front and back, straight-on, in even light",
    "Phone camera or scanner — no special rig",
    "Blurry shot? We flag it before grading",
  ],
  [
    "Four independent models, one per attribute",
    "Sub-millimetre measurement across both sides",
    "Cross-referenced against professionally graded comparables",
  ],
  [
    "Overall grade plus four sub-grades",
    "Every flaw annotated on your photos",
    "PDF certificate with cert number and QR code",
  ],
];

interface AttributeSection {
  id: string;
  name: string;
  icon: typeof Crosshair;
  weight: string;
  tagline: string;
  body: string[];
  checks: { label: string; detail: string }[];
  tenNote: string;
}

const ATTRIBUTES: AttributeSection[] = [
  {
    id: "centering",
    name: "Centering",
    icon: Crosshair,
    weight: "20% of overall",
    tagline: "How evenly the print sits inside the borders",
    body: [
      "The model finds the exact print edges on the front and back of the card and measures the border on every side to a fraction of a millimetre. It then expresses the result as a left/right and top/bottom ratio — the same convention professional graders use.",
      "Both sides count. A card can look perfectly centred from the front and still lose points because the back is shifted — which is why we always ask for both photos.",
    ],
    checks: [
      { label: "Border ratio, front", detail: "Left/right and top/bottom measured independently" },
      { label: "Border ratio, back", detail: "Back centering has looser thresholds but still matters" },
      { label: "Consistency", detail: "Borders compared corner-to-corner for tilt and skew" },
      { label: "Miscuts", detail: "Severe off-cuts and diagonal cuts detected automatically" },
    ],
    tenNote:
      "For a 10, centering must be approximately 60/40 or better on the front and 75/25 or better on the back — PSA-style thresholds.",
  },
  {
    id: "corners",
    name: "Corners",
    icon: Scan,
    weight: "25% of overall",
    tagline: "Each corner inspected individually at high magnification",
    body: [
      "All four corners are cropped and analysed separately at high magnification — far closer than a grader with a loupe. Each corner gets its own condition read, and the weakest corner pulls hardest on the sub-grade.",
      "Corner wear is the most common reason an otherwise clean card misses gem mint, and it is also the easiest damage to miss with the naked eye.",
    ],
    checks: [
      { label: "Whitening", detail: "Exposed card stock along the corner tip and shoulders" },
      { label: "Fraying", detail: "Fibres lifting or splitting at the point" },
      { label: "Dings", detail: "Impact damage and compressions from drops or sleeves" },
      { label: "Rounding", detail: "Loss of the sharp point from handling wear" },
    ],
    tenNote:
      "A 10 requires four sharp corners with no visible whitening, fraying or rounding — even under magnification.",
  },
  {
    id: "edges",
    name: "Edges",
    icon: Ruler,
    weight: "20% of overall",
    tagline: "A full scan of the perimeter, front and back",
    body: [
      "The model traces the entire perimeter of the card — all four edges, both sides — looking for breaks in the coloured border and irregularities in the cut. Edge damage often clusters near corners, so the two analyses cross-check each other.",
      "Factory cutting quality is assessed too: a rough or fibrous cut from the printer can cap the edge sub-grade even on a card that has never left its sleeve.",
    ],
    checks: [
      { label: "Whitening", detail: "White flecks where the ink layer has worn through" },
      { label: "Chips & nicks", detail: "Small losses of material along the cut" },
      { label: "Rough cutting", detail: "Fibrous, uneven factory cuts" },
      { label: "Layer separation", detail: "Card stock layers starting to split apart" },
    ],
    tenNote:
      "A 10 needs clean, smooth edges around the full perimeter with no whitening or chips visible at magnification.",
  },
  {
    id: "surface",
    name: "Surface",
    icon: Sparkles,
    weight: "35% of overall",
    tagline: "The most complex check — and the heaviest weighted",
    body: [
      "Surface is where AI earns its keep. The model examines the whole face of the card for defects that are nearly invisible at normal viewing distance: hairline scratches that only catch the light at an angle, print lines left by the factory press, and micro-indentations in the gloss.",
      "Holographic and foil cards get a dedicated pass, because holo scratches behave differently from scratches on matte stock and are the single most common gem-mint killer on modern cards.",
    ],
    checks: [
      { label: "Scratches", detail: "Hairline and pressure scratches across the gloss layer" },
      { label: "Print lines", detail: "Factory press lines and roller marks" },
      { label: "Blemishes", detail: "Stains, dimples, dents and printing spots" },
      { label: "Holo scratches", detail: "A dedicated pass for foil and holographic layers" },
    ],
    tenNote:
      "A 10 means a flawless surface: no scratches, print lines or blemishes detectable anywhere on either face.",
  },
];

const CENTERING_THRESHOLDS: { grade: string; front: string; back: string }[] = [
  { grade: "10 · Gem Mint", front: "60/40 or better", back: "75/25 or better" },
  { grade: "9 · Mint", front: "60/40 or better", back: "90/10 or better" },
  { grade: "8 · NM–Mint", front: "65/35 or better", back: "90/10 or better" },
  { grade: "7 · Near Mint", front: "70/30 or better", back: "90/10 or better" },
  { grade: "6 · EX–Mint", front: "80/20 or better", back: "90/10 or better" },
];

const CORNER_EXAMPLE: { corner: string; finding: string; clean: boolean }[] = [
  { corner: "Top left", finding: "Sharp — no defects found", clean: true },
  { corner: "Top right", finding: "Sharp — no defects found", clean: true },
  { corner: "Bottom left", finding: "Light whitening, 0.3mm", clean: false },
  { corner: "Bottom right", finding: "Sharp — no defects found", clean: true },
];

const EDGE_EXAMPLE: { edge: string; finding: string; clean: boolean }[] = [
  { edge: "Top edge", finding: "Clean cut, no whitening", clean: true },
  { edge: "Right edge", finding: "Clean cut, no whitening", clean: true },
  { edge: "Bottom edge", finding: "Two white flecks near corner", clean: false },
  { edge: "Left edge", finding: "Slightly rough factory cut", clean: false },
];

const SURFACE_EXAMPLE: { zone: string; finding: string; clean: boolean }[] = [
  { zone: "Artwork", finding: "1 hairline holo scratch, 4mm", clean: false },
  { zone: "Text box", finding: "No defects found", clean: true },
  { zone: "Borders", finding: "No defects found", clean: true },
  { zone: "Card back", finding: "Faint print line, low impact", clean: false },
];

const REPORT_CONTENTS: { icon: typeof Award; title: string; detail: string }[] = [
  {
    icon: Award,
    title: "Overall grade, 1–10 with half grades",
    detail: "One headline number on the familiar scale, from Poor to Gem Mint.",
  },
  {
    icon: Gauge,
    title: "Four sub-grades",
    detail: "Centering, corners, edges and surface each scored independently.",
  },
  {
    icon: Eye,
    title: "Visual flaw annotations",
    detail: "Every detected defect drawn directly onto your photos, so you can see exactly what the model saw.",
  },
  {
    icon: FileText,
    title: "Plain-English explanation",
    detail: "Why the card graded the way it did, and what held it back from the next half grade.",
  },
  {
    icon: Percent,
    title: "PSA probability estimates",
    detail: "The odds your card comes back a PSA 10, 9 or 8 if you submit it professionally.",
  },
  {
    icon: Download,
    title: "Downloadable PDF certificate",
    detail: "A shareable certificate with a unique cert number and QR code that links back to the live report.",
  },
];

/* ------------------------------------------------------------------ */
/* Small presentational helpers                                        */
/* ------------------------------------------------------------------ */

function FindingRow({
  label,
  finding,
  clean,
}: {
  label: string;
  finding: string;
  clean: boolean;
}) {
  return (
    <li className="flex items-start justify-between gap-3 rounded-lg border border-ink-700/60 bg-ink-900 px-3 py-2.5">
      <div>
        <p className="text-xs font-bold text-white">{label}</p>
        <p className="mt-0.5 text-[11px] text-slate-400">{finding}</p>
      </div>
      {clean ? (
        <Check size={15} className="mt-0.5 shrink-0 text-mint" />
      ) : (
        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-gold" />
      )}
    </li>
  );
}

function AttributeVisual({ id }: { id: string }) {
  if (id === "centering") {
    return (
      <Card className="p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Centering thresholds
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-500">
                <th className="pb-2 pr-3 font-semibold">Grade</th>
                <th className="pb-2 pr-3 font-semibold">Front</th>
                <th className="pb-2 font-semibold">Back</th>
              </tr>
            </thead>
            <tbody>
              {CENTERING_THRESHOLDS.map((row) => (
                <tr key={row.grade} className="border-t border-ink-700/60">
                  <td className="py-2 pr-3 font-bold text-white">{row.grade}</td>
                  <td className="py-2 pr-3 text-slate-300">{row.front}</td>
                  <td className="py-2 text-slate-300">{row.back}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] leading-4 text-slate-500">
          Ratios follow the PSA convention: 60/40 means the wider border is no
          more than 60% of the total border width on that axis.
        </p>
      </Card>
    );
  }
  if (id === "corners") {
    return (
      <Card className="p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Example corner analysis
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {CORNER_EXAMPLE.map((c) => (
            <FindingRow key={c.corner} label={c.corner} finding={c.finding} clean={c.clean} />
          ))}
        </ul>
        <p className="mt-3 text-[11px] leading-4 text-slate-500">
          One corner with light whitening is typically the difference between a
          10 and a 9 — the weakest corner sets the ceiling.
        </p>
      </Card>
    );
  }
  if (id === "edges") {
    return (
      <Card className="p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Example perimeter scan
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {EDGE_EXAMPLE.map((e) => (
            <FindingRow key={e.edge} label={e.edge} finding={e.finding} clean={e.clean} />
          ))}
        </ul>
        <p className="mt-3 text-[11px] leading-4 text-slate-500">
          Both faces of every edge are traced — front whitening and back
          whitening are logged separately in the report.
        </p>
      </Card>
    );
  }
  return (
    <Card className="p-5">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
        Example surface pass
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {SURFACE_EXAMPLE.map((z) => (
          <FindingRow key={z.zone} label={z.zone} finding={z.finding} clean={z.clean} />
        ))}
      </ul>
      <p className="mt-3 text-[11px] leading-4 text-slate-500">
        Holo scratches are graded on a dedicated pass — the model relights the
        foil layer virtually to catch scratches that only show at an angle.
      </p>
    </Card>
  );
}

function ReportPreview({ card }: { card: GradedCard }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <Badge tone="brand">
          <FileText size={12} /> Sample report
        </Badge>
        <span className="text-[11px] font-semibold text-slate-500">
          Cert {card.certId}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-[120px_1fr] gap-4">
        <CardArt hue={card.imageHue} name={card.name} setName={card.setName} />
        <div className="flex flex-col justify-between py-0.5">
          <div>
            <p className="text-sm font-extrabold leading-tight text-white">{card.name}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {card.setName} · {card.cardNumber} · {card.year}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <GradeBadge grade={card.grade} size="md" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {gradeLabel(card.grade)}
              </p>
              <p className="text-[11px] text-slate-500">Overall grade</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl border border-ink-700/60 bg-ink-900 p-3">
        <SubGradeRing label="Centering" value={card.subGrades.centering} />
        <SubGradeRing label="Corners" value={card.subGrades.corners} />
        <SubGradeRing label="Edges" value={card.subGrades.edges} />
        <SubGradeRing label="Surface" value={card.subGrades.surface} />
      </div>

      <div className="mt-4 flex items-center justify-between rounded-lg border border-ink-700/60 bg-ink-900 p-3">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <QrCode size={26} className="text-slate-300" />
          <div>
            <p className="font-bold text-white">Unique cert + QR code</p>
            <p>Anyone can verify the report</p>
          </div>
        </div>
        <ShieldCheck size={18} className="text-mint" />
      </div>

      <ButtonLink
        href={`/grades/${card.certId}`}
        variant="secondary"
        size="sm"
        className="mt-4 w-full"
      >
        View the full live report <ArrowRight size={14} />
      </ButtonLink>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function HowItWorksPage() {
  const sampleCard =
    CARDS.find((c) => c.game === "pokemon" && c.grade >= 9) ?? CARDS[0];
  const psaCard =
    CARDS.find((c) => c.grade >= 9.5) ?? sampleCard;

  return (
    <div className="bg-hero-glow">
      {/* ------------------------------ Hero ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <Badge tone="brand" className="mx-auto">
            <Cpu size={12} /> Computer-vision grading
          </Badge>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            How TCGrader works
          </h1>
          <p className="mt-4 text-base leading-7 text-slate-400">
            Two photos in, a full condition report out — in about{" "}
            {SITE_STATS.gradeTimeSeconds} seconds. Here is exactly what our AI
            looks at, how the four sub-grades combine into one number, and why
            collectors use it as a pre-check before sending cards to PSA, CGC
            or Beckett.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <ButtonLink href="/sign-up" variant="gradient" size="lg">
              Grade a card free <ArrowRight size={16} />
            </ButtonLink>
            <ButtonLink href="/grades" variant="secondary" size="lg">
              Browse graded cards
            </ButtonLink>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-400">
            <span className="flex items-center gap-1.5">
              <Timer size={14} className="text-brand-400" /> ~
              {SITE_STATS.gradeTimeSeconds} second grading
            </span>
            <span className="flex items-center gap-1.5">
              <Zap size={14} className="text-brand-400" /> 1 free credit on signup
            </span>
            <span className="flex items-center gap-1.5">
              <BadgeCheck size={14} className="text-brand-400" />{" "}
              {SITE_STATS.cardsGraded} cards graded
            </span>
            <span className="flex items-center gap-1.5">
              <Target size={14} className="text-brand-400" /> Within 1 point of PSA
              &gt;{SITE_STATS.psaWithinOnePoint} of the time
            </span>
          </div>
        </div>
      </section>

      {/* --------------------------- Three steps -------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeading
          center
          eyebrow="The process"
          title="Three steps, thirty seconds"
          subtitle="No shipping, no waiting weeks, no risk of your card being damaged in transit."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {GRADE_STEPS.map((step, i) => {
            const Icon = STEP_ICONS[i] ?? Camera;
            const details = STEP_DETAILS[i] ?? [];
            return (
              <Card key={step.title} className="relative p-6">
                <span className="absolute right-5 top-5 text-4xl font-extrabold text-ink-700">
                  {i + 1}
                </span>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300">
                  <Icon size={20} />
                </div>
                <h3 className="mt-4 text-base font-extrabold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{step.body}</p>
                <ul className="mt-4 space-y-2">
                  {details.map((d) => (
                    <li key={d} className="flex items-start gap-2 text-xs text-slate-400">
                      <Check size={14} className="mt-0.5 shrink-0 text-mint" />
                      {d}
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      </section>

      {/* ------------------------ Attribute deep dive --------------------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading
            center
            eyebrow="What the AI inspects"
            title="Four attributes, graded like a professional"
            subtitle="Every card gets four independent sub-grades. Each model is trained on the same defects professional graders are paid to find — then checks for them at magnification no human eye can match."
          />

          <div className="mt-12 space-y-12">
            {ATTRIBUTES.map((attr, i) => {
              const Icon = attr.icon;
              return (
                <div
                  key={attr.id}
                  className={`grid items-start gap-8 lg:grid-cols-2 ${
                    i % 2 === 1 ? "lg:[&>*:first-child]:order-2" : ""
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300">
                        <Icon size={20} />
                      </div>
                      <h3 className="text-xl font-extrabold text-white">{attr.name}</h3>
                      <Badge tone="violet">{attr.weight}</Badge>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-brand-300">{attr.tagline}</p>
                    {attr.body.map((p) => (
                      <p key={p.slice(0, 24)} className="mt-3 text-sm leading-6 text-slate-400">
                        {p}
                      </p>
                    ))}
                    <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                      {attr.checks.map((check) => (
                        <div
                          key={check.label}
                          className="rounded-lg border border-ink-700/60 bg-ink-850 p-3"
                        >
                          <dt className="flex items-center gap-1.5 text-xs font-bold text-white">
                            <Microscope size={13} className="text-brand-400" />
                            {check.label}
                          </dt>
                          <dd className="mt-1 text-[11px] leading-4 text-slate-400">
                            {check.detail}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-4 flex items-start gap-2 rounded-lg border border-gold/25 bg-gold/5 p-3 text-xs leading-5 text-slate-300">
                      <Award size={15} className="mt-0.5 shrink-0 text-gold" />
                      <span>
                        <span className="font-bold text-gold">What earns a 10: </span>
                        {attr.tenNote}
                      </span>
                    </p>
                  </div>
                  <AttributeVisual id={attr.id} />
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ----------------------- Weighted algorithm ----------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="The algorithm"
              title="Four sub-grades, one weighted number"
              subtitle="The overall grade is not a simple average. Each attribute is weighted by how much it drives professional grading outcomes — surface counts most, corners next — and the result lands on the familiar 1–10 scale with half grades."
            />
            <ul className="mt-6 space-y-3">
              <li className="flex items-start gap-3 text-sm text-slate-400">
                <ScanLine size={16} className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                  <span className="font-bold text-white">Weighted blend.</span>{" "}
                  Surface 35%, corners 25%, centering 20%, edges 20% — tuned
                  against tens of thousands of professionally graded outcomes.
                </span>
              </li>
              <li className="flex items-start gap-3 text-sm text-slate-400">
                <Layers size={16} className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                  <span className="font-bold text-white">Weak-link cap.</span>{" "}
                  One badly damaged attribute caps the overall grade — a
                  creased surface cannot be averaged away by perfect corners.
                </span>
              </li>
              <li className="flex items-start gap-3 text-sm text-slate-400">
                <Gauge size={16} className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                  <span className="font-bold text-white">Half grades.</span>{" "}
                  The final score is rounded to the nearest half point, so an
                  8.5 or 9.5 tells you exactly where a card sits between whole
                  grades.
                </span>
              </li>
            </ul>
          </div>

          <Card className="p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Worked example
            </p>
            <div className="mt-4 space-y-2.5">
              {[
                { label: "Centering", value: 9.5, weight: "× 0.20" },
                { label: "Corners", value: 9, weight: "× 0.25" },
                { label: "Edges", value: 9.5, weight: "× 0.20" },
                { label: "Surface", value: 8.5, weight: "× 0.35" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center gap-3 rounded-lg border border-ink-700/60 bg-ink-900 px-3 py-2"
                >
                  <span className="w-24 text-xs font-bold text-white">{row.label}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-800">
                    <div
                      className="h-full rounded-full bg-brand-gradient"
                      style={{ width: `${row.value * 10}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-xs font-extrabold text-white">
                    {row.value}
                  </span>
                  <span className="w-12 text-right text-[11px] text-slate-500">
                    {row.weight}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-lg border border-ink-700/60 bg-ink-900 px-4 py-3 text-xs text-slate-400">
              (9.5 × 0.20) + (9 × 0.25) + (9.5 × 0.20) + (8.5 × 0.35) ={" "}
              <span className="font-bold text-white">9.03</span>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-mint/25 bg-mint/5 px-4 py-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Rounded to the nearest half grade
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-white">
                  Overall 9 · {gradeLabel(9)}
                </p>
              </div>
              <GradeBadge grade={9} size="md" />
            </div>
            <p className="mt-3 text-[11px] leading-4 text-slate-500">
              The surface sub-grade of 8.5 is what held this card back — the
              report says so explicitly, and shows the holo scratch that
              caused it.
            </p>
          </Card>
        </div>
      </section>

      {/* -------------------------- Report contents ----------------------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading
            center
            eyebrow="The report"
            title="Everything in your grading report"
            subtitle="Every grade comes with the full working — not just a number. Reports live at a permanent URL and can be exported as a PDF certificate."
          />
          <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_420px]">
            <div className="grid gap-4 sm:grid-cols-2">
              {REPORT_CONTENTS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.title} className="p-5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300">
                      <Icon size={18} />
                    </div>
                    <h3 className="mt-3 text-sm font-extrabold text-white">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-5 text-slate-400">{item.detail}</p>
                  </Card>
                );
              })}
            </div>
            {sampleCard && <ReportPreview card={sampleCard} />}
          </div>
        </div>
      </section>

      {/* ------------------------- PSA probability ------------------------ */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Before you submit"
              title="A pre-check for PSA, CGC and Beckett"
              subtitle="Professional grading costs real money and takes weeks. An AI pre-grade tells you which cards are worth the fee — and which would come back a disappointing 7."
            />
            <ul className="mt-6 space-y-3">
              <li className="flex items-start gap-3 text-sm text-slate-400">
                <Percent size={16} className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                  <span className="font-bold text-white">
                    Probability, not just a grade.
                  </span>{" "}
                  We estimate the odds your card returns a PSA 10, 9 or 8 by
                  cross-referencing its measurements against thousands of
                  professionally graded comparables.
                </span>
              </li>
              <li className="flex items-start gap-3 text-sm text-slate-400">
                <Target size={16} className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                  <span className="font-bold text-white">Submit the winners.</span>{" "}
                  Send in the cards with strong 10 odds; keep the marginal ones
                  raw or sell them with their AI report attached.
                </span>
              </li>
              <li className="flex items-start gap-3 text-sm text-slate-400">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                  <span className="font-bold text-white">No risk to the card.</span>{" "}
                  Nothing is shipped and nothing leaves your hands — the whole
                  check happens from two photos.
                </span>
              </li>
            </ul>
            <p className="mt-5 text-[11px] leading-4 text-slate-500">
              Probability estimates are a guide, not a guarantee of professional
              grading outcomes.
            </p>
          </div>

          {psaCard && (
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Example: {psaCard.name}
                </p>
                <GradeBadge grade={psaCard.grade} size="sm" />
              </div>
              <ul className="mt-5 space-y-3">
                {psaCard.psaProbability.map((p) => (
                  <li key={p.grade} className="flex items-center gap-3">
                    <span className="w-16 text-xs font-bold text-slate-300">
                      PSA {p.grade}
                    </span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink-800">
                      <div
                        className="h-full rounded-full bg-brand-gradient"
                        style={{ width: `${p.probability}%` }}
                      />
                    </div>
                    <span className="w-10 text-right text-xs font-extrabold text-white">
                      {p.probability}%
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-ink-700/60 bg-ink-900 p-3 text-center">
                  <p className="text-lg font-extrabold text-white">
                    &gt;{SITE_STATS.psaWithinOnePoint}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    within 1 point of PSA
                  </p>
                </div>
                <div className="rounded-lg border border-ink-700/60 bg-ink-900 p-3 text-center">
                  <p className="text-lg font-extrabold text-white">
                    ~{SITE_STATS.psaExactMatch}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    exact grade match
                  </p>
                </div>
              </div>
              <ButtonLink
                href={`/grades/${psaCard.certId}`}
                variant="secondary"
                size="sm"
                className="mt-4 w-full"
              >
                See this card&apos;s full report <ArrowRight size={14} />
              </ButtonLink>
            </Card>
          )}
        </div>
      </section>

      {/* ----------------------------- Accuracy --------------------------- */}
      <section className="border-y border-ink-700/40 bg-ink-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading
            center
            eyebrow="Track record"
            title="Accuracy you can check"
            subtitle="Every number below comes from comparing our AI grades against real professional grading outcomes across the whole platform."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Stat
              label="Cards graded"
              value={SITE_STATS.cardsGraded}
              sub="and counting, across six games"
            />
            <Stat
              label="Within 1 point of PSA"
              value={`>${SITE_STATS.psaWithinOnePoint}`}
              sub="of cross-graded cards"
              tone="mint"
            />
            <Stat
              label="Exact PSA match"
              value={`~${SITE_STATS.psaExactMatch}`}
              sub="grade-for-grade agreement"
              tone="mint"
            />
            <Stat
              label="Average grade"
              value={SITE_STATS.averageGrade}
              sub="across all submissions"
            />
            <Stat
              label="Reach gem mint"
              value={`Only ${SITE_STATS.gemMintRate}`}
              sub="9.5 and 10 are genuinely rare"
            />
          </div>
        </div>
      </section>

      {/* ------------------------- Supported games ------------------------ */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionHeading
          center
          eyebrow="Supported games"
          title="Tuned for every major TCG"
          subtitle="Grading models are calibrated per game — Lorcana foiling, One Piece print quality and vintage sports stock all behave differently."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GAMES.map((game) => (
            <Link key={game.slug} href={`/grade/${game.slug}`} className="group block">
              <Card className="flex h-full items-start gap-4 p-5 transition-colors group-hover:border-brand-500/50">
                <span className="text-2xl" aria-hidden>
                  {game.emoji}
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-white">{game.name}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-400">{game.blurb}</p>
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-300">
                    Grade {game.short} cards <ArrowRight size={12} />
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* ------------------------------- CTA ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-2xl border border-ink-700/60 bg-ink-900 p-8 sm:p-12">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(70% 90% at 50% 0%, rgb(var(--brand-600) / 0.25) 0%, transparent 70%)",
            }}
            aria-hidden
          />
          <div className="relative mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight text-white">
              See it work on your own card
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Your first grade is free — no card details needed. After that,
              credits start from £0.99, and {SITE_STATS.dailyCollectors} active
              collectors browse graded cards on TCGrader every day.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <ButtonLink href="/sign-up" variant="gradient" size="lg">
                <Camera size={16} /> Grade your first card free
              </ButtonLink>
              <ButtonLink href="/pricing" variant="secondary" size="lg">
                See pricing
              </ButtonLink>
            </div>
            <p className="mt-5 text-xs text-slate-500">
              1 free credit on signup · grading takes ~{SITE_STATS.gradeTimeSeconds}{" "}
              seconds · no professional slab required
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
