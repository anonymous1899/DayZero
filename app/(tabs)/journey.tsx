import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { useStore, isPremium } from "../../src/store";
import {
  day,
  offset,
  complete,
  completions,
  consistency,
  totalXP,
  levelOf,
  categoryGrowth,
  age,
  categories,
} from "../../src/domain";
import {
  Screen,
  Label,
  Heading,
  Copy,
  Button,
  Icon,
  useTheme,
  ui,
  Progress,
} from "../../src/ui";
export default function Journey() {
  const { world } = useStore(),
    t = useTheme(),
    today = day(new Date(), world.timezone),
    [month, setMonth] = useState(today.slice(0, 7));
  const first = month + "-01",
    monthDate = new Date(first + "T12:00:00Z"),
    weekOffset = (monthDate.getUTCDay() + 6) % 7,
    days = new Date(
      Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 0),
    ).getUTCDate(),
    growth = categoryGrowth(world),
    xp = totalXP(world);
  const events = world.habits
    .flatMap((h) =>
      Object.entries(h.entries)
        .filter(([, v]) => v >= h.target)
        .map(([date]) => ({ date, name: h.name, category: h.category })),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const move = (n: number) => {
    const d = new Date(first + "T12:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + n);
    setMonth(d.toISOString().slice(0, 7));
  };
  return (
    <Screen>
      <Label>THE LIFE YOU’RE BUILDING</Label>
      <Heading>Look how far{"\n"}you’ve grown.</Heading>
      <View
        style={[
          ui.row,
          { paddingVertical: 20, borderBottomWidth: 1, borderColor: t.line },
        ]}
      >
        {[
          [`${xp}`, "TOTAL XP"],
          [`${consistency(world, today)}%`, "CONSISTENCY"],
          [`${levelOf(world)}`, "ISLAND LEVEL"],
        ].map(([v, l]) => (
          <View key={l}>
            <Text style={{ fontSize: 28, color: t.ink, fontWeight: "500" }}>
              {v}
            </Text>
            <Text
              style={{
                fontSize: 8,
                letterSpacing: 1.5,
                color: t.muted,
                marginTop: 7,
              }}
            >
              {l}
            </Text>
          </View>
        ))}
      </View>
      <Label>YOUR DAILY RHYTHM</Label>
      <View style={ui.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => move(-1)}
          style={{ padding: 15 }}
        >
          <Copy>←</Copy>
        </Pressable>
        <Copy>
          {monthDate.toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </Copy>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => move(1)}
          style={{ padding: 15 }}
        >
          <Copy>→</Copy>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row" }}>
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <Text
            key={i}
            style={{
              width: "14.28%",
              textAlign: "center",
              fontSize: 11,
              color: t.muted,
              paddingVertical: 8,
            }}
          >
            {d}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {Array.from({ length: weekOffset + days }, (_, i) => {
          if (i < weekOffset)
            return <View key={i} style={{ width: "14.28%" }} />;
          const date = offset(first, i - weekOffset),
            checked = world.habits.filter((h) => complete(h, date)).length,
            rest = world.habits.some((h) => h.skips.includes(date));
          return (
            <View
              key={i}
              accessible
              accessibilityLabel={
                i < weekOffset
                  ? ""
                  : `${date}: ${checked} completed habits${rest ? ", rest day" : ""}`
              }
              style={{
                width: "14.28%",
                padding: 4,
                opacity: i < weekOffset ? 0 : 1,
              }}
            >
              <View
                style={{
                  height: 42,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: checked
                    ? checked >= 3
                      ? "#638358"
                      : "#a2b993"
                    : rest
                      ? "#d9c79c"
                      : t.soft,
                  borderWidth: date === today ? 2 : 0,
                  borderColor: t.gold,
                }}
              >
                <Text style={{ color: checked ? "#fff" : t.ink, fontSize: 12 }}>
                  {i - weekOffset + 1}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
      <Copy muted style={{ marginTop: 10 }}>
        Darker leaves mark more completed habits. Gold marks rest.
      </Copy>
      <Label>CHAPTERS WORTH KEEPING</Label>
      {!world.habits.length && (
        <>
          <Copy>Your first promise will start this story.</Copy>
          <Button secondary onPress={() => router.push("/create")}>
            Plant a habit
          </Button>
        </>
      )}
      {world.habits.map((h) => (
        <Pressable
          accessibilityRole="button"
          key={h.id}
          onPress={() => router.push(`/habit/${h.id}`)}
          style={[ui.section, { borderBottomWidth: 1, borderColor: t.line }]}
        >
          <View style={ui.row}>
            <Copy>{h.name}</Copy>
            <Copy muted>{completions(h)} / 30</Copy>
          </View>
          <Progress value={completions(h) / 30} />
          <Copy muted>
            {age(h, today) >= 30
              ? "Journey complete"
              : `Day ${age(h, today) + 1}`}{" "}
            ·{" "}
            {[7, 14, 30]
              .filter((n) => completions(h) >= n)
              .map((n) => `${n}-day milestone ✦`)
              .join(" · ") || "Every small step counts"}
          </Copy>
        </Pressable>
      ))}
      <Label>ISLAND FIELD NOTES</Label>
      {isPremium() ? (
        <>
          {categories.map((c) => {
            const list = world.habits.filter((h) => h.category === c);
            const slots = list.reduce(
              (n, h) => n + Math.max(0, Math.min(30, age(h, today) + 1)),
              0,
            );
            return (
              <View style={{ paddingVertical: 10 }} key={c}>
                <View style={ui.row}>
                  <Copy>{c}</Copy>
                  <Copy muted>
                    {growth[c]} actions ·{" "}
                    {slots ? Math.round((growth[c] / slots) * 100) : 0}%
                  </Copy>
                </View>
                <Progress value={slots ? growth[c] / slots : 0} />
              </View>
            );
          })}
          <Copy muted>
            Consistency includes rest days in elapsed opportunities. It is a
            reflection tool, never a judgment.
          </Copy>
        </>
      ) : (
        <View
          style={{ padding: 20, borderRadius: 20, backgroundColor: t.soft }}
        >
          <Icon name="spark" />
          <Heading small>See the bigger picture.</Heading>
          <Copy muted>
            Plus adds category-level insights and more room to make your island
            yours.
          </Copy>
          <Button secondary onPress={() => router.push("/premium")}>
            Explore DayZero Plus
          </Button>
        </View>
      )}
      <Label>YOUR ISLAND’S MEMORY</Label>
      {events.length ? (
        events.slice(0, 12).map((e, i) => (
          <View
            key={`${e.date}-${i}`}
            style={{
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderColor: t.line,
            }}
          >
            <Copy>{e.name}</Copy>
            <Copy muted>
              {e.date} · {e.category} brought a little life to your island
            </Copy>
          </View>
        ))
      ) : (
        <Copy muted>Your first completed action will leave a memory here.</Copy>
      )}
    </Screen>
  );
}
