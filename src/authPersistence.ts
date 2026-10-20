import { FirebaseApp } from "firebase/app";
import { getAuth } from "firebase/auth";
export const initializeClientAuth = (app: FirebaseApp) => getAuth(app);
