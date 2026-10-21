import { test } from "node:test";
import assert from "node:assert/strict";
import { initialWorld, Operation } from "../src/domain";
import {
  freeSummary,
  freeSync,
  needsRecentAuthentication,
} from "../src/freeCloudModel";
test("free sync deduplicates retries and rejects invalid changes without losing valid actions", () => {
  const world = initialWorld("Keeper", "UTC");
  const op: Operation = {
    id: "create_habit_1",
    date: "2026-10-20",
    kind: "create",
    payload: {
      id: "habit_spark_1",
      name: "Read",
      category: "Mind",
      unit: "count",
      target: 1,
      time: "09:00",
      theme: "Botanical",
    },
  };
  const first = freeSync({ world, applied: [] }, [op], "2026-10-20");
  assert.equal(first.world.habits.length, 1);
  const replay = freeSync(
    first,
    [
      op,
      { ...op, id: "invalid_action", payload: { ...op.payload, target: -1 } },
    ],
    "2026-10-20",
  );
  assert.equal(replay.world.habits.length, 1);
  assert.ok(replay.results[1].error);
  assert.equal(replay.entitlement.premium, false);
});
test("free squad summary contains no private habit or profile data and respects sharing", () => {
  const world = initialWorld("Private real name", "UTC");
  world.sharing = false;
  const summary = freeSummary(
    world,
    { code: "ABCDEF123456789ABC", week: "2026-10-19", baseline: 0 },
    "privateUid",
    new Date("2026-10-20T12:00:00Z"),
  );
  assert.deepEqual(Object.keys(summary).sort(), [
    "alias",
    "checked",
    "count",
    "day",
    "private",
    "skipped",
    "week",
  ]);
  assert.equal(summary.count, 0);
  assert.equal(summary.private, true);
  assert.ok(!JSON.stringify(summary).includes(world.name));
});

test("anonymous account erasure stays available while old registered sessions require confirmation", () => {
  const now = Date.parse("2026-10-20T12:00:00Z");
  assert.equal(
    needsRecentAuthentication(true, "2026-10-01T12:00:00Z", now),
    false,
  );
  assert.equal(
    needsRecentAuthentication(false, "2026-10-20T11:59:00Z", now),
    false,
  );
  assert.equal(
    needsRecentAuthentication(false, "2026-10-20T11:00:00Z", now),
    true,
  );
  assert.equal(needsRecentAuthentication(false, "invalid", now), true);
});

test("fresh squad check-ins remain visible around a member's local midnight", () => {
  const world = initialWorld("Keeper", "Asia/Riyadh");
  world.habits = [
    {
      id: "habit_midnight",
      name: "Read",
      category: "Mind",
      target: 1,
      unit: "count",
      time: "01:00",
      start: "2026-10-20",
      entries: { "2026-10-20": 1 },
      skips: [],
      theme: "Botanical",
    },
  ];
  const summary = freeSummary(
    world,
    { code: "ABCDEF123456789ABC", week: "2026-10-19", baseline: 0 },
    "privateUid",
    new Date("2026-10-19T22:30:00Z"),
  );
  assert.equal(summary.checked, 1);
  assert.equal(summary.day, "2026-10-19");
});
