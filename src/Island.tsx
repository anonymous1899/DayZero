import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  View,
  Pressable,
  Text,
  AccessibilityInfo,
} from "react-native";
import Svg, {
  Ellipse,
  Path,
  Rect,
  Circle,
  Polygon,
  Defs,
  LinearGradient,
  Stop,
} from "react-native-svg";
import {
  World,
  categoryGrowth,
  activeHabits,
  complete,
  day,
  offset,
} from "./domain";
import { useStore, notify } from "./store";
import { useTheme } from "./ui";
function Tree({
  x,
  y,
  size = 1,
  color = "#668b60",
}: {
  x: number;
  y: number;
  size?: number;
  color?: string;
}) {
  return (
    <React.Fragment>
      <Path
        d={`M${x} ${y}v${28 * size}`}
        stroke="#8c7755"
        strokeWidth={6 * size}
      />
      <Circle cx={x} cy={y - 11 * size} r={20 * size} fill={color} />
      <Circle
        cx={x - 8 * size}
        cy={y - 18 * size}
        r={12 * size}
        fill="#a4bd7d"
        opacity=".6"
      />
    </React.Fragment>
  );
}
export function Island({
  world,
  onExplore,
  compact = false,
}: {
  world: World;
  onExplore: () => void;
  compact?: boolean;
}) {
  const t = useTheme(),
    motion = useStore((s) => s.preferences.motion),
    bob = useRef(new Animated.Value(0)).current,
    character = useRef(new Animated.Value(0)).current;
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!motion || reduced) {
      bob.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: 1,
          duration: 2800,
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 2800,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [motion, reduced]);
  const growth = categoryGrowth(world),
    date = day(new Date(), world.timezone);
  const sleepy =
    !world.recoveries.includes(date) &&
    activeHabits(world, date).some(
      (h) =>
        h.start < date &&
        !complete(h, offset(date, -1)) &&
        !h.skips.includes(offset(date, -1)),
    );
  const moon = world.environment === "Moonrise" || t.dark;
  const coral = world.environment === "Coral";
  const touch = () => {
    if (motion && !reduced)
      Animated.sequence([
        Animated.timing(character, {
          toValue: -10,
          duration: 140,
          useNativeDriver: true,
        }),
        Animated.timing(character, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    notify(
      sleepy
        ? "The garden is resting today. Your buildings, XP, and plants are safe. A small comeback mission will bring the sunshine back."
        : "Mind grows the woodland. Body fills the pond. Creative brings flowers. Care lights the garden. Every little action leaves a trace.",
      "Hello, island keeper",
    );
  };
  return (
    <View
      style={{
        borderRadius: 30,
        overflow: "hidden",
        marginVertical: 20,
        backgroundColor: moon ? "#2c444a" : coral ? "#d7ede3" : "#dfedeb",
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Visit your island keeper. Learn how habits grow your island."
        onPress={touch}
      >
        <Animated.View
          style={{
            transform: [
              {
                translateY: bob.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -6],
                }),
              },
            ],
          }}
        >
          <Svg width="100%" height={compact ? 230 : 310} viewBox="0 0 420 310">
            <Defs>
              <LinearGradient id="land" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={sleepy ? "#bac796" : "#d5e4a2"} />
                <Stop offset="1" stopColor="#a8c67d" />
              </LinearGradient>
              <LinearGradient id="rock" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#c9b086" />
                <Stop offset="1" stopColor="#9b8870" />
              </LinearGradient>
            </Defs>
            <Circle
              cx="342"
              cy="49"
              r="21"
              fill={moon ? "#edeacb" : "#f8e5b6"}
              opacity=".9"
            />
            <Path
              d="M38 59h48m-30 9h26m230 35h56M37 248h38m268-3h41M74 278h41m182-2h37"
              stroke={moon ? "#c4d8d3" : "white"}
              strokeWidth="2"
              strokeLinecap="round"
              opacity=".6"
            />
            <Ellipse
              cx="211"
              cy="254"
              rx="153"
              ry="24"
              fill={moon ? "#203c43" : "#afd2cf"}
              opacity=".45"
            />
            <Ellipse cx="211" cy="242" rx="146" ry="25" fill="#d6ebdc" />
            <Path
              d="M67 176 Q210 251 355 176 L331 226 Q225 294 93 225Z"
              fill="url(#rock)"
            />
            <Path
              d="m111 215 10 32m54-16 5 29m65-29-4 30m64-44-9 28"
              stroke="#8e816a"
              strokeWidth="3"
              opacity=".3"
            />
            <Ellipse cx="211" cy="176" rx="144" ry="64" fill="#8aaa6e" />
            <Ellipse cx="211" cy="170" rx="139" ry="60" fill="url(#land)" />
            <Path
              d="M211 171 Q226 195 272 216M193 177 155 205"
              stroke="#f0e6bb"
              strokeWidth="18"
              fill="none"
              strokeLinecap="round"
            />
            <Path
              d="m243 200 8-2m-25-10 8-3m-51 7 7 2"
              stroke="#d3c7a0"
              strokeWidth="2"
            />
            <Tree x={111} y={133} size={1.05} />
            <Tree x={139} y={106} size={0.75} color="#7e9c6a" />
            <Tree x={295} y={137} size={0.9} />
            {growth.Mind > 0 && <Tree x={85} y={168} size={0.7} />}
            {growth.Mind >= 5 && <Tree x={319} y={172} size={0.85} />}
            {growth.Mind >= 14 && <Tree x={155} y={90} size={0.8} />}
            <Path d="M172 117 219 104l37 22v57l-43 18-41-21Z" fill="#f9ecc9" />
            <Path d="m213 136 43-10v57l-43 18Z" fill="#ddcc9e" />
            <Polygon points="158,122 198,76 266,120 215,142" fill="#bb7e5a" />
            <Polygon points="165,120 198,84 255,119 215,133" fill="#d99a70" />
            <Path
              d="m198 84 17 49m-8-43 18 40m-35-36 23 34"
              stroke="#bc805c"
              strokeWidth="2"
            />
            <Path d="M186 181v-23a10 10 0 0 1 20 0v30Z" fill="#7d7960" />
            <Circle cx="201" cy="171" r="1.5" fill="#ead29c" />
            <Rect
              x="226"
              y="148"
              width="15"
              height="18"
              rx="3"
              fill={moon ? "#e8c985" : "#a2c5bc"}
            />
            <Path d="M233 148v18m-7-9h15" stroke="#dfc991" strokeWidth="2" />
            <Path d="m238 99 0-17 11 6v19" fill="#a77c5f" />
            <Ellipse
              cx="244"
              cy="79"
              rx="7"
              ry="4"
              fill="#dbe4d6"
              opacity=".7"
            />
            <Ellipse
              cx="282"
              cy="186"
              rx={growth.Body >= 7 ? 28 : 21}
              ry={growth.Body >= 7 ? 13 : 10}
              fill="#96c6bf"
            />
            <Ellipse cx="282" cy="185" rx="17" ry="6" fill="#b9dbcd" />
            {growth.Body > 0 && (
              <Path d="m269 184 5-2 5 2-5 2Z" fill="#e6b77c" />
            )}
            {[0, 1, 2, ...(growth.Creative > 0 ? [3, 4, 5] : [])].map((i) => (
              <React.Fragment key={i}>
                <Path
                  d={`M${120 + i * 12} ${200 + (i % 2) * 5}v-11`}
                  stroke="#71925c"
                  strokeWidth="2"
                />
                <Circle
                  cx={120 + i * 12}
                  cy={189 + (i % 2) * 5}
                  r={growth.Creative >= 7 ? 5 : 3.5}
                  fill={i % 2 ? "#f4d182" : "#d89885"}
                />
              </React.Fragment>
            ))}
            {growth.Care > 0 &&
              [260, 304].map((x) => (
                <React.Fragment key={x}>
                  <Path d={`M${x} 214v-23`} stroke="#887655" strokeWidth="3" />
                  <Circle cx={x} cy="190" r="8" fill="#ffe1a0" />
                  <Circle cx={x} cy="190" r="15" fill="#ffe1a0" opacity=".15" />
                </React.Fragment>
              ))}
            {world.decoration === "Pond" && (
              <Ellipse cx="113" cy="182" rx="20" ry="8" fill="#8ec5c5" />
            )}
            {world.decoration === "Lanterns" && (
              <>
                <Path
                  d="M98 200v-28h18"
                  fill="none"
                  stroke="#8c7757"
                  strokeWidth="3"
                />
                <Rect
                  x="108"
                  y="172"
                  width="11"
                  height="15"
                  rx="3"
                  fill="#f5cf84"
                />
              </>
            )}
            {world.decoration === "Observatory" && (
              <>
                <Rect x="291" y="203" width="22" height="18" fill="#c3b5ce" />
                <Path d="M287 203a15 15 0 0 1 30 0Z" fill="#7c92a3" />
              </>
            )}
            {world.coopRewards.length > 0 &&
              [92, 119, 281, 310].map((x, i) => (
                <Circle key={x} cx={x} cy={147 + i * 12} r="2" fill="#fff2a4" />
              ))}
            <Ellipse cx="176" cy="219" rx="9" ry="3" fill="#91a46e" />
          </Svg>
        </Animated.View>
        <Animated.View
          style={{
            position: "absolute",
            left: "39%",
            top: compact ? "63%" : "65%",
            transform: [{ translateY: character }],
          }}
        >
          <Svg width="31" height="42" viewBox="0 0 31 42">
            <Path d="M9 30v10m12-10v10" stroke="#6f7460" strokeWidth="4" />
            <Rect x="6" y="19" width="19" height="16" rx="6" fill="#8199a4" />
            <Circle cx="15" cy="12" r="10" fill="#e7bc8e" />
            <Path d="M3 10Q15-8 27 10Z" fill="#b79759" />
            <Path
              d="M1 10h28"
              stroke="#d7b46d"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <Circle cx="12" cy="13" r="1" fill="#514f3c" />
            <Circle cx="19" cy="13" r="1" fill="#514f3c" />
            <Path d="m14 17 3 0" stroke="#b7876e" strokeWidth="1" />
          </Svg>
        </Animated.View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open island customization"
        onPress={onExplore}
        style={{
          paddingBottom: 16,
          paddingHorizontal: 20,
          alignItems: "center",
        }}
      >
        <Text
          style={{
            fontSize: 10,
            letterSpacing: 2,
            color: moon ? "#d2dfd4" : "#688574",
          }}
        >
          {world.environment.toUpperCase()} ISLAND · EXPLORE ↗
        </Text>
      </Pressable>
    </View>
  );
}
