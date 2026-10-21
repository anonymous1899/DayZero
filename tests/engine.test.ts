import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialWorld,
  applyOperation,
  Operation,
  World,
  earned,
  totalXP,
  offset,
  day,
  age,
  remainingSkips,
  weekKey,
  reconcile,
  weeklyCount,
  validDate,
  categoryGrowth,
  seedsOf,
} from "../functions/src/engine";
const date = "2026-10-01";
let serial = 0;
const op = (
  kind: Operation["kind"],
  payload: Record<string, unknown>,
  d = date,
): Operation => ({ id: `operation_${++serial}`, kind, payload, date: d });
const create = (w = initialWorld("Keeper", "UTC"), d = date) =>
  applyOperation(
    w,
    op(
      "create",
      {
        id: `habit_${++serial}_id`,
        name: "Read",
        category: "Mind",
        target: 10,
        unit: "count",
        time: "09:00",
        theme: "Botanical",
      },
      d,
    ),
    { today: d },
  );
const record = (w: World, d = date, value = 10, index = 0) =>
  applyOperation(w, op("record", { habitId: w.habits[index].id, value }, d), {
    today: d,
  });
test("calendar dates survive month, leap-year and timezone boundaries", () => {
  assert.equal(offset("2024-02-28", 1), "2024-02-29");
  assert.equal(offset("2026-10-31", 1), "2026-11-01");
  assert.equal(
    day(new Date("2026-10-01T23:00:00Z"), "Asia/Riyadh"),
    "2026-10-02",
  );
  assert.equal(validDate("2026-02-30"), false);
});
test("completion and replay do not double-award XP", () => {
  const a = create(),
    b = record(a);
  assert.equal(earned(b.habits), 25);
  assert.equal(totalXP(record(b)), 25);
  assert.equal(totalXP(record(b, date, 1)), 25);
});
test("invalid targets, categories, time and manual goals are rejected", () => {
  for (const p of [
    { target: 0 },
    { target: 601 },
    { target: 1.5 },
    { category: "Bad" },
    { unit: "meters" },
    { time: "24:01" },
    { unit: "check-in", target: 2 },
  ])
    assert.throws(() =>
      applyOperation(
        initialWorld("Keeper", "UTC"),
        op("create", {
          id: "new_habit_id",
          name: "Habit",
          category: "Mind",
          target: 10,
          unit: "count",
          time: "09:00",
          ...p,
        }),
        { today: date },
      ),
    );
});
test("contract goals cannot be edited through reminder payloads", () => {
  const w = create();
  const changed = applyOperation(
    w,
    op("reminder", {
      habitId: w.habits[0].id,
      time: "22:10",
      target: 1,
      name: "Changed",
    }),
    { today: date },
  );
  assert.equal(changed.habits[0].target, 10);
  assert.equal(changed.habits[0].name, "Read");
  assert.equal(changed.habits[0].time, "22:10");
});
test("contract accepts day thirty and rejects day thirty-one", () => {
  const w = create();
  assert.equal(age(w.habits[0], "2026-10-30"), 29);
  assert.equal(record(w, "2026-10-30").habits[0].entries["2026-10-30"], 10);
  assert.throws(() => record(w, "2026-10-31"), /not active/);
});
test("future or stale offline operations cannot mint rewards", () => {
  const w = create();
  const action = op("record", { habitId: w.habits[0].id, value: 10 }, date);
  assert.throws(
    () => applyOperation(w, action, { today: "2026-10-09" }),
    /seven days/,
  );
  assert.throws(
    () => applyOperation(w, action, { today: "2026-09-30" }),
    /seven days/,
  );
});
test("monthly skips are shared across habits and never award XP", () => {
  let w = create(create());
  for (let i = 0; i < 2; i++)
    w = applyOperation(w, op("skip", { habitId: w.habits[i].id }), {
      today: date,
    });
  assert.equal(remainingSkips(w, date), 0);
  assert.equal(totalXP(w), 0);
  assert.throws(
    () =>
      applyOperation(w, op("skip", { habitId: w.habits[0].id }, "2026-10-02"), {
        today: "2026-10-02",
      }),
    /Both/,
  );
  assert.equal(remainingSkips(w, "2026-11-01"), 2);
});
test("a skip cannot replace completed progress; a skipped day cannot earn XP", () => {
  const a = create();
  assert.throws(
    () =>
      applyOperation(record(a), op("skip", { habitId: a.habits[0].id }), {
        today: date,
      }),
    /complete/,
  );
  const b = applyOperation(a, op("skip", { habitId: a.habits[0].id }), {
    today: date,
  });
  assert.throws(() => record(b), /rest day/);
});
test("missed days preserve earned progress and comeback reward is unique", () => {
  let w = record(create());
  w = applyOperation(w, op("recover", {}, "2026-10-03"), {
    today: "2026-10-03",
  });
  assert.equal(totalXP(w), 35);
  w = applyOperation(w, op("recover", {}, "2026-10-03"), {
    today: "2026-10-03",
  });
  assert.equal(totalXP(w), 35);
  assert.equal(w.habits[0].entries[date], 10);
});
test("recovery is unavailable without a missed habit", () =>
  assert.throws(
    () => applyOperation(create(), op("recover", {}), { today: date }),
    /No comeback/,
  ));
test("milestone rewards are permanent and earned exactly once", () => {
  let w = create();
  for (let i = 0; i < 30; i++) w = record(w, offset(date, i));
  assert.equal(totalXP(w), 30 * 25 + 35 + 60 + 150);
  assert.equal(totalXP(record(w, "2026-10-30")), 995);
});
test("premium cosmetics are server-gated independently of client data", () => {
  const w = create();
  assert.throws(
    () =>
      applyOperation(w, op("decorate", { environment: "Moonrise" }), {
        today: date,
      }),
    /Plus/,
  );
  assert.throws(
    () =>
      applyOperation(w, op("decorate", { decoration: "Pond" }), {
        today: date,
      }),
    /locked/,
  );
  const a = applyOperation(w, op("decorate", { environment: "Moonrise" }), {
    today: date,
    premium: true,
  });
  assert.equal(a.environment, "Moonrise");
});
test("reconciliation rolls back rejected optimistic operations and retains valid ones", () => {
  const w = create();
  const result = reconcile(
    w,
    [
      op("record", { habitId: w.habits[0].id, value: 10 }),
      op("decorate", { environment: "Moonrise" }),
    ],
    date,
  );
  assert.equal(totalXP(result.world), 25);
  assert.equal(result.errors.length, 1);
  assert.equal(w.habits[0].entries[date], undefined);
});
test("weekly missions use Monday boundaries and category growth follows completions", () => {
  const w = record(create());
  assert.equal(weekKey("2026-10-04"), "2026-09-28");
  assert.equal(weekKey("2026-10-05"), "2026-10-05");
  assert.equal(weeklyCount(w, "2026-10-04"), 1);
  assert.equal(categoryGrowth(w).Mind, 1);
});
test("resources are earned once, purchases are bounded and inventory is permanent", () => {
  let w = create();
  for (let i = 0; i < 4; i++) w = record(w, offset(date, i));
  assert.equal(seedsOf(w), 12);
  w = applyOperation(w, op("decorate", { decoration: "Pond" }, "2026-10-04"), {
    today: "2026-10-04",
  });
  assert.equal(seedsOf(w), 0);
  w = applyOperation(w, op("decorate", { decoration: "Pond" }, "2026-10-04"), {
    today: "2026-10-04",
  });
  assert.equal(seedsOf(w), 0);
  assert.ok(w.inventory?.includes("Pond"));
  assert.equal(totalXP(w), 100);
});

test("archiving preserves rewards and history and restoring preserves start", () => {
  const w = record(create());
  const h = w.habits[0];
  const archived = applyOperation(w, op("archive", { habitId: h.id }), {
    today: date,
  });
  assert.equal(totalXP(archived), totalXP(w));
  assert.deepEqual(archived.habits[0].entries, h.entries);
  assert.equal(archived.habits[0].archivedAt, date);
  const restored = applyOperation(archived, op("restore", { habitId: h.id }), {
    today: date,
  });
  assert.equal(restored.habits[0].start, h.start);
  assert.equal(restored.habits[0].archivedAt, undefined);
});

test("archiving frees an active slot and restore respects the eight-habit limit", () => {
  let w = initialWorld("Keeper", "UTC");
  for (let i = 0; i < 8; i++) w = create(w);
  const id = w.habits[0].id;
  w = applyOperation(w, op("archive", { habitId: id }), { today: date });
  w = create(w);
  assert.throws(() =>
    applyOperation(w, op("restore", { habitId: id }), { today: date }),
  );
  w = applyOperation(w, op("archive", { habitId: w.habits[8].id }), {
    today: date,
  });
  const restored = applyOperation(w, op("restore", { habitId: id }), {
    today: date,
  });
  assert.equal(restored.habits[0].archivedAt, undefined);
  assert.equal(restored.habits[0].start, date);
});
