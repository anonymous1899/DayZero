import React, { useState } from "react";
import { View, Linking, Platform } from "react-native";
import { router } from "expo-router";
import {
  Screen,
  Label,
  Heading,
  Copy,
  Field,
  Button,
  Chips,
  Toggle,
  Divider,
  useTheme,
} from "../../src/ui";
import { useStore, confirm, notify, isPremium } from "../../src/store";
import {
  cloudConfigured,
  auth,
  logout,
  syncNow,
  call,
  eraseAccount,
} from "../../src/cloud";
import {
  cancelAllReminders,
  updateReminders,
  testReminder,
  cancelFocusReminder,
} from "../../src/reminders";
import { exportJSON } from "../../src/export";
import { validTime } from "../../src/domain";
import { stopFocusProtection, clearFocusSettings } from "../../src/focus";
export default function Settings() {
  const s = useStore(),
    [name, setName] = useState(s.world.name),
    [time, setTime] = useState(s.preferences.checkinTime),
    t = useTheme();
  async function remindersOn(value: boolean) {
    const preferences = { ...s.preferences, reminders: value };
    try {
      const status = await updateReminders(s.world, preferences, true);
      s.setPreferences({ reminders: value });
      s.set({ notificationStatus: status });
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <Screen>
      <Label>YOUR OWN PACE</Label>
      <Heading>Profile &amp; Settings</Heading>
      <Field
        label="Island keeper"
        value={name}
        maxLength={30}
        onChangeText={setName}
      />
      <Button secondary onPress={() => s.perform("profile", { name })}>
        Save your name
      </Button>
      <Label>YOUR ISLAND, EVERYWHERE</Label>
      {s.owner ? (
        <>
          <Copy>{auth?.currentUser?.email || "Anonymous cloud keeper"}</Copy>
          <Copy muted>
            {auth?.currentUser?.isAnonymous
              ? "Link an email to recover this island on another device."
              : auth?.currentUser?.emailVerified
                ? "Email verified"
                : "Verify your email using the link we sent."}
          </Copy>
          <Copy muted>
            {s.syncing
              ? "Syncing…"
              : s.syncError ||
                `${s.queue.length} pending actions · ${s.lastSync ? `Last synced ${new Date(s.lastSync).toLocaleTimeString()}` : "Not synced yet"}`}
          </Copy>
          <Button secondary onPress={syncNow}>
            Sync now
          </Button>
          {auth?.currentUser?.isAnonymous && (
            <Button secondary onPress={() => router.push("/auth")}>
              Protect this island with email
            </Button>
          )}
          <Button
            secondary
            onPress={() =>
              confirm(
                "Sign out?",
                "Synced progress stays in the cloud. Your separate guest island will be restored.",
                async () => {
                  stopFocusProtection();
                  await cancelAllReminders();
                  await logout();
                  s.setPreferences({ reminders: false });
                },
              )
            }
          >
            Sign out
          </Button>
        </>
      ) : (
        <>
          <Copy muted>Your island is stored privately on this device.</Copy>
          <Button onPress={() => router.push("/auth")}>
            {cloudConfigured
              ? "Connect a cloud account"
              : "Cloud account setup"}
          </Button>
        </>
      )}
      {s.rejected.length > 0 && (
        <View
          style={{
            marginVertical: 15,
            padding: 18,
            backgroundColor: t.soft,
            borderRadius: 16,
          }}
        >
          <Copy>Some offline actions couldn’t sync.</Copy>
          {s.rejected.slice(-4).map((r, i) => (
            <Copy muted key={i}>
              {r.message}
            </Copy>
          ))}
          <Button secondary onPress={() => exportJSON(s.rejected)}>
            Export sync report
          </Button>
          <Button secondary onPress={() => s.set({ rejected: [] })}>
            Dismiss report
          </Button>
        </View>
      )}
      <Label>FOCUS WITHOUT DISTRACTIONS</Label>
      <Button secondary onPress={() => router.push("/focus")}>
        App blocking and quiet notifications
      </Button>
      <Button secondary onPress={() => router.push("/archived")}>
        Archived habits
      </Button>
      <Label>GENTLE REMINDERS</Label>
      <Toggle
        label="Allow habit reminders"
        description="Master switch. Each habit also has its own reminder switch and time."
        value={s.preferences.reminders}
        onChange={(v) => {
          void remindersOn(v);
        }}
      />
      <Toggle
        label="Daily check-in"
        description="One gentle invitation on unfinished days."
        value={s.preferences.dailyCheckin}
        onChange={(v) => s.setPreferences({ dailyCheckin: v })}
      />
      <Field
        label="Daily check-in time (24h)"
        value={time}
        onChangeText={setTime}
        maxLength={5}
      />
      <Button
        secondary
        onPress={() => {
          if (!validTime(time)) throw new Error("Use a time like 20:30.");
          s.setPreferences({ checkinTime: time });
        }}
      >
        Save check-in time
      </Button>
      <Toggle
        label="A gentle comeback nudge"
        description="One reminder after a missed day, without guilt."
        value={s.preferences.missedReminder}
        onChange={(v) => s.setPreferences({ missedReminder: v })}
      />
      <Copy muted style={{ marginTop: 10 }}>
        {s.notificationStatus}
      </Copy>
      {Platform.OS !== "web" && (
        <Button secondary onPress={() => Linking.openSettings()}>
          Open device notification settings
        </Button>
      )}
      <Button
        secondary
        onPress={async () => {
          await testReminder();
          notify(
            "A test notification is scheduled in about five seconds. Your phone sound and Do Not Disturb settings still apply.",
            "Test reminder scheduled",
          );
        }}
      >
        Send a test reminder
      </Button>
      <Label>MAKE YOURSELF AT HOME</Label>
      <Chips
        values={["system", "light", "dark"]}
        value={s.preferences.mode}
        onChange={(v) =>
          s.setPreferences({ mode: v as "system" | "light" | "dark" })
        }
      />
      <Toggle
        label="Gentle animations"
        description="Your device’s Reduce Motion preference is also respected."
        value={s.preferences.motion}
        onChange={(v) => s.setPreferences({ motion: v })}
      />
      <Button secondary onPress={() => router.push("/premium")}>
        {isPremium() ? "Your DayZero Plus membership" : "Explore DayZero Plus"}
      </Button>
      <Label>PRIVACY IS PART OF PEACE</Label>
      <Toggle
        label="Share anonymous squad progress"
        description="Share counts only. Your habit names and email stay private."
        value={s.world.sharing}
        onChange={(v) => {
          try {
            s.perform("profile", { sharing: v });
          } catch (e) {
            notify((e as Error).message);
          }
        }}
      />
      <Toggle
        label="Optional usage and crash reports"
        description="Off by default. No habit names, email, or journal content is sent."
        value={s.preferences.telemetry}
        onChange={(v) => s.setPreferences({ telemetry: v })}
      />
      <Copy muted>
        Device progress uses local storage. Connected accounts store habit data
        with Firebase. Optional billing uses RevenueCat and your app store.
        Optional crash reports use Sentry only when configured and consented to.
        You can export or delete app data below.
      </Copy>
      <Button
        secondary
        onPress={() =>
          exportJSON({
            version: 2,
            exportedAt: new Date().toISOString(),
            world: s.world,
            pendingActions: s.queue,
            preferences: s.preferences,
            guestBackup: s.guestBackup,
          })
        }
      >
        Export device progress as JSON
      </Button>
      {s.owner && (
        <Button
          secondary
          onPress={async () => exportJSON(await call("exportAccount"))}
        >
          Export cloud account data
        </Button>
      )}
      {s.timer && (
        <>
          <Label>FOCUSED MOMENT</Label>
          <Copy muted>
            A session is saved for{" "}
            {s.world.habits.find((h) => h.id === s.timer?.habitId)?.name ||
              "a previous habit"}
            .
          </Copy>
          <Button
            secondary
            onPress={async () => {
              stopFocusProtection();
              try {
                await cancelFocusReminder();
              } finally {
                s.set({ timer: null });
              }
            }}
          >
            End saved timer
          </Button>
        </>
      )}
      <Divider />
      {s.owner ? (
        <>
          <Button
            destructive
            onPress={() =>
              confirm(
                "Delete your cloud account?",
                "This permanently deletes your cloud island, account, queued actions and squad membership. Export first if you want a copy. App store subscriptions must be cancelled separately. You may be asked to sign in again.",
                async () => {
                  clearFocusSettings();
                  await cancelAllReminders();
                  await eraseAccount();
                  s.setPreferences({ reminders: false });
                  router.replace("/");
                },
                true,
              )
            }
          >
            Delete account and app data
          </Button>
          <Copy muted>
            If recent authentication is required, sign in again from the account
            screen, then return here.
          </Copy>
          <Button secondary onPress={() => router.push("/auth")}>
            Verify identity / account security
          </Button>
        </>
      ) : (
        <Button
          destructive
          onPress={() =>
            confirm(
              "Begin with a fresh island?",
              "This permanently removes local habit history, saved timers and guest backups from this app. Export first if you want to keep a copy.",
              async () => {
                clearFocusSettings();
                await cancelAllReminders();
                s.reset();
                s.set({ guestBackup: null });
                s.setPreferences({ reminders: false });
                router.replace("/");
              },
              true,
            )
          }
        >
          Delete local profile
        </Button>
      )}
      <Copy muted style={{ textAlign: "center", marginTop: 20 }}>
        DAYZERO 1.1 · Build a life, not just a streak.
      </Copy>
    </Screen>
  );
}
