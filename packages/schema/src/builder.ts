// Flow builder: optional helpers for authoring flows as TypeScript.
//
// Flow source is ordinary code: use loops, shared fragments, comments,
// imports. The build is the only gate. `ds build design/x.ts` imports the
// module, validates the resolved object against the same Zod model and
// validator rails as JSON sources, and writes `resolved.json` next to the
// generated package so the exact model is always diffable.
//
// This file must stay type-strip-only (no enums, no runtime imports) so Node
// can load it directly.
import type { DesignSystem, KitScreenElement, KitScreenPropValue } from "./index.ts";

type Flow = DesignSystem["flows"][number];
type Screen = Flow["screens"][string];
type Element = Screen["elements"][number];
type Task = NonNullable<Screen["task"]>;

export const text = (component: string, role: string, text: string): Element =>
  ({ kind: "text", component, role, text }) as Element;

export const button = (component: string, variant: string, label: string, event: string): Element =>
  ({ kind: "button", component, variant, label, event }) as Element;

export const row = (component: string, title: string, value: string): Element =>
  ({ kind: "row", component, title, value }) as Element;

export const surface = (component: string, variant: string, children: Element[]): Element =>
  ({ kind: "surface", component, variant, children }) as Element;

export const input = (component: string, props: Record<string, unknown>): Element =>
  ({ kind: "input", component, ...props }) as Element;

/** A task screen: runs `service`, routes on resolve/reject, accepts no user events. `result` names a list slot to fill from the resolved value. */
export const task = (
  description: string,
  service: string,
  onDone: string,
  onError: Task["onError"],
  result?: string,
): Screen =>
  ({ description, elements: [], task: { service, onDone, onError, ...(result ? { result } : {}) }, on: {} }) as Screen;

export const flow = (f: Flow): Flow => f;

// ---------------------------------------------------------------------------
// Kit screen builder helpers
// ---------------------------------------------------------------------------

/** Create a kit screen element: `el("Button", { variant: "primary", onPress: act("CONTINUE") })`. */
export const el = (
  c: string,
  props: Record<string, KitScreenPropValue> = {},
  ...children: KitScreenElement[]
): KitScreenElement => ({ c, ...(Object.keys(props).length > 0 ? { props } : {}), ...(children.length > 0 ? { children } : {}) });

/** Copy prop: `copy("message.title")` or with vars. */
export const copy = (
  key: string,
  vars?: Record<string, { bind: string }>,
): KitScreenPropValue => ({ copy: key, ...(vars ? { vars } : {}) });

/** Bind a model field: `bind("amount")`. */
export const bind = (field: string): KitScreenPropValue => ({ bind: field });

/** Action callback: `act("CONTINUE")` or `act("SET_AMOUNT", true)` to forward value. */
export const act = (action: string, withValue?: boolean): KitScreenPropValue =>
  withValue ? { action, withValue: true } : { action };

/** List renderer: `each("rows", el("ListRow", { title: item("name") }))`. */
export const each = (field: string, as: KitScreenElement): KitScreenPropValue => ({ each: field, as });

/** Row field inside `each`: `item("name")`. */
export const item = (field: string): KitScreenPropValue => ({ item: field });
