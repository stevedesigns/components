import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateDesignSystem } from "../packages/validator/src/index.ts";
import { asModule, designFor, screenNames, slugOf } from "./new-app.mjs";

const starter = JSON.parse(readFileSync(new URL("../examples/basic-kit/kit.json", import.meta.url), "utf8"));
const make = (screens, manifest) => designFor({ name: "My app", slug: "my-app", screens, manifest });

describe("new-app", () => {
  it("cleans up names", () => {
    expect(slugOf("  My Café app! ")).toBe("my-caf-app");
    expect(() => slugOf("123")).toThrow(/start with a letter/);
    expect(screenNames("home, edit item,OneList")).toEqual(["Home", "EditItem", "OneList"]);
    expect(screenNames("")).toEqual(["Home"]);
    expect(() => screenNames("Home, home")).toThrow(/same name/);
  });

  it.each([[["Home"]], [["Home", "EditItem", "Done"]]])("starts %j as a valid design", (screens) => {
    expect(validateDesignSystem(make(screens), starter)).toMatchObject({ ok: true });
  });

  it("connects the screens in order", () => {
    const { screens } = make(["Home", "EditItem"]);
    expect(screens.Home.on).toEqual({ NEXT: "EditItem" });
    expect(screens.EditItem.on).toEqual({ BACK: "Home" });
  });

  it("starts a valid design from someone else's kit", () => {
    expect(validateDesignSystem(make(["Home", "Next"], starter), starter)).toMatchObject({ ok: true });
    expect(() => make(["Home"], { ...starter, components: [] })).toThrow(/nothing to start/);
  });

  it("writes readable source", async () => {
    const text = asModule(make(["Home"]));
    expect(text).toContain("  metadata: {");
    const mod = await import(`data:text/javascript,${encodeURIComponent(text)}`);
    expect(mod.default).toEqual(make(["Home"]));
  });
});
