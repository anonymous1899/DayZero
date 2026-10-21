import React, { useCallback, useState } from "react";
import { View, Text, Share } from "react-native";
import { router, useFocusEffect } from "expo-router";
import {
  Screen,
  Label,
  Heading,
  Copy,
  Button,
  Field,
  Progress,
  Icon,
  useTheme,
  ui,
} from "../../src/ui";
import { useStore, confirm, notify } from "../../src/store";
import { call, syncNow, cloudConfigured, freePlan } from "../../src/cloud";
import { SquadView } from "../../src/squad";
import { World } from "../../src/domain";
export default function Squad() {
  const s = useStore(),
    t = useTheme(),
    [squad, setSquad] = useState<SquadView | null>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [code, setCode] = useState(""),
    [name, setName] = useState("The little grove");
  const load = useCallback(async () => {
    if (!s.owner) {
      setSquad(null);
      return;
    }
    setLoading(true);
    try {
      await syncNow();
      setSquad(await call<SquadView | null>("getSquad"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [s.owner]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  return (
    <Screen>
      <Label>BETTER, TOGETHER</Label>
      <Heading>A small circle.{"\n"}A shared beginning.</Heading>
      {freePlan && (
        <Copy muted>
          Free-plan squads share self-reported progress. Private habit names and
          emails stay private.
        </Copy>
      )}
      <Copy>
        Grow alongside five to ten anonymous island keepers. No inbox. No
        comparisons. Just a little company.
      </Copy>
      {!cloudConfigured ? (
        <>
          <Heading small>Squads are not available yet</Heading>
          <Copy>
            Online squads are not enabled in this build. Your solo habits and
            island remain available.
          </Copy>
          <Copy muted>
            When squads become available, shared progress is designed to be
            anonymous; private habit details are not shown to other members.
          </Copy>
        </>
      ) : !s.owner ? (
        <>
          <View style={{ alignItems: "center", padding: 35 }}>
            <Icon name="people" size={80} />
          </View>
          <Button onPress={() => router.push("/auth")}>
            {cloudConfigured ? "Connect an account" : "Set up cloud squads"}
          </Button>
          <Copy muted>
            Create an account to save progress and join a private squad. Your
            habit names, email and private goals are never shared.
          </Copy>
        </>
      ) : (
        <>
          {loading && (
            <Copy muted style={{ marginTop: 20 }}>
              Gathering the keepers…
            </Copy>
          )}
          {error && (
            <View style={{ marginTop: 15 }}>
              <Copy>{error}</Copy>
              <Button secondary onPress={load}>
                Try again
              </Button>
            </View>
          )}
          {squad ? (
            <>
              <Label>{squad.name.toUpperCase()}</Label>
              <View style={ui.row}>
                <Copy>{squad.members.length} / 10 keepers</Copy>
                <Button
                  secondary
                  onPress={() =>
                    Share.share({
                      message: `Join our DayZero squad with invite code ${squad.code}`,
                    })
                  }
                >
                  Share invite
                </Button>
              </View>
              <Copy muted>PRIVATE INVITE · {squad.code}</Copy>
              <View
                style={{
                  padding: 22,
                  backgroundColor: t.soft,
                  borderRadius: 22,
                  marginVertical: 22,
                }}
              >
                <Icon name="leaf" />
                <Heading small>A flourishing week</Heading>
                <Copy>Keep {squad.goal} promises together.</Copy>
                <Progress value={squad.total / squad.goal} />
                <Copy muted>
                  {squad.total} / {squad.goal} shared actions · Week of{" "}
                  {squad.week} (UTC)
                </Copy>
                {!squad.eligible && (
                  <Copy muted>
                    Cooperative missions begin at five members. Invite a few
                    more keepers.
                  </Copy>
                )}
                <Button
                  disabled={
                    !squad.eligible ||
                    squad.total < squad.goal ||
                    s.world.coopRewards.includes(squad.week)
                  }
                  onPress={async () => {
                    await syncNow();
                    const result = await call<{ world: World }>(
                      "claimSquadReward",
                    );
                    useStore.setState({ world: result.world });
                    notify(
                      "Your shared effort earned 100 XP and firefly friends for your island.",
                      "A little light, together ✦",
                    );
                    await load();
                  }}
                >
                  {s.world.coopRewards.includes(squad.week)
                    ? "This week’s gift is yours ✓"
                    : "Claim shared gift · 100 XP"}
                </Button>
              </View>
              {squad.members.map((m, i) => (
                <View
                  key={i}
                  style={[
                    ui.row,
                    {
                      paddingVertical: 18,
                      borderBottomWidth: 1,
                      borderColor: t.line,
                    },
                  ]}
                >
                  <View
                    style={{
                      backgroundColor: t.soft,
                      padding: 13,
                      borderRadius: 18,
                    }}
                  >
                    <Icon name={["leaf", "sun", "moon", "spark"][i % 4]} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{ fontWeight: "600", fontSize: 15, color: t.ink }}
                    >
                      {m.alias}
                      {m.self ? " · you" : ""}
                    </Text>
                    <Copy muted>
                      {m.private
                        ? "Keeping their rhythm private"
                        : `${m.checked} check-ins today · ${m.skipped} rest tokens used this month`}
                    </Copy>
                  </View>
                  <Copy muted>{m.private ? "—" : `${m.count} this week`}</Copy>
                </View>
              ))}
              <Button secondary onPress={load}>
                Refresh the grove
              </Button>
              <Button
                secondary
                onPress={() =>
                  confirm(
                    "Leave this squad?",
                    "Your personal progress and earned gifts stay with you.",
                    async () => {
                      await call("leaveSquad");
                      setSquad(null);
                    },
                  )
                }
              >
                Leave squad
              </Button>
            </>
          ) : (
            !loading &&
            !error && (
              <>
                <Label>START A LITTLE GROVE</Label>
                <Field
                  label="Squad name"
                  value={name}
                  onChangeText={setName}
                  maxLength={30}
                />
                <Button
                  icon="plus"
                  onPress={async () => {
                    await syncNow();
                    await call("createSquad", { name });
                    await load();
                  }}
                >
                  Create a private squad
                </Button>
                <Label>OR FIND YOUR PEOPLE</Label>
                <Field
                  label="18-character invite code"
                  autoCapitalize="characters"
                  maxLength={18}
                  value={code}
                  onChangeText={setCode}
                  placeholder="Paste a squad invite"
                />
                <Button
                  secondary
                  onPress={async () => {
                    await syncNow();
                    await call("joinSquad", { code: code.trim() });
                    await load();
                  }}
                >
                  Join with an invite
                </Button>
              </>
            )
          )}
          <Copy muted style={{ marginTop: 20 }}>
            Only anonymous names and opted-in completion counts are shared. Turn
            sharing off in your profile. Only completions recorded after joining
            count toward the mission.
          </Copy>
        </>
      )}
    </Screen>
  );
}
