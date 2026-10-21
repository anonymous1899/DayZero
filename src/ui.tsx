import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  useColorScheme,
  ActivityIndicator,
  Switch,
  TextInputProps,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path, Circle, Rect } from "react-native-svg";
import { useStore, notify } from "./store";
import { cloudError } from "./cloud";
export function useTheme() {
  const scheme = useColorScheme(),
    mode = useStore((s) => s.preferences.mode);
  const dark = mode === "dark" || (mode === "system" && scheme === "dark");
  return {
    dark,
    bg: dark ? "#142823" : "#faf8f0",
    ink: dark ? "#f3f0e0" : "#253f35",
    muted: dark ? "#a7b7a9" : "#7c8d7c",
    line: dark ? "#31493c" : "#e0e4d6",
    soft: dark ? "#243e32" : "#edf0e2",
    accent: dark ? "#a8c491" : "#55734b",
    gold: "#c69555",
    card: dark ? "#20382f" : "#fffdf5",
  };
}
export function Icon({
  name,
  color = "#6b8660",
  size = 24,
}: {
  name: string;
  color?: string;
  size?: number;
}) {
  const paths: Record<string, string> = {
    home: "M3 11 12 3 21 11M5 10v11h14V10M9 21v-7h6v7",
    leaf: "M20 3C7 1 1 9 5 17c7 7 18-2 15-14ZM5 19l9-9",
    chart: "M4 20V9m8 11V4m8 16v-7",
    people:
      "M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3m20 0v-3a4 4 0 0 0-3-4M16 3a4 4 0 0 1 0 8",
    settings:
      "M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    plus: "M12 5v14M5 12h14",
    check: "m5 12 4 4L19 6",
    arrow: "M4 12h16m-6-6 6 6-6 6",
    close: "m6 6 12 12M6 18 18 6",
    clock: "M12 8v5l3 2",
    lock: "M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5Z",
    sun: "M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
    moon: "M21 13a9 9 0 1 1-10-10A7 7 0 0 0 21 13Z",
    spark: "m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z",
    body: "m4 19 5-7 4 3 6-10M14 5h5v5",
    book: "M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3ZM12 6v16",
    heart: "M20 5c-3-3-6-1-8 1-2-2-5-4-8-1-5 5 3 12 8 16 5-4 13-11 8-16Z",
  };
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d={paths[name] || paths.spark} />
      {name === "people" && <Circle cx="9" cy="6" r="4" />}
      {name === "clock" && <Circle cx="12" cy="12" r="9" />}
      {name === "sun" && <Circle cx="12" cy="12" r="4" />}
    </Svg>
  );
}
export function Screen({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const t = useTheme();
  return (
    <SafeAreaView
      edges={["top", "left", "right", "bottom"]}
      style={{ flex: 1, backgroundColor: t.bg }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          style={{ flex: 1 }}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[ui.screen, style]}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Label({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={[ui.label, { color: t.muted }]}>{children}</Text>;
}
export function Heading({
  children,
  small = false,
}: {
  children: React.ReactNode;
  small?: boolean;
}) {
  const t = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[
        ui.heading,
        {
          fontSize: small ? 24 : 36,
          lineHeight: small ? 30 : 42,
          color: t.ink,
        },
      ]}
    >
      {children}
    </Text>
  );
}
export function Copy({
  children,
  muted = false,
  style,
}: {
  children: React.ReactNode;
  muted?: boolean;
  style?: object;
}) {
  const t = useTheme();
  return (
    <Text
      style={[
        {
          fontSize: muted ? 13 : 16,
          lineHeight: muted ? 21 : 26,
          color: muted ? t.muted : t.ink,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Button({
  children,
  onPress,
  secondary = false,
  disabled = false,
  icon,
  destructive = false,
}: {
  children: React.ReactNode;
  onPress: () => unknown | Promise<unknown>;
  secondary?: boolean;
  disabled?: boolean;
  icon?: string;
  destructive?: boolean;
}) {
  const t = useTheme(),
    [busy, setBusy] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={async () => {
        setBusy(true);
        try {
          await onPress();
        } catch (e) {
          notify(cloudError(e), "Couldn’t finish that step");
        } finally {
          setBusy(false);
        }
      }}
      style={({ pressed }) => [
        ui.button,
        {
          backgroundColor: destructive
            ? "#99574b"
            : secondary
              ? t.soft
              : "#4e704f",
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={secondary ? t.ink : "#fff"} />
      ) : (
        <>
          {icon && (
            <Icon name={icon} color={secondary ? t.ink : "#fff"} size={18} />
          )}
          <Text
            style={{
              fontSize: 15,
              fontWeight: "600",
              color: secondary ? t.ink : "#fff",
              textAlign: "center",
            }}
          >
            {children}
          </Text>
        </>
      )}
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const t = useTheme();
  return (
    <View style={{ marginVertical: 10 }}>
      <Text
        style={{
          color: t.ink,
          fontSize: 13,
          marginBottom: 8,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={t.muted}
        style={[
          ui.input,
          { color: t.ink, borderColor: t.line, backgroundColor: t.card },
        ]}
        {...props}
      />
    </View>
  );
}
export function Chips({
  values,
  value,
  onChange,
}: {
  values: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTheme();
  return (
    <View style={ui.wrap}>
      {values.map((v) => (
        <Pressable
          key={v}
          accessibilityRole="button"
          accessibilityState={{ selected: v === value }}
          onPress={() => onChange(v)}
          style={[
            ui.chip,
            {
              borderColor: v === value ? t.accent : t.line,
              backgroundColor: v === value ? t.soft : "transparent",
            },
          ]}
        >
          <Text style={{ color: t.ink, fontSize: 13 }}>{v}</Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Toggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const t = useTheme();
  return (
    <View
      style={[
        ui.row,
        { paddingVertical: 15, borderBottomWidth: 1, borderColor: t.line },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: "500", color: t.ink }}>
          {label}
        </Text>
        {description && <Copy muted>{description}</Copy>}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: "#789567" }}
      />
    </View>
  );
}
export function Divider() {
  const t = useTheme();
  return (
    <View style={{ height: 1, backgroundColor: t.line, marginVertical: 20 }} />
  );
}
export function Progress({ value }: { value: number }) {
  const t = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={{
        height: 5,
        borderRadius: 5,
        backgroundColor: t.line,
        overflow: "hidden",
        marginVertical: 10,
      }}
    >
      <View
        style={{
          height: 5,
          width: `${Math.max(0, Math.min(100, value * 100))}%`,
          backgroundColor: "#84a16d",
        }}
      />
    </View>
  );
}
export function Back({ onPress }: { onPress: () => void }) {
  return (
    <View style={{ alignSelf: "flex-start", marginBottom: 15 }}>
      <Button secondary onPress={onPress}>
        ← Back
      </Button>
    </View>
  );
}
export const ui = StyleSheet.create({
  screen: {
    padding: 24,
    paddingBottom: 40,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  heading: { fontWeight: "600", letterSpacing: -1.3, marginBottom: 14 },
  label: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: 22,
    marginBottom: 12,
  },
  button: {
    minHeight: 52,
    padding: 14,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
    marginVertical: 7,
  },
  input: {
    borderWidth: 1,
    minHeight: 52,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 16,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 9 },
  chip: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  section: { paddingVertical: 20 },
  habit: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
  },
  calendar: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginVertical: 18,
  },
});
