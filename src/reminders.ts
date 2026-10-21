import { Platform } from "react-native";
import { World } from "./domain";
import type { Preferences } from "./store";
import { planReminders } from "./scheduling";
export async function allowReminders() {
  if (Platform.OS === "web")
    throw new Error("Reminders require the Android or iOS app.");
  const N = await import("./localNotifications");
  if (Platform.OS === "android")
    await N.setNotificationChannelAsync("habits", {
      name: "Habit reminders",
      importance: N.AndroidImportance.DEFAULT,
      sound: "default",
    });
  let permission = await N.getPermissionsAsync();
  if (!permission.granted) permission = await N.requestPermissionsAsync();
  if (!permission.granted)
    throw new Error(
      "Allow notifications in your phone settings to enable reminders.",
    );
}
export async function testReminder() {
  await allowReminders();
  const N = await import("./localNotifications");
  await N.scheduleNotificationAsync({
    identifier: "dz-test",
    content: {
      title: "DayZero test reminder",
      body: "Your reminder notifications can reach this device.",
      sound: "default",
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date: new Date(Date.now() + 5000),
      channelId: "habits",
    },
  });
}
async function scheduleNow(world: World, prefs: Preferences, ask = false) {
  if (Platform.OS === "web") {
    if (ask)
      throw new Error(
        "Local reminders are available in the Android and iOS apps.",
      );
    return "Available on mobile";
  }
  const N = await import("./localNotifications");
  if (prefs.reminders) {
    if (Platform.OS === "android")
      await N.setNotificationChannelAsync("habits", {
        name: "Gentle reminders",
        importance: N.AndroidImportance.DEFAULT,
      });
    let permissions = await N.getPermissionsAsync();
    if (ask && !permissions.granted)
      permissions = await N.requestPermissionsAsync();
    if (!permissions.granted)
      throw new Error(
        "Notifications are disabled. Enable permission in device settings or turn reminders off.",
      );
  }
  const existing = await N.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing
      .filter(
        (n) =>
          n.identifier.startsWith("dz-") &&
          !n.identifier.startsWith("dz-focus") &&
          n.identifier !== "dz-test",
      )
      .map((n) => N.cancelScheduledNotificationAsync(n.identifier)),
  );
  const plan = planReminders(world, prefs);
  for (const item of plan)
    await N.scheduleNotificationAsync({
      identifier: item.id,
      content: { title: item.title, body: item.body, sound: "default" },
      trigger: {
        type: N.SchedulableTriggerInputTypes.DATE,
        date: item.at,
        channelId: "habits",
      },
    });
  return prefs.reminders
    ? `${plan.length} gentle reminders · refresh automatically when you return`
    : "Off";
}
export async function focusReminder(end: number) {
  if (Platform.OS === "web") return;
  const N = await import("./localNotifications");
  if (!(await N.getPermissionsAsync()).granted) return;
  if (Platform.OS === "android")
    await N.setNotificationChannelAsync("focus", {
      name: "Focus timer",
      importance: N.AndroidImportance.DEFAULT,
      sound: "default",
    });
  await N.scheduleNotificationAsync({
    identifier: "dz-focus",
    content: {
      title: "Your focused moment is complete",
      body: "Your focus session has ended. Progress updates automatically when DayZero is running or next opens.",
      sound: "default",
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DATE,
      date: new Date(end),
      channelId: "focus",
    },
  });
}
export async function cancelFocusReminder() {
  if (Platform.OS !== "web") {
    const N = await import("./localNotifications");
    await N.cancelScheduledNotificationAsync("dz-focus");
  }
}
export async function cancelAllReminders() {
  if (Platform.OS !== "web") {
    const N = await import("./localNotifications");
    const existing = await N.getAllScheduledNotificationsAsync();
    await Promise.all(
      existing
        .filter((n) => n.identifier.startsWith("dz-"))
        .map((n) => N.cancelScheduledNotificationAsync(n.identifier)),
    );
  }
}

let scheduling: Promise<unknown> = Promise.resolve();
export function updateReminders(
  world: World,
  prefs: Preferences,
  ask = false,
): Promise<string> {
  const task = scheduling
    .catch(() => {})
    .then(() => scheduleNow(world, prefs, ask));
  scheduling = task;
  return task;
}
