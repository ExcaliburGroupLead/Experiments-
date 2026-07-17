"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  RotateCcw,
  ScanLine,
  Sparkles,
} from "lucide-react";
import { Badge, Button, Card, GradeBadge } from "@/components/ui";
import { SubGradeRing } from "@/components/charts";
import { gbp } from "@/lib/format";

interface ScanResult {
  mode: "ai" | "demo";
  identified: { name: string; setName: string; game: string };
  subGrades: { centering: number; corners: number; edges: number; surface: number };
  overallGrade: number;
  gradeLabel: string;
  psaProbabilities: Array<{ grade: number; probability: number }>;
  marketValueGBP: number | null;
  confidence: "high" | "medium" | "low";
  notes: string;
  creditsRemaining: number | null;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function Slot({
  label,
  preview,
  onPick,
}: {
  label: string;
  preview: string | null;
  onPick: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      className="relative flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-ink-700 bg-ink-900 text-slate-500 transition-colors hover:border-brand-500/60 hover:text-slate-300"
    >
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt={label} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          <ImagePlus size={22} />
          <span className="text-xs font-bold">{label}</span>
          <span className="text-[10px]">PNG / JPEG, under 6MB</span>
        </>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPick(file);
        }}
      />
    </button>
  );
}

export function Scanner({ onGraded }: { onGraded?: (r: ScanResult) => void }) {
  const [front, setFront] = useState<string | null>(null);
  const [back, setBack] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  async function pick(setter: (v: string) => void, file: File) {
    setError(null);
    if (file.size > 6 * 1024 * 1024) {
      setError("That image is over 6MB — try a smaller photo.");
      return;
    }
    setter(await fileToDataUrl(file));
  }

  async function grade() {
    if (!front) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ front, back: back ?? undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? `Grading failed (${res.status}).`);
        return;
      }
      setResult(data as ScanResult);
      onGraded?.(data as ScanResult);
    } catch {
      setError("Network error — is the server running?");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setFront(null);
    setBack(null);
    setResult(null);
    setError(null);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(240px,320px)_1fr]">
      <div>
        <div className="grid grid-cols-2 gap-3">
          <Slot label="Front photo" preview={front} onPick={(f) => pick(setFront, f)} />
          <Slot label="Back (optional)" preview={back} onPick={(f) => pick(setBack, f)} />
        </div>
        <div className="mt-4 flex gap-2">
          <Button className="flex-1" disabled={!front || busy} onClick={grade}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <ScanLine size={15} />}
            {busy ? "Analysing…" : "Grade this card"}
          </Button>
          {(front || result) && (
            <Button variant="secondary" onClick={reset} disabled={busy} aria-label="Reset">
              <RotateCcw size={15} />
            </Button>
          )}
        </div>
        {error && (
          <p className="mt-3 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}
      </div>

      <Card className="flex min-h-[320px] flex-col p-6">
        {busy ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 size={28} className="animate-spin text-brand-400" />
            <p className="text-sm font-semibold">AI is inspecting centering, corners, edges and surface…</p>
            <p className="text-xs text-slate-500">This usually takes under a minute.</p>
          </div>
        ) : result ? (
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone={result.mode === "ai" ? "mint" : "gold"}>
                    {result.mode === "ai" ? "AI graded" : "Demo mode"}
                  </Badge>
                  <Badge tone="neutral">confidence: {result.confidence}</Badge>
                </div>
                <h3 className="mt-2 text-xl font-extrabold text-white">
                  {result.identified.name}
                </h3>
                <p className="text-xs text-slate-400">
                  {result.identified.setName} · {result.identified.game}
                </p>
              </div>
              <div className="flex flex-col items-center">
                <GradeBadge grade={result.overallGrade} size="lg" />
                <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {result.gradeLabel}
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-4 gap-2">
              <SubGradeRing label="Centering" value={result.subGrades.centering} />
              <SubGradeRing label="Corners" value={result.subGrades.corners} />
              <SubGradeRing label="Edges" value={result.subGrades.edges} />
              <SubGradeRing label="Surface" value={result.subGrades.surface} />
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  PSA probability
                </p>
                <ul className="mt-2 space-y-1.5">
                  {result.psaProbabilities.map((p) => (
                    <li key={p.grade} className="flex items-center gap-2">
                      <span className="w-12 text-xs font-bold text-slate-300">PSA {p.grade}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-800">
                        <div
                          className="h-full rounded-full bg-brand-gradient"
                          style={{ width: `${Math.min(100, p.probability)}%` }}
                        />
                      </div>
                      <span className="w-9 text-right text-xs text-slate-400">
                        {p.probability}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Est. market value
                </p>
                <p className="mt-1 text-2xl font-extrabold text-white">
                  {result.marketValueGBP != null ? gbp(result.marketValueGBP) : "—"}
                </p>
                {result.creditsRemaining != null && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    {result.creditsRemaining} credits remaining
                  </p>
                )}
              </div>
            </div>

            <p className="mt-4 rounded-lg border border-ink-700/60 bg-ink-900 p-3 text-xs leading-5 text-slate-400">
              {result.notes}
            </p>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-slate-500">
            <Sparkles size={26} className="text-brand-400" />
            <p className="text-sm font-bold text-slate-300">Upload a card to get a real AI grade</p>
            <p className="max-w-sm text-xs">
              Front photo required, back optional. The AI scores centering, corners,
              edges and surface, estimates PSA probabilities and market value.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
