import { describe, expect, it } from "vitest";
import { designSystemSchema, starterDesignSystem } from "@components/schema";
import { flowGraph, flowMermaid } from "./flowGraph";

const button = (action: string) => ({ root: { c: "Row", props: { footer: { c: "Button", props: { onPress: { action } } } } } });
const design = designSystemSchema.parse({
  ...starterDesignSystem(),
  screens: {
    Home: {
      actions: { GO: null, TYPE: null }, states: { loading: button("TYPE"), ready: button("GO"), empty: button("GO") }, scenarios: {},
      on: { GO: ["Next.done", { to: "Home.empty", when: "it: fails" }] }, after: { loading: "Home.ready" },
    },
    Next: { states: { done: button("X") }, scenarios: {} },
  },
});

describe("flowGraph", () => {
  it("starts each move only in states that show its action", () => {
    const { moves, screens } = flowGraph(design.screens!);
    expect(moves).toContainEqual({ from: { screen: "Home", state: "loading" }, action: null, to: { screen: "Home", state: "ready" } });
    expect(moves.filter((m) => m.action === "GO").map((m) => m.from.state)).toEqual(["ready", "ready", "empty", "empty"]);
    expect(screens[0]).toEqual({ name: "Home", states: ["loading", "ready", "empty"], unmapped: ["TYPE"] });
  });

  it("prints Mermaid for kit screens and wireframe flows", () => {
    const [screens, wireframe] = flowMermaid(design);
    expect(screens!.mermaid).toContain("  Home__ready --> Next__done: go");
    expect(screens!.mermaid).toContain("  Home__ready --> Home__empty: go (it  fails)");
    expect(wireframe!.mermaid).toMatch(/\[\*\] --> \w+/);
  });
});
