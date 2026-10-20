import AsyncStorage from "@react-native-async-storage/async-storage";
import { useStore } from "./store";
import { initialWorld, Habit } from "./domain";
export async function migrateLegacy() {
  const s = useStore.getState();
  if (s.onboarded || s.world.habits.length) return;
  const raw = await AsyncStorage.getItem("dayzero-v1");
  if (!raw) return;
  const legacy = JSON.parse(raw).state;
  if (!legacy?.onboarded) return;
  const world = {
    ...initialWorld(legacy.name || "Wanderer"),
    habits: (legacy.habits || []).map((h: Habit) => ({
      ...h,
      theme: "Botanical",
    })),
    inventory: [...new Set(["Garden", legacy.decoration || "Garden"])],
    decoration: legacy.decoration || "Garden",
    recoveries: legacy.recoveries || [],
  };
  useStore.setState({
    world,
    onboarded: true,
    preferences: { ...s.preferences, mode: legacy.dark ? "dark" : "light" },
  });
  const latest = useStore.getState();
  await AsyncStorage.setItem(
    "dayzero-v2",
    JSON.stringify({
      state: {
        world: latest.world,
        onboarded: true,
        preferences: latest.preferences,
        queue: [],
        owner: null,
      },
      version: 2,
    }),
  );
  await AsyncStorage.removeItem("dayzero-v1");
}
