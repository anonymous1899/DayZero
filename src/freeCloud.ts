import { FirebaseApp } from "firebase/app";
import { User, deleteUser, getIdTokenResult } from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  collection,
  runTransaction,
  writeBatch,
} from "firebase/firestore";
import {
  World,
  Operation,
  day,
  initialWorld,
  weeklyCount,
  weekKey,
} from "./domain";
import { SquadView } from "./squad";
import {
  freeEntitlement,
  freeSummary,
  freeSync,
  needsRecentAuthentication,
  FreeMembership,
} from "./freeCloudModel";
export function freeCloud(
  app: FirebaseApp,
  user: () => User | null,
  emulator: string | undefined,
  randomUUID: () => string,
) {
  const db = getFirestore(app);
  if (emulator) connectFirestoreEmulator(db, emulator, 8080);
  const who = () => {
    const u = user();
    if (!u) throw new Error("Sign in to continue.");
    return u;
  };
  const wr = (uid: string) => doc(db, "sparkUsers", uid, "private", "world");
  const mr = (uid: string) => doc(db, "sparkUsers", uid, "private", "squad");
  const sr = (code: string) => doc(db, "sparkSquads", code);
  const pr = (code: string, uid: string) =>
    doc(db, "sparkSquads", code, "progress", uid);
  async function bootstrap(timezone: string) {
    const uid = who().uid;
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(wr(uid));
      if (snap.exists())
        return {
          world: snap.data().world as World,
          entitlement: freeEntitlement,
        };
      const world = initialWorld("Wanderer", timezone);
      tx.set(wr(uid), { world, applied: [] });
      return { world, entitlement: freeEntitlement };
    });
  }
  async function sync(operations: Operation[]) {
    if (operations.length > 20)
      throw new Error("Sync at most twenty actions at once.");
    const uid = who().uid;
    if (!operations.length) {
      const snap = await getDoc(wr(uid));
      if (!snap.exists()) throw new Error("Create your cloud profile first.");
      return {
        world: snap.data().world,
        results: [],
        entitlement: freeEntitlement,
      };
    }
    return runTransaction(db, async (tx) => {
      const w = await tx.get(wr(uid)),
        m = await tx.get(mr(uid));
      if (!w.exists()) throw new Error("Create your cloud profile first.");
      const result = freeSync(
        w.data() as { world: World; applied: string[] },
        operations,
      );
      tx.set(wr(uid), { world: result.world, applied: result.applied });
      if (m.exists()) {
        const member = m.data() as FreeMembership;
        tx.set(pr(member.code, uid), freeSummary(result.world, member, uid));
      }
      return result;
    });
  }
  async function join(code: string, name?: string) {
    if (!/^[A-Z0-9]{18}$/.test(code))
      throw new Error("Use an 18-character invite code.");
    const uid = who().uid;
    return runTransaction(db, async (tx) => {
      const w = await tx.get(wr(uid)),
        m = await tx.get(mr(uid)),
        s = await tx.get(sr(code));
      if (m.exists())
        throw new Error("Leave your current squad before joining another.");
      if (!w.exists()) throw new Error("Create your cloud profile first.");
      if (name && s.exists())
        throw new Error("Invite collision. Please try again.");
      if (!name && !s.exists()) throw new Error("That invite was not found.");
      const members: string[] = s.exists() ? s.data().memberIds : [];
      if (members.length >= 10)
        throw new Error("This squad already has ten members.");
      const world = w.data().world as World,
        week = weekKey(day(new Date(), "UTC"));
      const membership = {
        code,
        week,
        baseline: weeklyCount(world, day(new Date(), "UTC")),
      };
      const squadName = name?.trim() || s.data()!.name;
      if (squadName.length < 1 || squadName.length > 30)
        throw new Error("Use a squad name of one to thirty characters.");
      tx.set(sr(code), { name: squadName, memberIds: [...members, uid] });
      tx.set(mr(uid), membership);
      tx.set(pr(code, uid), freeSummary(world, membership, uid));
      return { ok: true };
    });
  }
  async function leave() {
    const uid = who().uid;
    return runTransaction(db, async (tx) => {
      const m = await tx.get(mr(uid));
      if (!m.exists()) return;
      const code = m.data().code,
        s = await tx.get(sr(code));
      if (s.exists())
        tx.update(sr(code), {
          memberIds: (s.data().memberIds as string[]).filter((x) => x !== uid),
        });
      tx.delete(pr(code, uid));
      tx.delete(mr(uid));
    });
  }
  async function squad(): Promise<SquadView | null> {
    const uid = who().uid,
      m = await getDoc(mr(uid));
    if (!m.exists()) return null;
    const member = m.data() as FreeMembership,
      s = await getDoc(sr(member.code));
    if (!s.exists()) return null;
    const ids = s.data().memberIds as string[];
    if (!ids.includes(uid)) throw new Error("Squad membership is required.");
    const w = await getDoc(wr(uid));
    if (w.exists()) {
      const current = freeSummary(w.data().world as World, member, uid),
        old = await getDoc(pr(member.code, uid));
      if (
        !old.exists() ||
        JSON.stringify(old.data()) !== JSON.stringify(current)
      ) {
        // Compare fields without depending on Firestore key order.
        if (
          !old.exists() ||
          Object.entries(current).some(([k, v]) => old.data()![k] !== v)
        ) {
          const batch = writeBatch(db);
          batch.set(pr(member.code, uid), current);
          await batch.commit();
        }
      }
    }
    const progress = await getDocs(
      collection(db, "sparkSquads", member.code, "progress"),
    );
    const week = weekKey(day(new Date(), "UTC"));
    const members = ids.map((id) => {
      const p = progress.docs.find((d) => d.id === id)?.data();
      const hidden = !p || p.private;
      return {
        alias: p?.alias || "A quiet keeper",
        self: id === uid,
        private: hidden,
        count: !hidden && p.week === week ? p.count : 0,
        checked: !hidden && p.day === day(new Date(), "UTC") ? p.checked : 0,
        skipped:
          !hidden &&
          String(p.day).slice(0, 7) === day(new Date(), "UTC").slice(0, 7)
            ? p.skipped
            : 0,
      };
    });
    return {
      code: member.code,
      name: s.data().name,
      week,
      goal: ids.length * 10,
      total: members.reduce((n, m) => n + m.count, 0),
      eligible: ids.length >= 5,
      members,
    };
  }
  async function claim() {
    const view = await squad();
    if (!view || !view.eligible || view.total < view.goal)
      throw new Error("Your weekly mission is still growing.");
    const uid = who().uid;
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(wr(uid)),
        world = snap.data()!.world as World;
      if (!world.coopRewards.includes(view.week))
        world.coopRewards.push(view.week);
      tx.set(wr(uid), { ...snap.data(), world });
      return { world };
    });
  }
  async function erase() {
    const u = who(),
      token = await getIdTokenResult(u);
    if (needsRecentAuthentication(u.isAnonymous, token.authTime))
      throw new Error(
        "Sign out and sign in again before deleting your account.",
      );
    await leave();
    const batch = writeBatch(db);
    batch.delete(wr(u.uid));
    await batch.commit();
    await deleteUser(u);
    return { ok: true };
  }
  return async function call(name: string, data: any = {}): Promise<any> {
    switch (name) {
      case "bootstrap":
        return bootstrap(data.timezone);
      case "syncActions":
        return sync(data.operations || []);
      case "createSquad":
        return join(
          randomUUID().replace(/-/g, "").slice(0, 18).toUpperCase(),
          data.name,
        );
      case "joinSquad":
        return join(String(data.code).toUpperCase());
      case "getSquad":
        return squad();
      case "leaveSquad":
        await leave();
        return { ok: true };
      case "claimSquadReward":
        return claim();
      case "exportAccount": {
        const uid = who().uid,
          w = await getDoc(wr(uid)),
          m = await getDoc(mr(uid));
        return {
          exportedAt: new Date().toISOString(),
          profile: { uid, email: who().email },
          world: w.data()?.world || null,
          entitlement: freeEntitlement,
          squad: m.data() || null,
        };
      }
      case "deleteAccount":
        return erase();
      case "recordAnalytics":
        return { ok: true };
      case "verifyPurchases":
        return freeEntitlement;
      default:
        throw new Error("This online feature is unavailable on this backend.");
    }
  };
}
