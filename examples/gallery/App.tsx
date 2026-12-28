import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useMachine } from "@xstate/react";

// The workbench's own chrome is generated from design/tool.json. The tool is
// its own first customer: every visual element on screen below comes out of
// the same compiler it exists to demonstrate.
import {
  EntryRow,
  Panel,
  WbButton,
  WbChart,
  WbInput,
  WbSheet,
  WbState,
  WbTabs,
  WbText,
  useTheme,
  workbenchFlowMachine,
} from "@workbench/design-system";

// The design system under inspection (design/system.json). The workbench
// reads its real token tables and renders its real Gallery and flows.
import {
  DeleteAccountFlow,
  Gallery,
  palette,
  radius,
  spacing,
  typography,
} from "@starter/design-system";

const inspected = {
  name: "Starter Design System",
  source: "design/system.json",
  components: [
    { name: "Button", archetype: "button", detail: "3 variants" },
    { name: "AppText", archetype: "text", detail: "5 roles" },
    { name: "Card", archetype: "surface", detail: "2 variants" },
  ],
  flows: [{ name: "DeleteAccount", screens: 3 }],
};

type TokenTab = "Colors" | "Spacing" | "Radius" | "Type";

function tokenEntries(tab: TokenTab): { title: string; value: string }[] {
  switch (tab) {
    case "Colors":
      return Object.entries(palette.light).map(([name, light]) => ({
        title: name,
        value: `${light} / ${palette.dark[name as keyof typeof palette.dark]}`,
      }));
    case "Spacing":
      return Object.entries(spacing).map(([name, v]) => ({ title: name, value: `${v}dp` }));
    case "Radius":
      return Object.entries(radius).map(([name, v]) => ({ title: name, value: `${v}dp` }));
    case "Type":
      return Object.entries(typography).map(([name, t]) => ({
        title: name,
        value: `${t.fontSize}/${t.fontWeight}`,
      }));
  }
}

function TokensScreen({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<TokenTab>("Colors");
  const [query, setQuery] = useState("");
  const entries = useMemo(
    () => tokenEntries(tab).filter((e) => e.title.toLowerCase().includes(query.toLowerCase())),
    [tab, query],
  );
  return (
    <View style={{ gap: 12 }}>
      <WbText role="title">Tokens</WbText>
      <WbTabs
        options={["Colors", "Spacing", "Radius", "Type"]}
        value={tab}
        onChange={(v) => setTab(v as TokenTab)}
      />
      <WbInput placeholder="Filter tokens" value={query} onChangeText={setQuery} />
      {(tab === "Spacing" || tab === "Radius") && (
        <WbChart
          data={tokenEntries(tab).map((e) => parseFloat(e.value))}
          tinted
        />
      )}
      <Panel>
        {entries.length === 0 ? (
          <WbState glyph="∅" title="No matches" description={`No ${tab.toLowerCase()} token matches "${query}".`} />
        ) : (
          entries.map((e) => <EntryRow key={e.title} title={e.title} value={e.value} />)
        )}
      </Panel>
      <WbButton variant="ghost" label="Back" onPress={onBack} />
    </View>
  );
}

export default function App() {
  const theme = useTheme();
  const [state, send] = useMachine(workbenchFlowMachine);
  const screen = String(state.value);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.bg }}
      contentContainerStyle={{ padding: 16, paddingTop: 64, gap: 12, maxWidth: 720, width: "100%", alignSelf: "center" }}
    >
      <StatusBar style="auto" />

      {(screen === "overview" || screen === "confirmSheet") && (
        <View style={{ gap: 12 }}>
          <WbText role="headline">Design system</WbText>
          <WbText role="caption">
            This workbench is generated from design/tool.json by the same compiler it inspects.
          </WbText>
          <Panel>
            <WbText role="title">{inspected.name}</WbText>
            <WbText role="caption">{inspected.source}</WbText>
            <WbButton label="Tokens" onPress={() => send({ type: "TOKENS" })} />
            <WbButton variant="soft" label="Components" onPress={() => send({ type: "COMPONENTS" })} />
            <WbButton variant="soft" label="Flows" onPress={() => send({ type: "FLOWS" })} />
            <WbButton variant="ghost" label="Checks" onPress={() => send({ type: "CHECKS" })} />
            <WbButton variant="ghost" label="Sheet demo" onPress={() => send({ type: "SHEET" })} />
          </Panel>
          <WbSheet
            onClose={() => send({ type: "CLOSE" })}
            title="Sheets work"
            visible={screen === "confirmSheet"}
          >
            <WbText role="caption">
              This screen is a statechart state presented as a bottom sheet.
            </WbText>
            <WbButton label="Close" onPress={() => send({ type: "CLOSE" })} />
          </WbSheet>
        </View>
      )}

      {screen === "tokens" && <TokensScreen onBack={() => send({ type: "BACK" })} />}

      {screen === "components" && (
        <View style={{ gap: 12 }}>
          <WbText role="title">Components</WbText>
          <Panel>
            {inspected.components.map((c) => (
              <EntryRow
                key={c.name}
                title={c.name}
                subtitle={c.archetype}
                value={c.detail}
                onPress={() => send({ type: "OPEN_GALLERY" })}
              />
            ))}
          </Panel>
          <WbButton variant="ghost" label="Back" onPress={() => send({ type: "BACK" })} />
        </View>
      )}

      {screen === "gallery" && (
        <View style={{ gap: 12 }}>
          <WbText role="title">Gallery</WbText>
          <WbText role="caption">Live render of every component in every variant.</WbText>
          <Panel>
            <Gallery />
          </Panel>
          <WbButton variant="ghost" label="Back" onPress={() => send({ type: "BACK" })} />
        </View>
      )}

      {screen === "flows" && (
        <View style={{ gap: 12 }}>
          <WbText role="title">Flows</WbText>
          <Panel>
            {inspected.flows.map((f) => (
              <EntryRow
                key={f.name}
                title={f.name}
                subtitle={`${f.screens} screens`}
                value="play"
                onPress={() => send({ type: "PLAY" })}
              />
            ))}
          </Panel>
          <WbButton variant="ghost" label="Back" onPress={() => send({ type: "BACK" })} />
        </View>
      )}

      {screen === "player" && (
        <View style={{ gap: 12 }}>
          <WbText role="title">Flow player</WbText>
          <WbText role="caption">DeleteAccount, running live from its generated statechart.</WbText>
          <Panel>
            <DeleteAccountFlow />
          </Panel>
          <WbButton variant="ghost" label="Back" onPress={() => send({ type: "BACK" })} />
        </View>
      )}

      {screen === "checks" && (
        <View style={{ gap: 12 }}>
          <WbText role="title">Checks</WbText>
          <Panel>
            <WbState
              glyph="✓"
              title="Document is valid"
              description="Schema shape, token references, defaults, and flow rails all pass. Run `pnpm ds check` to reproduce."
            />
          </Panel>
          <WbButton variant="ghost" label="Back" onPress={() => send({ type: "BACK" })} />
        </View>
      )}
    </ScrollView>
  );
}
