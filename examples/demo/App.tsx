import {
  AppText,
  Button,
  Card,
  DeleteAccountConfirmScreen,
  deleteAccountFlowMachine,
  useTheme,
} from "@starter/design-system";
import { useMachine } from "@xstate/react";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ScrollView, View } from "react-native";

/**
 * Demo app: a small account-settings screen built only from the generated
 * design system. It is also the handoff proof for wireframe flows:
 *
 * - The delete-account journey is driven by `deleteAccountFlowMachine`, the
 *   exact statechart the designer wireframed in design/system.json. The
 *   states and events design named ARE the app's navigation logic, so the
 *   shipped flow cannot drift from the reviewed wireframe.
 * - The confirm step renders `DeleteAccountConfirmScreen`, the design-owned
 *   generated screen, with its event callbacks wired to real app effects
 *   (actually clearing the profile) before advancing the machine.
 * - The other states are fully custom screens (progressive refinement:
 *   engineering replaces wireframe screens one by one, keeping the machine).
 *
 * Runs on iOS, Android, and web from this one file.
 */
export default function App() {
  const theme = useTheme();
  const [plan, setPlan] = useState<"free" | "pro">("free");
  const [profile, setProfile] = useState<{ name: string; email: string } | null>({
    name: "Ada Lovelace",
    email: "ada@example.com",
  });

  // The designer's statechart drives the delete journey.
  const [deleteState, sendDelete] = useMachine(deleteAccountFlowMachine);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface }}>
      <StatusBar style="auto" />
      <ScrollView
        contentContainerStyle={{
          gap: theme.spacing.lg,
          padding: theme.spacing.lg,
          paddingTop: 80,
          maxWidth: 560,
          width: "100%",
          alignSelf: "center",
        }}
      >
        {deleteState.matches("deleted") ? (
          // Real (engineering-built) screen for the terminal state.
          <>
            <AppText role="title">Account deleted</AppText>
            <Card variant="raised">
              <AppText role="body">
                Your account and all projects have been removed.
              </AppText>
              <View style={{ flexDirection: "row" }}>
                <Button
                  label="Create a new account"
                  onPress={() => {
                    setProfile({ name: "Ada Lovelace", email: "ada@example.com" });
                    setPlan("free");
                    sendDelete({ type: "RESTART" });
                  }}
                  variant="primary"
                />
              </View>
            </Card>
          </>
        ) : deleteState.matches("confirm") ? (
          // Design-owned generated screen; engineering wires real effects.
          <DeleteAccountConfirmScreen
            onCancel={() => sendDelete({ type: "CANCEL" })}
            onConfirm={() => {
              setProfile(null); // real side effect
              sendDelete({ type: "CONFIRM" });
            }}
          />
        ) : (
          // Real settings screen for the machine's "settings" state.
          <>
            <AppText role="title">Account</AppText>

            <Card variant="raised">
              <AppText role="heading">Profile</AppText>
              <AppText role="body">{profile?.name ?? ""}</AppText>
              <AppText role="caption">{profile?.email ?? ""}</AppText>
            </Card>

            <Card variant="outlined">
              <AppText role="heading">Plan</AppText>
              <AppText role="body">
                {plan === "pro" ? "Pro — unlimited projects." : "Free — up to 3 projects."}
              </AppText>
              <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
                {plan === "free" ? (
                  <Button label="Upgrade to Pro" onPress={() => setPlan("pro")} variant="primary" />
                ) : (
                  <Button label="Downgrade" onPress={() => setPlan("free")} variant="secondary" />
                )}
              </View>
            </Card>

            <Card variant="outlined">
              <AppText role="heading">Danger zone</AppText>
              <View style={{ flexDirection: "row" }}>
                <Button
                  label="Delete account"
                  onPress={() => sendDelete({ type: "DELETE" })}
                  variant="destructive"
                />
              </View>
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
}
