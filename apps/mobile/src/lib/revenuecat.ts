import Purchases, { type CustomerInfo } from "react-native-purchases";
import { Platform } from "react-native";
import { PREMIUM_ENTITLEMENT } from "@palm/shared";

let configured = false;

export function configureRevenueCat(appUserId: string) {
  if (configured) {
    Purchases.logIn(appUserId);
    return;
  }
  const apiKey = Platform.select({
    ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
    android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
  });
  if (!apiKey) return;
  Purchases.configure({ apiKey, appUserID: appUserId });
  configured = true;
}

export async function hasPremium(): Promise<boolean> {
  try {
    const info = await Purchases.getCustomerInfo();
    return isPremium(info);
  } catch {
    return false;
  }
}

export function isPremium(info: CustomerInfo): boolean {
  const ent = info.entitlements.active[PREMIUM_ENTITLEMENT];
  return !!ent && (!ent.expirationDate ||
    new Date(ent.expirationDate) > new Date());
}

export async function presentPaywall(): Promise<boolean> {
  const offerings = await Purchases.getOfferings();
  const pkg = offerings.current?.availablePackages?.[0];
  if (!pkg) throw new Error("No premium package configured in RevenueCat");
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return isPremium(customerInfo);
}
