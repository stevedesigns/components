import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { kitManifestSchema, type KitManifest } from "@components/kit";

/** A declared kit is a build dependency, never an optional validation hint. */
export function loadKitForSource(source: unknown, sourcePath: string): KitManifest | undefined {
  if (typeof source !== "object" || source === null) return undefined;
  const src = source as Record<string, unknown>;
  if (typeof src.kit !== "string") {
    if (src.screens && typeof src.screens === "object" && Object.keys(src.screens).length > 0) {
      throw new Error("Kit screens require a 'kit' manifest path. Set kit to the extracted manifest before checking or building screens.");
    }
    return undefined;
  }
  const kitPath = resolve(dirname(sourcePath), src.kit);
  try {
    return kitManifestSchema.parse(JSON.parse(readFileSync(kitPath, "utf8")));
  } catch (error) {
    throw new Error(`Cannot load kit manifest at ${kitPath}. Fix the 'kit' path or regenerate it with 'ds kit extract'. Kit screen checks cannot be skipped.\n${error instanceof Error ? error.message : String(error)}`);
  }
}
