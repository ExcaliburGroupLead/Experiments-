import PostHog from "posthog-react-native";

const apiKey = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com";

export const posthog = apiKey
  ? new PostHog(apiKey, { host, captureAppLifecycleEvents: true })
  : null;

export function track(event: string, props?: Record<string, unknown>) {
  posthog?.capture(event, props);
}

export function identify(userId: string, props?: Record<string, unknown>) {
  posthog?.identify(userId, props);
}
