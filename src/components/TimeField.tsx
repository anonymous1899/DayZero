import React, { useState } from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  Keyboard,
} from "react-native";
import { Button, Copy, Heading, useTheme } from "../ui";
export function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (time: string) => void;
}) {
  const t = useTheme(),
    [open, setOpen] = useState(false),
    [hour, setHour] = useState(9),
    [minute, setMinute] = useState(0);
  const formatted = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  function show() {
    Keyboard.dismiss();
    const [h, m] = value.split(":").map(Number);
    setHour(Number.isInteger(h) && h >= 0 && h < 24 ? h : 9);
    setMinute(Number.isInteger(m) && m >= 0 && m < 60 ? m : 0);
    setOpen(true);
  }
  return (
    <View style={{ marginVertical: 10 }}>
      <Copy muted>{label}</Copy>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}. Choose time`}
        onPress={show}
        style={{
          padding: 17,
          borderWidth: 1,
          borderColor: t.line,
          borderRadius: 14,
          backgroundColor: t.card,
        }}
      >
        <Text
          style={{ fontSize: 24, color: t.ink, fontVariant: ["tabular-nums"] }}
        >
          {value} ▾
        </Text>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#10261e88",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <View
            accessibilityViewIsModal
            style={{
              backgroundColor: t.bg,
              padding: 20,
              borderRadius: 22,
              maxHeight: "90%",
            }}
          >
            <Heading small>Choose reminder time</Heading>
            <Copy>24-hour time · {formatted}</Copy>
            <View
              style={{ flexDirection: "row", height: 245, marginVertical: 16 }}
            >
              {(["Hour", "Minute"] as const).map((name, index) => (
                <View key={name} style={{ flex: 1 }}>
                  <Copy muted>{name}</Copy>
                  <ScrollView
                    contentOffset={{
                      x: 0,
                      y: (index === 0 ? hour : minute) * 48,
                    }}
                  >
                    {Array.from({ length: index === 0 ? 24 : 60 }, (_, n) => (
                      <Pressable
                        key={n}
                        accessibilityRole="button"
                        accessibilityLabel={`${name} ${n}`}
                        accessibilityState={{
                          selected: n === (index === 0 ? hour : minute),
                        }}
                        onPress={() =>
                          index === 0 ? setHour(n) : setMinute(n)
                        }
                        style={{
                          height: 48,
                          alignItems: "center",
                          justifyContent: "center",
                          borderRadius: 12,
                          backgroundColor:
                            n === (index === 0 ? hour : minute)
                              ? t.soft
                              : "transparent",
                        }}
                      >
                        <Text style={{ fontSize: 22, color: t.ink }}>
                          {String(n).padStart(2, "0")}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ))}
            </View>
            <Button
              onPress={() => {
                onChange(formatted);
                setOpen(false);
              }}
            >
              Use {formatted}
            </Button>
            <Button secondary onPress={() => setOpen(false)}>
              Cancel
            </Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}
