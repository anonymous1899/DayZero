import React from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useStore, isPremium } from "../../src/store";
import { levelOf, categoryGrowth } from "../../src/domain";
import {
  Screen,
  Label,
  Heading,
  Copy,
  Button,
  useTheme,
  ui,
  Icon,
} from "../../src/ui";
import { Island } from "../../src/Island";
export default function Build() {
  const s = useStore(),
    t = useTheme(),
    level = levelOf(s.world),
    growth = categoryGrowth(s.world);
  return (
    <Screen>
      <Label>A WORLD THAT FEELS LIKE YOU</Label>
      <Heading>Make room{"\n"}for a little wonder.</Heading>
      <Island world={s.world} onExplore={() => router.push("/(tabs)")} />
      <Copy muted>
        Your plants grow from your real-world actions. Decorations celebrate
        your progress and never cost recovery tokens.
      </Copy>
      <Label>THE LITTLE THINGS</Label>
      {["Garden", "Pond", "Lanterns", "Observatory"].map((name, i) => {
        const plus = i === 3,
          unlocked = plus ? isPremium() : level >= i + 1,
          placed = s.world.decoration === name;
        return (
          <View
            key={name}
            style={[
              ui.row,
              {
                paddingVertical: 16,
                borderBottomWidth: 1,
                borderColor: t.line,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Copy>{name}</Copy>
              <Copy muted>
                {plus
                  ? "Plus cosmetic"
                  : i === 0
                    ? "A place for beginnings"
                    : `Island level ${i + 1}`}
              </Copy>
            </View>
            <View style={{ minWidth: 108 }}>
              <Button
                secondary
                onPress={() => {
                  if (plus && !isPremium()) router.push("/premium");
                  else if (!unlocked)
                    throw new Error(
                      `This decoration unlocks at island level ${i + 1}.`,
                    );
                  else s.perform("decorate", { decoration: name });
                }}
              >
                {placed
                  ? "Placed ✓"
                  : unlocked
                    ? "Place"
                    : plus
                      ? "Plus ✦"
                      : `Level ${i + 1}`}
              </Button>
            </View>
          </View>
        );
      })}
      <Label>NEW HORIZONS</Label>
      {[
        ["Sundew", "A warm, mossy beginning."],
        ["Moonrise", "A quiet world under the stars."],
        ["Coral", "A gentle breeze from the sea."],
      ].map(([name, description]) => (
        <View key={name} style={{ paddingVertical: 12 }}>
          <View style={ui.row}>
            <View style={{ flex: 1 }}>
              <Copy>{name}</Copy>
              <Copy muted>{description}</Copy>
            </View>
            <Icon
              name={
                name === "Sundew"
                  ? "sun"
                  : name === "Moonrise"
                    ? "moon"
                    : "leaf"
              }
            />
          </View>
          <Button
            secondary
            onPress={() => {
              if (name !== "Sundew" && !isPremium()) router.push("/premium");
              else s.perform("decorate", { environment: name });
            }}
          >
            {s.world.environment === name
              ? "Your current home ✓"
              : name === "Sundew" || isPremium()
                ? "Make this my home"
                : "Explore with Plus"}
          </Button>
        </View>
      ))}
      <Label>WHAT YOU’VE BROUGHT TO LIFE</Label>
      {Object.entries(growth).map(([category, count]) => (
        <View key={category} style={{ paddingVertical: 10 }}>
          <Copy>
            {category}: {count} little acts
          </Copy>
          <Copy muted>
            {
              {
                Mind: "The woodland grows with your attention.",
                Body: "Your pond fills with movement.",
                Creative: "Your ideas turn into blossoms.",
                Care: "Your kindness lights the garden.",
              }[category]
            }
          </Copy>
        </View>
      ))}
      {s.world.coopRewards.length > 0 && (
        <View
          style={{ padding: 20, backgroundColor: t.soft, borderRadius: 20 }}
        >
          <Heading small>Firefly friends ✦</Heading>
          <Copy muted>
            Your squad’s shared effort brought fireflies to the island. They
            stay, even after the week ends.
          </Copy>
        </View>
      )}
    </Screen>
  );
}
