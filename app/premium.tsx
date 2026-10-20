import React, { useEffect, useState } from "react";
import { View, Linking, Platform } from "react-native";
import { router } from "expo-router";
import type { PurchasesPackage } from "react-native-purchases";
import {
  Screen,
  Back,
  Label,
  Heading,
  Copy,
  Button,
  Icon,
  Divider,
  useTheme,
} from "../src/ui";
import { useStore, isPremium, notify } from "../src/store";
import {
  billingConfigured,
  products,
  purchase,
  restore,
  verify,
} from "../src/billing";
export default function Premium() {
  const s = useStore(),
    t = useTheme(),
    [list, setList] = useState<PurchasesPackage[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  async function load() {
    setLoading(true);
    try {
      setList(await products());
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (billingConfigured && s.owner) void load();
  }, [s.owner]);
  return (
    <Screen>
      <Back
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/(tabs)")
        }
      />
      <Label>DAYZERO PLUS / A LITTLE MORE WONDER</Label>
      <View style={{ paddingVertical: 30, alignItems: "center" }}>
        <Icon name="spark" size={70} color={t.gold} />
      </View>
      <Heading>More room{"\n"}to make it yours.</Heading>
      <Copy>
        Your daily habits, starter island, skips and comeback missions are
        always free.
      </Copy>
      {[
        ["New horizons", "Moonrise and Coral island environments."],
        [
          "Little treasures",
          "Exclusive cosmetic decorations and challenge themes.",
        ],
        ["A wider view", "Category insights to understand your rhythm."],
      ].map(([title, body]) => (
        <View
          key={title}
          style={{
            paddingVertical: 18,
            borderBottomWidth: 1,
            borderColor: t.line,
          }}
        >
          <Heading small>{title}</Heading>
          <Copy muted>{body}</Copy>
        </View>
      ))}
      {isPremium() ? (
        <>
          <Label>YOUR MEMBERSHIP IS ACTIVE</Label>
          <Copy>Thank you for helping this little world grow.</Copy>
          <Copy muted>
            {s.entitlement.expiresAt < 253402300799000
              ? `Current access through ${new Date(s.entitlement.expiresAt).toLocaleDateString()}`
              : "Lifetime access"}
          </Copy>
        </>
      ) : !billingConfigured ? (
        <>
          <Label>NOT AVAILABLE IN THIS BUILD</Label>
          <Copy muted>
            Purchases need a native build with configured Apple/Google products
            and RevenueCat keys. No payment will be taken here.
          </Copy>
        </>
      ) : !s.owner ? (
        <Button onPress={() => router.push("/auth")}>
          Connect an account to continue
        </Button>
      ) : (
        <>
          <Label>
            {loading ? "LOADING STORE OFFERINGS" : "CHOOSE YOUR MEMBERSHIP"}
          </Label>
          {error && <Copy muted>{error}</Copy>}
          {!loading && !list.length && (
            <Copy muted>
              No store offering is available. Check the product configuration
              and sandbox account.
            </Copy>
          )}
          {list.map((p) => (
            <View key={p.identifier} style={{ paddingVertical: 12 }}>
              <Copy>{p.product.title}</Copy>
              <Copy muted>{p.product.description}</Copy>
              <Button
                onPress={async () => {
                  const result = await purchase(p);
                  notify(
                    result.premium
                      ? "Your store purchase has been verified. Welcome to Plus."
                      : "Purchase received. Store verification is pending; refresh access in a moment.",
                  );
                }}
              >
                {p.product.priceString} /{" "}
                {(
                  {
                    P1M: "month",
                    P1Y: "year",
                    P1W: "week",
                    P3M: "3 months",
                    P6M: "6 months",
                  } as Record<string, string>
                )[p.product.subscriptionPeriod || ""] ||
                  "store billing period"}{" "}
                · Subscribe
              </Button>
            </View>
          ))}
          <Button secondary onPress={load}>
            Reload store offerings
          </Button>
        </>
      )}
      {billingConfigured && s.owner && (
        <>
          <Button
            secondary
            onPress={async () => {
              const e = await restore();
              notify(
                e.premium
                  ? "Your membership is restored."
                  : "No active DayZero Plus membership was found.",
              );
            }}
          >
            Restore purchases
          </Button>
          <Button
            secondary
            onPress={async () => {
              const e = await verify();
              notify(
                e.premium
                  ? "Your membership is active."
                  : "No active entitlement is available yet.",
              );
            }}
          >
            Refresh verified access
          </Button>
          <Button
            secondary
            onPress={() =>
              Linking.openURL(
                Platform.OS === "ios"
                  ? "https://apps.apple.com/account/subscriptions"
                  : "https://play.google.com/store/account/subscriptions",
              )
            }
          >
            Manage store subscription
          </Button>
        </>
      )}
      {process.env.EXPO_PUBLIC_PRIVACY_URL && (
        <Button
          secondary
          onPress={() => Linking.openURL(process.env.EXPO_PUBLIC_PRIVACY_URL!)}
        >
          Privacy policy
        </Button>
      )}
      {process.env.EXPO_PUBLIC_TERMS_URL && (
        <Button
          secondary
          onPress={() => Linking.openURL(process.env.EXPO_PUBLIC_TERMS_URL!)}
        >
          Terms of use
        </Button>
      )}
      {process.env.EXPO_PUBLIC_SUPPORT_EMAIL && (
        <Button
          secondary
          onPress={() =>
            Linking.openURL("mailto:" + process.env.EXPO_PUBLIC_SUPPORT_EMAIL)
          }
        >
          Contact support
        </Button>
      )}
      <Divider />
      <Copy muted>
        Subscriptions renew through your app store unless cancelled. The store
        confirmation sheet provides the exact billing period, price and
        cancellation terms before purchase. Manage or cancel through Apple or
        Google. Recovery is never a paid feature.
      </Copy>
      <Button
        secondary
        onPress={() =>
          notify(
            "DayZero stores habit data on your device and, when connected, in your Firebase account. Optional purchases use RevenueCat and Apple/Google. Optional telemetry is off by default. Export and deletion controls are in your profile. A production legal entity, support address, and published privacy/terms URLs must be configured before store submission.",
            "Privacy and launch terms",
          )
        }
      >
        Privacy and launch terms
      </Button>
    </Screen>
  );
}
