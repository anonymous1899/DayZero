import React from "react";
import { Modal, View } from "react-native";
import { useStore, notify } from "../store";
import { useTheme, Heading, Copy, Button } from "../ui";
export function Dialog() {
  const n = useStore((s) => s.notice),
    t = useTheme();
  return (
    <Modal
      transparent
      animationType="fade"
      visible={!!n}
      onRequestClose={() => {
        useStore.setState({ notice: null });
      }}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#10261e88",
          padding: 24,
          justifyContent: "center",
        }}
      >
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: t.bg,
            borderRadius: 26,
            padding: 26,
            width: "100%",
            maxWidth: 460,
            alignSelf: "center",
          }}
        >
          <Heading small>{n?.title}</Heading>
          <Copy>{n?.message}</Copy>
          <View style={{ height: 16 }} />
          {n?.confirm ? (
            <>
              <Button
                destructive={n.destructive}
                onPress={async () => {
                  const fn = n.confirm;
                  useStore.setState({ notice: null });
                  try {
                    await fn?.();
                  } catch (e) {
                    notify((e as Error).message);
                  }
                }}
              >
                {n.confirmLabel || "Confirm"}
              </Button>
              <Button
                secondary
                onPress={() => useStore.setState({ notice: null })}
              >
                Keep things as they are
              </Button>
            </>
          ) : (
            <Button onPress={() => useStore.setState({ notice: null })}>
              Close
            </Button>
          )}
        </View>
      </View>
    </Modal>
  );
}
