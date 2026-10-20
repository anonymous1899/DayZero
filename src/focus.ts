import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

export type FocusStatus = {
  blocking: boolean;
  silence: boolean;
  selectedCount: number;
  accessibility: boolean;
  dnd: boolean;
  exactAlarm: boolean;
  end: number;
};
type FocusNative = {
  status(): FocusStatus;
  configure(blocking: boolean, silence: boolean): void;
  start(end: number): void;
  stop(): void;
  clear(): void;
  chooseApps(): Promise<void>;
  openPermission(permission: "accessibility" | "dnd" | "alarm"): void;
};
const native =
  Platform.OS === "android"
    ? requireOptionalNativeModule<FocusNative>("DayZeroFocus")
    : null;
export const focusAvailable = !!native;
export function focusStatus() {
  return native?.status() ?? null;
}
export function configureFocus(blocking: boolean, silence: boolean) {
  native?.configure(blocking, silence);
}
export function chooseFocusApps() {
  return native?.chooseApps();
}
export function openFocusPermission(
  permission: "accessibility" | "dnd" | "alarm",
) {
  native?.openPermission(permission);
}
export function startFocusProtection(end: number) {
  native?.start(end);
}
export function stopFocusProtection() {
  native?.stop();
}
export function clearFocusSettings() {
  native?.clear();
}
// Never restart native restrictions on app launch, after reboot, or after a user
// ends protection. Only an explicit Start focus action may activate them.
export function reconcileFocusProtection(timer: { end: number } | null) {
  const status = native?.status();
  if (
    status?.end &&
    (!timer || timer.end !== status.end || timer.end <= Date.now())
  )
    native?.stop();
}
