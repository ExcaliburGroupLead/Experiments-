# Experiments

Random AI experiments and tests. Each experiment starts life on its own branch —
there will be tons of these — and the ones worth keeping around get merged into
the default branch over time. Every experiment has its own README next to its
code.

## What's in here

| Experiment | Where | What it is |
| --- | --- | --- |
| **Palm Reading App** | repo root (default branch) | Mobile palm reading with a paid compatibility upgrade — Expo + Supabase + RevenueCat, GPT-4o vision readings, mystical Co-Star aesthetic |
| **Challenge Tracker** | `challenge-app/` (default branch) | Multi-challenge tracker (75 Hard, 75 Soft, custom daily goals) — Vite/React/TS, midnight-glass UI with motion, streaks, photos, backups. Replaces the old `75-hard/` app |
| **Lawn Prospecting Pipeline** | `lawn-prospecting/` (default branch) | Python pipeline that turns parcel data into print-ready personalized door hangers: scored yards → fresh photos → AI "after" renders → priced packages, plus a phone-friendly operator dashboard |
| **Crypto Tax Engine** | branch `claude/crypto-tax-transaction-tracing-ywis57` → `crypto-tax/` | Local-first crypto tax + transaction-tracing engine for 200k+ txns: prices trades from their actual on-chain execution (not oracle snapshots), FIFO/LIFO/HIFO × universal/per-wallet side-by-side, flag-first missing-basis workflow, Form 8949 outputs |
| **Copa Mundial 2026 Simulator** | branch `claude/bold-ramanujan-1oupv3` (PR #1) | 2026 FIFA World Cup simulator in one self-contained `index.html` — enter group scores, the knockout bracket builds itself through the MetLife final |
| **TCGrader Clone** | branch `claude/tcgrader-dashboard-clone-ggsdn6` → `apps/tcgrader/` (PR #2) | Next.js card-grading dashboard clone with an AI scanner (Anthropic SDK), auth, real card data, and an admin view |

Experiments on the default branch are ready to use from a fresh clone. For the
ones still on a branch, `git checkout <branch>` first. The World Cup simulator
is zero-dependency — just open its `index.html`. The Challenge Tracker runs
with `cd challenge-app && npm install && npm run dev` (its built `dist/` also
opens straight from `file://`).

---

## Palm Reading App (default branch)

Free-tier mobile palm reading with a paid compatibility upgrade. Mystical / Co-Star aesthetic.

### Stack

- **Mobile**: Expo (React Native) + expo-router + NativeWind + react-native-svg
- **Backend**: Supabase (Postgres, Auth, Storage, Edge Functions)
- **Payments**: RevenueCat ($2.99/mo `premium_monthly`)
- **AI**: OpenAI gpt-4o vision in JSON mode
- **Web (OG previews only)**: Next.js
- **Analytics**: PostHog + Sentry

### Layout

```
apps/mobile        Expo app
apps/web           Next.js (share landings + OG meta)
packages/shared    zod schema, prompts, FREE/PAID keys, theme tokens
supabase/          migrations + edge functions
```

### Bring up locally

```bash
pnpm install
cp .env.example .env
# fill in Supabase, OpenAI, RevenueCat keys

# database + edge functions
supabase start
supabase db reset
supabase functions serve

# mobile
pnpm --filter mobile start
```

### Free vs paid sections

The single source of truth is `packages/shared/src/constants.ts`:

- `FREE_SECTION_KEYS` — visible to everyone.
- `PAID_SECTION_KEYS` — gated by the `premium_monthly` RevenueCat entitlement.

Server-side enforcement happens in `supabase/functions/analyze-palm/index.ts`
— paid keys are stripped from the response unless the `entitlements` table
shows the requesting user has an active premium entitlement.
