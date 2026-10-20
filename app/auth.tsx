import React, { useState } from "react";
import { router } from "expo-router";
import {
  reauthenticateWithCredential,
  EmailAuthProvider,
  sendEmailVerification,
} from "firebase/auth";
import {
  Screen,
  Back,
  Label,
  Heading,
  Copy,
  Field,
  Chips,
  Button,
  Divider,
} from "../src/ui";
import { useStore, notify } from "../src/store";
import {
  cloudConfigured,
  auth,
  login,
  register,
  anonymous,
  resetPassword,
} from "../src/cloud";
export default function Account() {
  const s = useStore(),
    [mode, setMode] = useState("Sign in"),
    [email, setEmail] = useState(auth?.currentUser?.email || ""),
    [password, setPassword] = useState("");
  return (
    <Screen>
      <Back
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/(tabs)")
        }
      />
      <Label>AN ISLAND YOU CAN COME BACK TO</Label>
      <Heading>A place for{"\n"}your progress.</Heading>
      {!cloudConfigured ? (
        <>
          <Copy>
            Cloud services aren’t configured in this build yet. Your private
            device island works without an account.
          </Copy>
          <Divider />
          <Copy>
            To connect a backend, copy .env.example to .env and set your
            Firebase public project configuration. Enable Email/Password and
            Anonymous Authentication, deploy the included functions and rules,
            then restart Expo.
          </Copy>
          <Copy muted style={{ marginTop: 18 }}>
            For local testing, use the included demo-dayzero emulator
            configuration. Set EXPO_PUBLIC_EMULATOR_HOST to your computer’s LAN
            address on a phone. See README.md for the complete commands.
          </Copy>
          <Button onPress={() => router.replace("/(tabs)")}>
            Return to my device island
          </Button>
        </>
      ) : (
        <>
          <Copy>
            Cloud accounts keep a separate, securely synced island. Your
            existing device island stays backed up locally.
          </Copy>
          {auth?.currentUser && !auth.currentUser.isAnonymous ? (
            <>
              <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
              <Field
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="current-password"
              />
              <Button
                onPress={async () => {
                  if (!auth?.currentUser) throw new Error("Sign in first.");
                  await reauthenticateWithCredential(
                    auth!.currentUser!,
                    EmailAuthProvider.credential(email.trim(), password),
                  );
                  setPassword("");
                  notify(
                    "Your identity is verified. You can return to account settings.",
                  );
                }}
              >
                Verify identity
              </Button>
              <Button
                secondary
                onPress={async () => {
                  await sendEmailVerification(auth!.currentUser!);
                  notify("Verification email sent.");
                }}
              >
                Resend verification email
              </Button>
            </>
          ) : (
            <>
              <Chips
                values={["Sign in", "Create account"]}
                value={mode}
                onChange={setMode}
              />
              <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
              <Field
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete={
                  mode === "Sign in" ? "current-password" : "new-password"
                }
              />
              <Copy muted>
                {mode === "Create account"
                  ? "Use at least eight characters. A verification email will be sent."
                  : "Your login stays on this device until you sign out."}
              </Copy>
              <Button
                onPress={async () => {
                  if (mode === "Sign in") await login(email, password);
                  else await register(email, password);
                  setPassword("");
                  notify("Account connected. Your cloud island is loading.");
                  router.replace("/(tabs)");
                }}
              >
                {mode === "Sign in"
                  ? "Sign in to my island"
                  : auth?.currentUser?.isAnonymous
                    ? "Protect this anonymous island"
                    : "Create my cloud account"}
              </Button>
              <Button secondary onPress={() => resetPassword(email)}>
                Send a password reset link
              </Button>
              {!auth?.currentUser && (
                <Button
                  secondary
                  onPress={async () => {
                    await anonymous();
                    router.replace("/(tabs)");
                  }}
                >
                  Continue with an anonymous cloud account
                </Button>
              )}
            </>
          )}
          <Copy muted style={{ marginTop: 15 }}>
            Anonymous accounts cannot be recovered after losing this device
            unless you link an email. Never share your password or squad invite
            publicly.
          </Copy>
        </>
      )}
    </Screen>
  );
}
