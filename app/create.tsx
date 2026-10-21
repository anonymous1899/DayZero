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
import { TimeField } from "../src/components/TimeField";
import { allowReminders } from "../src/reminders";
import { Toggle } from "../src/ui";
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
    [theme, setTheme] = useState("Botanical"),
    [reminderEnabled, setReminderEnabled] = useState(false);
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
      <Copy muted>
        {unit === "minutes"
          ? "Start focus to count down your minutes. Finished sessions are recorded automatically."
          : unit === "count"
            ? "Record each completed action with the counter. This habit does not use a timer."
            : "One explicit check-in marks today's habit complete. This habit does not use a timer."}
      </Copy>
      <Toggle
        label="Remind me about this habit"
        value={reminderEnabled}
        description="Optional notifications at your chosen time."
        onChange={(v) => {
          if (!v) setReminderEnabled(false);
          else
            void allowReminders()
              .then(() => setReminderEnabled(true))
              .catch((e) =>
                useStore.setState({
                  notice: {
                    title: "Reminder permission",
                    message: (e as Error).message,
                  },
                }),
              );
        }}
      />
      <TimeField label="Reminder time (24h)" value={time} onChange={setTime} />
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
            reminderEnabled,
          });
          if (reminderEnabled) s.setPreferences({ reminders: true });
          s.set({
            notice: {
              title: "Habit created",
              message: reminderEnabled
                ? `Reminder enabled for ${time}.`
                : "Your habit is saved. Reminders are off for this habit.",
            },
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
