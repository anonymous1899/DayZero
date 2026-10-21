import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import {
  World,
  Operation,
  Entitlement,
  initialWorld,
  day,
  applyOperation,
  reconcile,
  totalXP,
} from "./domain";
import { completedFocusOperation } from "./focusSession";
export type FocusSession = {
  id?: string;
  startValue?: number;
  habitId: string;
  date: string;
  end: number;
  amount: number;
};
export type Preferences = {
  mode: "system" | "light" | "dark";
  motion: boolean;
  reminders: boolean;
  dailyCheckin: boolean;
  checkinTime: string;
  missedReminder: boolean;
  telemetry: boolean;
};
export type Dialog = {
  title: string;
  message: string;
  confirm?: () => void | Promise<void>;
  destructive?: boolean;
  confirmLabel?: string;
};
type State = {
  world: World;
  queue: Operation[];
  owner: string | null;
  guestBackup: World | null;
  ready: boolean;
  hydrationError: boolean;
  onboarded: boolean;
  entitlement: Entitlement;
  preferences: Preferences;
  timer: FocusSession | null;
  syncing: boolean;
  syncError: string | null;
  saveError: string | null;
  lastSync: number | null;
  notice: Dialog | null;
  notificationStatus: string;
  rejected: { id: string; message: string }[];
  perform: (
    kind: Operation["kind"],
    payload: Record<string, unknown>,
    date?: string,
  ) => void;
  finishFocusSession: (now?: number) => boolean;
  setPreferences: (p: Partial<Preferences>) => void;
  set: (p: Partial<State>) => void;
  reset: () => void;
};
type Saved = Pick<
  State,
  | "world"
  | "queue"
  | "owner"
  | "guestBackup"
  | "onboarded"
  | "preferences"
  | "timer"
  | "lastSync"
  | "rejected"
  | "entitlement"
>;
const blankEntitlement: Entitlement = {
  premium: false,
  expiresAt: 0,
  updatedAt: 0,
};
export const isPremium = () => {
  const e = useStore.getState().entitlement;
  return e.premium && e.expiresAt > Date.now();
};
let quarantined = false;
let lastRead: string | null = null;
export const rawStorageBackup = () => lastRead;
const safeStorage = {
  getItem: async (key: string) => {
    lastRead = await AsyncStorage.getItem(key);
    return lastRead;
  },
  setItem: async (key: string, value: string) => {
    if (quarantined) return;
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      if (!useStore.getState().saveError)
        useStore.setState({
          saveError:
            "Progress could not be saved. Free device storage, then export your progress before closing the app.",
        });
    }
  },
  removeItem: async (key: string) => {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      if (!useStore.getState().saveError)
        useStore.setState({ saveError: "Could not clear device storage." });
    }
  },
};
export const useStore = create<State>()(
  persist<State, [], [], Saved>(
    (set, get) => ({
      world: initialWorld(),
      queue: [],
      owner: null,
      guestBackup: null,
      ready: false,
      hydrationError: false,
      onboarded: false,
      entitlement: blankEntitlement,
      preferences: {
        mode: "system",
        motion: true,
        reminders: false,
        dailyCheckin: true,
        checkinTime: "20:30",
        missedReminder: true,
        telemetry: false,
      },
      timer: null,
      syncing: false,
      syncError: null,
      saveError: null,
      lastSync: null,
      notice: null,
      notificationStatus: "Off",
      rejected: [],
      set,
      perform: (kind, payload, date) => {
        const s = get();
        if (s.owner && s.queue.length >= 4000)
          throw new Error(
            "Sync or export your progress before recording more actions.",
          );
        const op: Operation = {
          id: Crypto.randomUUID(),
          date: date || day(new Date(), s.world.timezone),
          kind,
          payload,
        };
        const world = applyOperation(s.world, op, { premium: isPremium() });
        const gained = totalXP(world) - totalXP(s.world);
        set({
          world,
          queue: s.owner ? [...s.queue, op] : [],
          ...(gained > 0
            ? {
                notice: {
                  title:
                    gained >= 50
                      ? "A milestone blossoms ✦"
                      : "A little more life ✦",
                  message: `+${gained} XP. Your small steps are growing into something beautiful.`,
                },
              }
            : {}),
        });
      },
      finishFocusSession: (now = Date.now()) => {
        const state = get();
        if (!state.timer || state.timer.end > now) return false;
        try {
          if (state.owner && state.queue.length >= 4000)
            throw new Error("Sync or export before recording this session.");
          const op = completedFocusOperation(state.world, state.timer, now);
          if (!op) {
            set({ timer: null });
            return true;
          }
          const world = applyOperation(state.world, op, {
            premium: isPremium(),
          });
          const gained = totalXP(world) - totalXP(state.world);
          set({
            world,
            timer: null,
            queue: state.owner ? [...state.queue, op] : [],
            notice: {
              title: "Focus session recorded",
              message:
                gained > 0
                  ? `Your focused time was saved automatically. +${gained} XP.`
                  : "Your focused time was saved automatically.",
            },
          });
          return true;
        } catch (e) {
          set({
            timer: null,
            notice: {
              title: "Session ended",
              message: `Your timer ended, but progress could not be recorded: ${(e as Error).message}`,
            },
          });
          return true;
        }
      },
      setPreferences: (p) =>
        set((s) => ({ preferences: { ...s.preferences, ...p } })),
      reset: () => {
        quarantined = false;
        return set({
          hydrationError: false,
          saveError: null,
          guestBackup: null,
          preferences: {
            mode: "system",
            motion: true,
            reminders: false,
            dailyCheckin: true,
            checkinTime: "20:30",
            missedReminder: true,
            telemetry: false,
          },
          world: initialWorld(),
          queue: [],
          owner: null,
          onboarded: false,
          timer: null,
          entitlement: blankEntitlement,
          lastSync: null,
          rejected: [],
          syncError: null,
        });
      },
    }),
    {
      name: "dayzero-v2",
      version: 2,
      storage: createJSONStorage(() => safeStorage),
      partialize: ({
        world,
        queue,
        owner,
        guestBackup,
        onboarded,
        preferences,
        timer,
        lastSync,
        rejected,
        entitlement,
      }) => ({
        world,
        queue,
        owner,
        guestBackup,
        onboarded,
        preferences,
        timer,
        lastSync,
        rejected,
        entitlement,
      }),
      onRehydrateStorage: () => (_s, e) => {
        quarantined = !!e;
        useStore.setState({
          ready: true,
          hydrationError: !!e,
          saveError: e
            ? "Saved data could not be loaded. Export device storage or restart before recording progress."
            : null,
        });
      },
    },
  ),
);
export const notify = (message: string, title = "A little update"): void => {
  useStore.setState({ notice: { title, message } });
};
export const confirm = (
  title: string,
  message: string,
  action: () => void | Promise<void>,
  destructive = false,
  confirmLabel = "Confirm",
): void => {
  useStore.setState({
    notice: { title, message, confirm: action, destructive, confirmLabel },
  });
};
export function acceptSync(
  world: World,
  processed: string[],
  errors: { id: string; error?: string }[],
  entitlement: Entitlement,
) {
  const s = useStore.getState();
  const ids = new Set(processed),
    queue = s.queue.filter((x) => !ids.has(x.id));
  const today = day(new Date(), world.timezone);
  const rebased = reconcile(
    world,
    queue,
    today,
    entitlement.premium && entitlement.expiresAt > Date.now(),
  );
  useStore.setState({
    world: rebased.world,
    queue,
    entitlement,
    lastSync: Date.now(),
    syncError: null,
    rejected: [
      ...s.rejected,
      ...errors
        .filter((x) => x.error)
        .map((x) => ({ id: x.id, message: x.error! })),
    ].slice(-50),
  });
}
