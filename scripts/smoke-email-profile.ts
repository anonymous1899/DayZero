import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { initializeApp, deleteApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signOut,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { freeCloud } from "../src/freeCloud";
import { day } from "../src/domain";
async function main() {
  if (!process.argv.includes("--live"))
    throw new Error(
      "Requires --live. Creates and removes one temporary account; sends no emails.",
    );
  const config = JSON.parse(
    readFileSync("../../work/firebase-client-config.json", "utf8").replace(
      /^\uFEFF/,
      "",
    ),
  ).result.sdkConfig;
  assert.equal(config.projectId, "dayzero-flashcode-2026");
  const app = initializeApp(config, "email-smoke-" + randomUUID()),
    auth = getAuth(app),
    email = `dayzero-${randomUUID()}@example.invalid`,
    password = randomUUID() + randomUUID();
  const call = freeCloud(app, () => auth.currentUser, undefined, randomUUID);
  let uid: string | undefined;
  try {
    uid = (await createUserWithEmailAndPassword(auth, email, password)).user
      .uid;
    await call("bootstrap", { timezone: "UTC" });
    await call("syncActions", {
      operations: [
        {
          id: randomUUID(),
          date: day(new Date(), "UTC"),
          kind: "profile",
          payload: { name: "Temporary profile" },
        },
      ],
    });
    await signOut(auth);
    await signInWithEmailAndPassword(auth, email, password);
    assert.equal(auth.currentUser?.uid, uid);
    const state = await call("bootstrap", { timezone: "UTC" });
    assert.equal(state.world.name, "Temporary profile");
    console.log(
      "LIVE PASS: email/password registration, sign-in and persistent profile name. No emails sent.",
    );
  } finally {
    if (uid) {
      if (!auth.currentUser)
        await signInWithEmailAndPassword(auth, email, password);
      await call("deleteAccount");
      console.log("Temporary email account and its private profile removed.");
    }
    await deleteApp(app);
  }
}
main().catch((e) => {
  console.error((e as Error).message);
  process.exitCode = 1;
});
