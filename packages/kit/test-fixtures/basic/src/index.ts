// Self-contained test fixture - defines minimal React-like types inline
// so it doesn't require react/react-native in node_modules path resolution.

// ---------------------------------------------------------------------------
// Minimal React type stubs
// ---------------------------------------------------------------------------

type ReactElement = { $$reactElementType: never };
type ReactNode = ReactElement | string | number | boolean | null | undefined;

interface RefAttributes<T> {
  ref?: { current: T | null };
}

interface StyleProp<T> {
  _styleType: T;
}

interface ViewStyle {
  _viewStyle: never;
}

interface TextStyle {
  _textStyle: never;
}

interface ForwardRefExoticComponent<P> {
  (props: P): ReactElement | null;
  readonly $$typeof: symbol;
  defaultProps?: Partial<P>;
}

interface MemoExoticComponent<T extends (...args: never) => ReactElement | null> {
  (props: Parameters<T>[0]): ReactElement | null;
  readonly $$typeof: symbol;
  type: T;
}

function forwardRef<T, P>(_render: (props: P, ref: { current: T | null } | null) => ReactElement | null): ForwardRefExoticComponent<P & RefAttributes<T>> {
  throw new Error("fixture only");
}

function memo<P>(_fn: (props: P) => ReactElement | null): MemoExoticComponent<(props: P) => ReactElement | null> {
  throw new Error("fixture only");
}

// ---------------------------------------------------------------------------
// Button - string, number, boolean, enum, callback, style
// ---------------------------------------------------------------------------

export interface ButtonProps {
  /** The button label */
  label: string;
  /** Visual variant */
  variant: "primary" | "secondary" | "quiet";
  /** Disabled state */
  disabled?: boolean;
  /** Tab index */
  tabIndex?: number;
  /** Press handler */
  onPress?: (event: { nativeEvent: unknown }) => void;
  /** Long press handler */
  onLongPress?: () => void;
  /** Container style */
  style?: StyleProp<ViewStyle>;
}

/**
 * A pressable button component.
 */
export function Button(_props: ButtonProps): ReactElement {
  throw new Error("fixture only");
}

// ---------------------------------------------------------------------------
// Label - node child, enum, style
// ---------------------------------------------------------------------------

export interface LabelProps {
  /** Text content or node */
  children?: ReactNode;
  /** Text role */
  role?: "heading" | "body" | "caption";
  /** Text style */
  textStyle?: StyleProp<TextStyle>;
}

export function Label(_props: LabelProps): ReactElement {
  throw new Error("fixture only");
}

// ---------------------------------------------------------------------------
// Input - forwardRef component
// ---------------------------------------------------------------------------

export interface InputProps {
  /** Current value */
  value: string;
  /** On change */
  onChange: (text: string) => void;
  /** Placeholder */
  placeholder?: string;
  /** Is secure text */
  secure?: boolean;
}

export const Input: ForwardRefExoticComponent<InputProps & RefAttributes<unknown>> =
  forwardRef<unknown, InputProps>((_props, _ref) => { throw new Error("fixture only"); });

// ---------------------------------------------------------------------------
// Avatar - memo component
// ---------------------------------------------------------------------------

export interface AvatarProps {
  /** Image URI */
  uri: string;
  /** Size in dp */
  size?: number;
  /** Fallback initials */
  initials?: string;
}

function AvatarInner(_props: AvatarProps): ReactElement {
  throw new Error("fixture only");
}

export const Avatar: MemoExoticComponent<typeof AvatarInner> = memo(AvatarInner);

// ---------------------------------------------------------------------------
// Card - node children
// ---------------------------------------------------------------------------

export interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  elevation?: number;
}

export function Card(_props: CardProps): ReactElement {
  throw new Error("fixture only");
}

// ---------------------------------------------------------------------------
// Non-component exports (should be ignored by extractor)
// ---------------------------------------------------------------------------

export const THEME_VERSION = "1.0.0";
export type ButtonVariant = "primary" | "secondary" | "quiet";
export interface Theme {
  colors: Record<string, string>;
}
