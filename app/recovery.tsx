import React, { useState, useEffect } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import {
  Screen,
  Back,
  Heading,
  Label,
  Copy,
  Button,
  useTheme,
} from "../src/ui";
import { useStore } from "../src/store";
import { day, needsRecovery } from "../src/domain";
import { track } from "../src/telemetry";
export default function Recovery() {
  const s = useStore(),
    t = useTheme(),
    [end, setEnd] = useState<number | null>(null),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const date = day(new Date(), s.world.timezone),
    left = end ? Math.max(0, Math.ceil((end - now) / 1000)) : 30,
    done = s.world.recoveries.includes(date);
  return (
    <Screen>
      <Back
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/(tabs)")
        }
      />
      <Label>A GENTLE WAY BACK</Label>
      <Heading>You can begin{"\n"}again, right here.</Heading>
      <Copy>
        Missing a day is part of being human. Your trees, XP, and little home
        are still yours.
      </Copy>
      <View
        style={{
          width: 180,
          height: 180,
          borderRadius: 90,
          backgroundColor: t.soft,
          alignSelf: "center",
          alignItems: "center",
          justifyContent: "center",
          marginVertical: 40,
        }}
      >
        <Text style={{ fontSize: 57, fontWeight: "300", color: t.accent }}>
          {done ? "✦" : left}
        </Text>
        <Copy muted>{done ? "WELCOME BACK" : "SECONDS OF SPACE"}</Copy>
      </View>
      <Heading small>One mindful moment.</Heading>
      <Copy>
        Let your shoulders soften. Breathe comfortably, or simply sit quietly.
        Choose the option that feels right for your body.
      </Copy>
      {done ? (
        <Copy>
          Your comeback is complete. You earned 10 XP. One small action today is
          enough.
        </Copy>
      ) : !needsRecovery(s.world, date) ? (
        <Copy>
          No recovery mission is needed today. Quiet moments are still welcome.
        </Copy>
      ) : (
        <>
          {!end ? (
            <Button onPress={() => setEnd(Date.now() + 30000)}>
              Make a little space · 30 seconds
            </Button>
          ) : (
            <Button
              disabled={left > 0}
              onPress={() => {
                s.perform("recover", {});
                void track("comeback_completed");
              }}
            >
              I’m ready to begin again · +10 XP
            </Button>
          )}
          <Button secondary onPress={() => s.perform("recover", {})}>
            Accessible alternative: acknowledge a fresh start
          </Button>
        </>
      )}
      <Copy muted style={{ marginTop: 20 }}>
        Recovery is always free. It does not complete missed habits or rewrite
        your history.
      </Copy>
    </Screen>
  );
}
