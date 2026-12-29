---
name: find-missing-states
description: Find and fix what a design still needs, such as a state for when saving, removing or loading fails. Use after adding or changing a screen, action or state, before a release, or when asked what is missing, unfinished or wrong in a design.
---

# Find missing states

Run `pnpm ds doctor <source>`, or the MCP tool `doctor_design`. With no source, both check every design in `design/`. The one in `design.config.json` is often not the only one.

`pnpm doctor`, `pnpm design:doctor` and the MCP tool `run_doctor` are different: they check the computer, not the design.

1. **Run it.** Each problem has a path and a fix.
2. **Add moves first if it says there are none.** Doctor needs to know where each action leads before it can find a missing failure. Set `on` and `after` for every screen from what the design already says: its states, copy, comments and any working prototype. Do not invent a state just to fill in a move. Leave the failure out when it has no design, so doctor can report it. An action can have several outcomes: saving a name can succeed, fail, or find the name taken.
3. **Run it again.** The missing failure states only show up now. Do not stop after step 2.
4. **Sort each one.** A state nothing leads to needs a move from whatever causes it.
   - It loads, saves, removes, restores or sends anything: it can fail. It needs a state, a scenario and a second outcome on its move. This includes remove and undo, even when the screen changes straight away.
   - It only moves around or changes something on screen, such as going back, opening a form, cancelling, a stepper or a notice that hides itself: add it to the screen's `cantFail`.
   - Opening a screen that loads its own data goes in `cantFail` when that screen has a loading state with a failure.
   Never use `cantFail` just to clear the list. If you are not sure, ask the designer.
5. **Design the failures.** Follow how the design already shows failures, with its own components and wording. Then check each one:
   - "Try again" fires the action that failed, never a different one. If that action needs a value the button does not have, such as which row, leave the button out. The person can use the row again.
   - The example data shows what is true after failing: an item that could not be removed is still in the list, and one that could not be restored is not.
   If the designer only asked what is missing, tell them and stop here instead.
6. **Repeat until it says "nothing to fix".** Then build and look at the new states in the preview.

Tell the designer, in plain words, which states were missing, what you added, and everything you put in `cantFail`.

## Show it in the preview

The preview has a Flow page and a banner for missing states. If they do not appear, the preview's `App.tsx` is not passing `flow`:

```tsx
import { flow, renderScreen, scenarios } from "./generated/src/preview";
<PreviewApp flow={flow} ... />
```
