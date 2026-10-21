import React, { useState, useEffect } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { useStore } from "../../src/store";
import {
  day,
  activeHabits,
  complete,
  totalXP,
  levelOf,
  age,
  remainingSkips,
  needsRecovery,
} from "../../src/domain";
import {
  Screen,
  Label,
  Heading,
  Copy,
  Button,
  Progress,
  Icon,
  useTheme,
  ui,
} from "../../src/ui";
import { Island } from "../../src/Island";
const symbols = {
  Mind: "book",
  Body: "body",
  Creative: "spark",
  Care: "heart",
};
export default function Home() {
  const s = useStore(),
    t = useTheme(),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const date = day(new Date(now), s.world.timezone),
    active = activeHabits(s.world, date),
    done = active.filter((h) => complete(h, date)).length,
    xp = totalXP(s.world),
    level = levelOf(s.world);
  return (
    <Screen>
      <View style={ui.row}>
        <Text
          style={{
            fontSize: 27,
            fontWeight: "800",
            letterSpacing: -1,
            color: t.accent,
          }}
        >
          dayzero <Text style={{ color: t.gold }}>✦</Text>
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile and settings"
          onPress={() => router.push("/(tabs)/settings")}
          style={{ padding: 10, borderRadius: 30, backgroundColor: t.soft }}
        >
          <Text style={{ fontSize: 12, fontWeight: "600", color: t.ink }}>
            {s.world.name.slice(0, 14)} ◉
          </Text>
        </Pressable>
      </View>
      <Label>
        {new Date(now)
          .toLocaleDateString(undefined, {
            timeZone: s.world.timezone,
            weekday: "long",
            month: "long",
            day: "numeric",
          })
          .toUpperCase()}
      </Label>
      <Heading>Your little world,{"\n"}a little brighter.</Heading>
      <View style={ui.row}>
        <Copy muted>
          ✦ LEVEL {level} · {xp.toLocaleString()} XP
        </Copy>
        <Copy muted>{100 - (xp % 100)} XP to grow</Copy>
      </View>
      <Island world={s.world} onExplore={() => router.push("/(tabs)/build")} />
      {s.owner && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/(tabs)/settings")}
        >
          <Copy muted>
            {s.syncing
              ? "↻ Tending your cloud island…"
              : s.syncError
                ? "☁ Offline · progress saved on this device"
                : s.queue.length
                  ? `☁ ${s.queue.length} actions waiting to sync`
                  : "☁ Your island is safely synced"}
          </Copy>
        </Pressable>
      )}
      <View style={[ui.row, { marginTop: 25 }]}>
        <Heading small>Today’s little steps</Heading>
        <Copy muted>
          {done} / {active.length}
        </Copy>
      </View>
      <Progress value={active.length ? done / active.length : 0} />
      {!active.length && (
        <View style={{ paddingVertical: 20 }}>
          <Icon name="leaf" size={35} />
          <Copy style={{ marginTop: 10 }}>A fresh patch of possibility.</Copy>
          <Copy muted>Choose one thing you want to make room for.</Copy>
        </View>
      )}
      {active.map((h) => (
        <Pressable
          key={h.id}
          accessibilityRole="button"
          accessibilityLabel={`${h.name}. Day ${age(h, date) + 1} of 30. ${complete(h, date) ? "Completed" : h.skips.includes(date) ? "Rest day" : `${h.entries[date] || 0} of ${h.target} ${h.unit}`}`}
          onPress={() => router.push(`/habit/${h.id}`)}
          style={[ui.habit, { borderColor: t.line }]}
        >
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 16,
              backgroundColor: t.soft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name={symbols[h.category]} color={t.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 16,
                fontWeight: "600",
                color: t.ink,
                marginBottom: 4,
              }}
            >
              {h.name}
            </Text>
            <Copy muted>
              Day {age(h, date) + 1}/30 · {h.target} {h.unit} · {h.time}
            </Copy>
            {s.timer?.habitId === h.id && (
              <Copy muted>◷ A focused moment is in progress</Copy>
            )}
          </View>
          <View
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              borderWidth: 1,
              borderColor: complete(h, date) ? t.accent : t.line,
              backgroundColor: complete(h, date) ? t.accent : "transparent",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon
              name={
                complete(h, date)
                  ? "check"
                  : h.skips.includes(date)
                    ? "moon"
                    : "plus"
              }
              size={17}
              color={complete(h, date) ? "#fff" : t.accent}
            />
          </View>
        </Pressable>
      ))}
      <Button secondary icon="plus" onPress={() => router.push("/create")}>
        Plant a new habit
      </Button>
      <Button secondary onPress={()=>router.push("/archived")}>Archived habits · {s.world.habits.filter(h=>h.archivedAt).length}</Button>
      <Label>GENTLE MOMENTUM</Label>
      <Copy>Rest is part of growing.</Copy>
      <Copy muted>
        {remainingSkips(s.world, date)} of 2 skip tokens left this month.
        Progress is never erased.
      </Copy>
      {needsRecovery(s.world, date) && !s.world.recoveries.includes(date) && (
        <Button secondary icon="sun" onPress={() => router.push("/recovery")}>
          A tiny comeback mission · +10 XP
        </Button>
      )}
      {s.world.recoveries.includes(date) && (
        <Copy muted style={{ marginTop: 15 }}>
          ✦ You found your way back today. That matters.
        </Copy>
      )}
    </Screen>
  );
}
