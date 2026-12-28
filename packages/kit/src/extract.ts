/**
 * TypeScript compiler-API based extractor for React component manifests.
 *
 * Usage:
 *   import { extractKit } from "@components/kit/extract";
 *   const manifest = extractKit({ entryFile, tsConfigPath, includeInherited });
 */

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import ts from "typescript";

import type { KitComponent, KitManifest, KitProp, PropKind } from "./index.js";

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export interface ExtractKitOptions {
  /** Absolute path to the entry TypeScript file. */
  entryFile: string;
  /** Absolute path to tsconfig.json (optional; falls back to nearest). */
  tsConfigPath?: string;
  /** Include props inherited from RN base types (default: false). */
  includeInherited?: boolean;
  /** Override package name (default: nearest package.json `name`). */
  packageName?: string;
}

export function extractKit(opts: ExtractKitOptions): KitManifest {
  const entryFile = resolve(opts.entryFile);
  kitRoot = findPackageRoot(dirname(entryFile));
  const tsConfigPath = opts.tsConfigPath
    ? resolve(opts.tsConfigPath)
    : findTsConfig(dirname(entryFile));

  const packageName = opts.packageName ?? findPackageName(dirname(entryFile));
  const importSpecifier = resolveImportSpecifier(entryFile, packageName);

  // -------------------------------------------------------------------------
  // Build TS program
  // -------------------------------------------------------------------------
  const configFile = ts.readConfigFile(tsConfigPath, (p) =>
    readFileSync(p, "utf8"),
  );
  if (configFile.error) {
    throw new Error(
      `tsconfig error: ${ts.flattenDiagnosticMessageText(configFile.error.messageText, "\n")}`,
    );
  }

  const parsedConfig = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    dirname(tsConfigPath),
  );

  // Always add the entry file even if it isn't in the tsconfig includes
  const fileNames = Array.from(
    new Set([...parsedConfig.fileNames, entryFile]),
  );

  const program = ts.createProgram(fileNames, {
    ...parsedConfig.options,
    // Suppress errors in dependency files (node_modules)
    skipLibCheck: true,
    noEmit: true,
  });

  const checker = program.getTypeChecker();
  const sourceFile = program.getSourceFile(entryFile);
  if (!sourceFile) {
    throw new Error(`Could not load source file: ${entryFile}`);
  }

  // -------------------------------------------------------------------------
  // Walk exports
  // -------------------------------------------------------------------------
  const moduleSymbol = checker.getSymbolAtLocation(sourceFile);
  if (!moduleSymbol) {
    return makeManifest(packageName, entryFile, importSpecifier, []);
  }

  const exports = checker.getExportsOfModule(moduleSymbol);
  const components: KitComponent[] = [];

  for (const sym of exports) {
    const component = tryExtractComponent(
      sym,
      checker,
      importSpecifier,
      opts.includeInherited ?? false,
    );
    if (component !== null) {
      components.push(component);
    }
  }

  return makeManifest(packageName, entryFile, importSpecifier, components);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeManifest(
  packageName: string,
  entryFile: string,
  _importSpecifier: string,
  components: KitComponent[],
): KitManifest {
  return {
    schemaVersion: 1,
    packageName,
    entryFile: toKitPath(entryFile),
    extractedAt: new Date().toISOString(),
    components,
  };
}

/** Package-relative path, so manifests are portable and contain no local paths. */
function toKitPath(fileName: string): string {
  const real = (p: string) => (existsSync(p) ? realpathSync(p) : p);
  return relative(real(kitRoot), real(fileName)).replaceAll("\\", "/");
}

function findTsConfig(startDir: string): string {
  let dir = startDir;
  for (let i = 0; i < 10; i++) {
    const candidate = resolve(dir, "tsconfig.json");
    try {
      readFileSync(candidate);
      return candidate;
    } catch {
      // keep walking up
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(
    `No tsconfig.json found starting from ${startDir}. Pass --tsconfig.`,
  );
}

function findPackageName(startDir: string): string {
  let dir = startDir;
  for (let i = 0; i < 10; i++) {
    const candidate = resolve(dir, "package.json");
    try {
      const pkg = JSON.parse(readFileSync(candidate, "utf8")) as {
        name?: string;
      };
      if (pkg.name) return pkg.name;
    } catch {
      // keep walking up
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return "unknown";
}

function resolveImportSpecifier(entryFile: string, packageName: string): string {
  // If the entry file is in a node_modules package, resolve the subpath from package.json exports
  const nmIdx = entryFile.lastIndexOf("/node_modules/");
  if (nmIdx !== -1) {
    const afterNm = entryFile.slice(nmIdx + "/node_modules/".length);
    // afterNm is like "@scope/pkg/src/index.ts" or "pkg/subdir/index.ts"
    // Find package root and package.json
    const pkgParts = afterNm.startsWith("@")
      ? afterNm.split("/").slice(0, 2).join("/")
      : (afterNm.split("/")[0] ?? afterNm);
    const pkgRoot = entryFile.slice(
      0,
      entryFile.lastIndexOf("/node_modules/") + "/node_modules/".length,
    ) + pkgParts;
    try {
      const pkgJson = JSON.parse(
        readFileSync(resolve(pkgRoot, "package.json"), "utf8"),
      ) as { name?: string; exports?: Record<string, unknown> };
      if (pkgJson.exports) {
        // Try to find which export key matches the entry file
        const relToRoot = entryFile.slice(pkgRoot.length);
        for (const [key, val] of Object.entries(pkgJson.exports)) {
          if (entryFileMatchesExport(relToRoot, val)) {
            const subpath = key === "." ? "" : key.slice(1); // remove leading "."
            return subpath ? `${pkgJson.name}${subpath}` : (pkgJson.name ?? packageName);
          }
        }
      }
      return pkgJson.name ?? packageName;
    } catch {
      // fall through
    }
  }
  return packageName;
}

function entryFileMatchesExport(relPath: string, exportVal: unknown): boolean {
  if (typeof exportVal === "string") {
    return relPath === exportVal || relPath.startsWith(exportVal.replace(/\*.*$/, ""));
  }
  if (typeof exportVal === "object" && exportVal !== null) {
    return Object.values(exportVal).some((v) => entryFileMatchesExport(relPath, v));
  }
  return false;
}

// ---------------------------------------------------------------------------
// Component detection
// ---------------------------------------------------------------------------

function tryExtractComponent(
  sym: ts.Symbol,
  checker: ts.TypeChecker,
  importSpecifier: string,
  includeInherited: boolean,
): KitComponent | null {
  const name = sym.getName();

  // Skip non-PascalCase exports (React components must start with uppercase)
  if (!/^[A-Z]/.test(name)) return null;
  // Skip type-only exports
  if (sym.flags & ts.SymbolFlags.TypeAlias) return null;
  if (sym.flags & ts.SymbolFlags.Interface) return null;

  const decls = sym.getDeclarations() ?? [];

  // Resolve through aliases
  let resolvedSym = sym;
  if (resolvedSym.flags & ts.SymbolFlags.Alias) {
    resolvedSym = checker.getAliasedSymbol(resolvedSym);
  }

  const type = checker.getTypeOfSymbol(resolvedSym);

  // Check if this looks like a React component
  if (!isLikelyReactComponent(type, checker)) return null;

  // Find the source file
  const sourceFile = getSourceFile(resolvedSym, decls);

  // Get JSDoc
  const jsDoc = extractJsDoc(resolvedSym);

  // Get props type
  const propsInfo = extractProps(type, checker, includeInherited);

  return {
    name,
    importSpecifier,
    sourceFile,
    jsDoc,
    props: propsInfo.props,
    inheritedPropCount: propsInfo.inheritedCount,
  };
}

function getSourceFile(sym: ts.Symbol, fallbackDecls: ts.Declaration[]): string {
  const decls = sym.getDeclarations() ?? fallbackDecls;
  if (decls.length > 0) {
    return toKitPath(decls[0]!.getSourceFile().fileName);
  }
  return "";
}

function extractJsDoc(sym: ts.Symbol): string | undefined {
  const docs = sym.getDocumentationComment(undefined);
  if (docs.length > 0) {
    const text = ts.displayPartsToString(docs).trim();
    if (text) return text;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Is-React-Component heuristic
// ---------------------------------------------------------------------------

const REACT_ELEMENT_NAMES = new Set([
  "ReactElement",
  "ReactNode",
  "JSX.Element",
  "Element",
  "ReactPortal",
  "ReactFragment",
  "ReactChild",
]);

const EXOTIC_WRAPPER_NAMES = new Set(["forwardRef", "memo"]);

function isLikelyReactComponent(type: ts.Type, checker: ts.TypeChecker): boolean {
  // Case 1: callable type whose return type is react-element-like
  const callSigs = type.getCallSignatures();
  if (callSigs.length > 0) {
    for (const sig of callSigs) {
      const ret = checker.getReturnTypeOfSignature(sig);
      if (isReactReturnType(ret, checker)) return true;
    }
  }

  // Case 2: object type with $$typeof (React exotic like forwardRef/memo result)
  if (hasExoticTypeof(type, checker)) return true;

  // Case 3: union containing callable variants
  if (type.isUnion()) {
    for (const member of type.types) {
      if (isLikelyReactComponent(member, checker)) return true;
    }
  }

  return false;
}

function isReactReturnType(type: ts.Type, checker: ts.TypeChecker): boolean {
  // null | undefined | ReactElement etc.
  if (type.flags & ts.TypeFlags.Null) return false;
  if (type.flags & ts.TypeFlags.Undefined) return false;

  if (type.isUnion()) {
    // If any member is a react element type, this is good
    return type.types.some((t) => isReactReturnType(t, checker));
  }

  const typeName = checker.typeToString(type);
  if (
    typeName.includes("ReactElement") ||
    typeName.includes("ReactNode") ||
    typeName.includes("JSX.Element") ||
    typeName.includes("Element") ||
    typeName.includes("ReactPortal") ||
    typeName.includes("ReactFragment")
  ) {
    return true;
  }

  // Check symbol name
  const sym = type.getSymbol();
  if (sym && REACT_ELEMENT_NAMES.has(sym.getName())) return true;

  return false;
}

function hasExoticTypeof(type: ts.Type, checker: ts.TypeChecker): boolean {
  // React exotic components (forwardRef, memo) have a $$typeof property
  const sym = type.getSymbol();
  if (!sym) return false;
  const props = checker.getPropertiesOfType(type);
  for (const p of props) {
    if (p.getName() === "$$typeof") return true;
    // Also check render property (ForwardRefExoticComponent)
    if (p.getName() === "render") return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Props extraction
// ---------------------------------------------------------------------------

// RN base prop interface names to skip
const RN_BASE_PROP_INTERFACES = new Set([
  "ViewProps",
  "TextProps",
  "TextInputProps",
  "ImageProps",
  "ScrollViewProps",
  "PressableProps",
  "TouchableOpacityProps",
  "TouchableHighlightProps",
  "TouchableWithoutFeedbackProps",
  "AccessibilityProps",
  "AccessibilityPropsAndroid",
  "AccessibilityPropsIOS",
  "ViewPropsAndroid",
  "ViewPropsIOS",
  "TextPropsAndroid",
  "TextPropsIOS",
  "FlatListProps",
  "SectionListProps",
  "VirtualizedListProps",
]);

// File path patterns that indicate inherited/base props
const RN_FILE_PATTERNS = [
  "react-native/Libraries",
  "react-native/index",
  "@types/react-native",
  "react-native-",
  "/react/index.d.ts",
  "/react/jsx-runtime",
  "node_modules/react/",
];

/** The kit's own package directory (real path); its declarations are never inherited. */
let kitRoot = "";

function findPackageRoot(start: string): string {
  let dir = start;
  for (;;) {
    if (existsSync(resolve(dir, "package.json"))) return realpathSync(dir);
    const parent = dirname(dir);
    if (parent === dir) return realpathSync(start);
    dir = parent;
  }
}

function isOwnFile(fileName: string): boolean {
  try {
    return realpathSync(fileName).startsWith(kitRoot + "/");
  } catch {
    return fileName.startsWith(kitRoot + "/");
  }
}

function isInheritedProp(
  propSym: ts.Symbol,
  checker: ts.TypeChecker,
): boolean {
  const decls = propSym.getDeclarations() ?? [];
  // General rule: a prop declared only outside the kit's own package, in
  // third-party types (node_modules), is inherited from a base component,
  // whatever library that is.
  if (
    decls.length > 0 &&
    decls.every((d) => {
      const f = d.getSourceFile().fileName;
      return !isOwnFile(f) && /[\\/]node_modules[\\/]/.test(f);
    })
  ) {
    return true;
  }
  for (const decl of decls) {
    const sf = decl.getSourceFile().fileName;
    if (RN_FILE_PATTERNS.some((p) => sf.includes(p))) {
      return true;
    }
    // Check if declared in an interface that is a known RN base
    const parent = decl.parent;
    if (
      parent &&
      (ts.isInterfaceDeclaration(parent) || ts.isTypeLiteralNode(parent))
    ) {
      const parentSym = checker.getSymbolAtLocation(
        ts.isInterfaceDeclaration(parent) ? parent.name : parent,
      );
      if (parentSym && RN_BASE_PROP_INTERFACES.has(parentSym.getName())) {
        return true;
      }
    }
  }
  return false;
}

interface PropsInfo {
  props: KitProp[];
  inheritedCount: number;
}

function extractProps(
  componentType: ts.Type,
  checker: ts.TypeChecker,
  includeInherited: boolean,
): PropsInfo {
  const propsType = getPropsType(componentType, checker);
  if (!propsType) return { props: [], inheritedCount: 0 };

  const props: KitProp[] = [];
  let inheritedCount = 0;

  // Avoid infinite loops on complex/recursive types
  const propSymbols = checker.getPropertiesOfType(propsType);
  for (const propSym of propSymbols) {
    const inherited = isInheritedProp(propSym, checker);
    if (inherited) {
      inheritedCount++;
      if (!includeInherited) continue;
    }

    const propName = propSym.getName();
    // Skip internal/private props
    if (propName.startsWith("_") || propName.startsWith("aria-")) continue;

    const optional =
      (propSym.flags & ts.SymbolFlags.Optional) !== 0;
    const required = !optional;

    const propType = checker.getTypeOfSymbol(propSym);
    const kind = classifyPropType(propName, propType, checker);

    props.push({ name: propName, required, prop: kind });
  }

  return { props, inheritedCount };
}

function getPropsType(
  componentType: ts.Type,
  checker: ts.TypeChecker,
): ts.Type | null {
  // Case 1: direct function signature
  const callSigs = componentType.getCallSignatures();
  if (callSigs.length > 0) {
    const sig = callSigs[0]!;
    const params = sig.getParameters();
    if (params.length > 0) {
      const firstParam = params[0]!;
      return checker.getTypeOfSymbol(firstParam);
    }
  }

  // Case 2: forwardRef / memo exotic - look for render signature or type parameter
  // ForwardRefExoticComponent<P> has a __isTSX internal but we can look at the
  // `defaultProps` property type or the render property
  const renderProp = componentType.getProperty("render");
  if (renderProp) {
    const renderType = checker.getTypeOfSymbol(renderProp);
    return getPropsType(renderType, checker);
  }

  // Case 3: union - take first member that has props
  if (componentType.isUnion()) {
    for (const t of componentType.types) {
      const p = getPropsType(t, checker);
      if (p) return p;
    }
  }

  // Case 4: Check string index type parameters via type arguments
  // ForwardRefExoticComponent<ButtonProps> - extract type arg
  const typeArgs = (componentType as ts.TypeReference).typeArguments;
  if (typeArgs && typeArgs.length > 0) {
    return typeArgs[0]!;
  }

  return null;
}

// ---------------------------------------------------------------------------
// Prop type classification
// ---------------------------------------------------------------------------

const NODE_TYPE_NAMES = new Set([
  "ReactNode",
  "ReactElement",
  "ReactChild",
  "ReactFragment",
  "ReactPortal",
  "JSXElementConstructor",
  "Element",
]);

const STYLE_TYPE_NAMES = [
  "StyleProp",
  "ViewStyle",
  "TextStyle",
  "ImageStyle",
  "AnimatedProps",
];

const RN_STYLE_PATTERNS = [
  "StyleProp<",
  "ViewStyle",
  "TextStyle",
  "ImageStyle",
  "StyleSheet",
];

function classifyPropType(
  propName: string,
  type: ts.Type,
  checker: ts.TypeChecker,
): PropKind {
  // Children is always a node
  if (propName === "children") return { kind: "node" };

  const typeStr = checker.typeToString(type);

  // --- style ---
  if (
    RN_STYLE_PATTERNS.some((p) => typeStr.includes(p)) ||
    STYLE_TYPE_NAMES.some((p) => typeStr.startsWith(p)) ||
    propName.toLowerCase().endsWith("style")
  ) {
    return { kind: "style" };
  }

  // --- node ---
  if (
    typeStr.includes("ReactNode") ||
    typeStr.includes("ReactElement") ||
    typeStr.includes("JSX.Element") ||
    typeStr === "ReactChild" ||
    typeStr === "ReactFragment"
  ) {
    return { kind: "node" };
  }

  // --- callback (check on union-stripped real type) ---
  const nonNullMembers = type.isUnion()
    ? type.types.filter(
        (t) => !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)),
      )
    : [type];

  const realType = nonNullMembers.length === 1 ? nonNullMembers[0]! : type;

  const callSigs = realType.getCallSignatures();
  if (callSigs.length > 0) {
    const sig = callSigs[0]!;
    const params = sig
      .getParameters()
      .map((p) => {
        const pType = checker.getTypeOfSymbol(p);
        return `${p.getName()}: ${checker.typeToString(pType)}`;
      })
      .join(", ");
    return { kind: "callback", params: `(${params}) => void` };
  }
  // Also handle union of callback | undefined
  if (
    type.isUnion() &&
    nonNullMembers.some((t) => t.getCallSignatures().length > 0)
  ) {
    const callMember = nonNullMembers.find((t) => t.getCallSignatures().length > 0)!;
    const sig = callMember.getCallSignatures()[0]!;
    const params = sig
      .getParameters()
      .map((p) => {
        const pType = checker.getTypeOfSymbol(p);
        return `${p.getName()}: ${checker.typeToString(pType)}`;
      })
      .join(", ");
    return { kind: "callback", params: `(${params}) => void` };
  }

  // --- boolean: check for boolean/BooleanLiteral in non-null members ---
  const isBooleanLike =
    nonNullMembers.length > 0 &&
    nonNullMembers.every(
      (t) =>
        !!(t.flags & ts.TypeFlags.Boolean) ||
        !!(t.flags & ts.TypeFlags.BooleanLiteral),
    );
  if (isBooleanLike) {
    return { kind: "boolean" };
  }

  // --- number ---
  const isNumberLike =
    nonNullMembers.length === 1 &&
    (!!(nonNullMembers[0]!.flags & ts.TypeFlags.Number) ||
      checker.typeToString(nonNullMembers[0]!) === "number");
  if (isNumberLike) {
    return { kind: "number" };
  }

  // --- string ---
  const isStringLike =
    nonNullMembers.length === 1 &&
    (!!(nonNullMembers[0]!.flags & ts.TypeFlags.String) ||
      checker.typeToString(nonNullMembers[0]!) === "string");
  if (isStringLike) {
    return { kind: "string" };
  }

  // --- enum (literal union of strings or numbers) ---
  // Check on the original type (which may include undefined - we filter inside)
  if (type.isUnion()) {
    const vals = extractLiteralUnionValues(type);
    if (vals !== null) {
      return { kind: "enum", values: vals };
    }
  }
  // Single literal (required enum with one value)
  if (type.isStringLiteral()) {
    return { kind: "enum", values: [type.value] };
  }
  if (type.isNumberLiteral()) {
    return { kind: "enum", values: [type.value] };
  }
  if (realType.isStringLiteral()) {
    return { kind: "enum", values: [realType.value] };
  }
  if (realType.isNumberLiteral()) {
    return { kind: "enum", values: [realType.value] };
  }
  // Multi-literal union after stripping undefined
  if (realType.isUnion()) {
    const vals = extractLiteralUnionValues(realType);
    if (vals !== null) {
      return { kind: "enum", values: vals };
    }
  }

  return { kind: "other", typeText: typeStr };
}

function isCallbackType(type: ts.Type, checker: ts.TypeChecker): boolean {
  if (type.isUnion()) {
    return type.types.some(
      (t) =>
        !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)) &&
        t.getCallSignatures().length > 0,
    );
  }
  return false;
}

function stripUndefined(type: ts.Type): ts.Type {
  if (!type.isUnion()) return type;
  const members = type.types.filter(
    (t) =>
      !(t.flags & ts.TypeFlags.Undefined) && !(t.flags & ts.TypeFlags.Null),
  );
  if (members.length === 1) return members[0]!;
  // Return a fake union-like by just picking the first non-undefined member
  // For classification purposes this is fine
  return members[0] ?? type;
}

function extractLiteralUnionValues(
  type: ts.Type,
): Array<string | number> | null {
  if (!type.isUnion()) return null;
  const values: Array<string | number> = [];
  for (const t of type.types) {
    if (t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)) continue;
    if (t.isStringLiteral()) {
      values.push(t.value);
    } else if (t.isNumberLiteral()) {
      values.push(t.value);
    } else if (t.flags & ts.TypeFlags.BooleanLiteral) {
      // boolean literal - true or false - this is a boolean not an enum
      return null;
    } else {
      // Non-literal member => not an enum
      return null;
    }
  }
  return values.length > 0 ? values : null;
}
