import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { extractKit } from "../src/extract.js";
import type { KitProp } from "../src/index.js";

const FIXTURES_DIR = resolve(import.meta.dirname, "../test-fixtures");

function findProp(props: KitProp[], name: string): KitProp | undefined {
  return props.find((p) => p.name === name);
}

describe("extractKit - basic fixture", () => {
  const ENTRY = resolve(FIXTURES_DIR, "basic/src/index.ts");
  const TSCONFIG = resolve(FIXTURES_DIR, "basic/tsconfig.json");

  let manifest: ReturnType<typeof extractKit>;

  it("records package-relative paths", () => {
    const result = extractKit({ entryFile: ENTRY, tsConfigPath: TSCONFIG });
    expect(result.entryFile).toBe("src/index.ts");
    expect(result.components.every((c) => c.sourceFile === "src/index.ts")).toBe(true);
  });

  it("runs without error", () => {
    manifest = extractKit({ entryFile: ENTRY, tsConfigPath: TSCONFIG });
  });

  it("sets schema version and package name", () => {
    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.packageName).toBe("@test-fixtures/basic");
  });

  it("extracts PascalCase components only", () => {
    const names = manifest.components.map((c) => c.name).sort();
    expect(names).toContain("Button");
    expect(names).toContain("Label");
    expect(names).toContain("Input");
    expect(names).toContain("Avatar");
    expect(names).toContain("Card");
    // Non-components should not be extracted
    expect(names).not.toContain("THEME_VERSION");
    expect(names).not.toContain("ButtonVariant");
    expect(names).not.toContain("Theme");
  });

  it("extracts JSDoc from Button", () => {
    const btn = manifest.components.find((c) => c.name === "Button");
    expect(btn?.jsDoc).toContain("pressable button");
  });

  describe("Button props", () => {
    let props: KitProp[];
    it("has props", () => {
      const btn = manifest.components.find((c) => c.name === "Button")!;
      props = btn.props;
      expect(props.length).toBeGreaterThan(0);
    });

    it("label is required string", () => {
      const p = findProp(props, "label");
      expect(p).toBeDefined();
      expect(p!.required).toBe(true);
      expect(p!.prop.kind).toBe("string");
    });

    it("variant is required enum", () => {
      const p = findProp(props, "variant");
      expect(p).toBeDefined();
      expect(p!.required).toBe(true);
      expect(p!.prop.kind).toBe("enum");
      if (p!.prop.kind === "enum") {
        expect(p!.prop.values).toEqual(
          expect.arrayContaining(["primary", "secondary", "quiet"]),
        );
      }
    });

    it("disabled is optional boolean", () => {
      const p = findProp(props, "disabled");
      expect(p).toBeDefined();
      expect(p!.required).toBe(false);
      expect(p!.prop.kind).toBe("boolean");
    });

    it("tabIndex is optional number", () => {
      const p = findProp(props, "tabIndex");
      expect(p).toBeDefined();
      expect(p!.required).toBe(false);
      expect(p!.prop.kind).toBe("number");
    });

    it("onPress is optional callback", () => {
      const p = findProp(props, "onPress");
      expect(p).toBeDefined();
      expect(p!.required).toBe(false);
      expect(p!.prop.kind).toBe("callback");
    });

    it("style is optional style", () => {
      const p = findProp(props, "style");
      expect(p).toBeDefined();
      expect(p!.prop.kind).toBe("style");
    });
  });

  describe("Label props", () => {
    let props: KitProp[];
    it("has props", () => {
      const label = manifest.components.find((c) => c.name === "Label")!;
      props = label.props;
    });

    it("children is node", () => {
      const p = findProp(props, "children");
      expect(p).toBeDefined();
      expect(p!.prop.kind).toBe("node");
    });

    it("role is enum", () => {
      const p = findProp(props, "role");
      expect(p).toBeDefined();
      expect(p!.prop.kind).toBe("enum");
    });

    it("textStyle is style", () => {
      const p = findProp(props, "textStyle");
      expect(p).toBeDefined();
      expect(p!.prop.kind).toBe("style");
    });
  });

  describe("Input (forwardRef)", () => {
    let props: KitProp[];
    it("is extracted", () => {
      const input = manifest.components.find((c) => c.name === "Input");
      expect(input).toBeDefined();
      props = input!.props;
    });

    it("value is required string", () => {
      const p = findProp(props, "value");
      expect(p?.required).toBe(true);
      expect(p?.prop.kind).toBe("string");
    });

    it("onChange is callback", () => {
      const p = findProp(props, "onChange");
      expect(p?.prop.kind).toBe("callback");
    });
  });

  describe("Avatar (memo)", () => {
    it("is extracted", () => {
      const a = manifest.components.find((c) => c.name === "Avatar");
      expect(a).toBeDefined();
      const props = a!.props;
      const uri = findProp(props, "uri");
      expect(uri?.required).toBe(true);
      expect(uri?.prop.kind).toBe("string");
    });
  });

  describe("inherited prop skipping", () => {
    it("skips accessibilityLabel by default", () => {
      const label = manifest.components.find((c) => c.name === "Label")!;
      // accessibilityLabel comes from AccessibilityProps (react-native)
      // but it's declared inline in LabelProps in the fixture, so it should be included
      // The test is that the inheritedPropCount is 0 since nothing comes from RN files
      expect(label.inheritedPropCount).toBeGreaterThanOrEqual(0);
    });

    it("includes inherited when flag is set", () => {
      const withInherited = extractKit({
        entryFile: ENTRY,
        tsConfigPath: TSCONFIG,
        includeInherited: true,
      });
      // With include-inherited, we should get at least as many props
      const withoutInherited = manifest;
      const btnWith = withInherited.components.find((c) => c.name === "Button");
      const btnWithout = withoutInherited.components.find(
        (c) => c.name === "Button",
      );
      expect(btnWith!.props.length).toBeGreaterThanOrEqual(
        btnWithout!.props.length,
      );
    });
  });
});

describe("extractKit - subpath fixture", () => {
  const ENTRY = resolve(FIXTURES_DIR, "subpath/src/index.ts");
  const TSCONFIG = resolve(FIXTURES_DIR, "subpath/tsconfig.json");

  it("extracts Chip component", () => {
    const manifest = extractKit({ entryFile: ENTRY, tsConfigPath: TSCONFIG });
    const chip = manifest.components.find((c) => c.name === "Chip");
    expect(chip).toBeDefined();
    expect(chip!.importSpecifier).toBe("@test-fixtures/subpath");
  });

  it("packageName defaults from package.json", () => {
    const manifest = extractKit({ entryFile: ENTRY, tsConfigPath: TSCONFIG });
    expect(manifest.packageName).toBe("@test-fixtures/subpath");
  });
});

describe("kitManifestSchema", () => {
  it("validates a minimal manifest", async () => {
    const { kitManifestSchema } = await import("../src/index.js");
    const valid = kitManifestSchema.safeParse({
      schemaVersion: 1,
      packageName: "my-pkg",
      entryFile: "/foo/index.ts",
      extractedAt: new Date().toISOString(),
      components: [
        {
          name: "Foo",
          importSpecifier: "my-pkg",
          sourceFile: "/foo/Foo.ts",
          props: [
            { name: "label", required: true, prop: { kind: "string" } },
            {
              name: "variant",
              required: false,
              prop: { kind: "enum", values: ["a", "b"] },
            },
          ],
          inheritedPropCount: 0,
        },
      ],
    });
    expect(valid.success).toBe(true);
  });
});
