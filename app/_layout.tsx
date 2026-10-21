import React, { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { AppState, View, Text, ActivityIndicator } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useStore, rawStorageBackup } from "../src/store";
import { startCloud, syncNow } from "../src/cloud";
import { updateReminders } from "../src/reminders";
import { configureTelemetry, track, report } from "../src/telemetry";
import { Dialog } from "../src/components/Dialog";
import { useTheme, Button, Copy } from "../src/ui";
import { exportJSON } from "../src/export";
import { migrateLegacy } from "../src/migration";
import { reconcileFocusProtection } from "../src/focus";
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch(error: Error) {
    void report(error);
  }
  render() {
    if (this.state.error)
      return (
        <View
          style={{
            flex: 1,
            backgroundColor: "#faf8f0",
            padding: 30,
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 26, marginBottom: 20 }}>
            Let’s take a breath.
          </Text>
          <Text>Your saved island is still on this device.</Text>
          <Button onPress={() => this.setState({ error: false })}>
            Try again
          </Button>
          <Button
            secondary
            onPress={() => exportJSON(useStore.getState().world)}
          >
            Export my island
          </Button>
        </View>
      );
    return this.props.children;
  }
}
function Root() {
  const ready = useStore((s) => s.ready),
    fatal = useStore((s) => s.hydrationError),
    t = useTheme(),
    world = useStore((s) => s.world),
    prefs = useStore((s) => s.preferences),
    queue = useStore((s) => s.queue),
    owner = useStore((s) => s.owner),
    saveError = useStore((s) => s.saveError);
  const [resume, setResume] = useState(0);
  const timer = useStore((s) => s.timer);
  useEffect(() => {
    if (!ready) return;
    const reconcile = () => {
      try {
        if (!fatal) useStore.getState().finishFocusSession();
        reconcileFocusProtection(fatal ? null : useStore.getState().timer);
      } catch (e) {
        void report(e);
      }
    };
    reconcile();
    const task = setInterval(reconcile, 1000);
    return () => clearInterval(task);
  }, [ready, fatal, timer, resume]);
  useEffect(() => {
    if (ready && !fatal)
      void migrateLegacy().catch(() =>
        useStore.setState({
          saveError:
            "Could not migrate your previous device island. Your old data has been kept.",
        }),
      );
  }, [ready, fatal]);
  useEffect(() => {
    if (!ready || fatal) return;
    const stop = startCloud();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        setResume((x) => x + 1);
        void syncNow().catch(() => {});
      }
    });
    const interval = setInterval(() => {
      void syncNow().catch(() => {});
    }, 60000);
    void track("app_open");
    return () => {
      stop();
      sub.remove();
      clearInterval(interval);
    };
  }, [ready, fatal]);
  useEffect(() => {
    if (!ready || fatal) return;
    const task = setTimeout(() => {
      void syncNow().catch(() => {});
    }, 800);
    return () => clearTimeout(task);
  }, [ready, fatal, queue, owner, resume]);
  useEffect(() => {
    if (!ready || fatal) return;
    const task = setTimeout(() => {
      void updateReminders(world, prefs)
        .then((notificationStatus) => useStore.setState({ notificationStatus }))
        .catch((e) =>
          useStore.setState({ notificationStatus: (e as Error).message }),
        );
    }, 1200);
    return () => clearTimeout(task);
  }, [ready, fatal, world, prefs, resume]);
  useEffect(() => {
    if (ready && !fatal) void configureTelemetry().catch(() => {});
  }, [ready, fatal, prefs.telemetry]);
  if (!ready)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: t.bg,
        }}
      >
        <ActivityIndicator color={t.accent} />
        <Text style={{ color: t.ink, marginTop: 18 }}>
          Waking up your island…
        </Text>
      </View>
    );
  if (fatal)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          padding: 30,
          backgroundColor: t.bg,
        }}
      >
        <Copy>
          Your saved island could not be opened. The original data is preserved.
        </Copy>
        <Button onPress={() => exportJSON({ raw: rawStorageBackup() })}>
          Export original saved data
        </Button>
        <Button secondary onPress={() => useStore.persist.rehydrate()}>
          Try loading again
        </Button>
      </View>
    );
  return (
    <>
      <StatusBar style={t.dark ? "light" : "dark"} />
      {saveError && (
        <View
          accessibilityRole="alert"
          style={{ padding: 16, backgroundColor: "#f3d5b1" }}
        >
          <Text style={{ color: "#4b3525" }}>{saveError}</Text>
          <Button secondary onPress={() => exportJSON(useStore.getState())}>
            Export a backup
          </Button>
        </View>
      )}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: t.bg },
          animation: prefs.motion ? "slide_from_right" : "none",
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="create" options={{ presentation: "modal" }} />
        <Stack.Screen name="habit/[id]" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="premium" />
        <Stack.Screen name="recovery" />
        <Stack.Screen name="focus" />
      </Stack>
      <Dialog />
    </>
  );
}
export default function Layout() {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <Root />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
