import { starterDesignSystem } from "@components/schema";
import { describe, expect, it } from "vitest";

import { generateDesignSystemPackage } from "./index";

function fileMap(input: unknown) {
  return new Map(
    generateDesignSystemPackage(input).map((file) => [file.path, file.contents]),
  );
}

describe("generateDesignSystemPackage", () => {
  const files = fileMap(starterDesignSystem());

  it("emits the expected file set for the starter system", () => {
    expect([...files.keys()].sort()).toEqual([
      "README.md",
      "package.json",
      "src/Gallery.tsx",
      "src/components/AppText.tsx",
      "src/components/Button.tsx",
      "src/components/Card.tsx",
      "src/flows/DeleteAccount.tsx",
      "src/index.ts",
      "src/theme.ts",
      "src/tokens.ts",
    ]);
  });

  it("generates a Gallery that covers every component and variant", () => {
    const gallery = files.get("src/Gallery.tsx") ?? "";

    expect(gallery).toContain("export function Gallery()");
    for (const variant of ["primary", "secondary", "destructive", "ghost"]) {
      expect(gallery).toContain(`variant="${variant}"`);
    }
    for (const role of ["title", "heading", "body", "caption"]) {
      expect(gallery).toContain(`role="${role}"`);
    }
    expect(gallery).toContain('variant="raised"');
    expect(gallery).toContain('variant="outlined"');
    expect(gallery).toContain("Starter Design System v0.1.0");
  });

  it("emits a Metro-consumable manifest with @expo/ui as a peer", () => {
    const manifest = JSON.parse(files.get("package.json") ?? "{}");

    expect(manifest.name).toBe("@starter/design-system");
    expect(manifest.main).toBe("./src/index.ts");
    expect(manifest.peerDependencies["@expo/ui"]).toBeDefined();
    expect(manifest.peerDependencies["react-native"]).toBeDefined();
  });

  it("adds xstate peers only when flows exist", () => {
    const manifest = JSON.parse(files.get("package.json") ?? "{}");
    expect(manifest.peerDependencies.xstate).toBeDefined();
    expect(manifest.peerDependencies["@xstate/react"]).toBeDefined();

    const flowless = structuredClone(starterDesignSystem());
    flowless.flows = [];
    const manifestWithoutFlows = JSON.parse(
      fileMap(flowless).get("package.json") ?? "{}",
    );
    expect(manifestWithoutFlows.peerDependencies.xstate).toBeUndefined();
  });

  it("resolves color tokens into light and dark palettes", () => {
    const tokens = files.get("src/tokens.ts") ?? "";

    expect(tokens).toContain('"accent": "#4F46E5"');
    expect(tokens).toContain('"accent": "#818CF8"');
    // dark falls back to light when omitted
    expect(tokens.match(/"onAccent"/g)?.length).toBe(2);
  });

  it("generates a scheme-aware theme hook", () => {
    const theme = files.get("src/theme.ts") ?? "";

    expect(theme).toContain('useColorScheme() === "dark"');
    expect(theme).toContain("export function useTheme(): Theme");
  });

  it("generates a button that wraps the @expo/ui Button in a Host", () => {
    const button = files.get("src/components/Button.tsx") ?? "";

    expect(button).toContain(
      'import { Button as UIButton, Host, Text as UIText } from "@expo/ui";',
    );
    expect(button).toContain(
      'export type ButtonVariant = "primary" | "secondary" | "destructive" | "ghost";',
    );
    expect(button).toContain("backgroundColor: theme.colors.accent");
    expect(button).toContain("...theme.typography.label");
    expect(button).toContain('variant = "primary"');
    expect(button).toContain("<Host matchContents>");
  });

  it("owns the container for styled variants to avoid doubled native pills", () => {
    const button = files.get("src/components/Button.tsx") ?? "";

    // primary/destructive define background tokens, secondary a border:
    // all must render with the plain "text" kind so only the token container draws
    expect(button.match(/kind: "text",/g)?.length).toBe(4);
    expect(button).not.toContain('kind: "filled",');
    expect(button).toContain("opacity: 0.5");
  });

  it("generates a text component with roles", () => {
    const text = files.get("src/components/AppText.tsx") ?? "";

    expect(text).toContain(
      'export type AppTextRole = "title" | "heading" | "body" | "caption";',
    );
    expect(text).toContain("...theme.typography.title");
    expect(text).toContain("color: theme.colors.textSecondary");
  });

  it("generates a surface as a plain React Native view", () => {
    const card = files.get("src/components/Card.tsx") ?? "";

    expect(card).toContain('import { View } from "react-native";');
    expect(card).toContain("backgroundColor: theme.colors.surfaceRaised");
    expect(card).toContain("gap: theme.spacing.sm");
  });

  it("generates list rows and wires row presses to flow events", () => {
    const ds = structuredClone(starterDesignSystem());
    ds.components.push({
      archetype: "listRow",
      name: "InfoRow",
      style: {
        titleTypography: "label",
        titleColor: "textPrimary",
        subtitleTypography: "caption",
        subtitleColor: "textSecondary",
        valueTypography: "label",
        valueColor: "textPrimary",
        deltaTypography: "caption",
        posColor: "accent",
        negColor: "danger",
        paddingVertical: "sm",
        gap: "md",
        separatorColor: "border",
      },
    });
    const screen = ds.flows[0]?.screens["deleted"];
    if (screen === undefined) throw new Error("missing deleted screen");
    screen.elements.push({
      kind: "row",
      component: "InfoRow",
      title: "AAPL",
      subtitle: "Apple Inc.",
      value: "$228.14",
      delta: "+1.42%",
      deltaTone: "pos",
      event: "RESTART",
    });

    const rowFiles = fileMap(ds);
    const row = rowFiles.get("src/components/InfoRow.tsx") ?? "";
    expect(row).toContain('flexDirection: "row"');
    expect(row).toContain("borderBottomColor: theme.colors.border");
    expect(row).toContain('deltaTone?: "pos" | "neg" | "neutral";');
    expect(row).toContain("<Pressable onPress={onPress}>");

    const flow = rowFiles.get("src/flows/DeleteAccount.tsx") ?? "";
    expect(flow).toContain("<InfoRow");
    expect(flow).toContain("onPress={onRestart}");
    expect(flow).toContain('deltaTone="pos"');

    const index = rowFiles.get("src/index.ts") ?? "";
    expect(index).toContain('export { InfoRow } from "./components/InfoRow";');
    expect(index).toContain(
      'export type { InfoRowProps } from "./components/InfoRow";',
    );

    const gallery = rowFiles.get("src/Gallery.tsx") ?? "";
    expect(gallery).toContain("<InfoRow");
  });

  it("generates fields and renders them in flow screens", () => {
    const ds = structuredClone(starterDesignSystem());
    ds.components.push({
      archetype: "field",
      name: "AmountField",
      style: {
        labelTypography: "caption",
        labelColor: "textSecondary",
        valueTypography: "title",
        valueColor: "textPrimary",
        placeholderColor: "textSecondary",
        hintTypography: "caption",
        hintColor: "textSecondary",
        background: "surfaceRaised",
        radius: "md",
        padding: "md",
        gap: "xs",
      },
    });
    const screen = ds.flows[0]?.screens["settings"];
    if (screen === undefined) throw new Error("missing settings screen");
    screen.elements.push({
      kind: "field",
      component: "AmountField",
      label: "Amount",
      placeholder: "$0.00",
      hint: "Available $1,250.00",
    });

    const fieldFiles = fileMap(ds);
    const field = fieldFiles.get("src/components/AmountField.tsx") ?? "";
    expect(field).toContain("backgroundColor: theme.colors.surfaceRaised");
    expect(field).toContain("placeholder?: string;");
    expect(field).toContain("resolved.placeholder");

    const flow = fieldFiles.get("src/flows/DeleteAccount.tsx") ?? "";
    expect(flow).toContain("<AmountField");
    expect(flow).toContain('placeholder="$0.00"');

    const index = fieldFiles.get("src/index.ts") ?? "";
    expect(index).toContain(
      'export type { AmountFieldProps } from "./components/AmountField";',
    );
  });

  it("exports every component from the index", () => {
    const index = files.get("src/index.ts") ?? "";

    expect(index).toContain('export { Button } from "./components/Button";');
    expect(index).toContain('export { AppText } from "./components/AppText";');
    expect(index).toContain('export { Card } from "./components/Card";');
    expect(index).toContain('export { themes, useTheme } from "./theme";');
  });

  it("compiles flows into XState machines with screens as states", () => {
    const flow = files.get("src/flows/DeleteAccount.tsx") ?? "";

    expect(flow).toContain('import { createMachine } from "xstate";');
    expect(flow).toContain('import { useMachine } from "@xstate/react";');
    expect(flow).toContain("export const deleteAccountFlowMachine = createMachine({");
    expect(flow).toContain('initial: "settings"');
    expect(flow).toContain('"DELETE": "confirm"');
    expect(flow).toContain('"CANCEL": "settings"');
    expect(flow).toContain('"CONFIRM": "deleted"');
  });

  it("renders flow screens with design-system components and sends events", () => {
    const flow = files.get("src/flows/DeleteAccount.tsx") ?? "";

    expect(flow).toContain("export function DeleteAccountFlow()");
    expect(flow).toContain('state.matches("settings")');
    expect(flow).toContain('state.matches("confirm")');
    expect(flow).toContain('state.matches("deleted")');
    expect(flow).toContain('<AppText role="title">Delete account?</AppText>');
    expect(flow).toContain('<Card variant="outlined">');
    expect(flow).toContain('label="Delete forever"');
  });

  it("emits reusable screen components with event-callback props", () => {
    const flow = files.get("src/flows/DeleteAccount.tsx") ?? "";

    // One component per screen, props typed from the buttons' events.
    expect(flow).toContain("export type DeleteAccountSettingsScreenProps = {");
    expect(flow).toContain("onDelete: () => void;");
    expect(flow).toContain(
      "export function DeleteAccountSettingsScreen({ onDelete }: DeleteAccountSettingsScreenProps)",
    );
    expect(flow).toContain("onCancel, onConfirm");
    expect(flow).toContain("onPress={onDelete}");

    // The player wires the screens to the machine.
    expect(flow).toContain(
      '<DeleteAccountSettingsScreen onDelete={() => send({ type: "DELETE" })} />',
    );
  });

  it("exposes flows from the index and the Gallery", () => {
    const index = files.get("src/index.ts") ?? "";
    const gallery = files.get("src/Gallery.tsx") ?? "";

    expect(index).toContain(
      'export { deleteAccountFlowMachine, DeleteAccountFlow, deleteAccountFlowMatches, DeleteAccountSettingsScreen, DeleteAccountConfirmScreen, DeleteAccountDeletedScreen } from "./flows/DeleteAccount";',
    );
    expect(index).toContain(
      'export type { DeleteAccountFlowState',
    );
    expect(index).toContain("DeleteAccountSettingsScreenProps");
    expect(gallery).toContain(
      'import { DeleteAccountFlow } from "./flows/DeleteAccount";',
    );
    expect(gallery).toContain("Wireframes");
    expect(gallery).toContain('setActiveFlow("DeleteAccount")');
    expect(gallery).toContain("<DeleteAccountFlow />");
  });

  it("generates banner components and renders them in flow screens", () => {
    const ds = structuredClone(starterDesignSystem());
    ds.components.push({
      archetype: "banner",
      name: "NoticeBanner",
      style: {
        titleTypography: "label",
        titleColor: "textPrimary",
        bodyTypography: "caption",
        bodyColor: "textSecondary",
        background: "surfaceRaised",
        borderColor: "border",
        radius: "md",
        padding: "md",
        gap: "sm",
        glyphColor: "accent",
        tones: {
          warning: { background: "surfaceRaised", titleColor: "textPrimary" },
        },
      },
    });
    const screen = ds.flows[0]?.screens["settings"];
    if (screen === undefined) throw new Error("missing settings screen");
    screen.elements.push({
      kind: "banner",
      component: "NoticeBanner",
      tone: "warning",
      glyph: "!",
      title: "Pending deposit",
      body: "Your deposit is being processed.",
    });

    const bannerFiles = fileMap(ds);
    const banner = bannerFiles.get("src/components/NoticeBanner.tsx") ?? "";

    // Type exports
    expect(banner).toContain('export type NoticeBannerTone = "warning";');
    expect(banner).toContain("export type NoticeBannerProps");
    expect(banner).toContain("tone?: NoticeBannerTone");
    expect(banner).toContain("glyph?: string");
    expect(banner).toContain("body?: string");

    // Base style tokens
    expect(banner).toContain("backgroundColor: theme.colors.surfaceRaised");
    expect(banner).toContain("borderColor: theme.colors.border");
    expect(banner).toContain("borderRadius: theme.radius.md");
    expect(banner).toContain("...theme.typography.label");
    expect(banner).toContain("color: theme.colors.textPrimary");

    // Tone override switch
    expect(banner).toContain('case "warning":');
    expect(banner).toContain("resolveOverride");

    // Layout
    expect(banner).toContain('flexDirection: "row"');
    expect(banner).toContain("<View style={styles.copy}");

    // Flow rendering
    const flow = bannerFiles.get("src/flows/DeleteAccount.tsx") ?? "";
    expect(flow).toContain("<NoticeBanner");
    expect(flow).toContain('tone="warning"');
    expect(flow).toContain('title="Pending deposit"');

    // Index export
    const index = bannerFiles.get("src/index.ts") ?? "";
    expect(index).toContain('export { NoticeBanner } from "./components/NoticeBanner";');
    expect(index).toContain('export type { NoticeBannerProps } from "./components/NoticeBanner";');

    // Gallery coverage
    const gallery = bannerFiles.get("src/Gallery.tsx") ?? "";
    expect(gallery).toContain("<NoticeBanner");
    expect(gallery).toContain('tone="warning"');
  });

  it("rejects invalid design systems with readable messages", () => {
    const broken = structuredClone(starterDesignSystem()) as {
      components: { variants?: Record<string, { background?: string }> }[];
    };
    const button = broken.components[0];
    if (button?.variants?.primary === undefined) {
      throw new Error("Starter shape changed.");
    }
    button.variants.primary.background = "doesNotExist";

    expect(() => generateDesignSystemPackage(broken)).toThrow(
      /Unknown colors token 'doesNotExist'/,
    );
  });

  // ---------------------------------------------------------------------------
  // Stateful flows: task screens, bound inputs, error slots, telemetry
  // ---------------------------------------------------------------------------

  /**
   * A minimal design system with a stateful flow: an email-entry screen
   * with a bound input, a verifying task screen, a success screen, and an
   * error screen with an errors map.
   */
  function statefulFlowSystem() {
    const ds = structuredClone(starterDesignSystem());
    // Add an input component.
    ds.components.push({
      archetype: "input",
      name: "EmailInput",
      style: { valueTypography: "body" },
    });
    // Add a banner component so screen error maps render real banners.
    ds.components.push({
      archetype: "banner",
      name: "AlertBanner",
      style: {
        titleTypography: "body",
        titleColor: "textPrimary",
        background: "surface",
        padding: "md",
        gap: "sm",
      },
    });
    // Add a stateful flow.
    (ds.flows as unknown[]).push({
      name: "Login",
      description: "Email login flow",
      initial: "enterEmail",
      context: { email: { initial: "" } },
      screens: {
        enterEmail: {
          elements: [
            {
              kind: "input",
              component: "EmailInput",
              label: "Email",
              placeholder: "you@example.com",
              bind: "email",
              pattern: "a-zA-Z0-9@._-",
              maxLength: 100,
              submitEvent: "SUBMIT",
            },
          ],
          on: { SUBMIT: "verifying" },
        },
        verifying: {
          elements: [],
          task: {
            service: "sendCode",
            onDone: "success",
            onError: { invalid: "enterEmailError", default: "enterEmail" },
          },
          on: {},
        },
        enterEmailError: {
          elements: [
            { kind: "text", component: "AppText", text: "Check your email" },
          ],
          errors: { invalid: { title: "Invalid email", body: "Try again" }, default: { title: "Something went wrong" } },
          on: {},
        },
        success: {
          elements: [
            { kind: "text", component: "AppText", text: "You're in!" },
          ],
          on: {},
        },
      },
    });
    return ds;
  }

  it("generates a stateful flow module with actors, context, and UPDATE events", () => {
    const ds = statefulFlowSystem();
    const sf = fileMap(ds);
    const machine = sf.get("src/flows/Login.machine.ts") ?? "";
    // The machine half is React-free; the .tsx re-exports it.
    expect(machine).not.toMatch(/from "react/);
    expect(sf.get("src/flows/Login.tsx")).toContain('export * from "./Login.machine"');
    const flow = machine + (sf.get("src/flows/Login.tsx") ?? "");

    // Context type
    expect(flow).toContain("export type LoginFlowContext");
    expect(flow).toContain("email: string;");
    expect(flow).toContain("error: string | null;");
    expect(flow).toContain("attempts: Record<string, number>;");

    // Service contract
    expect(flow).toContain("export type LoginFlowServices");
    expect(flow).toContain("sendCode");

    // Typed error-code seam: union generated from declared onError routes,
    // raise callback typed to it. Raising an undeclared code fails tsc.
    expect(flow).toContain("export type LoginSendCodeErrorCode");
    expect(flow).toMatch(/LoginSendCodeErrorCode = ("[a-zA-Z]+" \| )*"default";/);
    expect(flow).toContain("raise: (code: LoginSendCodeErrorCode, message?: string) => never");

    // Actor setup
    expect(flow).toContain("fromPromise");
    expect(flow).toContain("setup(");

    // Invoke block
    expect(flow).toContain('invoke:');
    expect(flow).toContain('src: "sendCode"');
    expect(flow).toContain('onDone: { target: "success", actions: assign({ error: null }) }');

    // Dead-route check: factory requires a raises declaration covering every routed code.
    expect(flow).toContain("export type LoginFlowRaises");
    expect(flow).toContain("raises: R & loginDeadRouteCheck<R>");
    expect(flow).toContain("deadRoutes:");
    expect(flow).toContain('"invalid"');
    expect(flow).toContain('"default"');

    // UPDATE event
    expect(flow).toContain("UPDATE_EMAIL");
    expect(flow).toContain("enqueueActions");
    expect(flow).toContain("a-zA-Z0-9@._-"); // pattern
    expect(flow).toContain("100"); // maxLength
    expect(flow).toContain('enqueue.raise({ type: "SUBMIT" })');

    // Attempts increment
    expect(flow).toContain("attempts");

    // Telemetry
    expect(flow).toContain("loginFlowInspect");
    expect(flow).toContain("@xstate.transition");

    // Backward-compat machine
    expect(flow).toContain("loginFlowMachine");
    expect(flow).toContain("createLoginFlowMachine");
  });

  it("renders error banners on screens with errors map", () => {
    const ds = statefulFlowSystem();
    const sf = fileMap(ds);
    const flow = sf.get("src/flows/Login.tsx") ?? "";

    // Screen with errors emits error prop
    expect(flow).toContain("error?: string | null");
    // The designed banner map + render via the system's banner component
    expect(flow).toContain("ScreenErrors");
    expect(flow).toContain("invalid");
    expect(flow).toContain("Invalid email");
    expect(flow).toContain("<AlertBanner");
  });

  it("exports stateful flow symbols from the index", () => {
    const ds = statefulFlowSystem();
    const sf = fileMap(ds);
    const index = sf.get("src/index.ts") ?? "";

    expect(index).toContain("createLoginFlowMachine");
    expect(index).toContain("loginFlowInspect");
    expect(index).toContain("LoginFlowServices");
    expect(index).toContain("LoginFlowContext");
    expect(index).toContain("LoginTelemetryEvent");
  });

  it("renders bound input with value/onChangeText wired to context", () => {
    const ds = statefulFlowSystem();
    const sf = fileMap(ds);
    const flow = sf.get("src/flows/Login.tsx") ?? "";

    // Screen component should have email value + callback props
    expect(flow).toContain("email?: string");
    expect(flow).toContain("onUpdateEmail");
    // Rendered input wires value and onChangeText
    expect(flow).toContain("value={email");
    expect(flow).toContain("onChangeText={onUpdateEmail}");
  });
});

// ---------------------------------------------------------------------------
// Validator tests for new rails
// ---------------------------------------------------------------------------

import { validateDesignSystem } from "@components/validator";

describe("validateDesignSystem — task / bind rails", () => {
  const base = structuredClone(starterDesignSystem());
  // Add minimal input component for binding tests.
  (base.components as unknown[]).push({
    archetype: "input",
    name: "EmailInput",
    style: { valueTypography: "body" },
  });

  function flowWith(screens: Record<string, unknown>, context?: unknown) {
    const ds = structuredClone(base) as { flows: unknown[] };
    ds.flows.push({
      name: "Test",
      initial: Object.keys(screens)[0]!,
      screens,
      ...(context !== undefined ? { context } : {}),
    });
    return ds;
  }

  it("interpolates {slot} copy from context, and rejects unknown slots", () => {
    const screens = {
      review: {
        elements: [
          { kind: "text", component: "AppText", text: "Buying {amount} every {frequency}" },
          { kind: "button", component: "Button", label: "OK", event: "OK" },
        ],
        on: { OK: "review" },
      },
    };
    const ok = flowWith(screens, { amount: { initial: "" }, frequency: { initial: "weekly" } });
    const result = validateDesignSystem(ok);
    if (!result.ok) throw new Error(result.issues.map((i) => `${i.path}: ${i.message}`).join("\n"));
    const flow = fileMap(ok).get("src/flows/Test.tsx") ?? "";
    expect(flow).toContain('{`Buying ${amount ?? ""} every ${frequency ?? ""}`}');
    expect(flow).toContain("amount?: string;");
    expect(flow).toContain("amount={ctx.amount}");

    const bad = flowWith(screens, { amount: { initial: "" } });
    const badResult = validateDesignSystem(bad);
    expect(badResult.ok).toBe(false);
    if (badResult.ok) return;
    expect(badResult.issues.some((i) => i.message.includes("{frequency}"))).toBe(true);
  });

  it("range-validates a bound input on its validateOn event, with reachable tooLow/tooHigh banners", () => {
    const amountScreen = (input: Record<string, unknown>) => ({
      amount: {
        elements: [
          { kind: "input", component: "EmailInput", bind: "amount", ...input },
          { kind: "button", component: "Button", label: "Continue", event: "CONTINUE" },
        ],
        errors: {
          tooLow: { title: "Minimum is 10" },
          tooHigh: { title: "Maximum is 10,000" },
        },
        on: { CONTINUE: "done" },
      },
      done: { elements: [{ kind: "text", component: "AppText", text: "OK" }], on: {} },
    });
    const ok = flowWith(amountScreen({ min: 10, max: 10000, validateOn: "CONTINUE" }), { amount: { initial: "" } });
    const result = validateDesignSystem(ok);
    if (!result.ok) throw new Error(result.issues.map((i) => `${i.path}: ${i.message}`).join("\n"));
    const machine = fileMap(ok).get("src/flows/Test.machine.ts") ?? "";
    expect(machine).toContain('!(Number(context.amount) >= 10), actions: assign({ error: "tooLow" })');
    expect(machine).toContain('Number(context.amount) > 10000, actions: assign({ error: "tooHigh" })');
    expect(machine).toContain('{ target: "done", actions: assign({ error: null }) }');

    const noTrigger = validateDesignSystem(flowWith(amountScreen({ min: 10 }), { amount: { initial: "" } }));
    expect(noTrigger.ok).toBe(false);
    if (noTrigger.ok) return;
    expect(noTrigger.issues.some((i) => i.message.includes("validateOn"))).toBe(true);
  });

  it("accepts a valid task screen with onDone/onError targets", () => {
    const ds = flowWith({
      processing: {
        elements: [],
        task: { service: "doWork", onDone: "done", onError: { default: "processing" } },
        on: {},
      },
      done: { elements: [{ kind: "text", component: "AppText", text: "Done" }], on: {} },
    });
    const result = validateDesignSystem(ds);
    if (!result.ok) {
      throw new Error(result.issues.map((i) => `${i.path}: ${i.message}`).join("\n"));
    }
  });

  it("rejects a task with a bad onError target", () => {
    const ds = flowWith({
      processing: {
        elements: [],
        task: { service: "doWork", onDone: "done", onError: { default: "doesNotExist" } },
        on: {},
      },
      done: { elements: [{ kind: "text", component: "AppText", text: "Done" }], on: {} },
    });
    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((i) => i.message.includes("doesNotExist"))).toBe(true);
  });

  it("rejects a task with a bad onDone target", () => {
    const ds = flowWith({
      processing: {
        elements: [],
        task: { service: "doWork", onDone: "nope", onError: { default: "processing" } },
        on: {},
      },
    });
    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((i) => i.message.includes("nope"))).toBe(true);
  });

  it("rejects a bound input whose slot is not in flow.context", () => {
    const ds = flowWith(
      {
        enterEmail: {
          elements: [
            { kind: "input", component: "EmailInput", bind: "email", submitEvent: "SUBMIT" },
          ],
          on: { SUBMIT: "done" },
        },
        done: { elements: [{ kind: "text", component: "AppText", text: "OK" }], on: {} },
      },
      // Note: no context declared — bind "email" should fail
    );
    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((i) => i.message.includes("email") && i.message.includes("context"))).toBe(true);
  });

  it("accepts a bound input when the slot is declared in flow.context", () => {
    const ds = flowWith(
      {
        enterEmail: {
          elements: [
            { kind: "input", component: "EmailInput", bind: "email", pattern: "0-9", maxLength: 6, submitEvent: "SUBMIT" },
          ],
          on: { SUBMIT: "done" },
        },
        done: { elements: [{ kind: "text", component: "AppText", text: "OK" }], on: {} },
      },
      { email: { initial: "" } },
    );
    const result = validateDesignSystem(ds);
    if (!result.ok) {
      throw new Error(result.issues.map((i) => `${i.path}: ${i.message}`).join("\n"));
    }
  });

  it("rejects a submitEvent on an input without a bounded length (would fire per keystroke)", () => {
    const ds = flowWith(
      {
        enterEmail: {
          elements: [
            { kind: "input", component: "EmailInput", bind: "email", pattern: "a-z@.", submitEvent: "SUBMIT" },
          ],
          on: { SUBMIT: "done" },
        },
        done: { elements: [{ kind: "text", component: "AppText", text: "OK" }], on: {} },
      },
      { email: { initial: "" } },
    );
    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((i) => i.message.includes("maxLength") && i.message.includes("every keystroke"))).toBe(true);
  });

  it("rejects an error banner no task routes to its screen (dead banner)", () => {
    const ds = flowWith({
      form: {
        elements: [{ kind: "button", component: "Button", label: "Go", event: "GO" }],
        errors: { renamedCode: { tone: "warning", title: "x", body: "y" } },
        on: { GO: "working" },
      },
      working: {
        elements: [],
        task: { service: "doWork", onDone: "form", onError: { otherCode: "form", default: "form" } },
        on: {},
      },
    });
    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((i) => i.message.includes("renamedCode") && i.message.includes("never show"))).toBe(true);
  });

  it("rejects a submitEvent without a matching transition on the screen", () => {
    const ds = flowWith(
      {
        enterEmail: {
          elements: [
            // submitEvent SUBMIT but no SUBMIT in screen.on
            { kind: "input", component: "EmailInput", bind: "email", submitEvent: "SUBMIT" },
          ],
          on: {},
        },
        done: { elements: [{ kind: "text", component: "AppText", text: "OK" }], on: {} },
      },
      { email: { initial: "" } },
    );
    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((i) => i.message.includes("SUBMIT"))).toBe(true);
  });

  it("CANCEL on a task screen does not need a UI trigger", () => {
    // The transition CANCEL in screen.on is provided by a button, so it should
    // pass. Task onDone/onError are machine-driven and must not require a button.
    const ds = flowWith({
      processing: {
        elements: [
          { kind: "button", component: "Button", label: "Cancel", event: "CANCEL" },
        ],
        task: { service: "doWork", onDone: "done", onError: { default: "processing" } },
        on: { CANCEL: "done" },
      },
      done: { elements: [{ kind: "text", component: "AppText", text: "Done" }], on: {} },
    });
    const result = validateDesignSystem(ds);
    if (!result.ok) {
      throw new Error(result.issues.map((i) => `${i.path}: ${i.message}`).join("\n"));
    }
  });
});

describe("list element feature", () => {
  const base = structuredClone(starterDesignSystem());
  // Add a listRow component for list element tests.
  (base.components as unknown[]).push({
    archetype: "listRow",
    name: "PlanRow",
    style: { titleTypography: "body" },
  });

  function flowWith(screens: Record<string, unknown>, context?: unknown) {
    const ds = structuredClone(base) as { flows: unknown[] };
    ds.flows.push({
      name: "ManagePlans",
      initial: Object.keys(screens)[0]!,
      screens,
      ...(context !== undefined ? { context } : {}),
    });
    return ds;
  }

  const listContext = { plans: { list: true } };

  function listFlow() {
    return flowWith(
      {
        plans: {
          elements: [
            {
              kind: "list",
              component: "PlanRow",
              items: "plans",
              title: "{symbol}",
              subtitle: "{amount} {frequency}",
              value: "{amount}",
              event: "SELECT",
              empty: "No active plans",
            },
            { kind: "button", component: "Button", label: "Done", event: "DONE" },
          ],
          on: { SELECT: "detail", DONE: "plans" },
        },
        detail: {
          elements: [{ kind: "text", component: "AppText", text: "Detail" }],
          on: {},
        },
      },
      listContext,
    );
  }

  it("list slot declared as { list: true } validates successfully", () => {
    const result = validateDesignSystem(listFlow());
    if (!result.ok) {
      throw new Error(result.issues.map((i) => `${i.path}: ${i.message}`).join("\n"));
    }
  });

  it("list element emits a .map() call with item field interpolation", () => {
    const files = fileMap(listFlow());
    const flow = files.get("src/flows/ManagePlans.tsx") ?? "";
    expect(flow).toContain("plans.map(");
    expect(flow).toContain('item["symbol"]');
    expect(flow).toContain('item["amount"]');
    expect(flow).toContain("No active plans");
    expect(flow).toContain("listEmpty");
  });

  it("list element event generates onSelect(id) screen prop and machine transition", () => {
    const files = fileMap(listFlow());
    const flow = files.get("src/flows/ManagePlans.tsx") ?? "";
    const machine = files.get("src/flows/ManagePlans.machine.ts") ?? flow;
    // Screen prop
    expect(flow).toContain("onSelect: (id: string) => void");
    // Player wiring
    expect(flow).toContain('onSelect={(id: string) => send({ type: "SELECT", id })}');
    // Machine assigns selected (may be in .machine.ts)
    expect(machine).toContain("selected");
    expect(machine).toContain('assign({ selected:');
  });

  it("context type for list slot is Array<Record<string, string>>", () => {
    const files = fileMap(listFlow());
    const machine = files.get("src/flows/ManagePlans.machine.ts") ?? files.get("src/flows/ManagePlans.tsx") ?? "";
    expect(machine).toContain("plans: Array<Record<string, string>>");
    // initial value is []
    expect(machine).toContain("plans: []");
    // selected auto-injected
    expect(machine).toContain('selected: ""');
    expect(machine).toContain("selected: string");
  });

  it("task.result assigns the service output to the list slot", () => {
    const ds = flowWith(
      {
        loading: {
          elements: [],
          task: {
            service: "listPlans",
            result: "plans",
            onDone: "plans",
            onError: { default: "loading" },
          },
          on: {},
        },
        plans: {
          elements: [
            {
              kind: "list",
              component: "PlanRow",
              items: "plans",
              title: "{symbol}",
              empty: "No plans",
            },
            { kind: "button", component: "Button", label: "Done", event: "DONE" },
          ],
          on: { DONE: "plans" },
        },
      },
      listContext,
    );
    const result = validateDesignSystem(ds);
    if (!result.ok) {
      throw new Error(result.issues.map((i) => `${i.path}: ${i.message}`).join("\n"));
    }
    const files = fileMap(ds);
    const machine = files.get("src/flows/ManagePlans.machine.ts") ?? files.get("src/flows/ManagePlans.tsx") ?? "";
    // onDone assigns the result slot from event.output
    expect(machine).toContain("event.output");
    expect(machine).toContain("plans:");
    // Service returns Promise<Array<Record<string, string>>>
    expect(machine).toContain("Promise<Array<Record<string, string>>>");
  });

  it("task.result rejects when naming a scalar slot", () => {
    const ds = flowWith(
      {
        loading: {
          elements: [],
          task: {
            service: "listPlans",
            result: "plans",
            onDone: "plans",
            onError: { default: "loading" },
          },
          on: {},
        },
        plans: {
          elements: [{ kind: "text", component: "AppText", text: "Done" }],
          on: {},
        },
      },
      { plans: { initial: "" } }, // scalar, not list
    );
    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => i.path.includes("result") && i.message.includes("list"))).toBe(true);
    }
  });

  it("list.items rejects when naming an undeclared slot", () => {
    const ds = flowWith(
      {
        plans: {
          elements: [
            {
              kind: "list",
              component: "PlanRow",
              items: "plans",
              title: "{symbol}",
              empty: "No plans",
            },
            { kind: "button", component: "Button", label: "Done", event: "DONE" },
          ],
          on: { DONE: "plans" },
        },
      },
      // no context at all
    );
    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => i.message.includes("list.items"))).toBe(true);
    }
  });

  it("list event without a screen transition is rejected", () => {
    const ds = flowWith(
      {
        plans: {
          elements: [
            {
              kind: "list",
              component: "PlanRow",
              items: "plans",
              title: "{symbol}",
              event: "SELECT",
              empty: "No plans",
            },
          ],
          on: {}, // SELECT not in on
        },
      },
      listContext,
    );
    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => i.message.includes("SELECT"))).toBe(true);
    }
  });

  it("list element passes items as a screen prop in the player", () => {
    const files = fileMap(listFlow());
    const flow = files.get("src/flows/ManagePlans.tsx") ?? "";
    // Screen receives list data as a prop
    expect(flow).toContain("plans: Array<Record<string, string>>");
    // Player passes ctx.plans
    expect(flow).toContain("plans={ctx.plans}");
  });
});

// ---------------------------------------------------------------------------
// Segmented bind tests
// ---------------------------------------------------------------------------

describe("segmented bind — compiler", () => {
  const base = structuredClone(starterDesignSystem());
  (base.components as unknown[]).push({
    archetype: "segmented",
    name: "OrderSide",
    style: { typography: "label", selectedBackground: "accent" },
  });

  function segFlow(bindSlot?: string) {
    const ds = structuredClone(base) as { flows: unknown[] };
    ds.flows.push({
      name: "Trade",
      initial: "order",
      context: { side: { initial: "Buy" } },
      screens: {
        order: {
          elements: [
            {
              kind: "segmented",
              component: "OrderSide",
              options: ["Buy", "Sell"],
              selected: "Buy",
              ...(bindSlot !== undefined ? { bind: bindSlot } : {}),
            },
            { kind: "button", component: "Button", label: "Continue", event: "CONTINUE" },
          ],
          on: { CONTINUE: "order" },
        },
      },
    });
    return ds;
  }

  it("unbound segmented uses static value", () => {
    const files = fileMap(segFlow());
    const flow = files.get("src/flows/Trade.tsx") ?? "";
    expect(flow).toContain('value="Buy"');
    expect(flow).not.toContain("onChange");
  });

  it("bound segmented: value comes from prop, onChange dispatches UPDATE event", () => {
    const files = fileMap(segFlow("side"));
    const flow = files.get("src/flows/Trade.tsx") ?? "";
    // Rendering uses context slot with static fallback
    expect(flow).toContain('value={side ?? "Buy"}');
    expect(flow).toContain("onChange={onUpdateSide}");
    // Screen prop types
    expect(flow).toContain("side?: string");
    expect(flow).toContain("onUpdateSide: (value: string) => void");
  });

  it("bound segmented: machine has UPDATE_SIDE event", () => {
    const files = fileMap(segFlow("side"));
    // Machine may be in separate file or same
    const machine = files.get("src/flows/Trade.machine.ts") ?? files.get("src/flows/Trade.tsx") ?? "";
    expect(machine).toContain("UPDATE_SIDE");
    expect(machine).toContain("assign({ side:");
  });

  it("bound segmented: player passes slot value and dispatch callback", () => {
    const files = fileMap(segFlow("side"));
    const flow = files.get("src/flows/Trade.tsx") ?? "";
    expect(flow).toContain("side={ctx.side}");
    expect(flow).toContain('onUpdateSide={(value: string) => send({ type: "UPDATE_SIDE", value })');
  });
});
