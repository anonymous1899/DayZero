import { existsSync, readFileSync } from "node:fs";
const required = [
  "EXPO_PUBLIC_FIREBASE_API_KEY",
  "EXPO_PUBLIC_FIREBASE_PROJECT_ID",
  "EXPO_PUBLIC_FIREBASE_APP_ID",
  "EXPO_PUBLIC_PUBLISHER_NAME",
  "EXPO_PUBLIC_SUPPORT_EMAIL",
  "EXPO_PUBLIC_PRIVACY_URL",
  "EXPO_PUBLIC_TERMS_URL",
];
const values = { ...process.env };
if (existsSync(".env"))
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match) values[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
const missing = required.filter((k) => !values[k]);
if (values.EXPO_PUBLIC_EMULATOR_HOST)
  missing.push("Remove EXPO_PUBLIC_EMULATOR_HOST for a production build");
for (const key of ["EXPO_PUBLIC_PRIVACY_URL", "EXPO_PUBLIC_TERMS_URL"])
  if (values[key] && !values[key].startsWith("https://"))
    missing.push(`${key} must use HTTPS`);
if (missing.length) {
  console.error(
    "Production launch configuration is incomplete:\n" +
      missing.map((k) => "- " + k).join("\n"),
  );
  process.exitCode = 1;
} else
  console.log(
    "Publisher and public project configuration present. Store products, signing, deployment and physical-device QA still require separate verification.",
  );
