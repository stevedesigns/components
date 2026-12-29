import { describe, expect, it } from "vitest";
import { designSystemSchema, starterDesignSystem } from "@components/schema";
import { designProblems, failureWarning, flowGraph, flowMermaid } from "./flowGraph";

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
    expect(screens[0]).toEqual({ name: "Home", states: ["loading", "ready", "empty"], unmapped: ["TYPE"], noFailure: ["TYPE", "loading"] });
  });

  describe("missing failure designs", () => {
    const el = (props: Record<string, unknown>) => ({ c: "Row", props });
    const make = (extra: Record<string, unknown>) => designSystemSchema.parse({
      ...starterDesignSystem(),
      screens: { List: {
        model: { draft: "string", busy: "boolean", rows: { list: { id: "string" } } },
        actions: { TYPE: "string", REMOVE: "string", ADD: null, RELOAD: null, BACK: null },
        states: {
          loading: { root: el({ onBack: { action: "BACK" } }) },
          ready: { root: { ...el({ value: { bind: "draft" }, disabled: { bind: "busy" }, onChangeText: { action: "TYPE", withValue: true }, onSubmit: { action: "ADD" } }), children: [
            el({ children: { each: "rows", as: el({ disabled: { bind: "busy" }, onRemove: { action: "REMOVE", withValue: true } }) }, onPress: { action: "RELOAD" } }),
          ] } },
          failed: { root: el({}) },
        },
        scenarios: {}, ...extra,
      } },
    });
    const on = { ADD: ["List.ready", { to: "List.failed", when: "it fails" }], RELOAD: "List.loading", REMOVE: "List.ready", BACK: "List.ready" };
    const after = { loading: ["List.ready", "List.failed"] };

    it("asks about single outcomes, not typing or moves into a state that can fail", () => {
      expect(flowGraph(make({ on, after }).screens!).screens[0]!.noFailure).toEqual(["REMOVE", "BACK"]);
      expect(failureWarning(make({ on, after }))).toContain("  List: REMOVE, BACK\n");
      expect(flowGraph(make({ on, after: { loading: "List.ready" } }).screens!).screens[0]!.noFailure).toEqual(["REMOVE", "RELOAD", "BACK", "loading"]);
    });
    it("gives each problem a path and a fix", () => {
      const [remove] = designProblems(make({ on, after }));
      expect(remove).toMatchObject({ path: "screens.List.on.REMOVE", problem: expect.stringContaining("Only leads to List.ready") });
      expect(remove!.fix).toContain('REMOVE: ["List.ready", { to: "List.removeFailed", when: "it fails" }]');
      expect(designProblems(make({ on, after: { loading: "List.ready" }, cantFail: ["REMOVE", "RELOAD", "BACK"] })).map((p) => p.path)).toEqual(["screens.List.after.loading"]);
    });
    it("finds states nothing leads to, except the one a screen opens in", () => {
      const lost = make({ on: { ...on, ADD: "List.ready" }, after: { loading: "List.ready" }, cantFail: ["ADD", "REMOVE", "RELOAD", "BACK", "loading"] });
      expect(designProblems(lost)).toEqual([expect.objectContaining({ path: "screens.List.states.failed", problem: expect.stringContaining("Nothing leads") })]);
    });
    it("lists what needs a move when there are none", () => {
      expect(designProblems(make({}))).toEqual([expect.objectContaining({ path: "screens.List.on", fix: expect.stringContaining("REMOVE, ADD, RELOAD, BACK") })]);
    });
    it("is quiet once every one is answered", () => {
      expect(failureWarning(make({ on, after, cantFail: ["REMOVE", "BACK"] }))).toBeNull();
      expect(designProblems(make({ on, after, cantFail: ["REMOVE", "BACK"] }))).toEqual([]);
    });
    it("says it can't tell when there are no moves", () => {
      expect(failureWarning(make({}))).toContain("no moves yet");
    });
  });

  it("prints Mermaid for kit screens and wireframe flows", () => {
    const [screens, wireframe] = flowMermaid(design);
    expect(screens!.mermaid).toContain("  Home__ready --> Next__done: go");
    expect(screens!.mermaid).toContain("  Home__ready --> Home__empty: go (it  fails)");
    expect(wireframe!.mermaid).toMatch(/\[\*\] --> \w+/);
  });
});
