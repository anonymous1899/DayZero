import { test, before, after } from "node:test";
import assert from "node:assert/strict";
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
  deleteDoc,
  getDocs,
  collection,
  setLogLevel,
} from "firebase/firestore";
let env: RulesTestEnvironment;
before(async () => {
  setLogLevel("silent");
  env = await initializeTestEnvironment({
    projectId: "demo-dayzero",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  await env.withSecurityRulesDisabled(async (c) => {
    await deleteDoc(doc(c.firestore(), "deletionJobs/owner"));
    await setDoc(doc(c.firestore(), "users/owner/private/world"), {
      world: {},
    });
    await setDoc(doc(c.firestore(), "users/owner/private/entitlement"), {
      premium: true,
    });
    await setDoc(doc(c.firestore(), "squads/private-code"), {
      members: ["owner"],
    });
  });
});
after(async () => env?.cleanup());
test("owner can read only their own protected state", async () => {
  await assertSucceeds(
    getDoc(
      doc(
        env.authenticatedContext("owner").firestore(),
        "users/owner/private/world",
      ),
    ),
  );
  await assertFails(
    getDoc(
      doc(
        env.authenticatedContext("other").firestore(),
        "users/owner/private/world",
      ),
    ),
  );
  await assertFails(
    getDoc(
      doc(
        env.unauthenticatedContext().firestore(),
        "users/owner/private/world",
      ),
    ),
  );
});
test("clients cannot forge XP, entitlements, events, analytics or squad membership", async () => {
  const db = env.authenticatedContext("owner").firestore();
  for (const path of [
    "users/owner/private/world",
    "users/owner/private/entitlement",
    "users/owner/requests/fake",
    "squads/private-code",
    "analytics/2026-10-01",
  ])
    await assertFails(
      setDoc(doc(db, path), { premium: true, xp: 999999, members: ["owner"] }),
    );
});
test("squad membership and private account data cannot be enumerated", async () => {
  await assertFails(
    getDoc(
      doc(env.authenticatedContext("owner").firestore(), "squads/private-code"),
    ),
  );
  await assertFails(
    getDoc(
      doc(
        env.authenticatedContext("other").firestore(),
        "users/owner/private/entitlement",
      ),
    ),
  );
});
test("mutation attack matrix and list enumeration stay denied", async () => {
  const db = env.authenticatedContext("owner").firestore();
  for (const payload of [
    { isAdmin: true },
    { ownerId: "other" },
    { xp: -1 },
    { xp: 1e99 },
    { world: "x".repeat(100000) },
    { world: [] },
    { createdAt: 0 },
    { unexpected: "pollution" },
    {},
  ]) {
    await assertFails(setDoc(doc(db, "users/owner/private/world"), payload));
    await assertFails(
      setDoc(doc(db, "users/owner/private/world"), payload, { merge: true }),
    );
  }
  await assertFails(deleteDoc(doc(db, "users/owner/private/world")));
  await assertFails(
    getDocs(collection(env.unauthenticatedContext().firestore(), "users")),
  );
  await assertFails(getDocs(collection(db, "squads")));
});
test("deleting accounts lose reads immediately", async () => {
  await env.withSecurityRulesDisabled((c) =>
    setDoc(doc(c.firestore(), "deletionJobs/owner"), { requestedAt: 1 }),
  );
  await assertFails(
    getDoc(
      doc(
        env.authenticatedContext("owner").firestore(),
        "users/owner/private/world",
      ),
    ),
  );
});
