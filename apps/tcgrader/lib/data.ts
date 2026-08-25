import type {
  Alert,
  AlertEvent,
  CollectionCategory,
  FaqItem,
  Game,
  GameInfo,
  GradedCard,
  HelpArticle,
  Listing,
  MasterSet,
  PortfolioPoint,
  PricingTier,
} from "./types";

// Deterministic PRNG so server and client render identical data.
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const GAMES: GameInfo[] = [
  {
    slug: "pokemon",
    name: "Pokémon",
    short: "Pokémon",
    emoji: "⚡",
    blurb:
      "Every set from Base Set to the latest releases — instant AI grades with detailed condition reports.",
  },
  {
    slug: "magic",
    name: "Magic: The Gathering",
    short: "MTG",
    emoji: "🔮",
    blurb:
      "From Alpha rarities to Modern staples, grade Magic cards in seconds with computer-vision precision.",
  },
  {
    slug: "yugioh",
    name: "Yu-Gi-Oh!",
    short: "Yu-Gi-Oh!",
    emoji: "🐉",
    blurb:
      "Grade tournament staples and vintage holos alike with AI analysis tuned for Yu-Gi-Oh! print quality.",
  },
  {
    slug: "sports",
    name: "Sports Cards",
    short: "Sports",
    emoji: "🏆",
    blurb:
      "Baseball, basketball, football and more — assess rookies and vintage cardboard instantly.",
  },
  {
    slug: "onepiece",
    name: "One Piece",
    short: "One Piece",
    emoji: "🏴‍☠️",
    blurb:
      "The fastest-growing TCG. Grade leaders, alt arts and manga rares before you buy or sell.",
  },
  {
    slug: "lorcana",
    name: "Disney Lorcana",
    short: "Lorcana",
    emoji: "✨",
    blurb:
      "Enchanted rares deserve careful eyes. AI grading tuned for Lorcana foiling and print lines.",
  },
];

// Real card artwork, loaded by the BROWSER from public CDNs (predictable
// pokemontcg.io URLs, Scryfall's named-card image endpoint, YGOPRODeck
// passcode images). Cards without a known-stable URL keep the generated
// placeholder; run scripts/fetch-real-data.mjs locally to fill/refresh
// images and live prices from the public APIs.
const ptcg = (setId: string, num: number) =>
  `https://images.pokemontcg.io/${setId}/${num}_hires.png`;
const scryfall = (name: string) =>
  `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}&format=image&version=normal`;
const ygo = (passcode: number) =>
  `https://images.ygoprodeck.com/images/cards/${passcode}.jpg`;

const CARD_SEEDS: Array<{
  name: string;
  setName: string;
  cardNumber: string;
  game: Game;
  year: number;
  rarity: string;
  baseValue: number;
  imageUrl?: string;
}> = [
  { name: "Charizard", setName: "Base Set", cardNumber: "4/102", game: "pokemon", year: 1999, rarity: "Holo Rare", baseValue: 420, imageUrl: ptcg("base1", 4) },
  { name: "Umbreon VMAX (Alt Art)", setName: "Evolving Skies", cardNumber: "215/203", game: "pokemon", year: 2021, rarity: "Secret Rare", baseValue: 610, imageUrl: ptcg("swsh7", 215) },
  { name: "Charizard VMAX", setName: "Champion's Path", cardNumber: "074/073", game: "pokemon", year: 2020, rarity: "Secret Rare", baseValue: 95, imageUrl: ptcg("swsh35", 74) },
  { name: "Umbreon V (Alt Art)", setName: "Evolving Skies", cardNumber: "189/203", game: "pokemon", year: 2021, rarity: "Ultra Rare", baseValue: 120, imageUrl: ptcg("swsh7", 189) },
  { name: "Giratina V (Alt Art)", setName: "Lost Origin", cardNumber: "186/196", game: "pokemon", year: 2022, rarity: "Alt Art", baseValue: 240, imageUrl: ptcg("swsh11", 186) },
  { name: "Charizard ex SIR", setName: "Obsidian Flames", cardNumber: "223/197", game: "pokemon", year: 2023, rarity: "Special Illustration Rare", baseValue: 155, imageUrl: ptcg("sv3", 223) },
  { name: "Mew ex SIR", setName: "151", cardNumber: "205/165", game: "pokemon", year: 2023, rarity: "Special Illustration Rare", baseValue: 96, imageUrl: ptcg("sv3pt5", 205) },
  { name: "Black Lotus", setName: "Vintage Reserved", cardNumber: "232", game: "magic", year: 1993, rarity: "Rare", baseValue: 2400, imageUrl: scryfall("Black Lotus") },
  { name: "Ragavan, Nimble Pilferer", setName: "Modern Horizons 2", cardNumber: "138", game: "magic", year: 2021, rarity: "Mythic", baseValue: 55, imageUrl: scryfall("Ragavan, Nimble Pilferer") },
  { name: "Sheoldred, the Apocalypse", setName: "Dominaria United", cardNumber: "107", game: "magic", year: 2022, rarity: "Mythic", baseValue: 72, imageUrl: scryfall("Sheoldred, the Apocalypse") },
  { name: "Blue-Eyes White Dragon", setName: "LOB 1st Edition", cardNumber: "LOB-001", game: "yugioh", year: 2002, rarity: "Ultra Rare", baseValue: 380, imageUrl: ygo(89631139) },
  { name: "Dark Magician Girl", setName: "Magician's Force", cardNumber: "MFC-000", game: "yugioh", year: 2003, rarity: "Secret Rare", baseValue: 290, imageUrl: ygo(38033121) },
  { name: "Michael Jordan Rookie", setName: "Fleer '86", cardNumber: "#57", game: "sports", year: 1986, rarity: "Base RC", baseValue: 3100 },
  { name: "Victor Wembanyama Prizm RC", setName: "Panini Prizm", cardNumber: "#136", game: "sports", year: 2023, rarity: "Base RC", baseValue: 88 },
  { name: "Lionel Messi Topps Chrome", setName: "Topps Chrome UCL", cardNumber: "#1", game: "sports", year: 2022, rarity: "Refractor", baseValue: 140 },
  { name: "Monkey.D.Luffy (Alt Art)", setName: "Romance Dawn", cardNumber: "OP01-003", game: "onepiece", year: 2022, rarity: "Leader Alt", baseValue: 175 },
  { name: "Shanks (Manga Rare)", setName: "Kingdoms of Intrigue", cardNumber: "OP04-119", game: "onepiece", year: 2023, rarity: "Manga Rare", baseValue: 520 },
  { name: "Elsa, Spirit of Winter", setName: "The First Chapter", cardNumber: "58/204", game: "lorcana", year: 2023, rarity: "Enchanted", baseValue: 310 },
  { name: "Stitch, Rock Star", setName: "The First Chapter", cardNumber: "125/204", game: "lorcana", year: 2023, rarity: "Enchanted", baseValue: 265 },
  { name: "Espeon VMAX (Alt Art)", setName: "Fusion Strike", cardNumber: "270/264", game: "pokemon", year: 2021, rarity: "Secret Rare", baseValue: 340, imageUrl: ptcg("swsh8", 270) },
  { name: "Lugia V (Alt Art)", setName: "Silver Tempest", cardNumber: "186/195", game: "pokemon", year: 2022, rarity: "Alt Art", baseValue: 210, imageUrl: ptcg("swsh12", 186) },
  { name: "Gengar VMAX (Alt Art)", setName: "Fusion Strike", cardNumber: "271/264", game: "pokemon", year: 2021, rarity: "Secret Rare", baseValue: 205, imageUrl: ptcg("swsh8", 271) },
  { name: "Ken Griffey Jr. RC", setName: "Upper Deck '89", cardNumber: "#1", game: "sports", year: 1989, rarity: "Base RC", baseValue: 60 },
  { name: "Blue-Eyes Ultimate Dragon", setName: "Legendary Collection", cardNumber: "LC-01", game: "yugioh", year: 2002, rarity: "Secret Rare", baseValue: 130, imageUrl: ygo(23995346) },
];

const OWNERS = ["cardshark_uk", "gemhunter", "pullrateptw", "mintcondition", "vaultkeeper", "you"];

// Optional live-data overrides written by scripts/fetch-real-data.mjs
// (verified image URLs + live prices, keyed by "name|setName").
// eslint-disable-next-line @typescript-eslint/no-require-imports
import realCards from "./real-cards.json";
const REAL: Record<string, { imageUrl?: string | null; priceGBP?: number | null }> =
  realCards as never;

function makeCards(): GradedCard[] {
  const rnd = mulberry32(20260715);
  return CARD_SEEDS.map((seed, i) => {
    const real = REAL[`${seed.name}|${seed.setName}`];
    if (real?.imageUrl) seed.imageUrl = real.imageUrl;
    if (real?.priceGBP != null && real.priceGBP > 0) seed.baseValue = real.priceGBP;
    const grade = [10, 9.5, 9, 9, 8.5, 8, 7.5, 7][Math.floor(rnd() * 8)] ?? 9;
    const jitter = () => Math.round((grade + (rnd() - 0.35) * 1.4) * 2) / 2;
    const clamp = (v: number) => Math.min(10, Math.max(1, v));
    const sub = {
      centering: clamp(jitter()),
      corners: clamp(jitter()),
      edges: clamp(jitter()),
      surface: clamp(jitter()),
    };
    const p10 = grade >= 9.5 ? 0.42 + rnd() * 0.3 : grade >= 9 ? 0.12 + rnd() * 0.2 : 0.02 + rnd() * 0.05;
    const p9 = grade >= 9 ? 0.35 + rnd() * 0.2 : 0.15 + rnd() * 0.2;
    const rest = Math.max(0, 1 - p10 - p9);
    const day = 1 + Math.floor(rnd() * 28);
    const month = 1 + Math.floor(rnd() * 7);
    return {
      id: `card-${i + 1}`,
      certId: `TCG-${(100000 + i * 7919) % 999983}`,
      ...seed,
      grade,
      subGrades: sub,
      psaProbability: [
        { grade: 10, probability: Math.round(p10 * 100) },
        { grade: 9, probability: Math.round(p9 * 100) },
        { grade: 8, probability: Math.round(rest * 100) },
      ],
      marketValue: Math.round(seed.baseValue * (0.6 + (grade - 7) * 0.18 + rnd() * 0.2)),
      valueChange30d: Math.round((rnd() * 24 - 8) * 10) / 10,
      gradedAt: `2026-0${month}-${String(day).padStart(2, "0")}T10:00:00Z`,
      imageHue: Math.floor(rnd() * 360),
      owner: OWNERS[Math.floor(rnd() * OWNERS.length)] ?? "you",
    };
  });
}

export const CARDS: GradedCard[] = makeCards();

export const MY_CARDS: GradedCard[] = CARDS.filter((_, i) => i % 2 === 0).map(
  (c) => ({ ...c, owner: "you" })
);

function makeListings(): Listing[] {
  const rnd = mulberry32(9042);
  const sellers = [
    { name: "GemVault Cards", rating: 4.9, sales: 1240, dealer: true },
    { name: "NorthLdn Breaks", rating: 4.7, sales: 356, dealer: true },
    { name: "mintymike", rating: 4.8, sales: 89, dealer: false },
    { name: "slabcity", rating: 5.0, sales: 2210, dealer: true },
    { name: "cardloft.uk", rating: 4.6, sales: 178, dealer: false },
    { name: "holo_haven", rating: 4.9, sales: 640, dealer: true },
  ];
  const regions = ["London, UK", "Manchester, UK", "Berlin, DE", "Austin, US", "Tokyo, JP"];
  const conditions = ["ai-graded", "ai-graded", "ai-graded", "psa", "raw", "bgs", "cgc"] as const;
  return CARDS.map((card, i) => {
    const seller = sellers[i % sellers.length]!;
    const day = 1 + Math.floor(rnd() * 28);
    return {
      id: `lst-${i + 1}`,
      card,
      price: Math.round(card.marketValue * (0.88 + rnd() * 0.3)),
      condition: conditions[Math.floor(rnd() * conditions.length)]!,
      seller: seller.name,
      sellerRating: seller.rating,
      sellerSales: seller.sales,
      dealerBadge: seller.dealer,
      listedAt: `2026-07-${String(day).padStart(2, "0")}T09:30:00Z`,
      shipsFrom: regions[i % regions.length]!,
      watchers: Math.floor(rnd() * 40),
    };
  });
}

export const LISTINGS: Listing[] = makeListings();

export const ALERTS: Alert[] = [
  {
    id: "al-1",
    type: "price-above",
    cardName: "Charizard",
    setName: "Base Set",
    game: "pokemon",
    threshold: 500,
    channels: ["email", "push"],
    enabled: true,
    createdAt: "2026-05-02T08:00:00Z",
    lastTriggeredAt: "2026-07-12T14:22:00Z",
    triggerCount: 3,
  },
  {
    id: "al-2",
    type: "price-below",
    cardName: "Umbreon VMAX (Alt Art)",
    setName: "Evolving Skies",
    game: "pokemon",
    threshold: 550,
    channels: ["push"],
    enabled: true,
    createdAt: "2026-05-14T08:00:00Z",
    lastTriggeredAt: "2026-07-08T19:05:00Z",
    triggerCount: 1,
  },
  {
    id: "al-3",
    type: "price-change",
    cardName: "Shanks (Manga Rare)",
    setName: "Kingdoms of Intrigue",
    game: "onepiece",
    threshold: 10,
    channels: ["email", "push", "webhook"],
    enabled: true,
    createdAt: "2026-06-01T08:00:00Z",
    lastTriggeredAt: "2026-07-14T07:41:00Z",
    triggerCount: 6,
  },
  {
    id: "al-4",
    type: "new-listing",
    cardName: "Elsa, Spirit of Winter",
    setName: "The First Chapter",
    game: "lorcana",
    channels: ["push"],
    enabled: false,
    createdAt: "2026-04-20T08:00:00Z",
    triggerCount: 0,
  },
  {
    id: "al-5",
    type: "portfolio-weekly",
    channels: ["email"],
    enabled: true,
    createdAt: "2026-03-11T08:00:00Z",
    lastTriggeredAt: "2026-07-13T09:00:00Z",
    triggerCount: 18,
  },
  {
    id: "al-6",
    type: "sold-listing",
    cardName: "Blue-Eyes White Dragon",
    setName: "LOB 1st Edition",
    game: "yugioh",
    channels: ["email", "webhook"],
    enabled: true,
    createdAt: "2026-06-19T08:00:00Z",
    lastTriggeredAt: "2026-07-10T16:12:00Z",
    triggerCount: 2,
  },
  {
    id: "al-7",
    type: "set-completion",
    setName: "Evolving Skies Master Set",
    game: "pokemon",
    channels: ["push"],
    enabled: true,
    createdAt: "2026-02-05T08:00:00Z",
    lastTriggeredAt: "2026-06-28T11:30:00Z",
    triggerCount: 4,
  },
];

export const ALERT_EVENTS: AlertEvent[] = [
  {
    id: "ev-1",
    alertId: "al-3",
    title: "Shanks (Manga Rare) up 12.4% in 24h",
    detail: "Market price moved £468 → £526. Your threshold: ±10%.",
    firedAt: "2026-07-14T07:41:00Z",
    read: false,
    kind: "price",
  },
  {
    id: "ev-2",
    alertId: "al-1",
    title: "Charizard (Base Set) crossed £500",
    detail: "PSA 9 comparable sales averaging £512 this week.",
    firedAt: "2026-07-12T14:22:00Z",
    read: false,
    kind: "price",
  },
  {
    id: "ev-3",
    alertId: "al-5",
    title: "Weekly portfolio update: +£184 (2.1%)",
    detail: "Your collection is worth £8,942. Biggest mover: Espeon VMAX +9.8%.",
    firedAt: "2026-07-13T09:00:00Z",
    read: true,
    kind: "portfolio",
  },
  {
    id: "ev-4",
    alertId: "al-6",
    title: "A watched card just sold",
    detail: "Blue-Eyes White Dragon (LOB 1st Ed) AI-graded 9 sold for £410 on the marketplace.",
    firedAt: "2026-07-10T16:12:00Z",
    read: true,
    kind: "market",
  },
  {
    id: "ev-5",
    alertId: "al-2",
    title: "Umbreon VMAX dipped below £550",
    detail: "Lowest ask now £538 from a 4.9★ dealer. 3 listings under threshold.",
    firedAt: "2026-07-08T19:05:00Z",
    read: true,
    kind: "price",
  },
  {
    id: "ev-6",
    alertId: "al-7",
    title: "Evolving Skies Master Set 82% complete",
    detail: "You added 4 cards this month. 37 cards remaining to finish the master set.",
    firedAt: "2026-06-28T11:30:00Z",
    read: true,
    kind: "portfolio",
  },
  {
    id: "ev-7",
    alertId: "al-5",
    title: "Grade complete: Mew ex SIR",
    detail: "Your submission graded 9.5 Gem Mint · 34% PSA 10 probability · est. £96.",
    firedAt: "2026-06-25T10:14:00Z",
    read: true,
    kind: "grading",
  },
];

export function portfolioHistory(days: number): PortfolioPoint[] {
  const rnd = mulberry32(777);
  let value = 6400;
  const end = new Date("2026-07-15T00:00:00Z").getTime();
  const all: PortfolioPoint[] = [];
  for (let i = 365; i >= 0; i--) {
    value = Math.max(4000, value * (1 + (rnd() - 0.47) * 0.012));
    all.push({
      date: new Date(end - i * 86_400_000).toISOString().slice(0, 10),
      value,
    });
  }
  // Scale the whole walk so it lands exactly on "today's" value of £8,942 —
  // every time range then agrees on the endpoint without an artificial spike.
  const final = all[all.length - 1]?.value ?? 1;
  const factor = 8942 / final;
  return all
    .slice(-days)
    .map((p) => ({ date: p.date, value: Math.round(p.value * factor) }));
}

export const COLLECTION_CATEGORIES: CollectionCategory[] = [
  { game: "pokemon", cards: 64, value: 4820, profitLoss: 312 },
  { game: "onepiece", cards: 18, value: 1610, profitLoss: 148 },
  { game: "sports", cards: 12, value: 1274, profitLoss: -62 },
  { game: "yugioh", cards: 15, value: 690, profitLoss: 25 },
  { game: "lorcana", cards: 9, value: 548, profitLoss: 71 },
];

export const MASTER_SETS: MasterSet[] = [
  { id: "ms-1", name: "Evolving Skies", game: "pokemon", owned: 169, total: 206 },
  { id: "ms-2", name: "Lost Origin", game: "pokemon", owned: 122, total: 217 },
  { id: "ms-3", name: "Romance Dawn", game: "onepiece", owned: 98, total: 121 },
  { id: "ms-4", name: "The First Chapter", game: "lorcana", owned: 141, total: 216 },
];

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "explorer",
    name: "Explorer",
    monthly: "Free",
    tagline: "Start grading today — your first credit is on us.",
    gradesPerMonth: 1,
    marketplaceFee: "10% marketplace fee",
    features: [
      "1 free AI grade credit on signup",
      "Buy credits from £0.99 each",
      "Centering, corners, edges & surface report",
      "View authentication results",
      "Read all groups and posts",
      "Limited posting (3 posts/month)",
      "Earn basic points",
    ],
    highlighted: false,
    cta: "Get started free",
  },
  {
    id: "collector",
    name: "Collector",
    badge: "Most Popular",
    monthly: "£9.99",
    annual: "£99.99/year",
    annualSavings: "Save £20/year",
    tagline: "For collectors who grade every pull.",
    gradesPerMonth: 25,
    marketplaceFee: "Reduced 5% marketplace fee",
    features: [
      "25 AI grades per month",
      "Standard queue",
      "Full grading history",
      "Basic grading analytics",
      "List items for sale",
      "Message buyers & sellers",
      "Standard listing visibility",
      "Unlimited posting & create groups",
      "Vote on card authenticity",
      "Earn full reward points",
      "Convert points to grading credits",
    ],
    highlighted: true,
    cta: "Start Collector",
  },
  {
    id: "pro-seller",
    name: "Pro Seller",
    monthly: "£19.99",
    annual: "£199.99/year",
    annualSavings: "Save £40/year",
    tagline: "Priority tools and analytics for volume sellers.",
    gradesPerMonth: 75,
    marketplaceFee: "Reduced 2.5% marketplace fee",
    features: [
      "75 AI grades per month",
      "Priority queue",
      "Bulk upload tools",
      "Featured listing boost",
      "Seller Pro badge",
      "Advanced seller analytics",
      "Early access to new features",
      "Pro badge in community",
      "Pinned posts in owned groups",
      "Higher authentication weight",
      "Authentication leaderboard",
      "Enhanced reward multiplier",
    ],
    highlighted: false,
    cta: "Go Pro",
  },
  {
    id: "dealer",
    name: "Dealer",
    badge: "NEW",
    monthly: "£499.99",
    annual: "£499.99/year",
    annualSavings: "Save £100/year",
    annualOnly: true,
    tagline: "For high-volume sellers, stores & data-driven collectors.",
    gradesPerMonth: 250,
    marketplaceFee: "Reduced 1% marketplace fee",
    features: [
      "250 AI grades per month",
      "Fast-track priority queue",
      "CSV batch grading & data export",
      "Portfolio dashboard & sync",
      "PSA probability estimates",
      "Priority listing placement",
      "Dealer badge",
      "Advanced seller analytics",
      "Repricing insights",
      "Full REST API access & API keys",
      "Bulk grading via API + bonus credits",
      "Webhook notifications & fraud alerts",
    ],
    highlighted: false,
    cta: "Contact sales",
  },
];

export const SITE_STATS = {
  cardsGraded: "93,000+",
  averageGrade: "8.6",
  gemMintRate: "19%",
  dailyCollectors: "74,355",
  psaWithinOnePoint: "90%",
  psaExactMatch: "70%",
  gradeTimeSeconds: 30,
};

export const HELP_ARTICLES: HelpArticle[] = [
  { slug: "how-to-grade-a-card", title: "How to grade a card", category: "Grading", summary: "Upload clear, well-lit photos of the front and back and get your grade in about 30 seconds." },
  { slug: "how-grading-works", title: "How AI grading works", category: "Grading", summary: "What our computer-vision models look at and how the four sub-grades combine into your final grade." },
  { slug: "photo-tips", title: "Taking photos that grade accurately", category: "Grading", summary: "Lighting, angles and backgrounds — get the sharpest possible read on your card." },
  { slug: "psa-probability", title: "Understanding PSA probability estimates", category: "Grading", summary: "How we estimate the odds your card comes back a PSA 10, 9 or 8." },
  { slug: "master-sets", title: "Tracking Master Sets", category: "Collection", summary: "Pick a set and let scanned cards match automatically while seeing your completion at a glance." },
  { slug: "portfolio-chart", title: "Your portfolio value chart", category: "Collection", summary: "Collection value over time, updated daily, with profit and loss per category and time range." },
  { slug: "pdf-certificates", title: "Exporting PDF certificates", category: "Collection", summary: "Export certificates straight from your collection — both card sides and all details included." },
  { slug: "sell-a-card", title: "Sell a card", category: "Marketplace", summary: "Listing your graded cards, marketplace fees by plan, and getting paid through escrow." },
  { slug: "escrow", title: "How escrow payments protect you", category: "Marketplace", summary: "Payments are processed by Stripe and held until the buyer confirms the card arrived as described." },
  { slug: "shipping", title: "Shipping graded cards safely", category: "Marketplace", summary: "Packaging standards and tracked international shipping." },
  { slug: "credits", title: "Grade credits & top-ups", category: "Subscriptions", summary: "1 credit = 1 grade. Buy credits from £0.99 each or subscribe for monthly credits." },
  { slug: "cancel-subscription", title: "Cancel subscription", category: "Subscriptions", summary: "Upgrade, downgrade or cancel at any time from account settings." },
  { slug: "delete-account", title: "Delete account", category: "Troubleshooting", summary: "Permanently remove your account, collection and personal data." },
  { slug: "contacting-support", title: "Contact support", category: "Troubleshooting", summary: "Email support@tcgrader.com — responses within 24 hours, typically under 4 during business hours." },
  { slug: "alerts-setup", title: "Notifications & weekly portfolio updates", category: "Subscriptions", summary: "Optional weekly portfolio updates with your profit or loss, plus reminders — all adjustable in Settings." },
  { slug: "api-keys", title: "API keys & bulk grading (Dealer)", category: "Troubleshooting", summary: "Authenticate with your API key, grade in bulk via the REST API and receive webhook notifications." },
];

export const POPULAR_HELP_TOPICS = [
  "How to grade a card",
  "Cancel subscription",
  "Delete account",
  "Sell a card",
  "Contact support",
];

export const FAQS: FaqItem[] = [
  {
    q: "Is TCGrader really free to try?",
    a: "Yes — signing up is free and every new account gets 1 free grade credit, so you can grade your first card without paying anything.",
  },
  {
    q: "Which card games can I grade?",
    a: "Pokémon, Magic: The Gathering, Yu-Gi-Oh!, sports cards, One Piece and Disney Lorcana — with more games added regularly.",
  },
  {
    q: "How accurate is the AI grade?",
    a: "Our computer-vision models analyse centering, corners, edges and surface at a level of detail the naked eye can miss, and cross-reference thousands of professionally graded comparables to estimate PSA outcome probabilities.",
  },
  {
    q: "Does an AI grade replace PSA or BGS?",
    a: "No — it's a pre-grade. Use it to decide which cards are worth the cost and wait of professional submission, and to buy and sell with more confidence.",
  },
  {
    q: "How does the marketplace protect buyers?",
    a: "Payments are held in escrow until you confirm the card arrived as described, and every AI-graded listing links to its full condition report.",
  },
  {
    q: "Can I export certificates?",
    a: "Yes — export a PDF certificate for any card in your collection showing both sides, all sub-grades and the full report.",
  },
];

export const GRADE_STEPS = [
  {
    title: "Snap both sides",
    body: "Photograph the front and back of your card — or upload existing photos. No special rig needed.",
  },
  {
    title: "AI analyses your card",
    body: "Computer vision inspects centering, corners, edges and surface in seconds, at sub-millimetre detail.",
  },
  {
    title: "Get your grade & value",
    body: "Receive a 1–10 grade with four sub-grades, PSA probability estimates and live market value.",
  },
];

export function gameInfo(slug: Game): GameInfo {
  return GAMES.find((g) => g.slug === slug) ?? GAMES[0]!;
}
