import { FirebaseApp } from "firebase/app";
import * as FirebaseAuth from "firebase/auth";
import type { Persistence } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
// Firebase publishes the RN factory through its react-native export condition;
// its default web declaration does not include this native-only member.
export function initializeClientAuth(app: FirebaseApp) {
  const factory = (
    FirebaseAuth as typeof FirebaseAuth & {
      getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
    }
  ).getReactNativePersistence;
  try {
    return FirebaseAuth.initializeAuth(app, {
      persistence: factory(AsyncStorage),
    });
  } catch (e) {
    if ((e as { code?: string }).code === "auth/already-initialized")
      return FirebaseAuth.getAuth(app);
    throw e;
  }
}
