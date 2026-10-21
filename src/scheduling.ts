import {
  World,
  day,
  offset,
  activeHabits,
  complete,
  needsRecovery,
} from "./domain";
import type { Preferences } from "./store";
export function zonedTime(date: string, time: string, zone: string) {
  let guess = Date.parse(`${date}T${time}:00Z`);
  const desired = guess;
  for (let i = 0; i < 3; i++) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const p = (type: string) => parts.find((x) => x.type === type)!.value;
    const local = Date.parse(
      `${p("year")}-${p("month")}-${p("day")}T${p("hour")}:${p("minute")}:00Z`,
    );
    const diff = desired - local;
    if (!diff) break;
    guess += diff;
  }
  return new Date(guess);
}
export function planReminders(
  world: World,
  prefs: Preferences,
  now = Date.now(),
) {
  const today = day(new Date(now), world.timezone);
  const plan: { id: string; at: Date; title: string; body: string }[] = [];
  if (!prefs.reminders) return plan;
  for (let i = 0; i < 7; i++) {
    const date = offset(today, i);
    const active = activeHabits(world, date).filter(
      (h) => h.reminderEnabled !== false && !complete(h, date) && !h.skips.includes(date),
    );
    for (const h of active)
      plan.push({
        id: `dz-habit-${h.id}-${date}`,
        at: zonedTime(date, h.time, world.timezone),
        title: "A little care for your island",
        body: `Ready for ${h.name}? One small step is enough.`,
      });
    if (prefs.dailyCheckin && active.length)
      plan.push({
        id: `dz-checkin-${date}`,
        at: zonedTime(date, prefs.checkinTime, world.timezone),
        title: "How did your day feel?",
        body: "Your island is here whenever you are ready.",
      });
  }
  if (
    prefs.missedReminder &&
    needsRecovery(world, today) &&
    !world.recoveries.includes(today)
  )
    plan.push({
      id: `dz-comeback-${today}`,
      at: zonedTime(today, "18:30", world.timezone),
      title: "A gentle way back",
      body: "Try a tiny comeback mission. All your earned progress is still here.",
    });
  return plan
    .filter((p) => p.at.getTime() > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, 60);
}
