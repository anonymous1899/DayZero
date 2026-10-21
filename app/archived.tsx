import React from "react";
import { router } from "expo-router";
import { useStore, notify } from "../src/store";
import { Screen, Back, Label, Heading, Copy, Button } from "../src/ui";
import { completions } from "../src/domain";
export default function ArchivedHabits() {
  const s = useStore(),
    habits = s.world.habits.filter((h) => !!h.archivedAt);
  return (
    <Screen>
      <Back
        onPress={() =>
          router.canGoBack()
            ? router.back()
            : router.replace("/(tabs)/settings")
        }
      />
      <Label>YOUR KEPT CHAPTERS</Label>
      <Heading>Archived habits</Heading>
      <Copy>
        History and earned XP stay here. Archived habits have no reminders and
        use no active slots. Restoring does not restart a thirty-day chapter.
      </Copy>
      {!habits.length && <Copy>No archived habits yet.</Copy>}
      {habits.map((h) => (
        <React.Fragment key={h.id}>
          <Heading small>{h.name}</Heading>
          <Copy muted>
            {completions(h)} completed days · archived {h.archivedAt}
          </Copy>
          <Button secondary onPress={() => router.push(`/habit/${h.id}`)}>
            View history
          </Button>
          <Button
            secondary
            onPress={() => {
              s.perform("restore", { habitId: h.id });
              notify("Its saved progress is unchanged.", "Habit restored");
            }}
          >
            Restore habit
          </Button>
        </React.Fragment>
      ))}
    </Screen>
  );
}
