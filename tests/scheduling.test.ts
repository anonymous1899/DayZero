import { test } from "node:test";
import assert from "node:assert/strict";
import { planReminders, zonedTime } from "../src/scheduling";
import { initialWorld, Habit } from "../src/domain";
import type { Preferences } from "../src/store";
const prefs: Preferences = {
  mode: "light",
  motion: true,
  reminders: true,
  dailyCheckin: true,
  checkinTime: "20:30",
  missedReminder: true,
  telemetry: false,
};
const h: Habit = {
  id: "habit_test",
  name: "Read",
  category: "Mind",
  target: 5,
  unit: "count",
  time: "09:00",
  start: "2026-10-01",
  entries: {},
  skips: [],
  theme: "Botanical",
};
test("reminders use the contract timezone, even while travelling", () => {
  assert.equal(
    zonedTime("2026-10-01", "09:00", "Asia/Riyadh").toISOString(),
    "2026-10-01T06:00:00.000Z",
  );
  assert.equal(
    zonedTime("2026-01-01", "09:00", "America/New_York").toISOString(),
    "2026-01-01T14:00:00.000Z",
  );
  assert.equal(
    zonedTime("2026-07-01", "09:00", "America/New_York").toISOString(),
    "2026-07-01T13:00:00.000Z",
  );
});
test("notifications stop when a contract ends", () => {
  const w = initialWorld("Keeper", "UTC");
  w.habits = [h];
  const p = planReminders(w, prefs, Date.parse("2026-10-30T00:00:00Z"));
  assert.equal(p.filter((x) => x.id.startsWith("dz-habit")).length, 1);
  assert.ok(
    p.every((x) => x.at.getTime() < Date.parse("2026-10-31T00:00:00Z")),
  );
});
test("completed and skipped days do not get a habit reminder", () => {
  const w = initialWorld("Keeper", "UTC");
  w.habits = [{ ...h, entries: { "2026-10-01": 5 }, skips: ["2026-10-02"] }];
  const p = planReminders(w, prefs, Date.parse("2026-10-01T00:00:00Z"));
  assert.ok(
    !p.some((x) => x.id.endsWith("2026-10-01") || x.id.endsWith("2026-10-02")),
  );
});
test("notifications are bounded and disabled means none", () => {
  const w = initialWorld("Keeper", "UTC");
  w.habits = Array.from({ length: 8 }, (_, i) => ({ ...h, id: `habit_${i}` }));
  assert.ok(
    planReminders(w, prefs, Date.parse("2026-10-01T00:00:00Z")).length <= 60,
  );
  assert.deepEqual(planReminders(w, { ...prefs, reminders: false }), []);
});

test("archived and individually disabled habits do not schedule reminders", () => {
  const w = initialWorld("Keeper", "UTC");
  w.habits = [
    { ...h, reminderEnabled: false },
    { ...h, id: "habit_archived", archivedAt: "2026-10-01" },
  ];
  assert.equal(
    planReminders(w, prefs, Date.parse("2026-10-01T00:00:00Z")).filter((x) =>
      x.id.startsWith("dz-habit"),
    ).length,
    0,
  );
});
