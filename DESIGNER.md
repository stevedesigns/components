# Try it as a designer

You design by telling an LLM what you want. The LLM edits one JSON file, the
tools keep it honest, and your changes show up in a real app on your phone,
a simulator, or the browser.

## One-time setup

1. Install [Node 24+](https://nodejs.org) and pnpm (`corepack enable`).
2. Install the **Expo Go** app on your iPhone or Android phone (App Store /
   Play Store).
3. In this repo:

   ```sh
   pnpm install
   ```

## The loop

1. **Ask for a change.** Open your LLM (Claude Code, jcode, Cursor...) in this
   repo and describe what you want in design language:

   > "Make the primary button pill-shaped and a deeper indigo."
   > "Add a `warning` button variant using an amber color."
   > "Add a `subtitle` text role between title and heading."

   The LLM edits `design/system.json` (the only file that matters), runs
   `pnpm ds check` until it is valid, and `pnpm ds build` to regenerate the
   package. You can also edit the JSON by hand; `pnpm ds check` will tell you
   exactly what is wrong and which tokens exist.

2. **Preview.**

   ```sh
   pnpm preview          # component gallery (every component + variant)
   pnpm preview:demo     # realistic settings-screen demo app
   ```

   - **Phone**: scan the QR code with Expo Go.
   - **Browser**: press `w`.
   - **Simulator** (if you have Xcode/Android Studio): press `i` or `a`.

   The gallery screen is generated from your design system, so new components
   and variants always appear without touching app code. After another
   `pnpm ds build`, press `r` in the preview terminal to reload.

3. **Keep it.** When you like what you see:

   ```sh
   git add -A && git commit -m "deepen primary button color"
   ```

   Git history is the revision log; revert a commit to roll a design back.

## What you can change today

- **Colors**: semantic tokens with light and dark values (`#RRGGBB`).
- **Spacing / radius**: numeric scales in dp.
- **Typography**: size, weight, line height, letter spacing, font family.
- **Buttons**: variants (filled / outlined / text) mapping tokens to
  background, text, border, radius, and padding.
- **Text**: roles mapping typography + color tokens.
- **Surfaces**: card/section containers with background, radius, padding,
  gap, and border.
- **Wireframes**: clickable screen flows ("tapping Delete opens a confirm
  screen") described as screens + button events. They render with your real
  components and are playable from the gallery's Wireframes section.

  > "Add an onboarding flow: welcome screen, a name step, and a done screen."
  > "In the delete flow, make Cancel also appear on the confirm screen."

Anything outside those rails (new archetypes like text fields or bottom
sheets) needs a design-system engineer to extend the compiler first - by
design. Ask for it rather than working around it.

## How apps consume your work

Engineers add the generated package (`design/dist`) as a dependency and the
single peer dep `@expo/ui`. Components are semantic: engineers pass data and
callbacks (`<Button variant="destructive" label="Delete" onPress={...} />`)
and never restyle them. See `examples/demo` for a complete app and the
generated `design/dist/README.md` for the component API.
