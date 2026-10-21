import { Operation, World } from "./domain";
export type TimedSession = {
  id?: string;
  habitId: string;
  date: string;
  end: number;
  amount: number;
  startValue?: number;
};
// Stable absolute progress makes replay harmless and prevents duplicate rewards.
export function completedFocusOperation(
  world: World,
  timer: TimedSession | null,
  now = Date.now(),
): Operation | null {
  if (
    !timer ||
    !Number.isFinite(timer.end) ||
    !Number.isFinite(timer.amount) ||
    timer.amount <= 0 ||
    (timer.startValue !== undefined &&
      (!Number.isFinite(timer.startValue) || timer.startValue < 0)) ||
    timer.end > now
  )
    return null;
  const habit = world.habits.find((h) => h.id === timer.habitId);
  if (
    !habit ||
    habit.archivedAt ||
    habit.unit !== "minutes" ||
    habit.skips.includes(timer.date)
  )
    return null;
  const start = timer.startValue ?? Math.max(0, habit.target - timer.amount);
  return {
    id: "focus_" + (timer.id || `${timer.habitId}_${timer.end}`),
    date: timer.date,
    kind: "record",
    payload: {
      habitId: habit.id,
      value: Math.min(habit.target, start + timer.amount),
    },
  };
}
