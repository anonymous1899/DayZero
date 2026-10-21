import * as Crypto from "expo-crypto";
import { TimeField } from "../../src/components/TimeField";
import { Toggle } from "../../src/ui";
import { allowReminders } from "../../src/reminders";
import React, { useState, useEffect } from "react";
import { View, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useStore, confirm, notify } from "../../src/store";
import {
  day,
  age,
  complete,
  offset,
  completions,
  remainingSkips,
} from "../../src/domain";
import {
  Screen,
  Back,
  Label,
  Heading,
  Copy,
  Button,
  Field,
  Progress,
  useTheme,
  ui,
  Icon,
} from "../../src/ui";
import { focusReminder, cancelFocusReminder } from "../../src/reminders";
import { track } from "../../src/telemetry";
import { startFocusProtection, stopFocusProtection } from "../../src/focus";
export default function HabitDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    s = useStore(),
    t = useTheme(),
    h = s.world.habits.find((h) => h.id === id),
    [time, setTime] = useState(h?.time || "09:00"),
    [now, setNow] = useState(Date.now()),
    [saved, setSaved] = useState("");
  useEffect(() => {
    const task = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(task);
  }, []);
  if (!h)
    return (
      <Screen>
        <Back onPress={() => router.replace("/(tabs)")} />
        <Heading>This path is quiet.</Heading>
        <Copy>
          The habit may belong to another island. Return home to choose a
          current habit.
        </Copy>
      </Screen>
    );
  const date = day(new Date(now), s.world.timezone),
    elapsed = age(h, date),
    finished = elapsed >= 30,
    done = complete(h, date),
    skipped = h.skips.includes(date),
    timer = s.timer?.habitId === h.id ? s.timer : null,
    left = timer ? Math.max(0, Math.ceil((timer.end - now) / 1000)) : 0,
    count = completions(h),
    value = h.entries[date] || 0;
  async function cancelTimer() {
    stopFocusProtection();
    try {
      await cancelFocusReminder();
    } finally {
      s.set({ timer: null });
    }
  }
  function record(value: number, forDate = date) {
    s.perform("record", { habitId: h!.id, value }, forDate);
    if (value >= h!.target && !complete(h!, forDate))
      void track("habit_completed");
  }
  if (h.archivedAt)
    return (
      <Screen>
        <Back onPress={() => router.replace("/archived")} />
        <Label>ARCHIVED HABIT</Label>
        <Heading>{h.name}</Heading>
        <Copy>
          Archived habits keep their history and earned XP. They have no
          reminders and do not use an active slot.
        </Copy>
        <Copy>
          {count} completed days · Archived {h.archivedAt}
        </Copy>
        <Button
          onPress={() => {
            s.perform("restore", { habitId: h.id });
            notify(
              "The habit was restored without restarting its thirty-day chapter.",
              "Habit restored",
            );
          }}
        >
          Restore habit
        </Button>
      </Screen>
    );
  return (
    <Screen>
      <Back
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/(tabs)")
        }
      />
      <Label>
        {h.category.toUpperCase()} / {h.theme.toUpperCase()}
      </Label>
      <Heading>{h.name}</Heading>
      <Copy>
        {h.target} {h.unit} each day. A little promise with a lasting place in
        your world.
      </Copy>
      <View
        style={{
          marginVertical: 20,
          backgroundColor: t.soft,
          padding: 20,
          borderRadius: 22,
        }}
      >
        <View style={ui.row}>
          <Copy>Day {Math.min(30, elapsed + 1)} of 30</Copy>
          <Copy muted>{count} kept</Copy>
        </View>
        <Progress value={Math.min(30, elapsed + 1) / 30} />
        <Copy muted>
          {h.start} → {offset(h.start, 29)} · {s.world.timezone}
        </Copy>
      </View>
      {timer && (finished || done || skipped) && (
        <View style={{ marginVertical: 16 }}>
          <Label>YOUR SAVED FOCUSED MOMENT</Label>
          <Copy muted>
            Started on {timer.date}. This session belongs to that day.
          </Copy>
          <Copy>
            {left === 0
              ? "Recording your session automatically�"
              : "This session will record automatically when the timer ends."}
          </Copy>
          <Button secondary onPress={cancelTimer}>
            End saved timer
          </Button>
        </View>
      )}
      {finished ? (
        <>
          <Icon name="spark" size={40} />
          <Heading small>A chapter worth keeping.</Heading>
          <Copy>
            {count} small promises kept. Every one of them stays with your
            island.
          </Copy>
          <Button onPress={() => router.push("/create")}>
            Plant a new chapter
          </Button>
        </>
      ) : done ? (
        <View style={{ paddingVertical: 18 }}>
          <Icon name="check" size={36} />
          <Heading small>Today’s promise, kept.</Heading>
          <Copy muted>You’ve done enough. Enjoy your little world.</Copy>
        </View>
      ) : skipped ? (
        <>
          <Icon name="moon" size={38} />
          <Heading small>A gentle pause.</Heading>
          <Copy>Your progress is safe. We’ll be here tomorrow.</Copy>
        </>
      ) : (
        <>
          <Label>TODAY’S ACTION</Label>
          <Heading small>
            {value} / {h.target} {h.unit}
          </Heading>
          <Progress value={value / h.target} />
          {h.unit === "minutes" ? (
            timer ? (
              <>
                <Text
                  accessibilityLiveRegion="polite"
                  style={{
                    fontSize: 64,
                    fontWeight: "300",
                    color: t.ink,
                    textAlign: "center",
                    marginVertical: 20,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
                </Text>
                <Copy muted style={{ textAlign: "center" }}>
                  Your timer continues if you leave the app. Finished time is
                  recorded automatically, or when you return if DayZero was
                  closed.
                </Copy>
                {left === 0 ? (
                  <Copy>Recording your session automatically�</Copy>
                ) : (
                  <Button
                    secondary
                    onPress={() =>
                      confirm(
                        "End this session?",
                        "Your already earned progress stays. This unfinished session will not award XP.",
                        cancelTimer,
                      )
                    }
                  >
                    End session
                  </Button>
                )}
              </>
            ) : (
              <Button
                icon="clock"
                onPress={async () => {
                  if (s.timer)
                    throw new Error(
                      "Finish or end your current focus session before starting another.",
                    );
                  const end = Date.now() + (h.target - value) * 60000;
                  startFocusProtection(end);
                  s.set({
                    timer: {
                      id: Crypto.randomUUID(),
                      startValue: value,
                      habitId: h.id,
                      date,
                      end,
                      amount: h.target - value,
                    },
                  });
                  try {
                    await focusReminder(end);
                  } catch {
                    /* Timer works without notification permission. */
                  }
                }}
              >
                Start {h.target - value} minute focus
              </Button>
            )
          ) : (
            <Button
              icon="check"
              onPress={() => record(Math.min(h.target, value + 1))}
            >
              {h.unit === "check-in"
                ? "Mark today’s check-in complete"
                : `Add one ${h.category === "Mind" ? "page" : "step"}`}
            </Button>
          )}
          <Button
            secondary
            onPress={() =>
              confirm(
                "Mark this habit complete?",
                "Only confirm if you have already finished today’s action. This records the full daily goal immediately; it does not start a timer or grant permissions.",
                async () => {
                  record(h.target);
                  if (timer) await cancelTimer();
                },
                false,
                "Mark habit complete",
              )
            }
          >
            Mark complete manually
          </Button>
          <Button
            secondary
            icon="moon"
            onPress={() =>
              confirm(
                "Take a rest day?",
                `${remainingSkips(s.world, date)} skip tokens remain this month. Rest days don’t award XP and never remove progress.`,
                async () => {
                  s.perform("skip", { habitId: h.id });
                  if (timer) await cancelTimer();
                },
              )
            }
          >
            Use a skip token · {remainingSkips(s.world, date)} left
          </Button>
        </>
      )}
      <Label>YOUR THIRTY-DAY PATH</Label>
      <View style={ui.calendar}>
        {Array.from({ length: 30 }, (_, i) => {
          const d = offset(h.start, i),
            checked = complete(h, d),
            rest = h.skips.includes(d);
          return (
            <View
              accessible
              accessibilityLabel={`Day ${i + 1}: ${checked ? "complete" : rest ? "rest" : d > date ? "upcoming" : "incomplete"}`}
              key={d}
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                borderWidth: d === date ? 2 : 0,
                borderColor: t.gold,
                backgroundColor: checked
                  ? "#739366"
                  : rest
                    ? "#d7bd88"
                    : t.soft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 12, color: checked ? "#fff" : t.ink }}>
                {checked ? "✓" : i + 1}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={ui.wrap}>
        {[
          [7, 35],
          [14, 60],
          [30, 150],
        ].map(([n, xp]) => (
          <View
            key={n}
            style={{
              backgroundColor: count >= n ? t.soft : "transparent",
              padding: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: t.line,
            }}
          >
            <Copy muted>
              {count >= n ? "✦" : "◇"} {n} days · +{xp} XP
            </Copy>
          </View>
        ))}
      </View>
      <Copy muted>
        Milestones count completed days. Rest days and missed days never erase
        them.
      </Copy>
      <Label>MAKE THE TIME YOURS</Label>
      <Button secondary onPress={() => router.push("/focus")}>
        App blocking and quiet notifications
      </Button>
      <Toggle
        label="Remind me about this habit"
        value={s.preferences.reminders && h.reminderEnabled !== false}
        description="Turn this habit's reminders on or off independently."
        onChange={(v) => {
          void (async () => {
            if (v) await allowReminders();
            s.perform("reminder", {
              habitId: h.id,
              time: h.time,
              reminderEnabled: v,
            });
            if (v) s.setPreferences({ reminders: true });
            setSaved(
              v ? `Reminder on · ${h.time}` : "Reminder off for this habit",
            );
          })().catch((e) => notify((e as Error).message));
        }}
      />
      <TimeField
        label="Reminder time (24h)"
        value={time}
        onChange={(v) => {
          setTime(v);
          setSaved("");
        }}
      />
      <Button
        secondary
        onPress={() => {
          s.perform("reminder", { habitId: h.id, time });
          setSaved(
            `Saved · ${time}${s.preferences.reminders && h.reminderEnabled !== false ? " · reminder on" : " · reminder off"}`,
          );
        }}
      >
        Save reminder time
      </Button>
      {!!saved && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: t.accent, marginVertical: 10 }}
        >
          {saved}
        </Text>
      )}
      <Button
        secondary
        onPress={() =>
          confirm(
            "Archive this habit?",
            "It will leave your active list and its reminders will stop. History and earned XP stay. You can restore it from Archived habits.",
            async () => {
              if (timer) await cancelTimer();
              s.perform("archive", { habitId: h.id });
              router.replace("/(tabs)");
              notify("History and earned XP are kept.", "Habit archived");
            },
            false,
            "Archive habit",
          )
        }
      >
        Archive habit
      </Button>
      <Copy muted>
        Your name, category, and daily goal stay fixed until this contract ends.
        Manual completion is always available when measurement is unsuitable.
      </Copy>
    </Screen>
  );
}
