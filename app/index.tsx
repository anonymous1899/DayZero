import React, { useState, useEffect, useRef } from "react";
import { View, Text, Animated } from "react-native";
import { Redirect, router } from "expo-router";
import {
  Screen,
  Label,
  Heading,
  Copy,
  Field,
  Button,
  useTheme,
  Progress,
} from "../src/ui";
import { useStore } from "../src/store";
import { Island } from "../src/Island";
export default function Welcome() {
  const s = useStore(),
    t = useTheme(),
    [step, setStep] = useState(0),
    [name, setName] = useState(s.world.name === "Wanderer" ? "" : s.world.name);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!s.preferences.motion) {
      fade.setValue(1);
      return;
    }
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 650,
      useNativeDriver: true,
    }).start();
  }, [step]);
  if (s.onboarded) return <Redirect href="/(tabs)" />;
  const titles = [
    "Small habits.\nA world of possibility.",
    "A promise,\nnot a punishment.",
    "Every island\nneeds a keeper.",
  ];
  const copy = [
    "Build a life, not just a streak. Every real-world action brings your little island to life.",
    "Commit to thirty days of something that matters. Take a rest day. Find a gentle way back. Your earned progress always stays.",
    "Start privately on this device, or connect an account later to bring your island along.",
  ];
  return (
    <Screen>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text
          style={{
            fontSize: 27,
            fontWeight: "800",
            color: t.accent,
            letterSpacing: -1,
          }}
        >
          dayzero ✦
        </Text>
        <Copy muted>YOUR DAY ONE STARTS HERE</Copy>
      </View>
      <Animated.View style={{ opacity: fade }}>
        <Label>{`0${step + 1} / A FRESH BEGINNING`}</Label>
        <Heading>{titles[step]}</Heading>
        <Island world={s.world} onExplore={() => setStep((step + 1) % 3)} />
        <Copy>{copy[step]}</Copy>
        {step === 2 && (
          <Field
            label="What should we call you?"
            placeholder="Island keeper"
            value={name}
            maxLength={30}
            onChangeText={setName}
            autoComplete="nickname"
          />
        )}
      </Animated.View>
      <View style={{ marginVertical: 15 }}>
        <Progress value={(step + 1) / 3} />
      </View>
      <Button
        icon="arrow"
        onPress={() => {
          if (step < 2) setStep(step + 1);
          else {
            if (name.trim()) s.perform("profile", { name: name.trim() });
            s.set({ onboarded: true });
            router.replace("/create");
          }
        }}
      >
        {step === 2 ? "Make this island mine" : "A little further"}
      </Button>
      {step > 0 && (
        <Button secondary onPress={() => setStep(step - 1)}>
          Go back
        </Button>
      )}
      <Copy muted style={{ textAlign: "center", marginTop: 15 }}>
        No streak resets. No guilt. Just growth.
      </Copy>
    </Screen>
  );
}
