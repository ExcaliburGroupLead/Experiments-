# Palm Reading App

Free-tier mobile palm reading with a paid compatibility upgrade. Mystical / Co-Star aesthetic.

## Stack

- **Mobile**: Expo (React Native) + expo-router + NativeWind + react-native-svg
- **Backend**: Supabase (Postgres, Auth, Storage, Edge Functions)
- **Payments**: RevenueCat ($2.99/mo `premium_monthly`)
- **AI**: OpenAI gpt-4o vision in JSON mode
- **Web (OG previews only)**: Next.js
- **Analytics**: PostHog + Sentry

## Layout

```
apps/mobile        Expo app
apps/web           Next.js (share landings + OG meta)
packages/shared    zod schema, prompts, FREE/PAID keys, theme tokens
supabase/          migrations + edge functions
```

## Bring up locally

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

## Free vs paid sections

The single source of truth is `packages/shared/src/constants.ts`:

- `FREE_SECTION_KEYS` — visible to everyone.
- `PAID_SECTION_KEYS` — gated by the `premium_monthly` RevenueCat entitlement.

Server-side enforcement happens in `supabase/functions/analyze-palm/index.ts`
— paid keys are stripped from the response unless the `entitlements` table
shows the requesting user has an active premium entitlement.

## Branch

Active development on `claude/app-development-plan-yQCyy`.
