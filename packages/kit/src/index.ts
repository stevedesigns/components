import { z } from "zod";

// ---------------------------------------------------------------------------
// Prop kinds
// ---------------------------------------------------------------------------

export const propKindSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("string") }),
  z.object({ kind: z.literal("number") }),
  z.object({ kind: z.literal("boolean") }),
  z.object({
    kind: z.literal("enum"),
    values: z.array(z.union([z.string(), z.number()])),
  }),
  z.object({
    kind: z.literal("callback"),
    params: z.string(), // e.g. "(value: string) => void"
  }),
  z.object({ kind: z.literal("node") }),
  z.object({ kind: z.literal("style") }),
  z.object({ kind: z.literal("other"), typeText: z.string() }),
]);

export type PropKind = z.infer<typeof propKindSchema>;

// ---------------------------------------------------------------------------
// Prop entry
// ---------------------------------------------------------------------------

export const propEntrySchema = z.object({
  name: z.string(),
  required: z.boolean(),
  ...propKindSchema.options.reduce(
    // spread is not viable; use a plain object merge trick
    (_acc, _o) => ({}),
    {},
  ),
});

// Re-define without the reduce trick:
export const kitPropSchema = z.object({
  name: z.string(),
  required: z.boolean(),
  prop: propKindSchema,
});

export type KitProp = z.infer<typeof kitPropSchema>;

// ---------------------------------------------------------------------------
// Component entry
// ---------------------------------------------------------------------------

export const kitComponentSchema = z.object({
  name: z.string(),
  importSpecifier: z.string(),
  sourceFile: z.string(),
  jsDoc: z.string().optional(),
  props: z.array(kitPropSchema),
  inheritedPropCount: z.number(),
});

export type KitComponent = z.infer<typeof kitComponentSchema>;

// ---------------------------------------------------------------------------
// Kit manifest
// ---------------------------------------------------------------------------

export const kitManifestSchema = z.object({
  schemaVersion: z.literal(1),
  packageName: z.string(),
  entryFile: z.string(),
  extractedAt: z.string(),
  components: z.array(kitComponentSchema),
});

export type KitManifest = z.infer<typeof kitManifestSchema>;
