#!/usr/bin/env node
/**
 * pnpm new-app: asks a few questions, then sets up a design, a component kit
 * and a preview for a new app. With --name it asks nothing, for agents.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const ROOT = resolve(fileURLToPath(import.meta.url), "../../");
const HELP = `pnpm new-app                      Answer three questions and get a working preview.
pnpm new-app --name "My app"      Ask nothing.
  --screens "Home, Settings"      First screens, in order (default: Home).
  --kit <path>                    Your own component kit: its folder or entry file
                                  (default: a starter kit you can edit).
  --keep-current                  Do not switch 'pnpm design' to the new app.
`;

export function slugOf(name) {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (!/^[a-z]/.test(slug)) throw new Error("The name must start with a letter, such as \"My app\".");
  return slug;
}

export function screenNames(text) {
  const names = text.split(",").map((s) => s.trim()).filter(Boolean)
    .map((s) => s.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(""));
  if (names.length === 0) return ["Home"];
  for (const n of names) if (!/^[A-Z][A-Za-z0-9]*$/.test(n)) throw new Error(`Screen "${n}" must start with a letter.`);
  if (new Set(names).size !== names.length) throw new Error("Two screens have the same name.");
  return names;
}

const words = (pascal) => pascal.replace(/([a-z0-9])([A-Z])/g, (_, a, b) => `${a} ${b.toLowerCase()}`);
const keyOf = (pascal) => pascal[0].toLowerCase() + pascal.slice(1);

/** The least a kit component needs to render, or null when a prop has no obvious value. */
function simplest(kit) {
  for (const c of kit.components) {
    const props = {};
    const actions = {};
    const usable = c.props.filter((p) => p.required).every(({ name, prop }) => {
      if (prop.kind === "string" || prop.kind === "node") props[name] = { copy: "TITLE" };
      else if (prop.kind === "number") props[name] = 1;
      else if (prop.kind === "boolean") props[name] = false;
      else if (prop.kind === "enum") props[name] = prop.values[0];
      else if (prop.kind === "callback") { props[name] = { action: "PRESS" }; actions.PRESS = null; }
      else return false;
      return true;
    });
    if (usable && JSON.stringify(props).includes("TITLE")) return { c: c.name, props, actions };
  }
  return null;
}

/** The starting design. Pass a manifest to use an existing kit instead of the starter. */
export function designFor({ name, slug, screens, manifest }) {
  const copy = {};
  const specs = {};
  const own = manifest ? simplest(manifest) : null;
  if (manifest && !own) throw new Error(`No component in ${manifest.packageName} can show plain text without extra setup, so there is nothing to start a screen with.`);
  screens.forEach((screen, i) => {
    const title = `${keyOf(screen)}.title`;
    copy[title] = words(screen);
    const scenarios = { ready: { state: "ready", model: {} } };
    if (own) {
      const props = JSON.parse(JSON.stringify(own.props).replaceAll('"TITLE"', JSON.stringify(title)));
      specs[screen] = { model: {}, actions: own.actions, states: { ready: { root: { c: own.c, props } } }, scenarios };
      return;
    }
    const next = screens[i + 1];
    copy[`${keyOf(screen)}.body`] = "Describe this screen to your agent to design it.";
    const props = { title: { copy: title } };
    const actions = {};
    const on = {};
    if (i > 0) { props.onBack = { action: "BACK" }; actions.BACK = null; on.BACK = screens[i - 1]; }
    if (next) {
      copy[`${keyOf(screen)}.next`] = words(next);
      props.footer = { c: "Button", props: { label: { copy: `${keyOf(screen)}.next` }, onPress: { action: "NEXT" } } };
      actions.NEXT = null;
      on.NEXT = next;
    }
    specs[screen] = {
      model: {}, actions, ...(Object.keys(on).length > 0 ? { on, cantFail: Object.keys(on) } : {}),
      states: { ready: { root: { c: "Screen", props, children: [{ c: "Message", props: { title: { copy: `${keyOf(screen)}.body` } } }] } } },
      scenarios,
    };
  });
  return {
    metadata: { name, version: "0.1.0", packageName: `@${slug}/screens`, description: `Screens for ${name}.` },
    kit: `../examples/${slug}-kit/kit.json`,
    copy,
    copyRules: { noEmDash: true, curlyApostrophes: true },
    colors: [], spacing: [], radius: [], typography: [], components: [], flows: [],
    screens: specs,
  };
}

export const asModule = (design) =>
  `/** ${design.metadata.name.replaceAll("*/", "")}. Edit this file, or ask your agent to. See docs/DESIGNER.md. */\nexport default ${JSON.stringify(design, null, 2).replace(/^(\s*)"([A-Za-z_]\w*)":/gm, "$1$2:")};\n`;

function findEntry(path) {
  const full = resolve(path.trim().replace(/^~(?=\/)/, process.env.HOME ?? "~"));
  if (!existsSync(full)) throw new Error(`Nothing at ${full}.`);
  if (statSync(full).isFile()) return full;
  const file = join(full, "package.json");
  const pkg = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const main = pkg.exports?.["."] ?? pkg.exports;
  for (const c of [typeof main === "string" ? main : null, pkg.main, "src/index.tsx", "src/index.ts", "index.tsx", "index.ts"]) {
    if (c && /(?<!\.d)\.tsx?$/.test(c) && existsSync(join(full, c))) return join(full, c);
  }
  throw new Error(`Could not find a TypeScript entry file in ${full}. Pass the file itself, such as ${join(full, "src/index.ts")}.`);
}

function packageRoot(file) {
  for (let dir = dirname(file); dir !== dirname(dir); dir = dirname(dir)) if (existsSync(join(dir, "package.json"))) return dir;
  throw new Error(`No package.json above ${file}.`);
}

/** The preview loads the kit's source, which needs the kit's own dependencies. */
function requireInstalled(entry) {
  for (const dep of ["react", "react-native"]) {
    try { createRequire(entry).resolve(`${dep}/package.json`); }
    catch { throw new Error(`Your kit cannot find ${dep}. Install its dependencies in ${packageRoot(entry)}, then try again.`); }
  }
}

function run(what, command, args) {
  const r = spawnSync(command, args, { cwd: ROOT, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`${what} failed.\n${`${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n").slice(-25).join("\n")}`);
}
const json = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);

/** Creates everything, checks it, and undoes it all if a step fails. */
export function createApp({ name, screens, kitPath, keepCurrent }, log = console.log) {
  const slug = slugOf(name);
  const source = join(ROOT, `design/${slug}.ts`);
  const kitDir = join(ROOT, `examples/${slug}-kit`);
  const previewDir = join(ROOT, `examples/${slug}-preview`);
  const configFile = join(ROOT, "design.config.json");
  for (const p of [source, kitDir, previewDir]) if (existsSync(p)) throw new Error(`${relative(ROOT, p)} already exists. Pick another name.`);
  const entry = kitPath ? findEntry(kitPath) : null;
  if (entry) requireInstalled(entry);

  const before = [configFile, join(ROOT, "pnpm-lock.yaml")].map((p) => [p, readFileSync(p, "utf8")]);
  const cli = join(ROOT, "packages/cli/dist/cli.js");
  try {
    log("Preparing the tool...");
    run("Building ds", "pnpm", ["--filter", "@components/cli", "build"]);
    let manifest;
    let kitName = `@${slug}/kit`;
    let kitVersion = "workspace:*";
    if (entry) {
      log("Reading your component kit...");
      const temp = mkdtempSync(join(tmpdir(), "new-app-"));
      try {
        run("Reading the kit", process.execPath, [cli, "kit", "extract", entry, "--out", join(temp, "kit.json")]);
        manifest = JSON.parse(readFileSync(join(temp, "kit.json"), "utf8"));
      } finally { rmSync(temp, { recursive: true, force: true }); }
      kitName = manifest.packageName;
      kitVersion = `link:${relative(previewDir, realpathSync(packageRoot(entry)))}`;
    }
    const design = designFor({ name: name.trim(), slug, screens, manifest });

    log("Writing files...");
    mkdirSync(kitDir, { recursive: true });
    if (manifest) json(join(kitDir, "kit.json"), manifest);
    else {
      const starter = join(ROOT, "examples/basic-kit");
      cpSync(join(starter, "src"), join(kitDir, "src"), { recursive: true });
      cpSync(join(starter, "tsconfig.json"), join(kitDir, "tsconfig.json"));
      json(join(kitDir, "package.json"), { ...JSON.parse(readFileSync(join(starter, "package.json"), "utf8")), name: kitName });
      const kit = JSON.parse(readFileSync(join(starter, "kit.json"), "utf8"));
      json(join(kitDir, "kit.json"), { ...kit, packageName: kitName, components: kit.components.map((c) => ({ ...c, importSpecifier: kitName })) });
    }
    writeFileSync(source, asModule(design));

    const template = join(ROOT, "examples/kit-preview");
    mkdirSync(previewDir, { recursive: true });
    for (const f of ["App.tsx", "index.ts", "tsconfig.json"]) cpSync(join(template, f), join(previewDir, f));
    const metro = readFileSync(join(template, "metro.config.js"), "utf8");
    writeFileSync(join(previewDir, "metro.config.js"), entry
      ? metro.replace("module.exports = config;", `// The kit lives outside this repo.\nconfig.watchFolders.push(require("node:fs").realpathSync(require("node:path").join(__dirname, "node_modules", ${JSON.stringify(kitName)})));\n\nmodule.exports = config;`)
      : metro);
    const pkg = JSON.parse(readFileSync(join(template, "package.json"), "utf8"));
    delete pkg.dependencies["@example/kit"];
    json(join(previewDir, "package.json"), { ...pkg, name: `${slug}-preview`, dependencies: { ...pkg.dependencies, [kitName]: kitVersion } });
    const app = JSON.parse(readFileSync(join(template, "app.json"), "utf8"));
    json(join(previewDir, "app.json"), { expo: { ...app.expo, name: name.trim(), slug } });
    if (!keepCurrent) json(configFile, { source: `design/${slug}.ts`, out: `examples/${slug}-preview/generated`, preview: `examples/${slug}-preview` });

    log("Installing...");
    run("Installing", "pnpm", ["install", "--no-frozen-lockfile"]);
    log("Checking the design...");
    run("Building the design", process.execPath, [cli, "build", source, "--out", join(previewDir, "generated")]);
    run("Typechecking the preview", "pnpm", ["--filter", `${slug}-preview`, "design:check"]);
  } catch (error) {
    for (const p of [source, kitDir, previewDir]) rmSync(p, { recursive: true, force: true });
    for (const [p, text] of before) writeFileSync(p, text);
    throw new Error(`${error.message}\n\nNothing was created.`);
  }
  return { slug, ownKit: entry !== null };
}

async function ask() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const question = async (text, parse) => {
    for (;;) {
      try { return parse(await rl.question(text)); }
      catch (error) {
        if (error.code === "ABORT_ERR") throw error;
        console.log(`  ${error.message}`);
      }
    }
  };
  try {
    const name = await question("What is the app called? ", (a) => { slugOf(a); return a.trim(); });
    const screens = await question("Which screens does it start with? Separate with commas. (Home) ", screenNames);
    const kitPath = await question("Do you have your own component kit? Give its path, or press Enter for a starter kit. ", (a) => { if (a.trim()) requireInstalled(findEntry(a)); return a.trim() || undefined; });
    return { name, screens, kitPath };
  } finally { rl.close(); }
}

async function main() {
  const { values } = parseArgs({ options: {
    name: { type: "string" }, screens: { type: "string" }, kit: { type: "string" },
    "keep-current": { type: "boolean" }, help: { type: "boolean", short: "h" },
  } });
  if (values.help) return console.log(HELP);
  if (!values.name && !process.stdin.isTTY) throw new Error(`Needs --name when it cannot ask questions.\n\n${HELP}`);
  const answers = values.name ? { name: values.name, screens: screenNames(values.screens ?? ""), kitPath: values.kit } : await ask();
  const keepCurrent = values["keep-current"] ?? false;
  const { slug, ownKit } = createApp({ ...answers, keepCurrent });
  console.log(`
${answers.name} is ready.

  Design   design/${slug}.ts
  Kit      ${ownKit ? `examples/${slug}-kit/kit.json (describes your own kit)` : `examples/${slug}-kit`}
  Preview  examples/${slug}-preview

Next: ${keepCurrent ? `point design.config.json at it, then run pnpm design` : "pnpm design"}${ownKit ? `
If your kit needs providers, fonts or a theme, add them in examples/${slug}-preview/App.tsx.` : ""}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error.message); process.exit(1); });
}
