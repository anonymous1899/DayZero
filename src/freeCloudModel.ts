import {
  World,
  Operation,
  applyOperation,
  day,
  initialWorld,
  activeHabits,
  complete,
  remainingSkips,
  weeklyCount,
  weekKey,
} from "./domain";
export const freeEntitlement = { premium: false, expiresAt: 0, updatedAt: 0 };
export type FreeMembership = { code: string; week: string; baseline: number };
export function freeSummary(
  world: World,
  member: FreeMembership,
  uid: string,
  now = new Date(),
) {
  const today = day(now, "UTC"),
    week = weekKey(today),
    local = day(now, world.timezone);
  let hash = 0;
  for (const c of uid) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return {
    alias: `Keeper ${String(hash % 100000).padStart(5, "0")}`,
    week,
    // Recency is compared across members in UTC; goal checks stay local.
    day: today,
    private: !world.sharing,
    count: world.sharing
      ? Math.max(
          0,
          weeklyCount(world, today) -
            (member.week === week ? member.baseline : 0),
        )
      : 0,
    checked: world.sharing
      ? activeHabits(world, local).filter((h) => complete(h, local)).length
      : 0,
    skipped: world.sharing ? 2 - remainingSkips(world, local) : 0,
  };
}
export function freeSync(
  saved: { world: World; applied: string[] },
  ops: Operation[],
  today = day(new Date(), saved.world.timezone),
) {
  let world = saved.world;
  const applied = [...saved.applied],
    results: { id: string; error?: string }[] = [];
  for (const op of ops) {
    if (applied.includes(op.id)) {
      results.push({ id: op.id });
      continue;
    }
    try {
      world = applyOperation(world, op, { today, premium: false });
      results.push({ id: op.id });
    } catch (e) {
      results.push({ id: op.id, error: (e as Error).message });
    }
    applied.push(op.id);
  }
  return {
    world,
    applied: applied.slice(-4000),
    results,
    entitlement: freeEntitlement,
  };
}

// Firebase's recent-login requirement exempts anonymous accounts, which have
// no credential with which to reauthenticate. Registered accounts stay gated.
export function needsRecentAuthentication(
  isAnonymous: boolean,
  authTime: string,
  now = Date.now(),
) {
  const signedInAt = Date.parse(authTime);
  return (
    !isAnonymous && (!Number.isFinite(signedInAt) || now - signedInAt > 240000)
  );
}
