import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const node = process.execPath,
  env = {
    ...process.env,
    EXPO_PUBLIC_FIREBASE_API_KEY: "demo-key",
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: "demo-dayzero",
    EXPO_PUBLIC_FIREBASE_APP_ID: "demo-dayzero-app",
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: "demo-dayzero.firebaseapp.com",
    EXPO_PUBLIC_EMULATOR_HOST:
      process.env.EXPO_PUBLIC_EMULATOR_HOST || "127.0.0.1",
    EXPO_NO_TELEMETRY: "1",
  };
const mobile = process.argv.includes("--phone");
if (mobile && env.EXPO_PUBLIC_EMULATOR_HOST === "127.0.0.1") {
  console.error(
    "Set EXPO_PUBLIC_EMULATOR_HOST to your computer’s LAN IP before using --phone.",
  );
  process.exit(1);
}
console.log(
  "DayZero demo: local Auth, Firestore and Functions. No real cloud resources or payments.",
);
const children = [];
const firebase = spawn(
  node,
  [
    require.resolve("firebase-tools/lib/bin/firebase.js"),
    "emulators:start",
    "--project",
    "demo-dayzero",
    "--only",
    "auth,firestore,functions",
    "--export-on-exit",
    ".firebase/demo-data",
    ...(existsSync(".firebase/demo-data")
      ? ["--import", ".firebase/demo-data"]
      : []),
  ],
  { env, stdio: "inherit" },
);
children.push(firebase);
let stopped = false;
const stop = () => {
  if (stopped) return;
  stopped = true;
  for (const child of children) child.kill("SIGTERM");
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
firebase.on("exit", () => stop());
for (let i = 0; i < 120; i++) {
  if (stopped) process.exit(1);
  try {
    const r = await fetch("http://127.0.0.1:4400/emulators");
    const b = await r.json();
    if (b.functions && b.firestore && b.auth) break;
  } catch {}
  if (i === 119) {
    console.error("Emulators did not start. Check Java 21+ and the log above.");
    stop();
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 1000));
}
const expo = spawn(
  node,
  [
    require.resolve("expo/bin/cli"),
    "start",
    ...(mobile ? ["--lan"] : ["--web"]),
  ],
  { env, stdio: "inherit" },
);
children.push(expo);
expo.on("exit", stop);
