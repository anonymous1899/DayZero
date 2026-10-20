import { call } from "./cloud";
import { useStore } from "./store";
let initialized = false;
export async function configureTelemetry() {
  const allowed =
    process.env.EXPO_PUBLIC_TELEMETRY_ENABLED === "true" &&
    useStore.getState().preferences.telemetry;
  if (!allowed && !initialized) return;
  const Sentry = await import("@sentry/react-native");
  if (!initialized && allowed && process.env.EXPO_PUBLIC_SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
      enabled: true,
      sendDefaultPii: false,
      enableAutoSessionTracking: false,
      enableNative: true,
      tracesSampleRate: 0,
      beforeSend(event) {
        if (!useStore.getState().preferences.telemetry) return null;
        delete event.user;
        delete event.request;
        delete event.breadcrumbs;
        return event;
      },
    });
    initialized = true;
  }
  if (!allowed && initialized) {
    await Sentry.close();
    initialized = false;
  }
}
export async function track(
  name: "app_open" | "habit_created" | "habit_completed" | "comeback_completed",
) {
  if (
    !useStore.getState().preferences.telemetry ||
    process.env.EXPO_PUBLIC_TELEMETRY_ENABLED !== "true"
  )
    return;
  try {
    await call("recordAnalytics", { name });
  } catch {
    /* Telemetry must never interrupt a habit. */
  }
}
export async function report(error: unknown) {
  if (!useStore.getState().preferences.telemetry || !initialized) return;
  const Sentry = await import("@sentry/react-native");
  Sentry.captureException(
    new Error((error as Error)?.name || "ApplicationError"),
  );
}
