import { KeyboardAvoidingView, Platform, SafeAreaView } from "react-native";
import App from "./App";

/** On a phone: clear of the notch, with the bottom button above the keyboard. */
export default function Phone() {
  return (
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === "ios"} style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <SafeAreaView style={{ flex: 1 }}>
        <App />
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
