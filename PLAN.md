# Plan

## Product Thesis

A designer, working with an LLM, produces a design-system package that plugs
directly into a React Native (Expo) app. The LLM is the design tool; this repo
is the guardrail and the compiler.

The product is LLM-first:

- The design-system source of truth is one plain JSON document (`design/system.json`).
- Any coding agent can edit it with ordinary file edits. No bespoke patch
  protocol, no workbench UI, no backend.
- Validation (`ds check`) gives the LLM a tight, self-correcting feedback loop
  with readable error messages that name the known tokens.
- The compiler (`ds build`) emits a complete React Native package built on
  `@expo/ui`, so components render as real SwiftUI on iOS and Jetpack Compose
  on Android.
- Revisions are git commits. Preview is the consuming Expo app (Expo Go or a
  dev build).

The core loop:

```txt
designer intent
-> LLM edits design/system.json
-> ds check (validate, iterate until clean)
-> ds build (generate package)
-> Expo app imports the package
-> preview on device
-> git commit
```

## Why @expo/ui

`@expo/ui` (stable since SDK 56) exposes native SwiftUI / Jetpack Compose
primitives to React. Its universal tier (`import { ... } from "@expo/ui"`)
runs on iOS, Android, and web from one source and accepts a constrained
`UniversalStyle` plus `textStyle`, which maps cleanly onto design tokens.
Basing generated components on it means the design system inherits native
behavior (press states, accessibility, dynamic type) instead of re-implementing
it, and the constrained style surface keeps the LLM inside the rails.

## Core Principles

- No freeform styling. Everything is a token or an archetype-backed component.
- The source model is small, strict, and self-describing. Error messages teach
  the LLM the vocabulary (for example unknown-token errors list known tokens).
- Generated packages are semantic: product engineers pass data, state, and
  callbacks; designers own tokens, variants, and copy rules.
- Generated packages ship TypeScript source (`main: ./src/index.ts`). Metro
  compiles it directly, so apps consume them with zero build step.
- Each generated component hosts its own `@expo/ui` tree (`Host matchContents`),
  so it drops into any React Native layout.
- Light/dark theming is automatic via `useColorScheme`; no provider required.

## Architecture

```txt
design/system.json    Design-system source of truth (example/dogfood instance)
packages/schema       Zod model + starter document
packages/validator    Schema parse + cross-reference rules
packages/compiler     Valid source -> generated RN package files + Gallery screen
packages/cli          `ds init|check|build` - the tool surface for LLMs/CI
examples/gallery      Preview app rendering the generated Gallery (iOS/Android/web)
examples/demo         Realistic settings app consuming the package (iOS/Android/web)
```

## Source Model (v0)

- `metadata`: name, version, packageName, description.
- `colors`: semantic color tokens with `light`/`dark` hex values.
- `spacing`, `radius`: numeric scales (dp).
- `typography`: fontSize/fontWeight/lineHeight/letterSpacing/fontFamily.
- `components`: archetype-backed definitions:
  - `button`: variants mapping to `@expo/ui` Button kinds (filled/outlined/text)
    plus token refs (background, foreground, typography, radius, padding, border).
  - `text`: roles mapping to typography + color tokens.
  - `surface`: themed container variants (background, radius, padding, gap,
    border) rendered as a plain RN `View` so anything composes inside.
- `flows`: wireframes as XState statecharts. Each flow has an `initial` screen
  and `screens`; a screen is a stack of elements (text/button/surface, all
  referencing design-system components) plus an `on` map of
  `EVENT -> targetScreen`. Buttons declare the event they send. The validator
  enforces that every transition target exists, every transition has a button
  that can trigger it, and every button event has a transition.

## The Handoff Model

The handoff problem is solved by never producing a handoff document: design
compiles to the artifact engineering imports. Three contracts:

1. Visual: engineers consume semantic components with no style escape
   hatches. Designer edits land as package updates; pixels cannot drift.
2. Behavioral: each wireframe exports its XState machine. Production apps
   drive real screens with the designer's machine, so navigation logic is
   the reviewed statechart itself (see `examples/demo`).
3. Progressive refinement: each flow screen is also compiled as a reusable
   component with event-callback props (`<DeleteAccountConfirmScreen
   onCancel onConfirm />`). Engineering keeps machine + screens and replaces
   wireframe screens with real ones one at a time; copy and layout stay
   design-owned.

## Generated Package Shape

```txt
package.json          peerDeps: @expo/ui, react, react-native (+ xstate,
                      @xstate/react when flows exist)
README.md             usage docs for the consuming engineer (and their LLM)
src/tokens.ts         palette (light/dark), spacing, radius, typography
src/theme.ts          themes + useTheme() (scheme-aware, no provider)
src/Gallery.tsx       auto-generated preview of every component/variant/flow
src/index.ts          exports
src/components/*.tsx  one file per component
src/flows/*.tsx       one file per wireframe flow: XState machine (screens are
                      states, button presses send events) + one reusable
                      component per screen (event-callback props) + player
```

## Verification Baseline

```sh
pnpm check
pnpm test
pnpm build
pnpm ds check design/system.json
pnpm ds build design/system.json
```

## Near-Term Roadmap

1. (done) Example Expo app in `examples/gallery` consuming `design/dist` with a
   gallery screen of every component/variant. Verified end to end: `tsc`, Metro
   `expo export` bundle, iOS simulator (light+dark)
   and Android emulator (Expo Go, light+dark).
   Known cosmetic divergence: on Android, outlined button variants draw the
   Compose TextButton pill inside the token border box.
2. Typecheck generated output in CI: compile a built package against
   `@expo/ui` + `react-native` types so codegen regressions fail fast.
3. More archetypes, in order of leverage: `switchRow`/`settingsRow` (List +
   Switch), `textField` (TextInput), `confirmSheet` (BottomSheet), `screen`
   (ScrollView + safe area).
4. An agent skill / AGENTS.md distribution so any designer's LLM session knows
   the loop without this repo's context (ship `ds init --with-agents`).
5. Design review affordances: `ds diff` summarizing token/variant changes
   between git revisions in designer language.
6. Optional: screenshot loop via an emulator so the LLM can see what it made.

## Non-Goals (for now)

- No visual editor, no web workbench.
- No auth, no server, no database.
- No arbitrary style escape hatches in generated components.
