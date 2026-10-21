import { test, before, after } from "node:test";
import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  writeBatch,
  updateDoc,
  deleteDoc,
  setLogLevel,
} from "firebase/firestore";
import { initialWorld } from "../src/domain";
let env: RulesTestEnvironment;
const code = "ABCDEF123456789ABC";
const member = { code, week: "2026-10-19", baseline: 0 };
const progress = {
  alias: "Keeper 12345",
  week: "2026-10-19",
  day: "2026-10-20",
  private: false,
  count: 1,
  checked: 1,
  skipped: 0,
};
before(async () => {
  setLogLevel("silent");
  env = await initializeTestEnvironment({
    projectId: "demo-dayzero-spark",
    firestore: { rules: readFileSync("firestore.spark.rules", "utf8") },
  });
});
after(async () => env?.cleanup());
test("free-plan profile is private, bounded, and cannot grant entitlements", async () => {
  const db = env.authenticatedContext("alice").firestore(),
    path = "sparkUsers/alice/private/world";
  await assertSucceeds(
    setDoc(doc(db, path), { world: initialWorld("Alice", "UTC"), applied: [] }),
  );
  await assertSucceeds(getDoc(doc(db, path)));
  await assertFails(
    getDoc(doc(env.authenticatedContext("bob").firestore(), path)),
  );
  await assertFails(
    getDoc(doc(env.unauthenticatedContext().firestore(), path)),
  );
  await assertFails(
    setDoc(doc(db, "sparkUsers/bob/private/world"), {
      world: initialWorld(),
      applied: [],
    }),
  );
  await assertFails(
    setDoc(doc(db, path), {
      world: initialWorld(),
      applied: [],
      premium: true,
    }),
  );
  await assertFails(
    setDoc(doc(db, "sparkUsers/alice/private/entitlement"), { premium: true }),
  );
  await assertFails(
    setDoc(doc(db, path), {
      world: { ...initialWorld(), habits: Array(101).fill({}) },
      applied: [],
    }),
  );
});
test("squad membership is atomic and members cannot overwrite another member", async () => {
  const db = env.authenticatedContext("alice").firestore();
  await assertFails(
    setDoc(doc(db, "sparkSquads", code), {
      name: "Our grove",
      memberIds: ["alice"],
    }),
  );
  const batch = writeBatch(db);
  batch.set(doc(db, "sparkSquads", code), {
    name: "Our grove",
    memberIds: ["alice"],
  });
  batch.set(doc(db, "sparkUsers/alice/private/squad"), member);
  batch.set(doc(db, "sparkSquads", code, "progress", "alice"), progress);
  await assertSucceeds(batch.commit());
  const bob = env.authenticatedContext("bob").firestore();
  await assertFails(getDocs(collection(bob, "sparkSquads", code, "progress")));
  const join = writeBatch(bob);
  join.update(doc(bob, "sparkSquads", code), { memberIds: ["alice", "bob"] });
  join.set(doc(bob, "sparkUsers/bob/private/squad"), member);
  join.set(doc(bob, "sparkSquads", code, "progress", "bob"), {
    ...progress,
    alias: "Keeper 67890",
  });
  await assertSucceeds(join.commit());
  await assertSucceeds(
    getDocs(collection(bob, "sparkSquads", code, "progress")),
  );
  await assertFails(
    updateDoc(doc(bob, "sparkSquads", code), { memberIds: ["bob"] }),
  );
  await assertFails(
    setDoc(doc(bob, "sparkSquads", code, "progress", "alice"), progress),
  );
  await assertFails(
    setDoc(doc(bob, "sparkSquads", code, "progress", "bob"), {
      ...progress,
      email: "private@example.test",
    }),
  );
  await assertFails(
    setDoc(doc(bob, "sparkSquads", code, "progress", "bob"), {
      ...progress,
      count: 701,
    }),
  );
  await assertFails(
    setDoc(doc(bob, "sparkSquads", code, "progress", "bob"), {
      ...progress,
      private: true,
    }),
  );
  await assertFails(deleteDoc(doc(bob, "sparkUsers/bob/private/squad")));
  await assertFails(getDocs(collection(bob, "sparkSquads")));
  const leave = writeBatch(bob);
  leave.update(doc(bob, "sparkSquads", code), { memberIds: ["alice"] });
  leave.delete(doc(bob, "sparkSquads", code, "progress", "bob"));
  leave.delete(doc(bob, "sparkUsers/bob/private/squad"));
  await assertSucceeds(leave.commit());
  await assertFails(getDocs(collection(bob, "sparkSquads", code, "progress")));
});
test("squad size is capped at ten and outsiders cannot publish progress", async () => {
  const db = env.authenticatedContext("outsider").firestore();
  await assertFails(
    setDoc(doc(db, "sparkSquads", code, "progress", "outsider"), progress),
  );
  await env.withSecurityRulesDisabled(async (c) => {
    await updateDoc(doc(c.firestore(), "sparkSquads", code), {
      memberIds: [
        "alice",
        ...Array.from({ length: 9 }, (_, i) => "member" + i),
      ],
    });
  });
  const batch = writeBatch(db);
  batch.update(doc(db, "sparkSquads", code), {
    memberIds: [
      "alice",
      ...Array.from({ length: 9 }, (_, i) => "member" + i),
      "outsider",
    ],
  });
  batch.set(doc(db, "sparkUsers/outsider/private/squad"), member);
  await assertFails(batch.commit());
});
