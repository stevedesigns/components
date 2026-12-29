import { PreviewApp, type RenderScreenArgs } from "@components/preview";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { renderScreen, scenarios } from "./generated/src/preview";
import { samples } from "./samples";
import { WorkingList } from "./WorkingList";

/** Scenarios name a sample list; the screen wants the items. */
const withItems = (args: RenderScreenArgs) =>
  renderScreen({ ...args, model: { ...args.model, items: samples[String(args.model.items)] ?? [] } });

export default function App() {
  const [working, setWorking] = useState(false);
  const initialPath = Platform.OS === "web" && typeof window !== "undefined" ? window.location.pathname : undefined;
  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", justifyContent: "center", gap: 6, padding: 8, backgroundColor: "#EEF0F3" }}>
        {(["States", "Try it"] as const).map((label) => {
          const on = (label === "Try it") === working;
          return (
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} key={label} onPress={() => setWorking(label === "Try it")} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: on ? "#17181C" : "transparent" }}>
              <Text style={{ color: on ? "#FFFFFF" : "#17181C", fontWeight: "600" }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {working ? (
        <View style={{ flex: 1, width: "100%", maxWidth: 390, alignSelf: "center" }}><WorkingList /></View>
      ) : (
        <PreviewApp actionFieldMap={{ MyList: { onType: "draft" } }} initialPath={initialPath} renderScreen={withItems} scenarios={scenarios} />
      )}
    </View>
  );
}
