// Blog content for /blog and /blog/[slug]. Route-local data — not shared
// outside this directory. All copy is original.

export interface BlogSection {
  heading?: string;
  paragraphs: string[];
}

export type BlogCategory = "Guides" | "Grading" | "Product News" | "Industry";

export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: BlogCategory;
  date: string; // ISO
  readMins: number;
  hue: number; // deterministic banner gradient hue
  tags: string[];
  takeaways: string[];
  sections: BlogSection[];
}

// Newest first — the index treats BLOG_POSTS[0] as the featured post.
export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "how-ai-card-grading-works",
    title: "How AI Card Grading Works: A Complete Guide",
    excerpt:
      "From two photographs to a 1–10 grade with four sub-grades in about 30 seconds — here is what actually happens inside the model, and how to get the cleanest possible read on your cards.",
    category: "Guides",
    date: "2026-06-24T09:00:00Z",
    readMins: 8,
    hue: 214,
    tags: ["AI grading", "Computer vision", "Sub-grades"],
    takeaways: [
      "Four independent computer-vision models score centering, corners, edges and surface, then combine into one 1–10 grade.",
      "Across 93,000+ cards graded the average grade is 8.6 — and only 19% reach gem mint.",
      "PSA probability estimates land within one point of the eventual PSA grade more than 90% of the time.",
      "Every new account includes 1 free credit, and further credits start from £0.99.",
    ],
    sections: [
      {
        paragraphs: [
          "For decades, knowing what your card was really worth meant posting it away, paying a professional grading fee and waiting weeks for a stranger with a loupe to send back a number. TCGrader compresses that entire process into roughly 30 seconds: photograph the front and back of your card, upload both images, and a set of computer-vision models returns a 1–10 grade, four sub-grades and an estimated market value while you are still holding the card.",
          "This guide walks through exactly what happens between the moment your photos land on our servers and the moment your report appears — no black box, no hand-waving.",
        ],
      },
      {
        heading: "What the models actually look at",
        paragraphs: [
          "Rather than one giant model producing one opinion, TCGrader runs four independent analyses — one per attribute. The centering model finds the print edges on both sides and measures every border to a fraction of a millimetre, expressing the result as the familiar left/right and top/bottom ratios. The corner model crops all four corners and inspects each at a magnification far beyond what a human grader uses, hunting for whitening, fraying and rounding.",
          "The edge model traces the full perimeter of the card looking for chipping and exposed card stock, while the surface model sweeps both faces for scratches, print lines, holo scuffing, indentations and staining. Because each attribute is scored independently, a beautifully centred card with one soft corner gets exactly the report it deserves — the strong attributes do not paper over the weak one.",
        ],
      },
      {
        heading: "From four sub-grades to one final grade",
        paragraphs: [
          "The four sub-grades combine into a single overall grade on a 1–10 scale with half-point steps, weighted the way professional graders weight them — and, crucially, the weakest attribute drags hardest. That strictness shows up in our population data: across the 93,000+ cards graded on TCGrader so far, the average grade is 8.6, and only 19% of cards reach gem mint. If the model hands you a 9.5, it has earned it.",
        ],
      },
      {
        heading: "PSA probability, explained",
        paragraphs: [
          "Alongside your grade, every report includes an estimate of how the card would likely fare at PSA — the probability of a 10, a 9 and so on. These estimates come from cross-referencing your card's measurements against thousands of professionally graded comparables. In our benchmarking, the AI grade lands within one point of the eventual PSA grade more than 90% of the time, and matches it exactly around 70% of the time.",
        ],
      },
      {
        heading: "Getting the cleanest read",
        paragraphs: [
          "The model is only as good as your photos. Shoot straight-on in even, diffuse light — daylight near a window works well — and take the card out of its sleeve, because plastic glare reads as surface noise. If a photo is too blurry or skewed to grade reliably, we flag it before spending your credit rather than guessing.",
        ],
      },
      {
        heading: "Try it on your own cards",
        paragraphs: [
          "TCGrader supports Pokémon, Magic: The Gathering, Yu-Gi-Oh!, sports cards, One Piece and Disney Lorcana, with more games on the way. Every new account includes 1 free grade credit, and additional credits start from £0.99 — so the card you have been wondering about can have an answer in the next minute.",
        ],
      },
    ],
  },
  {
    slug: "ai-vs-psa-grading-accuracy",
    title: "AI vs PSA Grading: How Accurate is AI Card Grading?",
    excerpt:
      "We benchmark our AI grades against professional PSA results. Here is where the model agrees, where it argues, and how smart collectors use both together.",
    category: "Grading",
    date: "2026-05-19T09:00:00Z",
    readMins: 7,
    hue: 266,
    tags: ["PSA", "Accuracy", "Benchmarks"],
    takeaways: [
      "AI grades land within one point of PSA more than 90% of the time; exact matches run around 70%.",
      "Agreement is strongest on centering and corners — the most measurable attributes.",
      "AI grading is a pre-grade, not a slab: use it to decide which cards deserve professional submission.",
    ],
    sections: [
      {
        paragraphs: [
          "It is the first question every collector asks, and it deserves a straight answer: if an algorithm grades my card in 30 seconds, why should I trust it against a professional grader with years of experience? The honest response is that you should not take it on faith — you should look at the data. So we published ours.",
        ],
      },
      {
        heading: "How we measure accuracy",
        paragraphs: [
          "Plenty of cards graded on TCGrader later go off to PSA, and when their owners share the returned grades we get a growing benchmark set: the AI's call versus the professional verdict, card by card, across every supported game and era. It is the most demanding test available, because PSA graders see the physical card under controlled lighting — the AI sees only your two photographs.",
        ],
      },
      {
        heading: "The results",
        paragraphs: [
          "Across that benchmark, the AI grade lands within one point of the PSA grade more than 90% of the time, and matches it exactly around 70% of the time. Agreement is strongest on centering and corners, which are fundamentally measurement problems — a border ratio is a border ratio whether a human or a model reads it. The remaining daylight is mostly on surface, where slab-room lighting can reveal or forgive a scuff, and where PSA's notion of eye appeal introduces genuine human subjectivity.",
        ],
      },
      {
        heading: "What the AI does better",
        paragraphs: [
          "Consistency, speed and cost. The model applies identical thresholds to the first card of the day and the ten-thousandth — there is no tired-Friday-afternoon variance. A grade takes about 30 seconds instead of weeks in a queue, and credits start from £0.99 against £15 or more per card for professional submission. That changes what is worth grading: with AI you can grade an entire binder, not just the obvious hits.",
        ],
      },
      {
        heading: "What PSA still gives you",
        paragraphs: [
          "A slab. Professional grading wraps your card in a tamper-evident case with a recognised label, and that label carries decades of market trust — auction houses, marketplaces and buyers price PSA-graded cards with confidence an unslabbed card cannot match. An AI grade is a condition report, not a case, and we are clear-eyed that for high-value cards the slab premium is real.",
        ],
      },
      {
        heading: "The sensible workflow",
        paragraphs: [
          "This is not AI versus PSA — it is AI before PSA. Pre-grade everything cheaply, read the PSA probability estimates, and send off only the cards with a genuine shot at the grade that justifies the fee. Your gem candidates go in the post; your 7s stay home and save you the money. Every new account includes a free credit, so the experiment costs nothing to start.",
        ],
      },
    ],
  },
  {
    slug: "future-of-card-grading",
    title: "The Future of Card Grading: Why AI is Changing the Game",
    excerpt:
      "Grading queues, rising fees and inconsistent eyes exposed the limits of the old model. Here is what changes when a grade takes 30 seconds instead of three months.",
    category: "Industry",
    date: "2026-04-28T09:00:00Z",
    readMins: 6,
    hue: 32,
    tags: ["Industry", "AI grading", "Opinion"],
    takeaways: [
      "The grading boom exposed a human bottleneck: trained eyes do not scale.",
      "Instant grading turns condition from an occasional event into a routine check — before buying, trading or listing.",
      "Every card graded sharpens the model: 93,000+ cards and counting.",
    ],
    sections: [
      {
        paragraphs: [
          "When the collecting boom peaked, the grading industry hit a wall. Backlogs stretched past a year, submission fees multiplied overnight, and services suspended whole tiers just to dig out of the queue. None of that happened because grading companies were careless — it happened because the model itself has a hard ceiling: every card must pass under a small number of professionally trained eyes.",
        ],
      },
      {
        heading: "The bottleneck was always human",
        paragraphs: [
          "You cannot mint experienced graders fast enough to absorb a demand spike, and every new hire grades a little differently from the last. The result is the double frustration collectors know well: long waits, and grades that can vary with who happened to pick up your card. Consistency at scale is precisely the problem machines are good at and humans are not.",
        ],
      },
      {
        heading: "What changes when grading is instant",
        paragraphs: [
          "When a grade costs pennies and takes 30 seconds, condition stops being an occasional ceremony and becomes a routine check. You grade before you buy a raw card, not after. You grade mid-trade at a card show, both phones out. You grade your whole collection on a rainy Sunday and discover which sleeves have been hiding gems. Grading shifts from an event you plan around to a tool you reach for — the way price-checking became effortless a decade ago.",
        ],
      },
      {
        heading: "The data flywheel",
        paragraphs: [
          "There is a quieter shift underneath: every card graded makes the system smarter. TCGrader has now graded more than 93,000 cards, with an average grade of 8.6 and only 19% reaching gem mint — population-style data that once took grading companies decades to accumulate. That flywheel feeds directly back into accuracy, and into the PSA probability estimates collectors use to plan submissions.",
        ],
      },
      {
        heading: "Not a replacement — a re-ordering",
        paragraphs: [
          "None of this makes the slab obsolete. High-value cards will keep going to professional graders for the tamper-evident case and the market trust that comes with it. What changes is the order of operations: AI becomes the filter that decides what is worth slabbing, and the condition layer for the vast majority of cards that were never going to be submitted at all. The future is not AI or human graders — it is AI in front of them, and we think that future has already started.",
        ],
      },
    ],
  },
  {
    slug: "tcgrader-marketplace-launch",
    title: "TCGrader Marketplace Launch: Buy and Sell Graded Cards",
    excerpt:
      "The TCGrader Marketplace is live. Every AI-graded listing links to its full condition report, payments sit in Stripe escrow until delivery is confirmed, and fees start from just 1%.",
    category: "Product News",
    date: "2026-03-18T09:00:00Z",
    readMins: 5,
    hue: 152,
    tags: ["Marketplace", "Announcement", "Escrow"],
    takeaways: [
      "Every AI-graded listing links to a full condition report with all four sub-grades.",
      "Payments are processed by Stripe and held in escrow until the buyer confirms delivery.",
      "Marketplace fees are transparent by plan: 10% free, 5% Collector, 2.5% Pro Seller, 1% Dealer.",
    ],
    sections: [
      {
        paragraphs: [
          "Today we are switching on the TCGrader Marketplace for every account. From this morning you can list any card in your collection for sale, browse listings from collectors and verified dealers worldwide, and buy with the one thing card marketplaces have always lacked: a real, inspectable condition report attached to the listing.",
        ],
      },
      {
        heading: "Every listing backed by a grade report",
        paragraphs: [
          "The oldest problem in online card sales is that 'near mint' means whatever the seller wants it to mean, and three photographs under warm kitchen lighting hide a lot. On the TCGrader Marketplace, every AI-graded listing links straight to its full grade report — the overall grade plus individual sub-grades for centering, corners, edges and surface, with every detected flaw annotated on the card photos. Buyers see exactly what the model saw before they spend a penny.",
        ],
      },
      {
        heading: "Escrow on every order",
        paragraphs: [
          "Trust cuts both ways, so payment does too. Every marketplace transaction is processed by Stripe and held in escrow: the seller does not receive funds until the buyer confirms the card arrived as described, and buyers are covered if it never turns up or turns up wrong. No informal bank transfers, no crossed fingers — the money moves when both sides are satisfied.",
        ],
      },
      {
        heading: "Transparent fees, from 1%",
        paragraphs: [
          "We are also publishing the entire fee schedule up front. Free accounts pay a 10% final-value fee, Collector subscribers pay 5%, Pro Sellers pay 2.5%, and Dealers pay just 1%. There are no listing fees, no monthly shop rental and no surprise payment surcharges — the number on your plan is the number you pay.",
        ],
      },
      {
        heading: "A market that opens busy",
        paragraphs: [
          "The Marketplace does not launch into an empty room. 74,355 active collectors browse TCGrader daily, and more than 93,000 cards have already been graded on the platform — a deep pool of report-backed inventory ready to list across Pokémon, Magic: The Gathering, Yu-Gi-Oh!, sports, One Piece and Disney Lorcana.",
          "Listing takes a couple of clicks from any card in your collection: set a price, choose your shipping regions, and your grade report travels with the listing automatically. We cannot wait to see what changes hands first.",
        ],
      },
    ],
  },
  {
    slug: "pokemon-card-grading-costs-2026",
    title: "Pokémon Card Grading Costs 2026: PSA vs BGS vs CGC Compared",
    excerpt:
      "What professional grading really costs UK collectors in 2026 — service by service — and how a £0.99 pre-grade can save you hundreds on a single submission.",
    category: "Guides",
    date: "2026-02-10T09:00:00Z",
    readMins: 9,
    hue: 350,
    tags: ["Pokémon", "PSA", "BGS", "CGC", "Costs"],
    takeaways: [
      "Expect roughly £15–£25 per card at PSA, £20+ at BGS and £12–£18 at CGC on standard UK routes before shipping.",
      "The hidden costs — insured shipping, middlemen fees and months of waiting — often exceed the headline fee.",
      "Pre-grading a submission from £0.99 per card lets you post only the genuine gem candidates.",
    ],
    sections: [
      {
        paragraphs: [
          "Grading a Pokémon card in the UK in 2026 is cheaper than it was at the height of the boom, but it is still a real investment — and the headline fee is only part of the bill. This guide breaks down what the three major services actually cost, where the hidden charges hide, and how to make sure the cards you post are the ones worth posting.",
        ],
      },
      {
        heading: "PSA: the market standard",
        paragraphs: [
          "PSA remains the label with the deepest market recognition, and it is priced accordingly. Going through the usual UK submission routes, expect to pay roughly £15–£25 per card at the value tiers, with turnaround typically running one to three months depending on service level. The payoff is liquidity: a PSA 10 Pokémon card consistently commands the strongest premium at resale, which is why the label dominates high-end auctions.",
        ],
      },
      {
        heading: "BGS: sub-grades on the label",
        paragraphs: [
          "Beckett generally comes in around £20 and up per card on comparable tiers. Its distinguishing feature is printed sub-grades — centering, corners, edges and surface on the label itself — and the near-mythical black label for a card that scores perfect 10s across the board. For most raw Pokémon cards the BGS premium only pays off at the very top of the condition curve.",
        ],
      },
      {
        heading: "CGC: the value option",
        paragraphs: [
          "CGC is usually the cheapest of the three, at roughly £12–£18 per card on standard service, and its acceptance among Pokémon collectors has grown steadily. Resale premiums still trail PSA for equivalent grades, so the calculation is straightforward: lower cost in, somewhat lower price out. For mid-value cards where a PSA fee would eat the margin, CGC often makes the maths work.",
        ],
      },
      {
        heading: "The hidden costs nobody quotes",
        paragraphs: [
          "Whatever service you choose, the invoice does not stop at the grading fee. Tracked and insured shipping both ways adds real money on international submissions, UK middlemen and group submissions take their cut, and your cards — and capital — are locked away for weeks or months. Worst of all, grading fees are not refundable when the verdict disappoints: a £20 fee on a card that comes back an 8 and sells for £30 is a losing trade you paid for in advance.",
        ],
      },
      {
        heading: "How pre-grading changes the maths",
        paragraphs: [
          "This is exactly where AI pre-grading earns its keep. Say you have 20 candidate cards: grading all of them professionally at £20 each costs £400 before shipping. Pre-grade all 20 on TCGrader from £0.99 per card instead, read the PSA probability estimates, and you might find only four are genuine gem candidates — remembering that across 93,000+ cards graded here, only 19% reach gem mint. Submit those four, keep the rest raw, and you have spent about £100 instead of £400 for a better-targeted submission. Your first credit is free, so the maths can start today.",
        ],
      },
    ],
  },
];
