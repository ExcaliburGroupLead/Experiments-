import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Download,
  QrCode,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { CARDS, gameInfo } from "@/lib/data";
import { gbp, gradeLabel, pct, shortDate } from "@/lib/format";
import { Badge, ButtonLink, Card, CardArt, GradeBadge } from "@/components/ui";
import { SubGradeRing } from "@/components/charts";

export const metadata: Metadata = {
  title: "Grade Report",
};

export function generateStaticParams() {
  return CARDS.map((card) => ({ certId: card.certId }));
}

export default async function CertReportPage({
  params,
}: {
  params: Promise<{ certId: string }>;
}) {
  const { certId } = await params;
  const card = CARDS.find((c) => c.certId === certId);
  if (!card) notFound();
  const game = gameInfo(card.game);
  const up = card.valueChange30d >= 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link
        href="/grades"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
      >
        <ArrowLeft size={14} /> Back to gallery
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[320px_1fr]">
        {/* Card visual */}
        <div>
          <Card className="p-4">
            <CardArt hue={card.imageHue} name={card.name} setName={card.setName} imageUrl={card.imageUrl} />
            <div className="mt-4 flex items-center justify-between rounded-lg border border-ink-700/60 bg-ink-900 p-3">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <QrCode size={28} className="text-slate-300" />
                <div>
                  <p className="font-bold text-white">Cert {card.certId}</p>
                  <p>Verify authenticity</p>
                </div>
              </div>
              <ShieldCheck size={20} className="text-mint" />
            </div>
          </Card>
        </div>

        {/* Report */}
        <div>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone="neutral">
                  {game.emoji} {game.name}
                </Badge>
                <Badge tone="violet">{card.rarity}</Badge>
              </div>
              <h1 className="mt-3 text-3xl font-extrabold text-white">{card.name}</h1>
              <p className="mt-1 text-sm text-slate-400">
                {card.setName} · {card.cardNumber} · {card.year}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                AI graded {shortDate(card.gradedAt)}
              </p>
            </div>
            <div className="flex flex-col items-center gap-1">
              <GradeBadge grade={card.grade} size="lg" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {gradeLabel(card.grade)}
              </span>
            </div>
          </div>

          <Card className="mt-6 p-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Condition report
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <SubGradeRing label="Centering" value={card.subGrades.centering} />
              <SubGradeRing label="Corners" value={card.subGrades.corners} />
              <SubGradeRing label="Edges" value={card.subGrades.edges} />
              <SubGradeRing label="Surface" value={card.subGrades.surface} />
            </div>
          </Card>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Card className="p-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                PSA probability estimate
              </h2>
              <ul className="mt-4 space-y-3">
                {card.psaProbability.map((p) => (
                  <li key={p.grade} className="flex items-center gap-3">
                    <span className="w-16 text-xs font-bold text-slate-300">
                      PSA {p.grade}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-800">
                      <div
                        className="h-full rounded-full bg-brand-gradient"
                        style={{ width: `${p.probability}%` }}
                      />
                    </div>
                    <span className="w-10 text-right text-xs font-bold text-white">
                      {p.probability}%
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[11px] leading-4 text-slate-500">
                Estimated from thousands of professionally graded comparables.
                Not a guarantee of professional grading outcomes.
              </p>
            </Card>
            <Card className="flex flex-col p-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                Market value
              </h2>
              <p className="mt-3 text-3xl font-extrabold text-white">
                {gbp(card.marketValue)}
              </p>
              <p
                className={`mt-1 flex items-center gap-1 text-xs font-semibold ${
                  up ? "text-mint" : "text-danger"
                }`}
              >
                {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {pct(card.valueChange30d)} last 30 days
              </p>
              <div className="mt-auto flex gap-2 pt-5">
                <ButtonLink href="/marketplace" variant="secondary" size="sm" className="flex-1">
                  View listings
                </ButtonLink>
                <ButtonLink href="/dashboard/alerts" variant="primary" size="sm" className="flex-1">
                  Set price alert
                </ButtonLink>
              </div>
            </Card>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-ink-700/60 bg-ink-900 px-5 py-4">
            <p className="text-xs text-slate-400">
              Export this report as a PDF certificate — both card sides and all
              details included.
            </p>
            <ButtonLink href="/pricing" variant="secondary" size="sm">
              <Download size={14} /> Export PDF
            </ButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
}
