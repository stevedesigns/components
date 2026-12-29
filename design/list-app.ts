/** A list you add to and remove from. Look A, built on examples/list-kit. */
type Props = Record<string, unknown>;
const el = (c: string, props: Props = {}, ...children: unknown[]) => (children.length ? { c, props, children } : { c, props });
const copy = (key: string, vars?: Props) => (vars ? { copy: key, vars } : { copy: key });
const bind = (field: string) => ({ bind: field });

const add = el(
  "Inline",
  {},
  el("TextField", { label: copy("list.field"), value: bind("draft"), onChangeText: { action: "TYPE", withValue: true }, onSubmit: { action: "ADD" }, disabled: bind("adding") }),
  el("Button", { label: copy("list.add"), onPress: { action: "ADD" }, disabled: bind("draftEmpty"), loading: bind("adding") }),
);
const rows = {
  each: "items",
  as: el("ListRow", { id: { item: "id" }, title: { item: "title" }, removeLabel: { item: "removeLabel" }, onRemove: { action: "REMOVE", withValue: true } }),
};
// Every state with a list can also be empty (the last item removed, the first one failing to add), so List draws both.
const list = (footer?: unknown) => ({
  root: el(
    "Screen",
    { title: copy("list.title"), detail: bind("count"), top: add, ...(footer ? { footer } : {}) },
    el("List", { emptyTitle: copy("list.emptyTitle"), emptyDescription: copy("list.emptyBody"), children: rows }),
  ),
});

// ds check only accepts text here for a list, so each scenario names a sample list.
// examples/list-preview/samples.ts holds the items; the generated screen takes a real array.
const base = { items: "four", draft: "", draftEmpty: true, adding: false, count: "4 items", changed: "" };

export default {
  metadata: { name: "List App", version: "0.1.0", packageName: "@example/list-screens", description: "Add items to a list and remove them." },
  kit: "../examples/list-kit/kit.json",
  copy: {
    "list.title": "My list",
    "list.field": "Add an item",
    "list.add": "Add",
    "list.loading": "Loading your list",
    "list.emptyTitle": "Your list is empty",
    "list.emptyBody": "Items you add show up here",
    "list.removed": "{name} removed",
    "list.undo": "Undo",
    "list.addFailed": "Couldn’t add {name}",
    "list.loadFailed": "Couldn’t load your list",
    "list.retry": "Try again",
  },
  copyRules: { noEmDash: true, curlyApostrophes: true },
  colors: [], spacing: [], radius: [], typography: [], components: [], flows: [],
  screens: {
    MyList: {
      model: {
        items: { list: { id: "string", title: "string", removeLabel: "string" } },
        draft: "string", draftEmpty: "boolean", adding: "boolean", count: "string",
        changed: "string",
      },
      actions: { TYPE: "string", ADD: null, REMOVE: "string", UNDO: null, RELOAD: null },
      states: {
        loading: { root: el("Screen", { title: copy("list.title") }, el("LoadingRows", { label: copy("list.loading") })) },
        ready: list(),
        removed: list(el("Notice", { message: copy("list.removed", { name: bind("changed") }), actionLabel: copy("list.undo"), onAction: { action: "UNDO" } })),
        addFailed: list(el("Notice", { message: copy("list.addFailed", { name: bind("changed") }), actionLabel: copy("list.retry"), onAction: { action: "ADD" } })),
        loadFailed: { root: el("Screen", { title: copy("list.title") }, el("Message", { title: copy("list.loadFailed"), action: el("Button", { label: copy("list.retry"), onPress: { action: "RELOAD" } }) })) },
      },
      scenarios: {
        loading: { state: "loading", model: { ...base, items: "none", count: "" } },
        empty: { state: "ready", model: { ...base, items: "none", count: "" } },
        typing: { state: "ready", model: { ...base, draft: "Butter", draftEmpty: false } },
        items: { state: "ready", model: base },
        adding: { state: "ready", model: { ...base, draft: "Butter", draftEmpty: false, adding: true } },
        removed: { state: "removed", model: { ...base, items: "afterRemove", count: "3 items", changed: "Eggs" } },
        removedLast: { state: "removed", model: { ...base, items: "none", count: "", changed: "Milk" } },
        addFailed: { state: "addFailed", model: { ...base, draft: "Butter", draftEmpty: false, changed: "Butter" } },
        loadFailed: { state: "loadFailed", model: { ...base, items: "none", count: "" } },
      },
    },
  },
};
