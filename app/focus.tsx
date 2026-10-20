import React, { useCallback, useState } from "react";
import { AppState, Linking, Platform } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Screen, Back, Label, Heading, Copy, Button, Toggle } from "../src/ui";
import { confirm, notify } from "../src/store";
import {
  focusAvailable,
  focusStatus,
  configureFocus,
  chooseFocusApps,
  openFocusPermission,
  stopFocusProtection,
} from "../src/focus";

export default function FocusSettings() {
  const [status, setStatus] = useState(focusStatus);
  const refresh = useCallback(() => setStatus(focusStatus()), []);
  useFocusEffect(
    useCallback(() => {
      refresh();
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") refresh();
      });
      // The native app picker saves independently of this screen.
      const interval = setInterval(refresh, 1000);
      return () => {
        sub.remove();
        clearInterval(interval);
      };
    }, [refresh]),
  );
  function configure(blocking: boolean, silence: boolean) {
    if (status?.end && status.end > Date.now()) {
      notify("End focus protection before changing these settings.");
      return;
    }
    configureFocus(blocking, silence);
    refresh();
  }
  return (
    <Screen>
      <Back onPress={() => router.back()} />
      <Label>ROOM TO CONCENTRATE</Label>
      <Heading>A quieter moment.</Heading>
      <Copy>
        Pause selected distractions during a habit’s focus timer. You can end
        protection at any time.
      </Copy>
      {!focusAvailable ? (
        <>
          <Heading small>
            {Platform.OS === "android"
              ? "Install the DayZero native build"
              : Platform.OS === "ios"
                ? "Use Screen Time and Focus"
                : "Focus protection needs your phone"}
          </Heading>
          <Copy muted>
            {Platform.OS === "android"
              ? "Expo Go cannot load DayZero’s app blocker or control Do Not Disturb. These controls are available only in a custom Android build. The timer still works here."
              : Platform.OS === "ios"
                ? "Automatic app blocking is not available in this iPhone build. Use Settings → Screen Time → App Limits for selected apps, and Control Center → Focus → Do Not Disturb for quiet time. An Apple-approved Screen Time integration is still required for automatic blocking."
                : "Browsers cannot block other apps or change device notification settings. Set up Focus or Digital Wellbeing on your phone; the DayZero timer remains available here."}
          </Copy>
          {Platform.OS !== "web" && (
            <Button secondary onPress={() => Linking.openSettings()}>
              Open device settings
            </Button>
          )}
        </>
      ) : (
        status && (
          <>
            <Toggle
              label="Block selected apps"
              description="Opening a selected app returns you to Home until focus ends."
              value={status.blocking}
              onChange={(v) => configure(v, status.silence)}
            />
            <Button
              secondary
              onPress={async () => {
                await chooseFocusApps();
                refresh();
              }}
            >
              Choose distracting apps · {status.selectedCount} selected
            </Button>
            <Copy muted>
              Home, Settings, the default phone app and DayZero remain
              accessible. App blocking is a voluntary focus aid and can be
              disabled in Android settings.
            </Copy>
            <Button
              secondary
              onPress={() =>
                confirm(
                  "Allow DayZero to detect selected apps?",
                  "DayZero uses Accessibility access to inspect the app identifier when a window opens, including while DayZero is in the background. If the identifier matches your selected list during focus, it returns you to Home. The list stays on this device and is never uploaded. DayZero does not read screen text, messages, passwords or browsing content. You can disable access in Settings at any time.",
                  () => openFocusPermission("accessibility"),
                )
              }
            >
              {status.accessibility
                ? "Review app-blocking permission"
                : "Set up app-blocking permission"}
            </Button>
            <Toggle
              label="Quiet notifications"
              description="Use Android Do Not Disturb during focus. Your DND exceptions still apply, including any allowed callers or apps."
              value={status.silence}
              onChange={(v) => configure(status.blocking, v)}
            />
            <Button secondary onPress={() => openFocusPermission("dnd")}>
              {status.dnd
                ? "Review Do Not Disturb access"
                : "Allow Do Not Disturb access"}
            </Button>
            {!status.exactAlarm && (
              <Button secondary onPress={() => openFocusPermission("alarm")}>
                Allow alarms so quiet mode ends on time
              </Button>
            )}
            <Copy muted>
              When quiet mode ends, DayZero removes its own DND rule. Other
              device rules remain active. Restarting the phone ends protection;
              force-stopping or uninstalling the app can interrupt cleanup, so
              check Android’s DND settings if needed.
            </Copy>
            <Copy muted>
              App blocking:{" "}
              {status.accessibility
                ? "permission enabled"
                : "permission needed"}{" "}
              · Quiet mode:{" "}
              {status.dnd && status.exactAlarm
                ? "permissions enabled"
                : "permission needed"}
            </Copy>
            {status.end > Date.now() && (
              <>
                <Copy>
                  Protection is active until{" "}
                  {new Date(status.end).toLocaleTimeString()}.
                </Copy>
                <Button
                  secondary
                  onPress={() => {
                    stopFocusProtection();
                    refresh();
                  }}
                >
                  End protection now
                </Button>
              </>
            )}
            <Copy muted>
              Choose your options here, then start a minute-based habit’s focus
              timer to activate them.
            </Copy>
          </>
        )
      )}
    </Screen>
  );
}
