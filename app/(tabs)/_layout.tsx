import React from "react";
import { Tabs, Redirect } from "expo-router";
import { useStore } from "../../src/store";
import { Icon, useTheme } from "../../src/ui";
export default function TabLayout() {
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
          minHeight: 66,
        },
        tabBarLabelStyle: { fontSize: 10, paddingBottom: 6 },
      }}
    >
      {[
        ["index", "Island", "home"],
        ["journey", "Journey", "chart"],
        ["squad", "Squad", "people"],
        ["build", "Build", "leaf"],
        ["settings", "You", "settings"],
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
