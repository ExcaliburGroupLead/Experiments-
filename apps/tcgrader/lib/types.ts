export type Game =
  | "pokemon"
  | "magic"
  | "yugioh"
  | "sports"
  | "onepiece"
  | "lorcana";

export interface GameInfo {
  slug: Game;
  name: string;
  short: string;
  emoji: string;
  blurb: string;
}

export interface SubGrades {
  centering: number;
  corners: number;
  edges: number;
  surface: number;
}

export interface GradedCard {
  id: string;
  certId: string;
  name: string;
  setName: string;
  cardNumber: string;
  game: Game;
  year: number;
  rarity: string;
  grade: number; // 1–10, half grades allowed
  subGrades: SubGrades;
  psaProbability: { grade: number; probability: number }[];
  marketValue: number; // GBP
  valueChange30d: number; // percent
  gradedAt: string; // ISO date
  imageHue: number; // fallback placeholder art when no imageUrl
  imageUrl?: string; // real card artwork (loaded client-side from public CDNs)
  owner: string;
}

export type ListingCondition = "raw" | "ai-graded" | "psa" | "bgs" | "cgc";

export interface Listing {
  id: string;
  card: GradedCard;
  price: number; // GBP
  condition: ListingCondition;
  seller: string;
  sellerRating: number; // 0–5
  sellerSales: number;
  dealerBadge: boolean;
  listedAt: string;
  shipsFrom: string;
  watchers: number;
}

export type AlertType =
  | "price-above"
  | "price-below"
  | "price-change"
  | "new-listing"
  | "sold-listing"
  | "portfolio-weekly"
  | "grade-complete"
  | "set-completion";

export type AlertChannel = "email" | "push" | "webhook";

export interface Alert {
  id: string;
  type: AlertType;
  cardName?: string;
  setName?: string;
  game?: Game;
  threshold?: number; // price or percent depending on type
  channels: AlertChannel[];
  enabled: boolean;
  createdAt: string;
  lastTriggeredAt?: string;
  triggerCount: number;
}

export interface AlertEvent {
  id: string;
  alertId: string;
  title: string;
  detail: string;
  firedAt: string;
  read: boolean;
  kind: "price" | "market" | "portfolio" | "grading" | "system";
}

export interface PortfolioPoint {
  date: string;
  value: number;
}

export interface CollectionCategory {
  game: Game;
  cards: number;
  value: number;
  profitLoss: number; // GBP over selected range
}

export interface MasterSet {
  id: string;
  name: string;
  game: Game;
  owned: number;
  total: number;
}

export interface PricingTier {
  id: string;
  name: string;
  badge?: string; // e.g. "Most Popular", "NEW"
  monthly: string; // display price per month, or "Free"
  annual?: string; // display price per year
  annualSavings?: string; // e.g. "Save £20/year"
  annualOnly?: boolean;
  tagline: string;
  gradesPerMonth: number;
  marketplaceFee: string;
  features: string[];
  highlighted: boolean;
  cta: string;
}

export interface HelpArticle {
  slug: string;
  title: string;
  category: string;
  summary: string;
}

export interface FaqItem {
  q: string;
  a: string;
}
