import type {
  BannerComponent,
  ButtonComponent,
  ComponentDefinition,
  DesignSystem,
  FieldComponent,
  Flow,
  FlowButtonElement,
  FlowElement,
  FlowFieldElement,
  FlowInputElement,
  FlowListElement,
  FlowRowElement,
  FlowScreen,
  FlowSegmentedElement,
  FlowTextElement,
  InputComponent,
  ListRowComponent,
  SegmentedComponent,
  SheetComponent,
  ChartComponent,
  StateViewComponent,
  SurfaceComponent,
  TextComponent,
  ToggleRowComponent,
} from "@components/schema";
import { designSystemSchema } from "@components/schema";
import type { KitManifest } from "@components/kit";
import { validateKitScreens, validateCopyRules } from "./kitScreens.js";

export type ValidationIssue = {
  path: string;
  message: string;
};

export type ValidationResult =
  | { ok: true; designSystem: DesignSystem }
  | { ok: false; issues: ValidationIssue[] };

/** Export names the generated package reserves for itself. */
const RESERVED_COMPONENT_NAMES = new Set([
  "Theme",
  "Tokens",
  "FontWeight",
  "TextStyleToken",
  "Gallery",
  "CustomComponentsProvider",
  "CustomComponents",
]);

/**
 * Validate a raw design-system document: schema shape first, then
 * cross-reference rules (unique names, resolvable token references,
 * resolvable default variants).
 *
 * Pass `kitManifest` when the source has `kit:` and screens; the validator
 * uses it to check rails 1-5. Without it kit-screen rails are skipped.
 */
export function validateDesignSystem(input: unknown, kitManifest?: KitManifest): ValidationResult {
  const parsed = designSystemSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    };
  }

  const designSystem = parsed.data;
  const issues: ValidationIssue[] = [
    ...uniqueNameIssues(designSystem),
    ...componentIssues(designSystem),
    ...flowIssues(designSystem),
    ...(designSystem.copy && designSystem.copyRules
      ? validateCopyRules(designSystem.copy, designSystem.copyRules)
      : []),
    ...(designSystem.screens && kitManifest
      ? validateKitScreens(designSystem.screens, {
          kit: kitManifest,
          copy: designSystem.copy ?? {},
          copyRules: designSystem.copyRules,
        })
      : []),
  ];

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return { ok: true, designSystem };
}

function uniqueNameIssues(designSystem: DesignSystem): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  const groups = [
    ["colors", designSystem.colors],
    ["spacing", designSystem.spacing],
    ["radius", designSystem.radius],
    ["typography", designSystem.typography],
    ["components", designSystem.components],
    ["flows", designSystem.flows],
  ] as const;

  for (const [group, definitions] of groups) {
    const seen = new Set<string>();
    definitions.forEach((definition, index) => {
      if (seen.has(definition.name)) {
        issues.push({
          path: `${group}.${index}.name`,
          message: `Duplicate ${group} name '${definition.name}'.`,
        });
      }
      seen.add(definition.name);
    });
  }

  return issues;
}

type TokenIndex = {
  colors: Set<string>;
  spacing: Set<string>;
  radius: Set<string>;
  typography: Set<string>;
};

function componentIssues(designSystem: DesignSystem): ValidationIssue[] {
  const tokens: TokenIndex = {
    colors: new Set(designSystem.colors.map((token) => token.name)),
    spacing: new Set(designSystem.spacing.map((token) => token.name)),
    radius: new Set(designSystem.radius.map((token) => token.name)),
    typography: new Set(designSystem.typography.map((token) => token.name)),
  };

  return designSystem.components.flatMap((component, index) =>
    singleComponentIssues(component, `components.${index}`, tokens),
  );
}

function singleComponentIssues(
  component: ComponentDefinition,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (RESERVED_COMPONENT_NAMES.has(component.name)) {
    issues.push({
      path: `${path}.name`,
      message: `'${component.name}' is reserved by the generated package. Choose another component name.`,
    });
  }

  switch (component.archetype) {
    case "button":
      issues.push(...buttonIssues(component, path, tokens));
      break;
    case "text":
      issues.push(...textIssues(component, path, tokens));
      break;
    case "surface":
      issues.push(...surfaceIssues(component, path, tokens));
      break;
    case "listRow":
      issues.push(...listRowIssues(component, path, tokens));
      break;
    case "field":
      issues.push(...fieldIssues(component, path, tokens));
      break;
    case "toggleRow":
      issues.push(...toggleRowIssues(component, path, tokens));
      break;
    case "stateView":
      issues.push(...stateViewIssues(component, path, tokens));
      break;
    case "input":
      issues.push(...inputIssues(component, path, tokens));
      break;
    case "segmented":
      issues.push(...segmentedIssues(component, path, tokens));
      break;
    case "banner":
      issues.push(...bannerIssues(component, path, tokens));
      break;
    case "sheet":
      issues.push(...sheetIssues(component, path, tokens));
      break;
    case "chart":
      issues.push(...chartIssues(component, path, tokens));
      break;
    case "custom":
      // No token references; the prop contract is validated where elements
      // use the component.
      break;
  }

  return issues;
}

function listRowIssues(
  component: ListRowComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const style = component.style;
  const stylePath = `${path}.style`;

  return [
    ...referenceIssue(tokens.typography, "typography", style.titleTypography, `${stylePath}.titleTypography`),
    ...referenceIssue(tokens.typography, "typography", style.subtitleTypography, `${stylePath}.subtitleTypography`),
    ...referenceIssue(tokens.typography, "typography", style.valueTypography, `${stylePath}.valueTypography`),
    ...referenceIssue(tokens.typography, "typography", style.deltaTypography, `${stylePath}.deltaTypography`),
    ...referenceIssue(tokens.colors, "colors", style.titleColor, `${stylePath}.titleColor`),
    ...referenceIssue(tokens.colors, "colors", style.subtitleColor, `${stylePath}.subtitleColor`),
    ...referenceIssue(tokens.colors, "colors", style.valueColor, `${stylePath}.valueColor`),
    ...referenceIssue(tokens.colors, "colors", style.posColor, `${stylePath}.posColor`),
    ...referenceIssue(tokens.colors, "colors", style.negColor, `${stylePath}.negColor`),
    ...referenceIssue(tokens.colors, "colors", style.separatorColor, `${stylePath}.separatorColor`),
    ...referenceIssue(tokens.spacing, "spacing", style.paddingVertical, `${stylePath}.paddingVertical`),
    ...referenceIssue(tokens.spacing, "spacing", style.gap, `${stylePath}.gap`),
  ];
}

function fieldIssues(
  component: FieldComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const style = component.style;
  const stylePath = `${path}.style`;

  return [
    ...referenceIssue(tokens.typography, "typography", style.labelTypography, `${stylePath}.labelTypography`),
    ...referenceIssue(tokens.typography, "typography", style.valueTypography, `${stylePath}.valueTypography`),
    ...referenceIssue(tokens.typography, "typography", style.hintTypography, `${stylePath}.hintTypography`),
    ...referenceIssue(tokens.colors, "colors", style.labelColor, `${stylePath}.labelColor`),
    ...referenceIssue(tokens.colors, "colors", style.valueColor, `${stylePath}.valueColor`),
    ...referenceIssue(tokens.colors, "colors", style.placeholderColor, `${stylePath}.placeholderColor`),
    ...referenceIssue(tokens.colors, "colors", style.hintColor, `${stylePath}.hintColor`),
    ...referenceIssue(tokens.colors, "colors", style.background, `${stylePath}.background`),
    ...referenceIssue(tokens.radius, "radius", style.radius, `${stylePath}.radius`),
    ...referenceIssue(tokens.spacing, "spacing", style.padding, `${stylePath}.padding`),
    ...referenceIssue(tokens.spacing, "spacing", style.gap, `${stylePath}.gap`),
  ];
}

function toggleRowIssues(
  component: ToggleRowComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const style = component.style;
  const stylePath = `${path}.style`;

  return [
    ...referenceIssue(tokens.typography, "typography", style.titleTypography, `${stylePath}.titleTypography`),
    ...referenceIssue(tokens.typography, "typography", style.subtitleTypography, `${stylePath}.subtitleTypography`),
    ...referenceIssue(tokens.colors, "colors", style.titleColor, `${stylePath}.titleColor`),
    ...referenceIssue(tokens.colors, "colors", style.subtitleColor, `${stylePath}.subtitleColor`),
    ...referenceIssue(tokens.colors, "colors", style.onColor, `${stylePath}.onColor`),
    ...referenceIssue(tokens.colors, "colors", style.offColor, `${stylePath}.offColor`),
    ...referenceIssue(tokens.colors, "colors", style.knobColor, `${stylePath}.knobColor`),
    ...referenceIssue(tokens.colors, "colors", style.separatorColor, `${stylePath}.separatorColor`),
    ...referenceIssue(tokens.spacing, "spacing", style.paddingVertical, `${stylePath}.paddingVertical`),
    ...referenceIssue(tokens.spacing, "spacing", style.gap, `${stylePath}.gap`),
  ];
}

function stateViewIssues(
  component: StateViewComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const style = component.style;
  const stylePath = `${path}.style`;

  return [
    ...referenceIssue(tokens.typography, "typography", style.titleTypography, `${stylePath}.titleTypography`),
    ...referenceIssue(tokens.typography, "typography", style.descriptionTypography, `${stylePath}.descriptionTypography`),
    ...referenceIssue(tokens.colors, "colors", style.titleColor, `${stylePath}.titleColor`),
    ...referenceIssue(tokens.colors, "colors", style.descriptionColor, `${stylePath}.descriptionColor`),
    ...referenceIssue(tokens.colors, "colors", style.glyphBackground, `${stylePath}.glyphBackground`),
    ...referenceIssue(tokens.colors, "colors", style.glyphColor, `${stylePath}.glyphColor`),
    ...referenceIssue(tokens.spacing, "spacing", style.gap, `${stylePath}.gap`),
    ...referenceIssue(tokens.spacing, "spacing", style.paddingVertical, `${stylePath}.paddingVertical`),
  ];
}

function inputIssues(
  component: InputComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const style = component.style;
  const stylePath = `${path}.style`;

  return [
    ...referenceIssue(tokens.typography, "typography", style.labelTypography, `${stylePath}.labelTypography`),
    ...referenceIssue(tokens.typography, "typography", style.valueTypography, `${stylePath}.valueTypography`),
    ...referenceIssue(tokens.typography, "typography", style.helperTypography, `${stylePath}.helperTypography`),
    ...referenceIssue(tokens.colors, "colors", style.labelColor, `${stylePath}.labelColor`),
    ...referenceIssue(tokens.colors, "colors", style.valueColor, `${stylePath}.valueColor`),
    ...referenceIssue(tokens.colors, "colors", style.placeholderColor, `${stylePath}.placeholderColor`),
    ...referenceIssue(tokens.colors, "colors", style.helperColor, `${stylePath}.helperColor`),
    ...referenceIssue(tokens.colors, "colors", style.errorColor, `${stylePath}.errorColor`),
    ...referenceIssue(tokens.colors, "colors", style.background, `${stylePath}.background`),
    ...referenceIssue(tokens.colors, "colors", style.borderColor, `${stylePath}.borderColor`),
    ...referenceIssue(tokens.colors, "colors", style.focusBorderColor, `${stylePath}.focusBorderColor`),
    ...referenceIssue(tokens.radius, "radius", style.radius, `${stylePath}.radius`),
    ...referenceIssue(tokens.spacing, "spacing", style.padding, `${stylePath}.padding`),
    ...referenceIssue(tokens.spacing, "spacing", style.gap, `${stylePath}.gap`),
  ];
}

function segmentedIssues(
  component: SegmentedComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const style = component.style;
  const stylePath = `${path}.style`;

  return [
    ...referenceIssue(tokens.typography, "typography", style.typography, `${stylePath}.typography`),
    ...referenceIssue(tokens.colors, "colors", style.color, `${stylePath}.color`),
    ...referenceIssue(tokens.colors, "colors", style.selectedColor, `${stylePath}.selectedColor`),
    ...referenceIssue(tokens.colors, "colors", style.background, `${stylePath}.background`),
    ...referenceIssue(tokens.colors, "colors", style.selectedBackground, `${stylePath}.selectedBackground`),
    ...referenceIssue(tokens.radius, "radius", style.radius, `${stylePath}.radius`),
    ...referenceIssue(tokens.spacing, "spacing", style.padding, `${stylePath}.padding`),
    ...referenceIssue(tokens.spacing, "spacing", style.gap, `${stylePath}.gap`),
  ];
}

function buttonIssues(
  component: ButtonComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const variantNames = Object.keys(component.variants);

  if (variantNames.length === 0) {
    issues.push({
      path: `${path}.variants`,
      message: `Button '${component.name}' needs at least one variant.`,
    });
  }

  if (variantNames.length > 0 && component.variants[component.defaultVariant] === undefined) {
    issues.push({
      path: `${path}.defaultVariant`,
      message: `Default variant '${component.defaultVariant}' is not defined in variants (${variantNames.join(", ")}).`,
    });
  }

  for (const [variantName, variant] of Object.entries(component.variants)) {
    const variantPath = `${path}.variants.${variantName}`;
    issues.push(
      ...referenceIssue(tokens.colors, "colors", variant.background, `${variantPath}.background`),
      ...referenceIssue(tokens.colors, "colors", variant.foreground, `${variantPath}.foreground`),
      ...referenceIssue(tokens.colors, "colors", variant.borderColor, `${variantPath}.borderColor`),
      ...referenceIssue(tokens.typography, "typography", variant.typography, `${variantPath}.typography`),
      ...referenceIssue(tokens.radius, "radius", variant.radius, `${variantPath}.radius`),
      ...referenceIssue(tokens.spacing, "spacing", variant.paddingHorizontal, `${variantPath}.paddingHorizontal`),
      ...referenceIssue(tokens.spacing, "spacing", variant.paddingVertical, `${variantPath}.paddingVertical`),
    );
  }

  return issues;
}

function textIssues(
  component: TextComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const roleNames = Object.keys(component.roles);

  if (roleNames.length === 0) {
    issues.push({
      path: `${path}.roles`,
      message: `Text component '${component.name}' needs at least one role.`,
    });
  }

  if (roleNames.length > 0 && component.roles[component.defaultRole] === undefined) {
    issues.push({
      path: `${path}.defaultRole`,
      message: `Default role '${component.defaultRole}' is not defined in roles (${roleNames.join(", ")}).`,
    });
  }

  for (const [roleName, role] of Object.entries(component.roles)) {
    const rolePath = `${path}.roles.${roleName}`;
    issues.push(
      ...referenceIssue(tokens.typography, "typography", role.typography, `${rolePath}.typography`),
      ...referenceIssue(tokens.colors, "colors", role.color, `${rolePath}.color`),
    );
  }

  return issues;
}

function surfaceIssues(
  component: SurfaceComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const variantNames = Object.keys(component.variants);

  if (variantNames.length === 0) {
    issues.push({
      path: `${path}.variants`,
      message: `Surface '${component.name}' needs at least one variant.`,
    });
  }

  if (variantNames.length > 0 && component.variants[component.defaultVariant] === undefined) {
    issues.push({
      path: `${path}.defaultVariant`,
      message: `Default variant '${component.defaultVariant}' is not defined in variants (${variantNames.join(", ")}).`,
    });
  }

  for (const [variantName, variant] of Object.entries(component.variants)) {
    const variantPath = `${path}.variants.${variantName}`;
    issues.push(
      ...referenceIssue(tokens.colors, "colors", variant.background, `${variantPath}.background`),
      ...referenceIssue(tokens.colors, "colors", variant.borderColor, `${variantPath}.borderColor`),
      ...referenceIssue(tokens.radius, "radius", variant.radius, `${variantPath}.radius`),
      ...referenceIssue(tokens.spacing, "spacing", variant.padding, `${variantPath}.padding`),
      ...referenceIssue(tokens.spacing, "spacing", variant.gap, `${variantPath}.gap`),
    );
  }

  return issues;
}

function chartIssues(
  component: ChartComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const style = component.style;
  const stylePath = `${path}.style`;

  return [
    ...referenceIssue(tokens.colors, "colors", style.lineColor, `${stylePath}.lineColor`),
    ...referenceIssue(tokens.colors, "colors", style.posColor, `${stylePath}.posColor`),
    ...referenceIssue(tokens.colors, "colors", style.negColor, `${stylePath}.negColor`),
    ...referenceIssue(tokens.colors, "colors", style.baselineColor, `${stylePath}.baselineColor`),
    ...referenceIssue(tokens.colors, "colors", style.background, `${stylePath}.background`),
    ...referenceIssue(tokens.radius, "radius", style.radius, `${stylePath}.radius`),
    ...referenceIssue(tokens.spacing, "spacing", style.padding, `${stylePath}.padding`),
  ];
}

function sheetIssues(
  component: SheetComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const style = component.style;
  const stylePath = `${path}.style`;

  return [
    ...referenceIssue(tokens.colors, "colors", style.background, `${stylePath}.background`),
    ...referenceIssue(tokens.colors, "colors", style.scrimColor, `${stylePath}.scrimColor`),
    ...referenceIssue(tokens.colors, "colors", style.handleColor, `${stylePath}.handleColor`),
    ...referenceIssue(tokens.typography, "typography", style.titleTypography, `${stylePath}.titleTypography`),
    ...referenceIssue(tokens.colors, "colors", style.titleColor, `${stylePath}.titleColor`),
    ...referenceIssue(tokens.radius, "radius", style.radius, `${stylePath}.radius`),
    ...referenceIssue(tokens.spacing, "spacing", style.padding, `${stylePath}.padding`),
    ...referenceIssue(tokens.spacing, "spacing", style.gap, `${stylePath}.gap`),
  ];
}

function bannerIssues(
  component: BannerComponent,
  path: string,
  tokens: TokenIndex,
): ValidationIssue[] {
  const style = component.style;
  const stylePath = `${path}.style`;

  const issues: ValidationIssue[] = [
    ...referenceIssue(tokens.typography, "typography", style.titleTypography, `${stylePath}.titleTypography`),
    ...referenceIssue(tokens.typography, "typography", style.bodyTypography, `${stylePath}.bodyTypography`),
    ...referenceIssue(tokens.colors, "colors", style.titleColor, `${stylePath}.titleColor`),
    ...referenceIssue(tokens.colors, "colors", style.bodyColor, `${stylePath}.bodyColor`),
    ...referenceIssue(tokens.colors, "colors", style.background, `${stylePath}.background`),
    ...referenceIssue(tokens.colors, "colors", style.borderColor, `${stylePath}.borderColor`),
    ...referenceIssue(tokens.colors, "colors", style.glyphColor, `${stylePath}.glyphColor`),
    ...referenceIssue(tokens.radius, "radius", style.radius, `${stylePath}.radius`),
    ...referenceIssue(tokens.spacing, "spacing", style.padding, `${stylePath}.padding`),
    ...referenceIssue(tokens.spacing, "spacing", style.gap, `${stylePath}.gap`),
  ];

  if (style.tones !== undefined) {
    for (const [toneName, override] of Object.entries(style.tones)) {
      const tonePath = `${stylePath}.tones.${toneName}`;
      issues.push(
        ...referenceIssue(tokens.colors, "colors", override.background, `${tonePath}.background`),
        ...referenceIssue(tokens.colors, "colors", override.titleColor, `${tonePath}.titleColor`),
        ...referenceIssue(tokens.colors, "colors", override.bodyColor, `${tonePath}.bodyColor`),
        ...referenceIssue(tokens.colors, "colors", override.borderColor, `${tonePath}.borderColor`),
        ...referenceIssue(tokens.colors, "colors", override.glyphColor, `${tonePath}.glyphColor`),
      );
    }
  }

  return issues;
}

function referenceIssue(
  defined: Set<string>,
  group: string,
  reference: string | undefined,
  path: string,
): ValidationIssue[] {
  if (reference === undefined || defined.has(reference)) {
    return [];
  }

  const known = [...defined].join(", ") || "none defined";
  return [
    {
      path,
      message: `Unknown ${group} token '${reference}'. Known ${group} tokens: ${known}.`,
    },
  ];
}

// ---------------------------------------------------------------------------
// Wireframe flows
// ---------------------------------------------------------------------------

function flowIssues(designSystem: DesignSystem): ValidationIssue[] {
  const components = new Map(
    designSystem.components.map((component) => [component.name, component]),
  );

  return designSystem.flows.flatMap((flow, index) =>
    singleFlowIssues(flow, `flows.${index}`, components),
  );
}

function singleFlowIssues(
  flow: Flow,
  path: string,
  components: Map<string, ComponentDefinition>,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const screenNames = Object.keys(flow.screens);
  const contextSlots = new Set(Object.keys(flow.context ?? {}));
  // Separate list slots from scalar slots.
  const listSlots = new Set(
    Object.entries(flow.context ?? {})
      .filter(([, def]) => "list" in def)
      .map(([k]) => k),
  );

  if (screenNames.length === 0) {
    issues.push({
      path: `${path}.screens`,
      message: `Flow '${flow.name}' needs at least one screen.`,
    });
    return issues;
  }

  if (flow.screens[flow.initial] === undefined) {
    issues.push({
      path: `${path}.initial`,
      message: `Initial screen '${flow.initial}' is not defined in screens (${screenNames.join(", ")}).`,
    });
  }

  // Dead error banners: a designed banner for a code that no task ever routes
  // to this screen can never render (e.g. a renamed service error code).
  for (const [screenName, screen] of Object.entries(flow.screens)) {
    for (const code of Object.keys(screen.errors ?? {})) {
      if (code === "default") continue;
      const rangeCodes = collectAllInputs(screen).some(
        ({ element }) => element.validateOn !== undefined && (element.min !== undefined || element.max !== undefined),
      )
        ? ["tooLow", "tooHigh"]
        : [];
      const routed =
        rangeCodes.includes(code) ||
        Object.values(flow.screens).some((s) => s.task !== undefined && s.task.onError[code] === screenName);
      if (!routed) {
        issues.push({
          path: `${path}.screens.${screenName}.errors.${code}`,
          message: `Error banner '${code}' on '${screenName}' can never show: no task routes '${code}' to '${screenName}'. Add '${code}: "${screenName}"' to a task's onError, or remove the banner.`,
        });
      }
    }
  }

  for (const [screenName, screen] of Object.entries(flow.screens)) {
    const screenPath = `${path}.screens.${screenName}`;

    // Copy that interpolates {slot} must name a declared context slot.
    {
      const declared = Object.keys(flow.context ?? {});
      const strings: string[] = [];
      const collect = (el: (typeof screen.elements)[number]) => {
        if (el.kind === "text") strings.push(el.text);
        if (el.kind === "row") strings.push(el.title, el.subtitle ?? "", el.value ?? "");
        if (el.kind === "surface") el.children.forEach((c) => collect(c as (typeof screen.elements)[number]));
      };
      screen.elements.forEach(collect);
      for (const str of strings) {
        for (const m of str.matchAll(/\{([a-z][a-zA-Z0-9]*)\}/g)) {
          if (!declared.includes(m[1]!)) {
            issues.push({
              path: screenPath,
              message: `Copy '${str}' interpolates '{${m[1]}}', which is not a context slot (${declared.join(", ") || "none declared"}). Add it to flow.context or remove the braces.`,
            });
          }
        }
      }
    }

    // Non-task screens must have at least one element.
    if (screen.task === undefined && screen.elements.length === 0) {
      issues.push({
        path: `${screenPath}.elements`,
        message: `Screen '${screenName}' has no elements. Add at least one element, or add a 'task' to make it an async interstitial.`,
      });
    }

    // -----------------------------------------------------------------------
    // Task validation
    // -----------------------------------------------------------------------
    if (screen.task !== undefined) {
      const { service, onDone, onError, result } = screen.task;
      const taskPath = `${screenPath}.task`;

      // result must be a list slot.
      if (result !== undefined) {
        if (!listSlots.has(result)) {
          const known = [...listSlots].join(", ") || "none declared";
          issues.push({
            path: `${taskPath}.result`,
            message: `task.result '${result}' is not a list context slot (${known}). Declare it in flow.context as { ${result}: { list: true } }.`,
          });
        }
      }

      // onDone target must exist.
      if (flow.screens[onDone] === undefined) {
        issues.push({
          path: `${taskPath}.onDone`,
          message: `task.onDone target '${onDone}' is not a screen in flow '${flow.name}' (${screenNames.join(", ")}).`,
        });
      }

      // Every onError target must exist.
      for (const [code, target] of Object.entries(onError)) {
        if (flow.screens[target] === undefined) {
          issues.push({
            path: `${taskPath}.onError.${code}`,
            message: `task.onError['${code}'] target '${target}' is not a screen in flow '${flow.name}' (${screenNames.join(", ")}).`,
          });
        }
      }

      // Task screens must NOT have bound inputs.
      const boundInputs = collectBoundInputs(screen);
      if (boundInputs.length > 0) {
        issues.push({
          path: `${taskPath}`,
          message: `Screen '${screenName}' has a task and bound input(s) (${boundInputs.map((e) => e.bind).join(", ")}). Task screens may not carry bound inputs; move them to a sibling screen.`,
        });
      }

      // The service name is informational; collected for telemetry purposes.
      void service;
    }

    // -----------------------------------------------------------------------
    // Bound-input validation
    // -----------------------------------------------------------------------
    const allInputs = collectAllInputs(screen);
    for (const { element, elemPath } of allInputs) {
      if (element.bind !== undefined) {
        if (!contextSlots.has(element.bind)) {
          const known = [...contextSlots].join(", ") || "none declared";
          issues.push({
            path: elemPath,
            message: `Input bind '${element.bind}' is not declared in flow.context (${known}). Add { ${element.bind}: { initial: "" } } to flow.context.`,
          });
        }
        if ((element.min !== undefined || element.max !== undefined) && element.validateOn === undefined) {
          issues.push({
            path: elemPath,
            message: `Input '${element.bind}' sets min/max but no validateOn: name the screen event that should run the range check (e.g. "CONTINUE").`,
          });
        }
        if (element.validateOn !== undefined && screen.on[element.validateOn] === undefined) {
          issues.push({
            path: elemPath,
            message: `Input validateOn '${element.validateOn}' has no transition on screen '${screenName}'. Known events: ${Object.keys(screen.on).join(", ") || "none"}.`,
          });
        }
        if (element.submitEvent !== undefined && (element.maxLength === undefined || element.pattern === undefined)) {
          issues.push({
            path: elemPath,
            message: `Input submitEvent '${element.submitEvent}' requires both 'pattern' and 'maxLength': auto-submit fires when the value is exactly maxLength allowed characters. Without a bounded length it would fire on every keystroke (e.g. sending a code per letter of an email). Add maxLength, or remove submitEvent and use a button.`,
          });
        }
        if (element.submitEvent !== undefined && screen.on[element.submitEvent] === undefined) {
          // Also check that it's not an onDone/onError handled by task (task
          // screens are already excluded from having bound inputs above).
          issues.push({
            path: elemPath,
            message: `Input submitEvent '${element.submitEvent}' has no transition on screen '${screenName}'. Add '${element.submitEvent}' to screen.on.`,
          });
        }
      }
    }

    // -----------------------------------------------------------------------
    // Bound-segmented validation
    // -----------------------------------------------------------------------
    const allSegmented = collectAllSegmented(screen);
    for (const { element: seg, elemPath } of allSegmented) {
      if (seg.bind !== undefined) {
        if (listSlots.has(seg.bind) || !contextSlots.has(seg.bind)) {
          const known = [...contextSlots].filter((s) => !listSlots.has(s)).join(", ") || "none declared";
          issues.push({
            path: `${screenPath}.${elemPath}`,
            message: `Segmented bind '${seg.bind}' is not a scalar context slot (${known}). Add { ${seg.bind}: { initial: "<one of: ${seg.options.join(", ")}>"> } to flow.context.`,
          });
        } else {
          // The slot's initial value must be one of the options.
          const slotDef = flow.context?.[seg.bind];
          if (slotDef !== undefined && "initial" in slotDef) {
            const initial = (slotDef as { initial: string }).initial;
            if (!seg.options.includes(initial)) {
              issues.push({
                path: `${screenPath}.${elemPath}`,
                message: `Segmented bind '${seg.bind}': flow.context.${seg.bind}.initial is '${initial}' which is not one of the segmented options (${seg.options.join(", ")}). Set initial to a valid option.`,
              });
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Transition / trigger rail (extended for tasks + submitEvents + lists)
    // -----------------------------------------------------------------------
    // Build the set of event sources on this screen:
    // 1. Buttons and pressable rows
    // 2. submitEvent on bound inputs
    // 3. list elements with an event
    // task onDone/onError are machine-driven, so they DO NOT need a trigger.
    const triggers = collectTriggers(screen.elements);
    const submitEvents = collectSubmitEvents(screen.elements);
    const listEvents = collectListEvents(screen.elements);
    const triggerEvents = new Set([
      ...triggers.map((t) => t.event),
      ...submitEvents,
      ...listEvents,
    ]);
    // task onDone/onError are exempt from needing a UI trigger.
    const machineEvents = new Set<string>();
    if (screen.task !== undefined) {
      machineEvents.add(screen.task.onDone);
      for (const target of Object.values(screen.task.onError)) {
        void target; // values aren't events
      }
      // onDone and onError targets are machine-driven; they are NOT listed in
      // screen.on, so we must not check them here.
    }

    for (const [event, target] of Object.entries(screen.on)) {
      if (flow.screens[target] === undefined) {
        issues.push({
          path: `${screenPath}.on.${event}`,
          message: `Transition target '${target}' is not a screen in flow '${flow.name}' (${screenNames.join(", ")}).`,
        });
      }
      if (!triggerEvents.has(event)) {
        issues.push({
          path: `${screenPath}.on.${event}`,
          message: `No button, row, or submitEvent on screen '${screenName}' sends '${event}', so this transition is unreachable. Add an element with event '${event}' or remove the transition.`,
        });
      }
    }

    for (const trigger of triggers) {
      if (screen.on[trigger.event] === undefined) {
        issues.push({
          path: `${screenPath}.elements`,
          message: `'${trigger.label}' sends '${trigger.event}' but screen '${screenName}' has no transition for it. Add it to the screen's 'on' map.`,
        });
      }
    }

    // Auto-advance targets must exist too.
    if (screen.after !== undefined && flow.screens[screen.after.target] === undefined) {
      issues.push({
        path: `${screenPath}.after.target`,
        message: `Auto-advance target '${screen.after.target}' is not a screen in flow '${flow.name}' (${screenNames.join(", ")}).`,
      });
    }

    // Sheet presentation needs a sheet-archetype component to render inside.
    if (screen.presentation === "sheet") {
      if (screen.sheetComponent === undefined) {
        issues.push({
          path: `${screenPath}.presentation`,
          message: `Screen '${screenName}' uses presentation 'sheet' but names no 'sheetComponent'. Set it to a sheet-archetype component.`,
        });
      } else {
        const sheet = components.get(screen.sheetComponent);
        if (sheet === undefined) {
          issues.push({
            path: `${screenPath}.sheetComponent`,
            message: `'${screen.sheetComponent}' is not a defined component. Define a sheet-archetype component and reference it here.`,
          });
        } else if (sheet.archetype !== "sheet") {
          issues.push({
            path: `${screenPath}.sheetComponent`,
            message: `'${screen.sheetComponent}' is a ${sheet.archetype} component; presentation 'sheet' requires a sheet-archetype component.`,
          });
        }
      }
    } else if (screen.sheetComponent !== undefined) {
      issues.push({
        path: `${screenPath}.sheetComponent`,
        message: `Screen '${screenName}' sets 'sheetComponent' but presentation is not 'sheet'. Set presentation: "sheet" or remove it.`,
      });
    }

    // List element validation: items must name a list slot.
    for (const [elemIdx, el] of screen.elements.entries()) {
      const checkListEl = (elem: FlowElement, ePath: string) => {
        if (elem.kind !== "list") return;
        if (!listSlots.has(elem.items)) {
          const known = [...listSlots].join(", ") || "none declared";
          issues.push({
            path: ePath,
            message: `list.items '${elem.items}' is not a list context slot (${known}). Declare it in flow.context as { ${elem.items}: { list: true } }.`,
          });
        }
        if (elem.event !== undefined && screen.on[elem.event] === undefined) {
          issues.push({
            path: `${ePath}.event`,
            message: `List element sends '${elem.event}' but screen '${screenName}' has no transition for it. Add '${elem.event}' to screen.on.`,
          });
        }
      };
      const topEl = screen.elements[elemIdx]!;
      checkListEl(topEl, `${screenPath}.elements.${elemIdx}`);
      if (topEl.kind === "surface") {
        topEl.children.forEach((child, ci) => {
          checkListEl(child as FlowElement, `${screenPath}.elements.${elemIdx}.children.${ci}`);
        });
      }
    }

    screen.elements.forEach((element, elementIndex) => {
      issues.push(
        ...flowElementIssues(
          element,
          `${screenPath}.elements.${elementIndex}`,
          components,
        ),
      );
    });
  }

  return issues;
}

/** Collect all bound inputs (with paths) from a screen's elements. */
function collectBoundInputs(
  screen: FlowScreen,
): FlowInputElement[] {
  return collectAllInputs(screen)
    .filter(({ element }) => element.bind !== undefined)
    .map(({ element }) => element);
}

/** Collect all input elements with their paths. */
function collectAllInputs(
  screen: FlowScreen,
): { element: FlowInputElement; elemPath: string }[] {
  const result: { element: FlowInputElement; elemPath: string }[] = [];
  screen.elements.forEach((el, i) => {
    if (el.kind === "input") {
      result.push({ element: el, elemPath: `elements.${i}` });
    } else if (el.kind === "surface") {
      el.children.forEach((child, j) => {
        if (child.kind === "input") {
          result.push({ element: child, elemPath: `elements.${i}.children.${j}` });
        }
      });
    }
  });
  return result;
}

/** Collect all segmented elements with their paths. */
function collectAllSegmented(
  screen: FlowScreen,
): { element: FlowSegmentedElement; elemPath: string }[] {
  const result: { element: FlowSegmentedElement; elemPath: string }[] = [];
  screen.elements.forEach((el, i) => {
    if (el.kind === "segmented") {
      result.push({ element: el, elemPath: `elements.${i}` });
    } else if (el.kind === "surface") {
      el.children.forEach((child, j) => {
        if (child.kind === "segmented") {
          result.push({ element: child as FlowSegmentedElement, elemPath: `elements.${i}.children.${j}` });
        }
      });
    }
  });
  return result;
}

/** Collect events from list elements (they count as event sources). */
function collectListEvents(elements: FlowElement[]): string[] {
  const flat = elements.flatMap((el) =>
    el.kind === "surface" ? el.children : [el],
  );
  return flat.flatMap((el) =>
    el.kind === "list" && el.event !== undefined ? [el.event] : [],
  );
}

/** submitEvents declared on bound inputs - these count as event sources. */
function collectSubmitEvents(elements: FlowElement[]): string[] {
  const flat = elements.flatMap((el) =>
    el.kind === "surface" ? el.children : [el],
  );
  return flat.flatMap((el) =>
    el.kind === "input" && el.submitEvent !== undefined ? [el.submitEvent] : [],
  );
}

/** Everything on a screen that can send an event: buttons, and rows with an event. */
function collectTriggers(
  elements: FlowElement[],
): { event: string; label: string }[] {
  const flat = elements.flatMap((element) =>
    element.kind === "surface" ? element.children : [element],
  );

  return flat.flatMap((element) => {
    if (element.kind === "button") {
      return [{ event: element.event, label: `Button '${element.label}'` }];
    }
    if (element.kind === "row" && element.event !== undefined) {
      return [{ event: element.event, label: `Row '${element.title}'` }];
    }
    return [];
  });
}

function flowElementIssues(
  element: FlowElement | FlowTextElement | FlowButtonElement | FlowRowElement | FlowFieldElement,
  path: string,
  components: Map<string, ComponentDefinition>,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const component = components.get(element.component);
  const known = [...components.keys()].join(", ") || "none defined";

  if (component === undefined) {
    return [
      {
        path: `${path}.component`,
        message: `Unknown component '${element.component}'. Known components: ${known}.`,
      },
    ];
  }

  const expectedArchetype =
    element.kind === "text"
      ? "text"
      : element.kind === "button"
        ? "button"
        : element.kind === "row"
          ? "listRow"
          : element.kind === "field"
            ? "field"
            : element.kind === "toggle"
              ? "toggleRow"
              : element.kind === "state"
                ? "stateView"
                : element.kind === "input"
                  ? "input"
                  : element.kind === "segmented"
                    ? "segmented"
                    : element.kind === "banner"
                      ? "banner"
                      : element.kind === "chart"
                        ? "chart"
                        : element.kind === "custom"
                          ? "custom"
                          : element.kind === "list"
                            ? "listRow"
                            : "surface";

  if (component.archetype !== expectedArchetype) {
    issues.push({
      path: `${path}.component`,
      message: `'${element.component}' is a ${component.archetype} component, but this element needs a ${expectedArchetype} component.`,
    });
    return issues;
  }

  if (element.kind === "text" && component.archetype === "text" && element.role !== undefined) {
    if (component.roles[element.role] === undefined) {
      issues.push({
        path: `${path}.role`,
        message: `'${element.component}' has no role '${element.role}' (${Object.keys(component.roles).join(", ")}).`,
      });
    }
  }

  if (
    (element.kind === "button" && component.archetype === "button") ||
    (element.kind === "surface" && component.archetype === "surface")
  ) {
    if (element.variant !== undefined && component.variants[element.variant] === undefined) {
      issues.push({
        path: `${path}.variant`,
        message: `'${element.component}' has no variant '${element.variant}' (${Object.keys(component.variants).join(", ")}).`,
      });
    }
  }

  if (element.kind === "segmented" && component.archetype === "segmented") {
    if (!element.options.includes(element.selected)) {
      issues.push({
        path: `${path}.selected`,
        message: `Selected option '${element.selected}' is not in options (${element.options.join(", ")}).`,
      });
    }
  }

  if (element.kind === "custom" && component.archetype === "custom") {
    const contract = component.props;
    const declared = Object.keys(contract);
    for (const [propName, value] of Object.entries(element.props)) {
      const expected = contract[propName];
      if (expected === undefined) {
        issues.push({
          path: `${path}.props.${propName}`,
          message: `'${element.component}' declares no prop '${propName}' (${declared.join(", ") || "none"}). Add it to the component's props contract or remove it here.`,
        });
        continue;
      }
      if (expected === "event" || expected === "eventString" || expected === "eventNumber") {
        issues.push({
          path: `${path}.props.${propName}`,
          message: `'${element.component}.${propName}' is an event callback; wireframes cannot set it. The app wires it when injecting the implementation.`,
        });
        continue;
      }
      const actual = Array.isArray(value)
        ? value.every((v) => typeof v === "string")
          ? "string[]"
          : "number[]"
        : (typeof value as "string" | "number" | "boolean");
      if (actual !== expected) {
        issues.push({
          path: `${path}.props.${propName}`,
          message: `'${element.component}.${propName}' expects ${expected}, got ${actual}.`,
        });
      }
    }
  }

  if (element.kind === "banner" && component.archetype === "banner") {
    if (
      element.tone !== undefined &&
      (component.style.tones === undefined || component.style.tones[element.tone] === undefined)
    ) {
      const known = component.style.tones === undefined ? "none defined" : Object.keys(component.style.tones).join(", ");
      issues.push({
        path: `${path}.tone`,
        message: `'${element.component}' has no tone '${element.tone}' (${known}).`,
      });
    }
  }

  if (element.kind === "surface") {
    element.children.forEach((child, childIndex) => {
      issues.push(
        ...flowElementIssues(child, `${path}.children.${childIndex}`, components),
      );
    });
  }

  return issues;
}
