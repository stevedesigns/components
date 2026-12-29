import { PreviewApp, type RenderScreenArgs } from "@components/preview";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { renderScreen, scenarios } from "./generated/src/preview";
import { itemSamples, listSamples } from "./samples";
import { WorkingApp } from "./WorkingApp";

/** Scenarios name a sample list; the screens want what is in it. */
const withSamples = (args: RenderScreenArgs) =>
  renderScreen({
    ...args,
    model: { ...args.model, lists: listSamples[String(args.model.lists)] ?? [], items: itemSamples[String(args.model.items)] ?? [] },
  });

/** Lets you type in the state tabs too. */
const typedFields = { NewList: { onTypeName: "name" }, OneList: { onType: "draft" }, EditItem: { onTypeName: "name", onTypeNote: "note" } };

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
        <View style={{ flex: 1, width: "100%", maxWidth: 390, overflow: "hidden", alignSelf: "center" }}><WorkingApp /></View>
      ) : (
        <PreviewApp actionFieldMap={typedFields} initialPath={initialPath} renderScreen={withSamples} scenarios={scenarios} />
      )}
    </View>
  );
}
