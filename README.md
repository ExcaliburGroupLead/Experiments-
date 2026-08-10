# Experiments

Random AI experiments and tests — a grab-bag repo where each experiment lives on
its own branch until it gets merged. The default branch carries the Palm Reading
App at the repo root; the rest sit on their branches, each with its own README
next to the code.

## What's in here

| Experiment | Branch | What it is |
| --- | --- | --- |
| **Palm Reading App** | `claude/app-development-plan-yQCyy` (default, repo root) | Mobile palm reading with a paid compatibility upgrade — Expo + Supabase + RevenueCat, GPT-4o vision readings, mystical Co-Star aesthetic |
| **75 Hard Tracker** | `claude/75-hard-experiments-check-iyodv5` → `75-hard/` | Zero-install web app for the 75 Hard challenge: six daily tasks, water counter, progress photos, 75-day grid, strict restart-at-Day-1 rules |
| **Copa Mundial 2026 Simulator** | `claude/bold-ramanujan-1oupv3` | 2026 FIFA World Cup simulator in one self-contained `index.html` — enter group scores, the knockout bracket builds itself through the MetLife final |
| **Lawn Prospecting Pipeline** | `claude/lawn-prospecting-pipeline-i734at` → `lawn-prospecting/` | Python pipeline that turns parcel data into print-ready personalized door hangers: scored yards → fresh photos → AI "after" renders → priced packages, plus a phone-friendly operator dashboard |
| **TCGrader Clone** | `claude/tcgrader-dashboard-clone-ggsdn6` → `apps/tcgrader/` | Next.js card-grading dashboard clone with an AI scanner (Anthropic SDK), auth, real card data, and an admin view |

To try one:

```bash
git checkout <branch>
# then follow the README that sits next to that experiment's code
```

The zero-dependency ones (75 Hard, World Cup simulator) run by just opening
their `index.html` in a browser.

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
