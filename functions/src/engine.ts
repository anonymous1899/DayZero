/** Shared habit rules: applied server-side by Functions or locally by Spark. */
export type Category = "Mind" | "Body" | "Creative" | "Care";
export type Unit = "minutes" | "count" | "check-in";
export type Habit = {
  id: string;
  name: string;
  category: Category;
  target: number;
  unit: Unit;
  time: string;
  start: string;
  entries: Record<string, number>;
  skips: string[];
  theme: string;
  reminderEnabled?: boolean;
  archivedAt?: string;
};
export type World = {
  version: 2;
  name: string;
  timezone: string;
  habits: Habit[];
  recoveries: string[];
  coopRewards: string[];
  resourcesSpent?: number;
  inventory?: string[];
  decoration: string;
  environment: string;
  theme: string;
  sharing: boolean;
  created: string;
};
export type Operation = {
  id: string;
  date: string;
  kind:
    | "create"
    | "record"
    | "skip"
    | "recover"
    | "reminder"
    | "archive"
    | "restore"
    | "profile"
    | "decorate";
  payload: Record<string, unknown>;
};
export type Entitlement = {
  premium: boolean;
  expiresAt: number;
  updatedAt: number;
};
export const categories: Category[] = ["Mind", "Body", "Creative", "Care"];
export const units: Unit[] = ["minutes", "count", "check-in"];
export const day = (d = new Date(), timezone?: string): string => {
  if (timezone) {
    const p = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(d);
    return `${p.find((x) => x.type === "year")!.value}-${p.find((x) => x.type === "month")!.value}-${p.find((x) => x.type === "day")!.value}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const offset = (key: string, n: number) =>
  new Date(Date.parse(key + "T12:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
export const daysBetween = (a: string, b: string) =>
  Math.round(
    (Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000,
  );
export const age = (h: Habit, date = day()) => daysBetween(h.start, date);
export const complete = (h: Habit, date = day()) =>
  (h.entries[date] || 0) >= h.target;
export const completions = (h: Habit) =>
  Object.values(h.entries).filter((v) => v >= h.target).length;
export const earned = (habits: Habit[]) =>
  habits.reduce((sum, h) => {
    const n = completions(h);
    return (
      sum +
      n * 25 +
      (n >= 7 ? 35 : 0) +
      (n >= 14 ? 60 : 0) +
      (n === 30 ? 150 : 0)
    );
  }, 0);
export const totalXP = (world: World) =>
  earned(world.habits) +
  world.recoveries.length * 10 +
  world.coopRewards.length * 100;
export const levelOf = (world: World) => 1 + Math.floor(totalXP(world) / 100);
export const seedsOf = (world: World) =>
  world.habits.reduce((n, h) => n + completions(h) * 3, 0) +
  world.recoveries.length +
  world.coopRewards.length * 5 -
  (world.resourcesSpent || 0);
export const remainingSkips = (world: World, date = day()) =>
  Math.max(
    0,
    2 -
      world.habits
        .flatMap((h) => h.skips)
        .filter((d) => d.startsWith(date.slice(0, 7))).length,
  );
export const activeHabits = (world: World, date = day()) =>
  world.habits.filter(
    (h) => !h.archivedAt && age(h, date) >= 0 && age(h, date) < 30,
  );
export const needsRecovery = (world: World, date = day()) =>
  activeHabits(world, date).some(
    (h) =>
      age(h, date) > 0 &&
      !complete(h, offset(date, -1)) &&
      !h.skips.includes(offset(date, -1)),
  );
export const validDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value + "T12:00:00Z")) &&
  offset(value, 0) === value;
export const validTime = (value: unknown): value is string =>
  typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export const validId = (v: unknown): v is string =>
  typeof v === "string" && /^[a-zA-Z0-9_-]{8,80}$/.test(v);
export function initialWorld(
  name = "Wanderer",
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): World {
  return {
    version: 2,
    name,
    timezone,
    habits: [],
    recoveries: [],
    coopRewards: [],
    resourcesSpent: 0,
    inventory: ["Garden"],
    decoration: "Garden",
    environment: "Sundew",
    theme: "Botanical",
    sharing: true,
    created: day(new Date(), timezone),
  };
}
function requireThat(test: unknown, message: string): asserts test {
  if (!test) throw new Error(message);
}
function string(v: unknown, max = 60) {
  requireThat(
    typeof v === "string" && v.trim().length > 0 && v.trim().length <= max,
    "Invalid text",
  );
  return v.trim();
}
export function applyOperation(
  world: World,
  op: Operation,
  options: { today?: string; premium?: boolean; server?: boolean } = {},
): World {
  const today = options.today || day(new Date(), world.timezone),
    p = op.payload;
  requireThat(
    validId(op.id) && validDate(op.date) && p && typeof p === "object",
    "Invalid operation",
  );
  const lag = daysBetween(op.date, today);
  requireThat(
    lag >= 0 && lag <= 7,
    "Offline actions must sync within seven days",
  );
  const next: World = JSON.parse(JSON.stringify(world));
  if (op.kind === "create") {
    requireThat(
      validId(p.id) && !next.habits.some((h) => h.id === p.id),
      "Habit already exists",
    );
    requireThat(
      next.habits.length < 100,
      "History limit reached: export before starting a new island",
    );
    requireThat(
      activeHabits(next, op.date).length < 8,
      "Up to eight active habits keep each day manageable",
    );
    requireThat(
      categories.includes(p.category as Category) &&
        units.includes(p.unit as Unit),
      "Invalid habit type",
    );
    requireThat(
      Number.isInteger(p.target) &&
        Number(p.target) >= 1 &&
        Number(p.target) <= 600,
      "Goal must be 1–600",
    );
    requireThat(validTime(p.time), "Use a time like 09:00");
    requireThat(
      p.unit !== "check-in" || p.target === 1,
      "Check-ins have a goal of one",
    );
    const theme = string(p.theme || "Botanical", 30);
    requireThat(
      ["Botanical", "Stargazer", "Ocean"].includes(theme),
      "Unknown theme",
    );
    requireThat(
      theme === "Botanical" || options.premium,
      "This challenge theme requires Plus",
    );
    next.habits.push({
      id: p.id,
      name: string(p.name),
      category: p.category as Category,
      target: Number(p.target),
      unit: p.unit as Unit,
      time: p.time,
      start: op.date,
      entries: {},
      skips: [],
      theme,
      reminderEnabled: p.reminderEnabled === true,
    });
  } else if (op.kind === "archive" || op.kind === "restore") {
    const h = next.habits.find((h) => h.id === p.habitId);
    requireThat(h, "Habit not found");
    if (op.kind === "archive") h.archivedAt = h.archivedAt || op.date;
    else {
      if (h.archivedAt && age(h, op.date) >= 0 && age(h, op.date) < 30)
        requireThat(
          activeHabits(next, op.date).length < 8,
          "Archive another active habit before restoring this one",
        );
      delete h.archivedAt;
    }
  } else if (["record", "skip", "reminder"].includes(op.kind)) {
    const h = next.habits.find((h) => h.id === p.habitId);
    requireThat(h, "Habit not found");
    requireThat(
      !h.archivedAt,
      "Restore this archived habit before changing it",
    );
    if (op.kind === "reminder") {
      requireThat(validTime(p.time), "Use a time like 09:00");
      if (p.reminderEnabled !== undefined) {
        requireThat(
          typeof p.reminderEnabled === "boolean",
          "Invalid reminder setting",
        );
        h.reminderEnabled = p.reminderEnabled;
      }
      h.time = p.time;
    } else {
      requireThat(
        age(h, op.date) >= 0 && age(h, op.date) < 30,
        "This contract is not active for that day",
      );
      if (op.kind === "record") {
        requireThat(
          Number.isInteger(p.value) &&
            Number(p.value) >= 0 &&
            Number(p.value) <= h.target,
          "Invalid progress",
        );
        requireThat(!h.skips.includes(op.date), "This is a rest day");
        h.entries[op.date] = Math.max(h.entries[op.date] || 0, Number(p.value));
      } else {
        requireThat(!complete(h, op.date), "This habit is already complete");
        if (!h.skips.includes(op.date)) {
          requireThat(
            remainingSkips(next, op.date) > 0,
            "Both monthly skip tokens have been used",
          );
          h.skips.push(op.date);
        }
      }
    }
  } else if (op.kind === "recover") {
    requireThat(
      needsRecovery(next, op.date),
      "No comeback mission is needed today",
    );
    if (!next.recoveries.includes(op.date)) next.recoveries.push(op.date);
  } else if (op.kind === "profile") {
    if (p.name !== undefined) next.name = string(p.name, 30);
    if (p.sharing !== undefined) {
      requireThat(typeof p.sharing === "boolean", "Invalid privacy setting");
      next.sharing = p.sharing;
    }
  } else if (op.kind === "decorate") {
    const level = levelOf(next);
    if (p.decoration !== undefined) {
      const choices = ["Garden", "Pond", "Lanterns", "Observatory"];
      const n = choices.indexOf(String(p.decoration));
      requireThat(n >= 0, "Unknown decoration");
      requireThat(
        n < 3 ? level >= n + 1 : options.premium,
        "This decoration is locked",
      );
      const owned = next.inventory || ["Garden"];
      if (!owned.includes(String(p.decoration))) {
        const cost = [0, 12, 24, 0][n];
        requireThat(
          seedsOf(next) >= cost,
          `This decoration needs ${cost} seeds. Each completed habit grows three.`,
        );
        next.resourcesSpent = (next.resourcesSpent || 0) + cost;
        next.inventory = [...owned, String(p.decoration)];
      }
      next.decoration = String(p.decoration);
    }
    if (p.environment !== undefined) {
      requireThat(
        ["Sundew", "Moonrise", "Coral"].includes(String(p.environment)),
        "Unknown island",
      );
      requireThat(
        p.environment === "Sundew" || options.premium,
        "This island requires Plus",
      );
      next.environment = String(p.environment);
    }
  } else throw new Error("Unknown action");
  return next;
}
export function reconcile(
  canonical: World,
  ops: Operation[],
  today: string,
  premium = false,
) {
  let world = canonical;
  const errors: { id: string; message: string }[] = [];
  for (const op of ops) {
    try {
      world = applyOperation(world, op, { today, premium });
    } catch (e) {
      errors.push({ id: op.id, message: (e as Error).message });
    }
  }
  return { world, errors };
}
export const weekKey = (date: string) => {
  const n = new Date(date + "T12:00:00Z").getUTCDay();
  return offset(date, -((n + 6) % 7));
};
export function weeklyCount(world: World, date: string) {
  const week = weekKey(date);
  return world.habits.reduce(
    (sum, h) =>
      sum +
      Object.entries(h.entries).filter(
        ([d, v]) => d >= week && d <= date && v >= h.target,
      ).length,
    0,
  );
}
export function categoryGrowth(world: World) {
  return Object.fromEntries(
    categories.map((c) => [
      c,
      world.habits
        .filter((h) => h.category === c)
        .reduce((n, h) => n + completions(h), 0),
    ]),
  ) as Record<Category, number>;
}
export function consistency(world: World, date: string) {
  const slots = world.habits.reduce(
    (n, h) => n + Math.max(0, Math.min(30, age(h, date) + 1)),
    0,
  );
  return slots
    ? Math.round(
        (world.habits.reduce((n, h) => n + completions(h), 0) / slots) * 100,
      )
    : 0;
}
