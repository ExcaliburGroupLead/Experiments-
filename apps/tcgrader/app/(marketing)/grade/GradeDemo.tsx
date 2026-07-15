"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Circle,
  ImagePlus,
  Info,
  Loader2,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import { CARDS, GAMES } from "@/lib/data";
import type { Game, GradedCard } from "@/lib/types";
import { gbp, gradeLabel, pct } from "@/lib/format";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardArt,
  GradeBadge,
  ProgressBar,
} from "@/components/ui";
import { SubGradeRing } from "@/components/charts";

type Step = "pick" | "analysing" | "result";
type Source = "sample" | "upload";

const PHASES = [
  "Detecting card…",
  "Analysing centering…",
  "Checking corners…",
  "Scanning edges…",
  "Inspecting surface…",
] as const;

const PHASE_MS = 620;

const STEP_LABELS = ["Choose a card", "AI analysis", "Your grade"] as const;

export default function GradeDemo() {
  const [step, setStep] = useState<Step>("pick");
  const [source, setSource] = useState<Source>("sample");
  const [game, setGame] = useState<Game>("pokemon");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [frontUploaded, setFrontUploaded] = useState(false);
  const [backUploaded, setBackUploaded] = useState(false);
  const [phase, setPhase] = useState(0);

  // Advance through the analysing phases on a timer; cleanup cancels the
  // pending timeout if the component unmounts or the user resets mid-scan.
  useEffect(() => {
    if (step !== "analysing") return;
    const isLast = phase >= PHASES.length - 1;
    const t = setTimeout(() => {
      if (isLast) setStep("result");
      else setPhase((p) => p + 1);
    }, PHASE_MS);
    return () => clearTimeout(t);
  }, [step, phase]);

  const samples = useMemo(
    () => CARDS.filter((c) => c.game === game).slice(0, 4),
    [game]
  );

  const selectedCard: GradedCard | null = useMemo(() => {
    if (source === "sample") {
      return CARDS.find((c) => c.id === selectedId) ?? null;
    }
    if (frontUploaded && backUploaded) {
      // Demo mode: a fake upload is matched to a sample card for this game.
      return CARDS.find((c) => c.game === game) ?? CARDS[0] ?? null;
    }
    return null;
  }, [source, selectedId, frontUploaded, backUploaded, game]);

  const ready = selectedCard !== null;
  const activeStep = step === "pick" ? 0 : step === "analysing" ? 1 : 2;

  function startGrading() {
    if (!ready) return;
    setPhase(0);
    setStep("analysing");
  }

  function reset() {
    setStep("pick");
    setPhase(0);
    setSelectedId(null);
    setFrontUploaded(false);
    setBackUploaded(false);
  }

  return (
    <Card className="overflow-hidden">
      {/* Step indicator */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-ink-700/60 bg-ink-900 px-5 py-4 sm:gap-4">
        {STEP_LABELS.map((label, i) => (
          <div key={label} className="flex shrink-0 items-center gap-2 sm:gap-4">
            {i > 0 && <div className="h-px w-6 bg-ink-700 sm:w-10" />}
            <div className="flex items-center gap-2">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold ${
                  i < activeStep
                    ? "bg-mint/15 text-mint"
                    : i === activeStep
                      ? "bg-brand-500 text-white"
                      : "bg-ink-800 text-slate-500"
                }`}
              >
                {i < activeStep ? <CheckCircle2 size={14} /> : i + 1}
              </span>
              <span
                className={`text-xs font-semibold ${
                  i === activeStep ? "text-white" : "text-slate-500"
                }`}
              >
                {label}
              </span>
            </div>
          </div>
        ))}
        <div className="ml-auto hidden sm:block">
          <Badge tone="brand">
            <Zap size={11} /> Live demo
          </Badge>
        </div>
      </div>

      {/* ---------- Step 1: pick a card ---------- */}
      {step === "pick" && (
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "sample", label: "Pick a sample card" },
                { id: "upload", label: "Upload your own" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setSource(t.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  source === t.id
                    ? "bg-brand-500 text-white"
                    : "bg-ink-800 text-slate-400 hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Game selector */}
          <div className="mt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Card game
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {GAMES.map((g) => (
                <button
                  key={g.slug}
                  onClick={() => {
                    setGame(g.slug);
                    setSelectedId(null);
                  }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    game === g.slug
                      ? "border-brand-400 bg-brand-500/15 text-brand-300"
                      : "border-ink-700 bg-ink-900 text-slate-400 hover:text-white"
                  }`}
                >
                  {g.emoji} {g.short}
                </button>
              ))}
            </div>
          </div>

          {source === "sample" ? (
            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Sample cards
              </p>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {samples.map((card) => {
                  const active = selectedId === card.id;
                  return (
                    <button
                      key={card.id}
                      onClick={() => setSelectedId(card.id)}
                      className={`rounded-xl border p-2.5 text-left transition-colors ${
                        active
                          ? "border-brand-400 bg-brand-500/10"
                          : "border-ink-700/60 bg-ink-900 hover:border-ink-700"
                      }`}
                    >
                      <CardArt
                        hue={card.imageHue}
                        name={card.name}
                        setName={card.setName}
                      />
                      <p className="mt-2 truncate text-xs font-bold text-white">
                        {card.name}
                      </p>
                      <p className="truncate text-[10px] text-slate-500">
                        {card.setName} · {card.cardNumber}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Card photos
              </p>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:max-w-md">
                {(
                  [
                    {
                      side: "Front",
                      filled: frontUploaded,
                      toggle: () => setFrontUploaded((v) => !v),
                      file: "IMG_4021.jpg",
                    },
                    {
                      side: "Back",
                      filled: backUploaded,
                      toggle: () => setBackUploaded((v) => !v),
                      file: "IMG_4022.jpg",
                    },
                  ] as const
                ).map((slot) => (
                  <button
                    key={slot.side}
                    onClick={slot.toggle}
                    className={`flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
                      slot.filled
                        ? "border-mint/50 bg-mint/5"
                        : "border-ink-700 bg-ink-900 hover:border-brand-500/60"
                    }`}
                  >
                    {slot.filled ? (
                      <>
                        <CheckCircle2 size={26} className="text-mint" />
                        <p className="text-xs font-bold text-white">
                          {slot.side} added
                        </p>
                        <p className="text-[10px] text-slate-500">{slot.file}</p>
                        <p className="text-[10px] font-semibold text-slate-400">
                          Tap to remove
                        </p>
                      </>
                    ) : (
                      <>
                        <ImagePlus size={26} className="text-slate-500" />
                        <p className="text-xs font-bold text-slate-300">
                          Add {slot.side.toLowerCase()} photo
                        </p>
                        <p className="text-[10px] text-slate-500">
                          Drag &amp; drop or tap to browse
                        </p>
                      </>
                    )}
                  </button>
                ))}
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
                <Info size={12} />
                Demo only — nothing is uploaded. Your fake photos are matched to
                a sample card so you can see a real report.
              </p>
            </div>
          )}

          {/* Footer */}
          <div className="mt-6 flex flex-col gap-3 border-t border-ink-700/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400">
              {selectedCard ? (
                <>
                  Ready to grade{" "}
                  <span className="font-bold text-white">{selectedCard.name}</span>
                  {" · uses "}
                  <span className="font-semibold text-brand-300">1 credit</span>
                  {" — your first is free"}
                </>
              ) : source === "sample" ? (
                "Select a sample card to continue."
              ) : (
                "Add a front and back photo to continue."
              )}
            </p>
            <Button
              variant="gradient"
              size="lg"
              disabled={!ready}
              onClick={startGrading}
              className="sm:shrink-0"
            >
              <Camera size={16} /> Grade my card
            </Button>
          </div>
        </div>
      )}

      {/* ---------- Step 2: analysing ---------- */}
      {step === "analysing" && selectedCard && (
        <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-[240px_1fr] md:gap-10">
          <div className="mx-auto w-full max-w-[240px]">
            <div className="relative overflow-hidden rounded-lg shadow-glow">
              <CardArt
                hue={selectedCard.imageHue}
                name={selectedCard.name}
                setName={selectedCard.setName}
              />
              {/* Scanline sweep */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
                <div className="h-1/4 w-full animate-scanline bg-gradient-to-b from-transparent via-brand-400/70 to-transparent" />
              </div>
              <div className="absolute left-2 top-2">
                <Badge tone="brand">
                  <ScanLine size={11} /> Scanning
                </Badge>
              </div>
            </div>
            <p className="mt-3 text-center text-[11px] text-slate-500">
              Inspecting both sides at sub-millimetre detail
            </p>
          </div>

          <div className="flex flex-col justify-center">
            <h3 className="text-lg font-extrabold text-white">
              Analysing {selectedCard.name}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Computer vision is measuring centering, corners, edges and surface
              against thousands of graded comparables.
            </p>
            <ul className="mt-5 space-y-3">
              {PHASES.map((label, i) => {
                const done = i < phase;
                const active = i === phase;
                return (
                  <li
                    key={label}
                    className={`flex items-center gap-2.5 text-sm ${
                      done
                        ? "font-semibold text-mint"
                        : active
                          ? "font-bold text-white"
                          : "text-slate-500"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 size={16} className="text-mint" />
                    ) : active ? (
                      <Loader2 size={16} className="animate-spin text-brand-400" />
                    ) : (
                      <Circle size={16} className="text-ink-700" />
                    )}
                    {label}
                  </li>
                );
              })}
            </ul>
            <div className="mt-5">
              <ProgressBar
                value={((phase + 1) / PHASES.length) * 100}
                tone="brand"
              />
              <p className="mt-2 text-[11px] text-slate-500">
                Typical grade time: ~30 seconds on real submissions — sped up for
                this demo.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Step 3: result ---------- */}
      {step === "result" && selectedCard && (
        <div className="p-5 sm:p-6">
          <div className="grid gap-6 md:grid-cols-[240px_1fr] md:gap-10">
            <div className="mx-auto w-full max-w-[240px]">
              <div className="relative">
                <CardArt
                  hue={selectedCard.imageHue}
                  name={selectedCard.name}
                  setName={selectedCard.setName}
                />
                <div className="absolute -bottom-3 -right-3">
                  <GradeBadge grade={selectedCard.grade} size="md" />
                </div>
              </div>
              <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck size={13} className="text-mint" />
                Cert {selectedCard.certId}
              </div>
            </div>

            <div className="animate-fade-up">
              <div className="flex flex-wrap items-center gap-3">
                <GradeBadge grade={selectedCard.grade} size="lg" />
                <div>
                  <p className="text-2xl font-extrabold text-white">
                    {gradeLabel(selectedCard.grade)}
                  </p>
                  <p className="text-xs text-slate-400">
                    {selectedCard.name} · {selectedCard.setName} ·{" "}
                    {selectedCard.cardNumber}
                  </p>
                </div>
                <div className="ml-auto hidden sm:block">
                  <Badge tone="mint">
                    <CheckCircle2 size={11} /> Analysis complete
                  </Badge>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl border border-ink-700/60 bg-ink-900 p-4 sm:grid-cols-4">
                <SubGradeRing
                  label="Centering"
                  value={selectedCard.subGrades.centering}
                />
                <SubGradeRing
                  label="Corners"
                  value={selectedCard.subGrades.corners}
                />
                <SubGradeRing label="Edges" value={selectedCard.subGrades.edges} />
                <SubGradeRing
                  label="Surface"
                  value={selectedCard.subGrades.surface}
                />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-ink-700/60 bg-ink-900 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    PSA probability
                  </p>
                  <ul className="mt-3 space-y-2.5">
                    {selectedCard.psaProbability.map((p) => (
                      <li key={p.grade} className="flex items-center gap-3">
                        <span className="w-12 text-xs font-bold text-slate-300">
                          PSA {p.grade}
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-800">
                          <div
                            className="h-full rounded-full bg-brand-gradient"
                            style={{ width: `${p.probability}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-xs font-bold text-white">
                          {p.probability}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex flex-col rounded-xl border border-ink-700/60 bg-ink-900 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Estimated market value
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-white">
                    {gbp(selectedCard.marketValue)}
                  </p>
                  <p
                    className={`mt-1 flex items-center gap-1 text-xs font-semibold ${
                      selectedCard.valueChange30d >= 0 ? "text-mint" : "text-danger"
                    }`}
                  >
                    {selectedCard.valueChange30d >= 0 ? (
                      <TrendingUp size={13} />
                    ) : (
                      <TrendingDown size={13} />
                    )}
                    {pct(selectedCard.valueChange30d)} last 30 days
                  </p>
                  <Link
                    href={`/grades/${selectedCard.certId}`}
                    className="mt-auto pt-3 text-xs font-semibold text-brand-300 hover:text-brand-400"
                  >
                    View the full sample report →
                  </Link>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                <ButtonLink href="/sign-up" variant="gradient" size="lg">
                  Sign up free to save this grade
                </ButtonLink>
                <Button variant="secondary" size="lg" onClick={reset}>
                  <RotateCcw size={15} /> Grade another card
                </Button>
              </div>
              <p className="mt-3 text-[11px] text-slate-500">
                Demo result from our sample library. Real submissions are graded
                from your own photos in about 30 seconds — 1 free credit on
                signup, no payment details needed.
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
