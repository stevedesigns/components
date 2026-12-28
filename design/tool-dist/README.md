# Workbench

The generator's own UI, defined in the generator's own format. The workbench app (examples/gallery) is built exclusively from this document's generated package: the tool is its own first customer.

Generated design-system package. Do not edit these files by hand: edit the
design-system source document and rebuild with `ds build`.

## Install

Add this package to your Expo app (workspace or file dependency) along with
the peer dependencies:

```sh
npx expo install @expo/ui
```

Metro compiles the TypeScript source directly; no build step is required.

## Theme

Colors follow the device light/dark scheme automatically.

```tsx
import { useTheme } from "@workbench/design-system";

const theme = useTheme();
theme.colors; theme.spacing; theme.radius; theme.typography;
```

## Components

### WbText

Workbench text roles.

Roles: headline, title, label, body, caption, mono, ok, bad (default: body)

```tsx
<WbText role="body">Hello</WbText>
```

### WbButton

Workbench actions.

Variants: primary, soft, ghost (default: primary)

```tsx
<WbButton label="Save" onPress={handleSave} variant="primary" />
```

### Panel

Workbench containers.

Variants: panel, raised, bar (default: panel)

```tsx
<Panel variant="panel">
  {children}
</Panel>
```

### EntryRow

A token, component, or flow entry: name left, value right.

Props: title, subtitle?, value?, delta?, deltaTone? (pos/neg/neutral), onPress?

```tsx
<EntryRow title="AAPL" subtitle="Apple Inc." value="$228.14" delta="+1.42%" deltaTone="pos" onPress={open} />
```

### WbInput

Search and doc-path entry.

Props: label?, value?, onChangeText?, placeholder?, helper?, error?, keyboardType?, secureTextEntry?

```tsx
<WbInput label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" error={emailError} />
```

### WbTabs

Workbench section switcher.

Props: options, value, onChange?

```tsx
<WbTabs options={["Buy", "Sell"]} value={side} onChange={setSide} />
```

### WbState

Empty / success / failure blocks for check results.

Props: glyph?, title, description?, children?

```tsx
<WbState glyph="!" title="Nothing here yet" description="When something happens it shows up here." />
```

### WbSheet

Workbench bottom sheet for confirms and pickers.

Props: visible, onClose?, title?, children?

```tsx
<WbSheet visible={reviewOpen} onClose={() => setReviewOpen(false)} title="Review">
  {children}
</WbSheet>
```

### WbChart

Sparkline for token/metric previews.

Props: data (number[]), tinted?

```tsx
<WbChart data={market.history} tinted />
```

### DocEditor

Hand-rolled JSON source editor pane for the workbench; the tool app injects a real editor, previews show the placeholder.

Hand-rolled. Props: source (string), readOnly (boolean), onChange (eventString). Inject the implementation via CustomComponentsProvider; a labeled placeholder renders until then.

```tsx
// App root:
<CustomComponentsProvider components={{ DocEditor: MyDocEditor }}>
  <DocEditor source={...} readOnly={...}/>
</CustomComponentsProvider>
```

## Wireframe flows

Each flow is an XState statechart (states are screens, button presses send
events), one reusable component per screen with event-callback props, and a
playable wireframe player. Requires the `xstate` and `@xstate/react` peers.

The handoff contract: design owns each screen's layout, copy, and the
statechart; engineering imports the machine and the screen components and
wires the event callbacks to real logic. Navigation cannot drift from what
design reviewed because it is the same machine.

Loading and processing interstitials: a screen with
`after: { delayMs, target }` auto-advances with no user input (an XState
delayed transition). It composes with `on`, so a loading screen can still
carry a Cancel button. In production, replace the delay by invoking the real
async work and sending the outcome event.

Sheets: a screen with `presentation: "sheet"` (plus `sheetComponent`
naming a sheet-archetype component) renders in the player as a bottom sheet
over a dimmed scrim. Dismissal reuses the screen's own CLOSE/BACK/CANCEL
transition when one exists.

### Workbench

The tool's own navigation, as a statechart: browse tokens, components, and flows of the loaded design system, and read check results.

Screens (initial: `overview`):

- `overview` (`<WorkbenchOverviewScreen />`): TOKENS -> tokens, COMPONENTS -> components, FLOWS -> flows, CHECKS -> checks, SHEET -> confirmSheet
- `tokens` (`<WorkbenchTokensScreen />`): BACK -> overview
- `components` (`<WorkbenchComponentsScreen />`): BACK -> overview, OPEN_GALLERY -> gallery
- `gallery` (`<WorkbenchGalleryScreen />`): BACK -> components
- `flows` (`<WorkbenchFlowsScreen />`): BACK -> overview, PLAY -> player
- `player` (`<WorkbenchPlayerScreen />`): BACK -> flows
- `checks` (`<WorkbenchChecksScreen />`): BACK -> overview
- `confirmSheet` (`<WorkbenchConfirmSheetScreen />`): CLOSE -> overview

```tsx
import { WorkbenchFlow } from "@workbench/design-system";

<WorkbenchFlow /> // playable wireframe
```

Going to production: keep the machine and the screen components,
replace the player with your own wiring.

```tsx
import { useMachine } from "@xstate/react";
import { workbenchFlowMachine, WorkbenchOverviewScreen } from "@workbench/design-system";

const [state, send] = useMachine(workbenchFlowMachine);
// render the design-owned screen, wire events to real logic:
{state.matches("overview") ? (
  <WorkbenchOverviewScreen onTokens={() => { /* real effect */ send({ type: "TOKENS" }); }} onComponents={() => { /* real effect */ send({ type: "COMPONENTS" }); }} onFlows={() => { /* real effect */ send({ type: "FLOWS" }); }} onChecks={() => { /* real effect */ send({ type: "CHECKS" }); }} onSheet={() => { /* real effect */ send({ type: "SHEET" }); }} />
) : null}
```
