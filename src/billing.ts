import { Platform } from "react-native";
import Constants from "expo-constants";
import { call, auth } from "./cloud";
import { useStore } from "./store";
import { Entitlement } from "./domain";
import type { PurchasesPackage } from "react-native-purchases";
const publicKey =
  Platform.OS === "ios"
    ? process.env.EXPO_PUBLIC_RC_IOS_KEY
    : process.env.EXPO_PUBLIC_RC_ANDROID_KEY;
export const billingConfigured =
  !!publicKey &&
  !!process.env.EXPO_PUBLIC_PUBLISHER_NAME &&
  !!process.env.EXPO_PUBLIC_SUPPORT_EMAIL &&
  !!process.env.EXPO_PUBLIC_PRIVACY_URL?.startsWith("https://") &&
  !!process.env.EXPO_PUBLIC_TERMS_URL?.startsWith("https://") &&
  Platform.OS !== "web" &&
  Constants.executionEnvironment !== "storeClient";
let configuredFor: string | null = null;
async function sdk() {
  if (!billingConfigured)
    throw new Error(
      "Purchases require a native development or store build, configured store products, and RevenueCat public keys.",
    );
  const uid = auth?.currentUser?.uid;
  if (!uid)
    throw new Error("Connect an account before purchasing or restoring.");
  const Purchases = (await import("react-native-purchases")).default;
  if (configuredFor === null) {
    Purchases.configure({ apiKey: publicKey!, appUserID: uid });
    configuredFor = uid;
  } else if (configuredFor !== uid) {
    await Purchases.logIn(uid);
    configuredFor = uid;
  }
  return Purchases;
}
export async function products() {
  return (await (await sdk()).getOfferings()).current?.availablePackages || [];
}
export async function verify() {
  const entitlement = await call<Entitlement>("verifyPurchases");
  useStore.setState({ entitlement });
  return entitlement;
}
export async function purchase(product: PurchasesPackage) {
  const Purchases = await sdk();
  await Purchases.purchasePackage(product);
  return verify();
}
export async function restore() {
  const Purchases = await sdk();
  await Purchases.restorePurchases();
  return verify();
}
