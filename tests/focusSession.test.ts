import { test } from "node:test";
import assert from "node:assert/strict";
import { completedFocusOperation } from "../src/focusSession";
import { initialWorld, applyOperation, totalXP } from "../src/domain";
test("finished focus records automatically once and keeps the session date", () => {
  const w = initialWorld("Keeper", "UTC");
  w.habits = [
    {
      id: "habit_focus",
      name: "Read",
      category: "Mind",
      target: 10,
      unit: "minutes",
      time: "09:00",
      start: "2026-10-01",
      entries: {},
      skips: [],
      theme: "Botanical",
    },
  ];
  const timer = {
    id: "session_test",
    habitId: "habit_focus",
    date: "2026-10-01",
    end: 1000,
    amount: 10,
    startValue: 0,
  };
  assert.equal(completedFocusOperation(w, timer, 999), null);
  const op = completedFocusOperation(w, timer, 1001)!;
  assert.equal(op.date, timer.date);
  const saved = applyOperation(w, op, { today: "2026-10-02" });
  assert.equal(saved.habits[0].entries[timer.date], 10);
  assert.equal(
    totalXP(applyOperation(saved, op, { today: "2026-10-02" })),
    totalXP(saved),
  );
  w.habits[0].archivedAt = "2026-10-01";
  assert.equal(completedFocusOperation(w, timer, 1001), null);
});
