import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/cli.ts"],
  format: ["esm"],
  clean: true,
  // Bundle workspace packages (and their zod dependency) so the CLI runs
  // standalone under plain `node` without a workspace build graph.
  // typescript stays external (it's a large CJS module with dynamic require
  // that doesn't inline well; it must be in the CLI's own node_modules).
  noExternal: [/^@components\//, "zod"],
  // Add a require shim for any bundled CJS dependencies
  banner: {
    js: `import { createRequire } from "module";
const require = createRequire(import.meta.url);
`,
  },
});
