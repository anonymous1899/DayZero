import { Platform } from "react-native";
import { freeCloud } from "./freeCloud";
import * as Crypto from "expo-crypto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { initializeApp, getApps } from "firebase/app";
import {
  connectAuthEmulator,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  linkWithCredential,
  EmailAuthProvider,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import { initializeClientAuth } from "./authPersistence";
import {
  getFunctions,
  connectFunctionsEmulator,
  httpsCallable,
} from "firebase/functions";
import { useStore, acceptSync, notify } from "./store";
import { World, Entitlement } from "./domain";
const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
export const cloudConfigured = !!(
  projectId &&
  process.env.EXPO_PUBLIC_FIREBASE_API_KEY &&
  process.env.EXPO_PUBLIC_FIREBASE_APP_ID
);
const emulator = process.env.EXPO_PUBLIC_EMULATOR_HOST;
const app = cloudConfigured
  ? getApps()[0] ||
    initializeApp({
      apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
      projectId,
      appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
      authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    })
  : null;
function makeAuth() {
  return app ? initializeClientAuth(app) : null;
}
export const auth = makeAuth();
export const freePlan = process.env.EXPO_PUBLIC_CLOUD_BACKEND === "spark";
const sparkCall =
  app && freePlan
    ? freeCloud(
        app,
        () => auth?.currentUser || null,
        emulator,
        Crypto.randomUUID,
      )
    : null;
const functions = app
  ? getFunctions(app, process.env.EXPO_PUBLIC_FUNCTIONS_REGION || "us-central1")
  : null;
if (emulator && auth && functions) {
  connectAuthEmulator(auth, `http://${emulator}:9099`, {
    disableWarnings: true,
  });
  connectFunctionsEmulator(functions, emulator, 5001);
}
export async function call<T = unknown>(
  name: string,
  data: unknown = {},
): Promise<T> {
  if (sparkCall) return sparkCall(name, data);
  if (!functions || !auth?.currentUser)
    throw new Error("Connect a cloud account first.");
  const r = await httpsCallable<unknown, T>(functions, name)(data);
  return r.data;
}
let running: Promise<void> | null = null;
let sessionReady = false;
export function syncNow(): Promise<void> {
  if (running) return running;
  running = (async () => {
    const user = auth?.currentUser;
    if (!user) return;
    const uid = user.uid;
    useStore.setState({ syncing: true });
    try {
      if (!sessionReady) await attach(user);
      let again = true;
      while (
        again &&
        auth?.currentUser?.uid === uid &&
        useStore.getState().owner === uid
      ) {
        const ops = useStore.getState().queue.slice(0, 20);
        const result = await call<{
          world: World;
          results: { id: string; error?: string }[];
          entitlement: Entitlement;
        }>("syncActions", { operations: ops });
        if (auth?.currentUser?.uid !== uid || useStore.getState().owner !== uid)
          return;
        acceptSync(
          result.world,
          ops.map((x) => x.id),
          result.results,
          result.entitlement,
        );
        again = useStore.getState().queue.length > 0;
      }
    } catch (e) {
      useStore.setState({ syncError: cloudError(e) });
      throw e;
    } finally {
      useStore.setState({ syncing: false });
    }
  })().finally(() => {
    running = null;
  });
  return running;
}
export function startCloud() {
  if (!auth) return () => {};
  return onAuthStateChanged(auth, (user) => {
    sessionReady = false;
    if (!user) {
      return;
    }
    void syncNow().catch(() => {});
  });
}
async function attach(user: User) {
  const uid = user.uid;
  const current = useStore.getState();
  const response = await call<{ world: World; entitlement: Entitlement }>(
    "bootstrap",
    { timezone: current.world.timezone },
  );
  if (auth?.currentUser?.uid !== uid) return;
  if (current.owner && current.owner !== uid)
    throw new Error("Sign out of the saved island before switching accounts.");
  if (current.owner === uid) {
    const now = useStore.getState();
    acceptSync(response.world, [], [], response.entitlement);
    useStore.setState({ owner: uid, onboarded: true });
  } else {
    // Guest history remains a separate backup. A cloud economy never imports local XP.
    useStore.setState({
      guestBackup: useStore.getState().world,
      world: response.world,
      queue: [],
      owner: uid,
      timer: null,
      entitlement: response.entitlement,
      onboarded: true,
    });
    if (current.world.habits.length)
      notify(
        "Your device island is saved as a guest backup. Your cloud island is separate so local XP is never imported into squad rewards. You can restore the guest island after signing out.",
        "Your cloud island is ready",
      );
  }
  sessionReady = true;
}
export async function login(email: string, password: string) {
  if (!auth) throw new Error("Firebase configuration is missing.");
  await signInWithEmailAndPassword(auth, email.trim(), password);
}
export async function register(email: string, password: string) {
  if (!auth) throw new Error("Firebase configuration is missing.");
  if (password.length < 8)
    throw new Error("Use a password of at least eight characters.");
  const credential = EmailAuthProvider.credential(email.trim(), password);
  const result = auth.currentUser?.isAnonymous
    ? await linkWithCredential(auth.currentUser, credential)
    : await createUserWithEmailAndPassword(auth, email.trim(), password);
  await sendEmailVerification(result.user);
}
export async function anonymous() {
  if (!auth) throw new Error("Firebase configuration is missing.");
  await signInAnonymously(auth);
}
export async function resetPassword(email: string) {
  if (!auth) throw new Error("Firebase configuration is missing.");
  await sendPasswordResetEmail(auth, email.trim());
  notify("If an account exists for that email, a reset link is on its way.");
}
export async function logout() {
  if (!auth) return;
  await syncNow();
  if (useStore.getState().queue.length)
    throw new Error("Sync pending actions before signing out.");
  sessionReady = false;
  await signOut(auth);
  const s = useStore.getState();
  s.reset();
  if (s.guestBackup)
    useStore.setState({
      world: s.guestBackup,
      onboarded: true,
      guestBackup: null,
    });
}
export async function eraseAccount() {
  await call("deleteAccount");
  sessionReady = false;
  if (auth) await signOut(auth);
  useStore.getState().reset();
  useStore.setState({ guestBackup: null });
  notify(
    "Your cloud account and app data have been deleted. Store subscriptions must be cancelled through Apple or Google.",
    "Account deleted",
  );
}
export function cloudError(error: unknown) {
  const code = (error as { code?: string })?.code || "";
  if (/network|unavailable|deadline/.test(code))
    return "Offline for now. Your actions are saved on this device and will sync automatically.";
  if (/wrong-password|invalid-credential|user-not-found/.test(code))
    return "The email or password was not recognized.";
  if (/email-already/.test(code))
    return "That email is already registered. Try signing in.";
  if (/too-many/.test(code))
    return "Too many attempts. Please try again later.";
  return (error as Error)?.message || "Something went wrong. Please try again.";
}
