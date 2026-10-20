import { Platform, Share } from "react-native";
export async function exportJSON(value: unknown) {
  const json = JSON.stringify(value, null, 2),
    name = `dayzero-${new Date().toISOString().slice(0, 10)}.json`;
  if (Platform.OS === "web") {
    const blob = new Blob([json], { type: "application/json" }),
      url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const FS = await import("expo-file-system");
  const sharing = await import("expo-sharing");
  const file = new FS.File(FS.Paths.cache, name);
  file.write(json);
  if (await sharing.isAvailableAsync())
    await sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      dialogTitle: "Export DayZero progress",
      UTI: "public.json",
    });
  else await Share.share({ message: json });
}
