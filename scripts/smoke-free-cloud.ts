import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { freeCloud } from "../src/freeCloud";
import { day, Operation } from "../src/domain";
async function main() {
  if (!process.argv.includes("--live"))
    throw new Error("Requires --live; creates and deletes temporary accounts.");
  const config = JSON.parse(
    readFileSync("../../work/firebase-client-config.json", "utf8").replace(
      /^\uFEFF/,
      "",
    ),
  ).result.sdkConfig;
  assert.equal(config.projectId, "dayzero-flashcode-2026");
  const clients: {
    app: ReturnType<typeof initializeApp>;
    call: ReturnType<typeof freeCloud>;
  }[] = [];
  try {
    for (let i = 0; i < 5; i++) {
      const app = initializeApp(config, "smoke-" + randomUUID()),
        auth = getAuth(app);
      await signInAnonymously(auth);
      const call = freeCloud(
        app,
        () => auth.currentUser,
        undefined,
        randomUUID,
      );
      clients.push({ app, call });
      await call("bootstrap", { timezone: "UTC" });
    }
    await clients[0].call("createSquad", { name: "Temporary smoke test" });
    const squad = await clients[0].call("getSquad");
    for (const c of clients.slice(1))
      await c.call("joinSquad", { code: squad.code });
    for (const c of clients) {
      const today = day(new Date(), "UTC"),
        start = today,
        ops: Operation[] = [];
      for (let i = 0; i < 10; i++) {
        const id = "test_habit_" + i;
        ops.push({
          id: randomUUID(),
          kind: "create",
          date: start,
          payload: {
            id,
            name: "Smoke habit",
            category: "Mind",
            unit: "count",
            target: 1,
            time: "09:00",
            theme: "Botanical",
          },
        });
        for (const date of [today])
          ops.push({
            id: randomUUID(),
            kind: "record",
            date,
            payload: { habitId: id, value: 1 },
          });
        // Archive after recording so ten completions work even on Mondays,
        // while staying below the eight-active-habit limit.
        ops.push({
          id: randomUUID(),
          kind: "archive",
          date: today,
          payload: { habitId: id },
        });
      }
      for (let i = 0; i < ops.length; i += 20) {
        const result = await c.call("syncActions", {
          operations: ops.slice(i, i + 20),
        });
        assert.ok(result.results.every((r: any) => !r.error));
      }
      const retry = await c.call("syncActions", {
        operations: ops.slice(0, 20),
      });
      assert.equal(retry.world.habits.length, 10);
    }
    const shared = await clients[0].call("getSquad");
    assert.equal(shared.members.length, 5);
    assert.equal(shared.total, 50);
    assert.equal(shared.eligible, true);
    const reward = await clients[0].call("claimSquadReward");
    assert.equal(reward.world.coopRewards.length, 1);
    const replay = await clients[0].call("claimSquadReward");
    assert.equal(replay.world.coopRewards.length, 1);
    await clients[1].call("syncActions", {
      operations: [
        {
          id: randomUUID(),
          kind: "profile",
          date: day(new Date(), "UTC"),
          payload: { sharing: false },
        },
      ],
    });
    const hidden = await clients[0].call("getSquad");
    assert.ok(hidden.members.some((m: any) => m.private && m.count === 0));
    const exported = await clients[0].call("exportAccount");
    assert.equal(exported.world.habits.length, 10);
    console.log(
      "LIVE PASS: profiles, five-member squads, completion sync, replay protection, shared reward, privacy and export.",
    );
  } finally {
    let failed = false;
    for (const c of clients.reverse()) {
      try {
        await c.call("deleteAccount");
      } catch (e) {
        failed = true;
        console.error(
          "Temporary account cleanup failed:",
          (e as Error).message,
        );
      }
      await deleteApp(c.app);
    }
    if (failed) process.exitCode = 1;
    else console.log("Temporary test accounts and their private data removed.");
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
