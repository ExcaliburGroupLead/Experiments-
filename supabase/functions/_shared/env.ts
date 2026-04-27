export function requireEnv(key: string): string {
  const v = Deno.env.get(key);
  if (!v) throw new Error(`Missing env: ${key}`);
  return v;
}

export const env = {
  get supabaseUrl() {
    return requireEnv("SUPABASE_URL");
  },
  get serviceRoleKey() {
    return requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  },
  get openaiKey() {
    return requireEnv("OPENAI_API_KEY");
  },
  get revenuecatAuth() {
    return requireEnv("REVENUECAT_WEBHOOK_AUTH_HEADER");
  },
};
