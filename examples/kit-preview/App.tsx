import { Platform } from "react-native";
import { PreviewApp } from "@components/preview";
import { actionFieldMap, flow, renderScreen, scenarios } from "./generated/src/preview";

export default function App() {
  const initialPath = Platform.OS === "web" && typeof window !== "undefined" ? window.location.pathname : undefined;
  return (
    <PreviewApp
      scenarios={scenarios}
      renderScreen={renderScreen}
      actionFieldMap={actionFieldMap}
      flow={flow}
      initialPath={initialPath}
    />
  );
}
