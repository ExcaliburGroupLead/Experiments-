#!/usr/bin/env node
// Refreshes real card data (verified image URLs + live market prices) from
// public APIs into lib/real-cards.json. Run this LOCALLY (the APIs are not
// reachable from every sandbox):
//
//   node apps/tcgrader/scripts/fetch-real-data.mjs
//
// Sources:
//   - Pokemon:  https://api.pokemontcg.io/v2  (images + TCGplayer/cardmarket prices)
//   - Magic:    https://api.scryfall.com      (images + prices)
//   - Yu-Gi-Oh: https://db.ygoprodeck.com     (images + prices)

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "lib", "real-cards.json");
const GBP_PER_USD = 0.79;
const GBP_PER_EUR = 0.85;

const QUERIES = [
  { key: "Charizard|Base Set", api: "ptcg", q: "base1-4" },
  { key: "Umbreon VMAX (Alt Art)|Evolving Skies", api: "ptcg", q: "swsh7-215" },
  { key: "Charizard VMAX|Champion's Path", api: "ptcg", q: "swsh35-74" },
  { key: "Umbreon V (Alt Art)|Evolving Skies", api: "ptcg", q: "swsh7-189" },
  { key: "Giratina V (Alt Art)|Lost Origin", api: "ptcg", q: "swsh11-186" },
  { key: "Charizard ex SIR|Obsidian Flames", api: "ptcg", q: "sv3-223" },
  { key: "Mew ex SIR|151", api: "ptcg", q: "sv3pt5-205" },
  { key: "Espeon VMAX (Alt Art)|Fusion Strike", api: "ptcg", q: "swsh8-270" },
  { key: "Lugia V (Alt Art)|Silver Tempest", api: "ptcg", q: "swsh12-186" },
  { key: "Gengar VMAX (Alt Art)|Fusion Strike", api: "ptcg", q: "swsh8-271" },
  { key: "Black Lotus|Vintage Reserved", api: "scryfall", q: "Black Lotus" },
  { key: "Ragavan, Nimble Pilferer|Modern Horizons 2", api: "scryfall", q: "Ragavan, Nimble Pilferer" },
  { key: "Sheoldred, the Apocalypse|Dominaria United", api: "scryfall", q: "Sheoldred, the Apocalypse" },
  { key: "Blue-Eyes White Dragon|LOB 1st Edition", api: "ygo", q: "Blue-Eyes White Dragon" },
  { key: "Dark Magician Girl|Magician's Force", api: "ygo", q: "Dark Magician Girl" },
  { key: "Blue-Eyes Ultimate Dragon|Legendary Collection", api: "ygo", q: "Blue-Eyes Ultimate Dragon" },
];

async function getJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "tcgrader-clone-refresh/1.0" } });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.json();
}

async function fetchOne({ api, q }) {
  if (api === "ptcg") {
    const data = await getJson(`https://api.pokemontcg.io/v2/cards/${q}`);
    const card = data.data;
    const usd =
      card.tcgplayer?.prices?.holofoil?.market ??
      card.tcgplayer?.prices?.normal?.market ??
      Object.values(card.tcgplayer?.prices ?? {})[0]?.market ??
      null;
    return {
      imageUrl: card.images?.large ?? card.images?.small ?? null,
      priceGBP: usd != null ? Math.round(usd * GBP_PER_USD) : null,
    };
  }
  if (api === "scryfall") {
    const data = await getJson(
      `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(q)}`
    );
    const usd = data.prices?.usd ? Number(data.prices.usd) : null;
    const eur = data.prices?.eur ? Number(data.prices.eur) : null;
    return {
      imageUrl: data.image_uris?.normal ?? data.card_faces?.[0]?.image_uris?.normal ?? null,
      priceGBP:
        usd != null ? Math.round(usd * GBP_PER_USD) : eur != null ? Math.round(eur * GBP_PER_EUR) : null,
    };
  }
  if (api === "ygo") {
    const data = await getJson(
      `https://db.ygoprodeck.com/api/v7/cardinfo.php?name=${encodeURIComponent(q)}`
    );
    const card = data.data?.[0];
    const usd = card?.card_prices?.[0]?.tcgplayer_price
      ? Number(card.card_prices[0].tcgplayer_price)
      : null;
    return {
      imageUrl: card?.card_images?.[0]?.image_url ?? null,
      priceGBP: usd != null ? Math.round(usd * GBP_PER_USD) : null,
    };
  }
  throw new Error(`Unknown api ${api}`);
}

const out = {};
for (const query of QUERIES) {
  try {
    out[query.key] = await fetchOne(query);
    console.log(`ok   ${query.key}`, out[query.key]);
  } catch (err) {
    console.warn(`skip ${query.key}: ${err.message}`);
  }
  await new Promise((r) => setTimeout(r, 150)); // be polite to the APIs
}

writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(`\nWrote ${Object.keys(out).length} entries to ${OUT}`);
console.log("Restart the dev server to pick up refreshed data.");
