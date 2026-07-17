import Link from "next/link";
import { BadgeCheck, Eye } from "lucide-react";
import type { GradedCard, Listing } from "@/lib/types";
import { gbp, gradeLabel, relativeTime } from "@/lib/format";
import { gameInfo } from "@/lib/data";
import { Badge, Card, CardArt, GradeBadge } from "@/components/ui";

export function GradedCardTile({ card }: { card: GradedCard }) {
  const game = gameInfo(card.game);
  return (
    <Link href={`/grades/${card.certId}`} className="group block">
      <Card className="overflow-hidden p-3 transition-colors group-hover:border-brand-500/50">
        <div className="relative">
          <CardArt hue={card.imageHue} name={card.name} setName={card.setName} imageUrl={card.imageUrl} />
          <div className="absolute -bottom-2 -right-2">
            <GradeBadge grade={card.grade} size="sm" />
          </div>
        </div>
        <div className="mt-4">
          <p className="truncate text-sm font-bold text-white">{card.name}</p>
          <p className="truncate text-xs text-slate-500">
            {card.setName} · {card.cardNumber}
          </p>
          <div className="mt-2 flex items-center justify-between">
            <Badge tone="neutral">
              {game.emoji} {game.short}
            </Badge>
            <span className="text-xs font-bold text-slate-300">
              {gbp(card.marketValue)}
            </span>
          </div>
        </div>
      </Card>
    </Link>
  );
}

export function ListingTile({ listing }: { listing: Listing }) {
  const { card } = listing;
  const game = gameInfo(card.game);
  const conditionLabel: Record<Listing["condition"], string> = {
    raw: "Raw",
    "ai-graded": `AI ${card.grade}`,
    psa: `PSA ${Math.round(card.grade)}`,
    bgs: `BGS ${card.grade}`,
    cgc: `CGC ${card.grade}`,
  };
  return (
    <Card className="group flex flex-col overflow-hidden p-3 transition-colors hover:border-brand-500/50">
      <div className="relative">
        <CardArt hue={card.imageHue} name={card.name} setName={card.setName} imageUrl={card.imageUrl} />
        <div className="absolute left-2 top-2">
          <Badge tone={listing.condition === "ai-graded" ? "brand" : "neutral"}>
            {conditionLabel[listing.condition]}
          </Badge>
        </div>
      </div>
      <div className="mt-3 flex flex-1 flex-col">
        <p className="truncate text-sm font-bold text-white">{card.name}</p>
        <p className="truncate text-xs text-slate-500">
          {card.setName} · {game.short} · {card.year}
        </p>
        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
          <span className="font-semibold text-slate-300">{listing.seller}</span>
          {listing.dealerBadge && (
            <span title="Verified dealer">
              <BadgeCheck size={13} className="text-brand-400" />
            </span>
          )}
          <span>★ {listing.sellerRating}</span>
          <span>({listing.sellerSales})</span>
        </div>
        <div className="mt-auto flex items-end justify-between pt-3">
          <div>
            <p className="text-lg font-extrabold text-white">{gbp(listing.price)}</p>
            <p className="text-[10px] text-slate-500">
              listed {relativeTime(listing.listedAt)} · {listing.shipsFrom}
            </p>
          </div>
          <span className="flex items-center gap-1 text-[11px] text-slate-500">
            <Eye size={12} /> {listing.watchers}
          </span>
        </div>
      </div>
    </Card>
  );
}

export function gradeSummary(card: GradedCard): string {
  return `${card.grade} ${gradeLabel(card.grade)}`;
}
