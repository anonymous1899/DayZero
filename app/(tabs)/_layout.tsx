import React from "react";
import { Tabs, Redirect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "../../src/store";
import { Icon, useTheme } from "../../src/ui";
export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomSpace = Math.max(insets.bottom, 8);
  const t = useTheme(),
    onboarded = useStore((s) => s.onboarded);
  if (!onboarded) return <Redirect href="/" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: {
          backgroundColor: t.bg,
          borderTopColor: t.line,
          paddingTop: 8,
          height: 66 + bottomSpace,
          paddingBottom: bottomSpace,
        },
        tabBarLabelStyle: { fontSize: 10, paddingBottom: 6 },
      }}
    >
      {[
        ["index", "Island", "home"],
        ["journey", "Journey", "chart"],
        ["squad", "Squad", "people"],
        ["build", "Build", "leaf"],
        ["settings", "Settings", "settings"],
      ].map(([name, title, icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color }) => (
              <Icon
                name={icon}
                color={typeof color === "string" ? color : t.accent}
                size={23}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
