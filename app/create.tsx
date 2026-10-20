import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import * as Crypto from "expo-crypto";
import {
  Screen,
  Back,
  Label,
  Heading,
  Copy,
  Field,
  Chips,
  Button,
  useTheme,
  ui,
} from "../src/ui";
import { useStore, isPremium } from "../src/store";
import { categories, units, Category, Unit } from "../src/domain";
import { track } from "../src/telemetry";
export default function Create() {
  const s = useStore(),
    t = useTheme(),
    [name, setName] = useState(""),
    [category, setCategory] = useState<Category>("Mind"),
    [unit, setUnit] = useState<Unit>("minutes"),
    [target, setTarget] = useState("10"),
    [time, setTime] = useState("09:00"),
    [theme, setTheme] = useState("Botanical");
  return (
    <Screen>
      <Back
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/(tabs)")
        }
      />
      <Label>A THIRTY-DAY PROMISE</Label>
      <Heading>Plant something{"\n"}worth growing.</Heading>
      <Copy>
        Start small enough to return tomorrow. Your goal stays fixed for 30
        days; reminders can move with your life.
      </Copy>
      <Label>A LITTLE INSPIRATION</Label>
      <View style={ui.wrap}>
        {[
          ["Read a few pages", "Mind", "count", "5"],
          ["Move my body", "Body", "minutes", "10"],
          ["Make something", "Creative", "minutes", "15"],
          ["Step outside", "Care", "check-in", "1"],
        ].map(([n, c, u, g]) => (
          <Pressable
            accessibilityRole="button"
            key={n}
            style={[ui.chip, { backgroundColor: t.soft, borderColor: t.line }]}
            onPress={() => {
              setName(n);
              setCategory(c as Category);
              setUnit(u as Unit);
              setTarget(g);
            }}
          >
            <Text style={{ color: t.ink }}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <Field
        label="What will you make room for?"
        placeholder="e.g. Read before bed"
        value={name}
        maxLength={60}
        onChangeText={setName}
      />
      <Label>WHERE WILL IT GROW?</Label>
      <Chips
        values={categories}
        value={category}
        onChange={(v) => setCategory(v as Category)}
      />
      <Copy muted>
        {
          {
            Mind: "Mind habits grow the woodland.",
            Body: "Movement brings life to the pond.",
            Creative: "Creative moments bloom into flowers.",
            Care: "Acts of care light your garden.",
          }[category]
        }
      </Copy>
      <Label>YOUR DAILY ACTION</Label>
      <Chips values={units} value={unit} onChange={(v) => setUnit(v as Unit)} />
      {unit !== "check-in" && (
        <Field
          label={`Daily goal (${unit})`}
          keyboardType="number-pad"
          value={target}
          onChangeText={setTarget}
          maxLength={3}
        />
      )}
      <Field
        label="Gentle reminder time (24h)"
        value={time}
        onChangeText={setTime}
        placeholder="09:00"
        maxLength={5}
      />
      <Copy muted>Reminders are opt-in. Turn them on in your profile.</Copy>
      <Label>CHALLENGE THEME</Label>
      <Chips
        values={["Botanical", "Stargazer", "Ocean"]}
        value={theme}
        onChange={(v) => {
          if (v !== "Botanical" && !isPremium()) router.push("/premium");
          else setTheme(v);
        }}
      />
      <Copy muted>Stargazer and Ocean are optional Plus themes.</Copy>
      <View
        style={{
          marginVertical: 16,
          padding: 18,
          borderRadius: 18,
          backgroundColor: t.soft,
        }}
      >
        <Copy muted>THE CONTRACT</Copy>
        <Copy>30 days · 25 XP per completed day</Copy>
        <Copy muted>
          Two free skip tokens each month. Manual completion for accessibility.
          Your island never loses earned progress.
        </Copy>
      </View>
      <Button
        icon="leaf"
        onPress={() => {
          const id = Crypto.randomUUID();
          s.perform("create", {
            id,
            name,
            category,
            target: unit === "check-in" ? 1 : Number(target),
            unit,
            time,
            theme,
          });
          void track("habit_created");
          router.replace(`/habit/${id}`);
        }}
      >
        Commit to thirty days
      </Button>
    </Screen>
  );
}
