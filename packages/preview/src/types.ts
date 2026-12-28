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
