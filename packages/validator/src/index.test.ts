import { starterDesignSystem } from "@components/schema";
import { describe, expect, it } from "vitest";

import { validateDesignSystem } from "./index";

describe("validateDesignSystem", () => {
  it("accepts the starter design system", () => {
    const result = validateDesignSystem(starterDesignSystem());
    expect(result.ok).toBe(true);
  });

  it("rejects malformed documents with paths", () => {
    const result = validateDesignSystem({ metadata: { name: "" } });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((issue) => issue.path.startsWith("metadata"))).toBe(true);
  });

  it("rejects unknown token references with the known-token list", () => {
    const ds = structuredClone(starterDesignSystem());
    const button = ds.components.find((c) => c.archetype === "button");
    if (button?.archetype !== "button") throw new Error("missing button");
    const primary = button.variants["primary"];
    if (primary === undefined) throw new Error("missing primary variant");
    primary.background = "nope";

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const issue = result.issues.find((entry) => entry.path.endsWith("primary.background"));
    expect(issue?.message).toContain("Unknown colors token 'nope'");
    expect(issue?.message).toContain("accent");
  });

  it("rejects duplicate token names", () => {
    const ds = structuredClone(starterDesignSystem());
    ds.spacing.push({ name: "md", value: 99 });

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0]?.message).toContain("Duplicate spacing name 'md'");
  });

  it("rejects a default variant that is not defined", () => {
    const ds = structuredClone(starterDesignSystem());
    const button = ds.components.find((c) => c.archetype === "button");
    if (button?.archetype !== "button") throw new Error("missing button");
    button.defaultVariant = "missing";

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0]?.message).toContain("Default variant 'missing'");
  });

  it("rejects reserved component names", () => {
    const ds = structuredClone(starterDesignSystem());
    const text = ds.components.find((c) => c.archetype === "text");
    if (text?.archetype !== "text") throw new Error("missing text component");
    text.name = "Theme";

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0]?.message).toContain("reserved");
  });

  it("rejects flows whose initial screen does not exist", () => {
    const ds = structuredClone(starterDesignSystem());
    const flow = ds.flows[0];
    if (flow === undefined) throw new Error("missing starter flow");
    flow.initial = "nowhere";

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const issue = result.issues.find((entry) => entry.path.endsWith("initial"));
    expect(issue?.message).toContain("Initial screen 'nowhere'");
    expect(issue?.message).toContain("settings");
  });

  it("rejects transitions to unknown screens", () => {
    const ds = structuredClone(starterDesignSystem());
    const screen = ds.flows[0]?.screens["settings"];
    if (screen === undefined) throw new Error("missing settings screen");
    screen.on["DELETE"] = "missingScreen";

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.issues.some((issue) =>
        issue.message.includes("Transition target 'missingScreen'"),
      ),
    ).toBe(true);
  });

  it("rejects unreachable transitions with no button sending the event", () => {
    const ds = structuredClone(starterDesignSystem());
    const screen = ds.flows[0]?.screens["settings"];
    if (screen === undefined) throw new Error("missing settings screen");
    screen.on["GHOST_EVENT"] = "confirm";

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.issues.some((issue) => issue.message.includes("unreachable")),
    ).toBe(true);
  });

  it("rejects buttons whose event has no transition", () => {
    const ds = structuredClone(starterDesignSystem());
    const screen = ds.flows[0]?.screens["settings"];
    if (screen === undefined) throw new Error("missing settings screen");
    screen.elements.push({
      kind: "button",
      component: "Button",
      label: "Dead end",
      event: "NOWHERE",
    });

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.issues.some((issue) =>
        issue.message.includes("no transition for it"),
      ),
    ).toBe(true);
  });

  it("rejects flow elements with mismatched archetypes or unknown variants", () => {
    const ds = structuredClone(starterDesignSystem());
    const screen = ds.flows[0]?.screens["deleted"];
    if (screen === undefined) throw new Error("missing deleted screen");
    screen.elements.push(
      { kind: "text", component: "Button", text: "wrong archetype" },
      { kind: "button", component: "Button", variant: "nope", label: "x", event: "RESTART" },
    );

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.issues.some((issue) =>
        issue.message.includes("needs a text component"),
      ),
    ).toBe(true);
    expect(
      result.issues.some((issue) =>
        issue.message.includes("'Button' has no variant 'nope'"),
      ),
    ).toBe(true);
  });

  it("accepts pressable rows as transition triggers", () => {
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
    screen.elements = [
      {
        kind: "row",
        component: "InfoRow",
        title: "Start over",
        value: "\u20ac1.00",
        delta: "+1%",
        deltaTone: "pos",
        event: "RESTART",
      },
    ];

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(true);
  });

  it("rejects list rows with unknown tokens or bad refs", () => {
    const ds = structuredClone(starterDesignSystem());
    ds.components.push({
      archetype: "listRow",
      name: "InfoRow",
      style: { titleTypography: "label", titleColor: "nope" },
    });
    const screen = ds.flows[0]?.screens["deleted"];
    if (screen === undefined) throw new Error("missing deleted screen");
    screen.elements.push({
      kind: "row",
      component: "AppText",
      title: "wrong archetype",
    });

    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.issues.some((issue) =>
        issue.message.includes("Unknown colors token 'nope'"),
      ),
    ).toBe(true);
    expect(
      result.issues.some((issue) =>
        issue.message.includes("needs a listRow component"),
      ),
    ).toBe(true);
  });

  it("accepts fields and rejects bad field tokens", () => {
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

    expect(validateDesignSystem(ds).ok).toBe(true);

    const broken = structuredClone(ds);
    const field = broken.components.find((c) => c.archetype === "field");
    if (field?.archetype !== "field") throw new Error("missing field");
    field.style.valueTypography = "nope";
    const result = validateDesignSystem(broken);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.issues.some((issue) =>
        issue.message.includes("Unknown typography token 'nope'"),
      ),
    ).toBe(true);
  });

  it("accepts banners and rejects bad banner tokens", () => {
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

    expect(validateDesignSystem(ds).ok).toBe(true);

    const broken = structuredClone(ds);
    const banner = broken.components.find((c) => c.archetype === "banner");
    if (banner?.archetype !== "banner") throw new Error("missing banner");
    banner.style.titleTypography = "nope";
    const result = validateDesignSystem(broken);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.issues.some((issue) =>
        issue.message.includes("Unknown typography token 'nope'"),
      ),
    ).toBe(true);
  });

  it("rejects bad tone override token references in banners", () => {
    const ds = structuredClone(starterDesignSystem());
    ds.components.push({
      archetype: "banner",
      name: "NoticeBanner",
      style: {
        titleTypography: "label",
        titleColor: "textPrimary",
        background: "surfaceRaised",
        padding: "md",
        gap: "sm",
        tones: {
          error: { background: "doesNotExist" },
        },
      },
    });
    const result = validateDesignSystem(ds);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(
      result.issues.some((issue) =>
        issue.message.includes("Unknown colors token 'doesNotExist'"),
      ),
    ).toBe(true);
  });

  describe("segmented bind", () => {
    function dsWithSeg(
      screens: Record<string, unknown>,
      context?: unknown,
    ) {
      const ds = structuredClone(starterDesignSystem());
      (ds.components as unknown[]).push({
        archetype: "segmented",
        name: "OrderSide",
        style: { typography: "label", selectedBackground: "accent" },
      });
      (ds.flows as unknown[]).push({
        name: "Trade",
        initial: Object.keys(screens)[0]!,
        screens,
        ...(context !== undefined ? { context } : {}),
      });
      return ds;
    }

    it("accepts a bound segmented with a valid scalar slot and matching initial", () => {
      const result = validateDesignSystem(
        dsWithSeg(
          {
            trade: {
              elements: [
                { kind: "segmented", component: "OrderSide", options: ["Buy", "Sell"], selected: "Buy", bind: "side" },
                { kind: "button", component: "Button", label: "OK", event: "OK" },
              ],
              on: { OK: "trade" },
            },
          },
          { side: { initial: "Buy" } },
        ),
      );
      expect(result.ok).toBe(true);
    });

    it("rejects bind pointing to undeclared slot", () => {
      const result = validateDesignSystem(
        dsWithSeg({
          trade: {
            elements: [
              { kind: "segmented", component: "OrderSide", options: ["Buy", "Sell"], selected: "Buy", bind: "side" },
              { kind: "button", component: "Button", label: "OK", event: "OK" },
            ],
            on: { OK: "trade" },
          },
        }),
      );
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.issues.some((i) => i.message.includes("Segmented bind 'side'"))).toBe(true);
    });

    it("rejects bind pointing to a list slot", () => {
      const result = validateDesignSystem(
        dsWithSeg(
          {
            trade: {
              elements: [
                { kind: "segmented", component: "OrderSide", options: ["Buy", "Sell"], selected: "Buy", bind: "items" },
                { kind: "button", component: "Button", label: "OK", event: "OK" },
              ],
              on: { OK: "trade" },
            },
          },
          { items: { list: true } },
        ),
      );
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.issues.some((i) => i.message.includes("Segmented bind 'items'"))).toBe(true);
    });

    it("rejects bind whose slot initial is not one of options", () => {
      const result = validateDesignSystem(
        dsWithSeg(
          {
            trade: {
              elements: [
                { kind: "segmented", component: "OrderSide", options: ["Buy", "Sell"], selected: "Buy", bind: "side" },
                { kind: "button", component: "Button", label: "OK", event: "OK" },
              ],
              on: { OK: "trade" },
            },
          },
          { side: { initial: "Hold" } },
        ),
      );
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.issues.some((i) => i.message.includes("Hold") && i.message.includes("Buy"))).toBe(true);
    });
  });
});
