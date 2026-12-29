/** One entry from the generated src/scenarios.ts */
export interface Scenario {
  screen: string;
  scenario: string;
  state: string;
  model: Record<string, unknown>;
}

/** Shape of preview.config.ts */
export interface PreviewConfig {
  /** Path to the generated build dir (resolved relative to config file). */
  buildDir: string;
  /** Kit package name, e.g. "@example/kit". */
  kitPackage: string;
  /**
   * Optional Provider component that wraps the whole app.
   * Import it in your config: `import { MyProvider } from "./setup"`.
   */
  Provider?: React.ComponentType<{ children: React.ReactNode }>;
  /**
   * Optional function called once before the app renders.
   * Use for side-effect-only setup (e.g. unistyles configure, font loading).
   */
  setup?: () => void | Promise<void>;
  /** Apply a manual theme to the host kit (required for web kits with their own theme runtime). */
  onThemeChange?: (theme: 'light' | 'dark') => void;
  /** Show a toggle. Native Appearance is updated when supported. */
  supportsThemeToggle?: boolean;
}

/** Where a tap leads. Generated from a design's `on` and `after`. */
export interface FlowMove {
  from: { screen: string; state: string };
  /** The tap, or null for a move that happens by itself. */
  action: string | null;
  /** No state means the screen as a whole. */
  to: { screen: string; state?: string };
  when?: string;
}

/** The generated `flow` export of src/preview.tsx. */
export interface FlowGraph {
  screens: { name: string; states: string[]; unmapped: string[]; /** Missing in builds from before this check. */ noFailure?: string[] }[];
  moves: FlowMove[];
}
