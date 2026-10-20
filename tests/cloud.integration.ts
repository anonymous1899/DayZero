import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { day, initialWorld, totalXP } from "../functions/src/engine";
const project = "demo-dayzero",
  base = `http://127.0.0.1:5001/${project}/us-central1/`;
initializeApp({ projectId: project });
const db = getFirestore();
type Actor = { uid: string; token: string };
async function actor(): Promise<Actor> {
  const r = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator-only",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnSecureToken: true }),
    },
  );
  const b = (await r.json()) as { localId: string; idToken: string };
  assert.ok(r.ok, JSON.stringify(b));
  return { uid: b.localId, token: b.idToken };
}
async function call(name: string, data: unknown = {}, user?: Actor) {
  const r = await fetch(base + name, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
    },
    body: JSON.stringify({ data }),
  });
  const body = (await r.json()) as {
    result: any;
    error?: { message: string; status: string };
  };
  if (body.error)
    throw new Error(`${body.error.status}: ${body.error.message}`);
  assert.ok(r.ok);
  return body.result;
}
test("authenticated cloud lifecycle, idempotent economy, private squads and erasure", async () => {
  await assert.rejects(
    () => call("bootstrap", { timezone: "UTC" }),
    /UNAUTHENTICATED/,
  );
  const users = await Promise.all(Array.from({ length: 5 }, actor));
  for (const u of users) await call("bootstrap", { timezone: "UTC" }, u);
  const u = users[0],
    date = day(new Date(), "UTC"),
    habitId = randomUUID();
  const create = {
    id: randomUUID(),
    date,
    kind: "create",
    payload: {
      id: habitId,
      name: "Read",
      category: "Mind",
      target: 1,
      unit: "count",
      time: "09:00",
    },
  };
  const [a, b] = await Promise.all([
    call("syncActions", { operations: [create] }, u),
    call("syncActions", { operations: [create] }, u),
  ]);
  assert.equal(a.world.habits.length, 1);
  assert.equal(b.world.habits.length, 1);
  const record = {
    id: randomUUID(),
    date,
    kind: "record",
    payload: { habitId, value: 1 },
  };
  await call("syncActions", { operations: [record] }, u);
  const replay = await call("syncActions", { operations: [record] }, u);
  assert.equal(totalXP(replay.world), 25);
  const forged = await call(
    "syncActions",
    {
      operations: [
        {
          id: randomUUID(),
          date,
          kind: "decorate",
          payload: { environment: "Moonrise", premium: true },
        },
      ],
    },
    u,
  );
  assert.match(forged.results[0].error, /Plus/);
  assert.equal(forged.world.environment, "Sundew");
  const tamper = await call(
    "syncActions",
    { operations: [{ ...record, payload: { habitId, value: 0 } }] },
    u,
  );
  assert.match(tamper.results[0].error, /already used/);
  const { code } = await call("createSquad", { name: "Emulator grove" }, u);
  for (const member of users.slice(1))
    await call("joinSquad", { code }, member);
  const squad = await call("getSquad", {}, u);
  assert.equal(squad.members.length, 5);
  assert.ok(
    squad.members.every(
      (m: any) => !("uid" in m) && !("email" in m) && !("habits" in m),
    ),
  );
  assert.equal(squad.eligible, true);
  assert.equal(squad.total, 0);
  await assert.rejects(() => call("claimSquadReward", {}, u), /still growing/);
  // Trusted server fixture represents a completed cooperative mission.
  for (const member of users) {
    const world = initialWorld("Keeper", "UTC");
    world.habits = Array.from(
      { length: member.uid === u.uid ? 11 : 10 },
      (_, i) => ({
        id: `fixture_habit_${i}`,
        name: "Private habit",
        category: "Mind" as const,
        target: 1,
        unit: "count" as const,
        time: "09:00",
        start: date,
        entries: { [date]: 1 },
        skips: [],
        theme: "Botanical",
      }),
    );
    await db.doc(`users/${member.uid}/private/world`).set({ world, xp: 250 });
  }
  const won = await call("claimSquadReward", {}, u);
  assert.equal(won.world.coopRewards.length, 1);
  const wonAgain = await call("claimSquadReward", {}, u);
  assert.equal(totalXP(won.world), totalXP(wonAgain.world));
  const privacy = await call(
    "syncActions",
    {
      operations: [
        {
          id: randomUUID(),
          date,
          kind: "profile",
          payload: { sharing: false },
        },
      ],
    },
    users[1],
  );
  assert.equal(privacy.world.sharing, false);
  const hidden = await call("getSquad", {}, u);
  assert.equal(hidden.members.filter((m: any) => m.private).length, 1);
  assert.equal(hidden.total, 40);
  const exported = await call("exportAccount", {}, u);
  assert.equal(exported.profile.uid, u.uid);
  assert.ok(exported.world.habits.length);
  await call("deleteAccount", {}, u);
  assert.equal(
    (await db.doc(`users/${u.uid}/private/world`).get()).exists,
    false,
  );
  const after = await call("getSquad", {}, users[1]);
  assert.equal(after.members.length, 4);
  for (const other of users.slice(1)) await call("deleteAccount", {}, other);
});
