import { PreviewApp, type StateNotes } from "@components/preview";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { flow, renderScreen, scenarios } from "./generated/src/preview";
import { WorkingApp } from "./WorkingApp";

/** Lets you type in the state tabs too. */
const typedFields = { NewList: { onTypeName: "name" }, OneList: { onType: "draft" }, EditItem: { onTypeName: "name", onTypeNote: "note" } };

/** Plainer names for the states page. Anything not here is named from the design. */
const notes: StateNotes = {
  Lists: { empty: { name: "No lists yet" }, lists: { name: "With lists" }, deleted: { name: "After deleting a list" }, loadFailed: { name: "Couldn’t load" } },
  NewList: { empty: { name: "Nothing typed" }, typing: { name: "Name typed" }, nameTaken: { name: "Name already used" }, createFailed: { name: "Couldn’t create" } },
  OneList: {
    empty: { name: "Empty list" }, items: { name: "With items" }, adding: { name: "Adding an item" }, removed: { name: "Item removed" }, confirmDelete: { name: "Delete this list?" },
    addFailed: { name: "Couldn’t add" }, removeFailed: { name: "Couldn’t remove" }, undoFailed: { name: "Couldn’t undo" }, deleteFailed: { name: "Couldn’t delete" }, loadFailed: { name: "Couldn’t load" },
  },
  EditItem: { unchanged: { name: "Nothing changed" }, changed: { name: "Changes to save" }, nameEmpty: { name: "No name", kind: "problem" }, saveFailed: { name: "Couldn’t save" }, removeFailed: { name: "Couldn’t remove" } },
};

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
        <PreviewApp actionFieldMap={typedFields} flow={flow} notes={notes} initialPath={initialPath} renderScreen={renderScreen} scenarios={scenarios} />
      )}
    </View>
  );
}
