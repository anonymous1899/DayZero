import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
import {
  onCall,
  onRequest,
  HttpsError,
  CallableRequest,
} from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { defineSecret } from "firebase-functions/params";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import {
  World,
  Operation,
  Entitlement,
  initialWorld,
  day,
  daysBetween,
  applyOperation,
  totalXP,
  validId,
  weekKey,
  weeklyCount,
  complete,
  activeHabits,
  remainingSkips,
} from "./engine";
initializeApp();
const db = getFirestore();
const auth = getAuth();
const region = "us-central1";
const opts = { region, maxInstances: 10, timeoutSeconds: 60 };
const RC = defineSecret("REVENUECAT_SECRET_KEY");
const WEBHOOK = defineSecret("REVENUECAT_WEBHOOK_SECRET");
const worldRef = (uid: string) => db.doc(`users/${uid}/private/world`);
const entitlementRef = (uid: string) =>
  db.doc(`users/${uid}/private/entitlement`);
const memberRef = (uid: string) => db.doc(`users/${uid}/private/squad`);
const emptyEntitlement: Entitlement = {
  premium: false,
  expiresAt: 0,
  updatedAt: 0,
};
function text(x: unknown, max = 60) {
  if (typeof x !== "string" || !x.trim() || x.trim().length > max)
    throw new HttpsError("invalid-argument", "Invalid text");
  return x.trim();
}
async function identity(req: CallableRequest, limit = 120) {
  if (!req.auth) throw new HttpsError("unauthenticated", "Sign in to continue");
  const uid = req.auth.uid;
  await db.runTransaction(async (tx) => {
    const job = await tx.get(db.doc(`deletionJobs/${uid}`));
    if (job.exists)
      throw new HttpsError(
        "failed-precondition",
        "Account deletion is in progress",
      );
    const ref = db.doc(`rateLimits/${uid}`),
      snap = await tx.get(ref);
    const data = snap.data(),
      minute = Math.floor(Date.now() / 60000);
    const count = data?.minute === minute ? Number(data.count) + 1 : 1;
    if (count > limit)
      throw new HttpsError(
        "resource-exhausted",
        "Please wait a minute before trying again",
      );
    tx.set(ref, {
      minute,
      count,
      expiresAt: Timestamp.fromMillis(Date.now() + 86400000),
    });
  });
  return uid;
}
function recent(req: CallableRequest) {
  if (
    !req.auth ||
    (req.auth.token.firebase?.sign_in_provider !== "anonymous" &&
      Date.now() / 1000 - Number(req.auth.token.auth_time) > 300)
  )
    throw new HttpsError(
      "failed-precondition",
      "Sign in again before deleting your account",
    );
}
function timezone(v: unknown) {
  const zone = text(v, 64);
  try {
    day(new Date(), zone);
    return zone;
  } catch {
    throw new HttpsError("invalid-argument", "Invalid time zone");
  }
}
export const bootstrap = onCall(opts, async (req) => {
  const uid = await identity(req);
  const zone = timezone(req.data?.timezone || "UTC");
  return db.runTransaction(async (tx) => {
    const ref = worldRef(uid);
    const [snap, e] = await Promise.all([
      tx.get(ref),
      tx.get(entitlementRef(uid)),
    ]);
    const world = snap.exists
      ? (snap.data()!.world as World)
      : initialWorld("Wanderer", zone);
    if (!snap.exists) tx.set(ref, { world, xp: 0, updatedAt: Timestamp.now() });
    return { world, entitlement: e.exists ? e.data() : emptyEntitlement };
  });
});
export const syncActions = onCall(opts, async (req) => {
  const uid = await identity(req);
  const operations = req.data?.operations as Operation[];
  if (
    !Array.isArray(operations) ||
    operations.length > 20 ||
    JSON.stringify(operations).length > 40000
  )
    throw new HttpsError("invalid-argument", "Send at most 20 small actions");
  for (const op of operations)
    if (!validId(op?.id))
      throw new HttpsError("invalid-argument", "Invalid request ID");
  return db.runTransaction(async (tx) => {
    const ref = worldRef(uid),
      er = entitlementRef(uid);
    const requestRefs = operations.map((op) =>
      db.doc(`users/${uid}/requests/${op.id}`),
    );
    const [snap, e, ...seen] = await Promise.all([
      tx.get(ref),
      tx.get(er),
      ...requestRefs.map((r) => tx.get(r)),
    ]);
    if (!snap.exists)
      throw new HttpsError(
        "failed-precondition",
        "Initialize your island first",
      );
    let world = snap.data()!.world as World;
    const entitlement = e.exists ? (e.data() as Entitlement) : emptyEntitlement;
    const premium = entitlement.premium && entitlement.expiresAt > Date.now();
    const results: { id: string; error?: string }[] = [];
    const used = new Set<string>();
    operations.forEach((op, i) => {
      const digest = createHash("sha256")
        .update(JSON.stringify(op))
        .digest("hex");
      const old = seen[i].data();
      if (used.has(op.id)) {
        results.push({ id: op.id, error: "Duplicate request ID in batch" });
        return;
      }
      used.add(op.id);
      if (old) {
        results.push({
          id: op.id,
          ...(old.digest === digest
            ? old.result
            : { error: "Request ID was already used" }),
        });
        return;
      }
      let result: { error?: string } = {};
      try {
        world = applyOperation(world, op, {
          today: day(new Date(), world.timezone),
          premium,
          server: true,
        });
      } catch (err) {
        result = { error: (err as Error).message };
      }
      results.push({ id: op.id, ...result });
      tx.set(requestRefs[i], {
        digest,
        result,
        expiresAt: Timestamp.fromMillis(Date.now() + 30 * 86400000),
      });
    });
    tx.set(ref, { world, xp: totalXP(world), updatedAt: Timestamp.now() });
    return { world, results, entitlement };
  });
});
type Member = {
  uid: string;
  alias: string;
  joined: string;
  baseline: number;
  week: string;
};
type Squad = { name: string; members: Member[]; createdAt: number };
const alias = (uid: string) => {
  const h = createHash("sha256").update(uid).digest();
  return `${["Quiet", "Sunny", "Mossy", "Gentle", "Amber", "Silver"][h[0] % 6]} ${["Otter", "Fox", "Finch", "Panda", "Badger", "Deer"][h[1] % 6]} ${h[2]}`;
};
export const createSquad = onCall(opts, async (req) => {
  const uid = await identity(req, 30),
    name = text(req.data?.name, 30),
    code = randomBytes(9).toString("hex").toUpperCase();
  await db.runTransaction(async (tx) => {
    const [w, m] = await Promise.all([
      tx.get(worldRef(uid)),
      tx.get(memberRef(uid)),
    ]);
    if (!w.exists)
      throw new HttpsError(
        "failed-precondition",
        "Initialize your island first",
      );
    if (m.exists)
      throw new HttpsError("already-exists", "Leave your current squad first");
    const world = w.data()!.world as World;
    const squad: Squad = {
      name,
      members: [
        {
          uid,
          alias: alias(uid),
          joined: day(new Date(), world.timezone),
          baseline: weeklyCount(world, day(new Date(), "UTC")),
          week: weekKey(day(new Date(), "UTC")),
        },
      ],
      createdAt: Date.now(),
    };
    tx.set(db.doc(`squads/${code}`), squad);
    tx.set(memberRef(uid), { code });
  });
  return { code };
});
export const joinSquad = onCall(opts, async (req) => {
  const uid = await identity(req, 15),
    code = text(req.data?.code, 18).toUpperCase();
  if (!/^[A-F0-9]{18}$/.test(code))
    throw new HttpsError(
      "invalid-argument",
      "Check your 18-character invite code",
    );
  await db.runTransaction(async (tx) => {
    const ref = db.doc(`squads/${code}`);
    const [s, m, w] = await Promise.all([
      tx.get(ref),
      tx.get(memberRef(uid)),
      tx.get(worldRef(uid)),
    ]);
    if (!s.exists) throw new HttpsError("not-found", "Squad not found");
    if (m.exists)
      throw new HttpsError("already-exists", "Leave your current squad first");
    if (!w.exists)
      throw new HttpsError(
        "failed-precondition",
        "Initialize your island first",
      );
    const squad = s.data() as Squad;
    if (squad.members.length >= 10)
      throw new HttpsError("resource-exhausted", "This squad is full");
    squad.members.push({
      uid,
      alias: alias(uid),
      joined: day(new Date(), (w.data()!.world as World).timezone),
      baseline: weeklyCount(w.data()!.world as World, day(new Date(), "UTC")),
      week: weekKey(day(new Date(), "UTC")),
    });
    tx.set(ref, squad);
    tx.set(memberRef(uid), { code });
  });
  return { code };
});
async function leave(uid: string) {
  await db.runTransaction(async (tx) => {
    const m = await tx.get(memberRef(uid));
    if (!m.exists) return;
    const ref = db.doc(`squads/${m.data()!.code}`),
      s = await tx.get(ref);
    if (s.exists) {
      const squad = s.data() as Squad;
      squad.members = squad.members.filter((x) => x.uid !== uid);
      if (squad.members.length) tx.set(ref, squad);
      else tx.delete(ref);
    }
    tx.delete(memberRef(uid));
  });
}
export const leaveSquad = onCall(opts, async (req) => {
  const uid = await identity(req);
  await leave(uid);
  return { ok: true };
});
export const getSquad = onCall(opts, async (req) => {
  const uid = await identity(req);
  const m = await memberRef(uid).get();
  if (!m.exists) return null;
  const code = m.data()!.code;
  const s = await db.doc(`squads/${code}`).get();
  if (!s.exists) return null;
  const squad = s.data() as Squad;
  if (!squad.members.some((x) => x.uid === uid))
    throw new HttpsError("permission-denied", "Membership required");
  const snapshots = await db.getAll(
    ...squad.members.map((x) => worldRef(x.uid)),
  );
  const today = day(new Date(), "UTC"),
    week = weekKey(today);
  const members = squad.members.map((member, i) => {
    const world = snapshots[i].data()?.world as World | undefined;
    if (!world)
      return {
        alias: member.alias,
        self: member.uid === uid,
        private: true,
        count: 0,
        checked: 0,
        skipped: 0,
      };
    const date = day(new Date(), world.timezone);
    const count = Math.max(
      0,
      weeklyCount(world, today) - (member.week === week ? member.baseline : 0),
    );
    return {
      alias: member.alias,
      self: member.uid === uid,
      private: !world.sharing,
      count: world.sharing ? count : 0,
      checked: world.sharing
        ? activeHabits(world, date).filter((h) => complete(h, date)).length
        : 0,
      skipped: world.sharing ? 2 - remainingSkips(world, date) : 0,
    };
  });
  return {
    code,
    name: squad.name,
    members,
    week,
    goal: squad.members.length * 10,
    total: members.reduce((n, m) => n + m.count, 0),
    eligible: squad.members.length >= 5,
  };
});
export const claimSquadReward = onCall(opts, async (req) => {
  const uid = await identity(req);
  return db.runTransaction(async (tx) => {
    const m = await tx.get(memberRef(uid));
    if (!m.exists)
      throw new HttpsError("failed-precondition", "Join a squad first");
    const code = m.data()!.code;
    const s = await tx.get(db.doc(`squads/${code}`));
    if (!s.exists) throw new HttpsError("not-found", "Squad not found");
    const squad = s.data() as Squad;
    if (squad.members.length < 5)
      throw new HttpsError(
        "failed-precondition",
        "Cooperative missions begin at five members",
      );
    const worlds = await Promise.all(
      squad.members.map((x) => tx.get(worldRef(x.uid))),
    );
    const today = day(new Date(), "UTC"),
      week = weekKey(today);
    let total = 0;
    worlds.forEach((snap, i) => {
      const w = snap.data()?.world as World | undefined;
      if (w?.sharing)
        total += Math.max(
          0,
          weeklyCount(w, today) -
            (squad.members[i].week === week ? squad.members[i].baseline : 0),
        );
    });
    if (total < squad.members.length * 10)
      throw new HttpsError(
        "failed-precondition",
        "Your weekly mission is still growing",
      );
    const index = squad.members.findIndex((x) => x.uid === uid);
    if (index < 0)
      throw new HttpsError("permission-denied", "Membership required");
    const world = worlds[index].data()!.world as World;
    if (!world.coopRewards.includes(week)) world.coopRewards.push(week);
    tx.set(worldRef(uid), {
      world,
      xp: totalXP(world),
      updatedAt: Timestamp.now(),
    });
    return { world };
  });
});
async function refreshEntitlement(uid: string) {
  const response = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`,
    {
      headers: { Authorization: `Bearer ${RC.value()}` },
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!response.ok && response.status !== 404)
    throw new HttpsError(
      "unavailable",
      "The purchase service could not be reached",
    );
  const body =
    response.status === 404
      ? null
      : ((await response.json()) as {
          subscriber?: {
            entitlements?: Record<
              string,
              { expires_date?: string | null; purchase_date?: string }
            >;
          };
        });
  const e = body?.subscriber?.entitlements?.dayzero_plus;
  const expiresAt = e?.expires_date
    ? Date.parse(e.expires_date)
    : e
      ? 253402300799000
      : 0;
  const entitlement: Entitlement = {
    premium: !!e && expiresAt > Date.now(),
    expiresAt,
    updatedAt: Date.now(),
  };
  await entitlementRef(uid).set(entitlement);
  return entitlement;
}
export const verifyPurchases = onCall(
  { ...opts, secrets: [RC] },
  async (req) => {
    const uid = await identity(req, 30);
    return refreshEntitlement(uid);
  },
);
export const revenuecatWebhook = onRequest(
  { ...opts, secrets: [RC, WEBHOOK] },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).end();
      return;
    }
    const actual = Buffer.from(req.header("authorization") || ""),
      expected = Buffer.from(WEBHOOK.value());
    if (
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      res.status(401).end();
      return;
    }
    const event = req.body?.event;
    if (!event || typeof event.id !== "string") {
      res.status(400).end();
      return;
    }
    const ids = [
      event.app_user_id,
      ...(event.transferred_from || []),
      ...(event.transferred_to || []),
    ].filter(
      (id: unknown) =>
        typeof id === "string" &&
        id.length <= 128 &&
        !id.startsWith("$RCAnonymousID"),
    ) as string[];
    try {
      for (const uid of [...new Set(ids)]) {
        try {
          await auth.getUser(uid);
        } catch {
          continue;
        }
        if (!(await db.doc(`deletionJobs/${uid}`).get()).exists)
          await refreshEntitlement(uid);
      }
      res.status(200).send("ok");
    } catch {
      res.status(503).send("retry");
    }
  },
);
export const exportAccount = onCall(opts, async (req) => {
  const uid = await identity(req);
  const [w, e, m] = await Promise.all([
    worldRef(uid).get(),
    entitlementRef(uid).get(),
    memberRef(uid).get(),
  ]);
  const user = await auth.getUser(uid);
  return {
    exportedAt: new Date().toISOString(),
    profile: { uid, email: user.email || null },
    world: w.data()?.world || null,
    entitlement: e.data() || null,
    squad: m.data() || null,
  };
});
export const recordAnalytics = onCall(opts, async (req) => {
  await identity(req, 60);
  const name = req.data?.name;
  if (
    ![
      "app_open",
      "habit_created",
      "habit_completed",
      "comeback_completed",
    ].includes(name)
  )
    throw new HttpsError("invalid-argument", "Unknown usage event");
  await db
    .doc(`analytics/${day(new Date(), "UTC")}`)
    .set({ [name]: FieldValue.increment(1) }, { merge: true });
  return { ok: true };
});
async function erase(uid: string) {
  await leave(uid);
  await db.recursiveDelete(db.doc(`users/${uid}`));
  await db.doc(`rateLimits/${uid}`).delete();
  try {
    await auth.deleteUser(uid);
  } catch (e) {
    if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
  }
  await db.doc(`deletionJobs/${uid}`).delete();
}
export const deleteAccount = onCall(
  { ...opts, timeoutSeconds: 300 },
  async (req) => {
    const uid = await identity(req);
    recent(req);
    await db.doc(`deletionJobs/${uid}`).set({ requestedAt: Timestamp.now() });
    await erase(uid);
    return { ok: true };
  },
);
export const retryAccountDeletions = onSchedule(
  {
    schedule: "every 60 minutes",
    region,
    timeoutSeconds: 300,
    maxInstances: 1,
  },
  async () => {
    const jobs = await db.collection("deletionJobs").limit(25).get();
    for (const job of jobs.docs) {
      try {
        await erase(job.id);
      } catch (e) {
        console.error(
          "Account erasure retry failed",
          String((e as Error).name),
        );
      }
    }
  },
);
