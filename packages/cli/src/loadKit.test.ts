import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadKitForSource } from "./loadKit";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

function fixture(content: unknown) {
  const dir = mkdtempSync(join(process.env.JCODE_SCRATCH_DIR ?? tmpdir(), "kit-loader-"));
  dirs.push(dir);
  const manifest = join(dir, "kit.json");
  writeFileSync(manifest, typeof content === "string" ? content : JSON.stringify(content));
  return { manifest, source: join(dir, "source.json") };
}
const valid = { schemaVersion: 1, packageName: "test-kit", entryFile: "index.ts", extractedAt: "2026-12-23T00:00:00Z", components: [] };

describe("CLI kit loading", () => {
  it("resolves relative paths against the source, not process cwd", () => {
    const { source } = fixture(valid);
    expect(loadKitForSource({ kit: "./kit.json" }, source)).toEqual(valid);
  });
  it("accepts absolute manifest paths without prepending the source directory", () => {
    const { manifest, source } = fixture(valid);
    expect(loadKitForSource({ kit: manifest }, source)).toEqual(valid);
  });
  it("fails closed for missing declared manifests", () => {
    const { source } = fixture(valid);
    expect(() => loadKitForSource({ kit: "missing.json" }, source)).toThrow(/Cannot load kit manifest.*missing.json/);
  });
  it.each(["not JSON", { schemaVersion: 999 }])("fails closed for invalid manifest %j", content => {
    const { source } = fixture(content);
    expect(() => loadKitForSource({ kit: "kit.json" }, source)).toThrow(/Kit screen checks cannot be skipped/);
  });
  it("requires a kit for nonempty screens", () => {
    expect(() => loadKitForSource({ screens: { Demo: {} } }, "/source.json")).toThrow(/require a 'kit' manifest path/);
  });
  it("keeps non-kit design systems working", () => {
    expect(loadKitForSource({ screens: {} }, "/source.json")).toBeUndefined();
    expect(loadKitForSource({}, "/source.json")).toBeUndefined();
  });
});
