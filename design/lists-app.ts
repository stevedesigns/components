/**
 * Lists: four screens that share data. Same look and parts as design/list-app.ts.
 *
 * A screen here can say what a tap is called, but not which screen it opens, so the map is:
 *   Lists    OPEN_LIST -> OneList      NEW_LIST -> NewList
 *   NewList  CREATE -> OneList (the new one)      BACK -> Lists
 *   OneList  OPEN_ITEM -> EditItem     CONFIRM_DELETE -> Lists (state "deleted")     BACK -> Lists
 *   EditItem SAVE -> OneList           REMOVE -> OneList (state "removed")           BACK -> OneList
 * examples/lists-preview/WorkingApp.tsx follows it.
 */
type Props = Record<string, unknown>;
const el = (c: string, props: Props = {}, ...children: unknown[]) => (children.length ? { c, props, children } : { c, props });
const copy = (key: string, vars?: Props) => (vars ? { copy: key, vars } : { copy: key });
const bind = (field: string) => ({ bind: field });
const act = (action: string, withValue?: boolean) => (withValue ? { action, withValue } : { action });
const item = (field: string) => ({ item: field });

// ---- Lists
const newList = el("Button", { label: copy("lists.new"), onPress: act("NEW_LIST") });
const allLists = (footer: unknown) => ({
  root: el(
    "Screen",
    { title: copy("lists.title"), footer },
    el("List", {
      emptyTitle: copy("lists.emptyTitle"),
      emptyDescription: copy("lists.emptyBody"),
      children: { each: "lists", as: el("LinkRow", { id: item("id"), title: item("title"), detail: item("detail"), onOpen: act("OPEN_LIST", true) }) },
    }),
  ),
});

// ---- One list
const back = { backLabel: copy("lists.title"), onBack: act("BACK") };
const oneList = (extra: Props = {}) => ({
  root: el(
    "Screen",
    {
      ...back,
      title: bind("name"),
      detail: bind("count"),
      top: el(
        "Inline",
        {},
        el("TextField", { label: copy("one.field"), value: bind("draft"), onChangeText: act("TYPE", true), onSubmit: act("ADD"), disabled: bind("adding") }),
        el("Button", { label: copy("one.add"), onPress: act("ADD"), disabled: bind("draftEmpty"), loading: bind("adding") }),
      ),
      ...extra,
    },
    el("List", {
      emptyTitle: copy("one.emptyTitle"),
      emptyDescription: copy("one.emptyBody"),
      children: {
        each: "items",
        as: el("ListRow", { id: item("id"), title: item("title"), detail: item("detail"), removeLabel: item("removeLabel"), onOpen: act("OPEN_ITEM", true), onRemove: act("REMOVE", true) }),
      },
    }),
    el("Button", { label: copy("one.delete"), onPress: act("DELETE"), variant: "danger" }),
  ),
});
const notice = (key: string, field: string, label: string, action: string) => el("Notice", { message: copy(key, { name: bind(field) }), actionLabel: copy(label), onAction: act(action) });

// ---- New list and Edit item
const newListScreen = (button: Props, field: Props = {}) => ({
  root: el(
    "Screen",
    { ...back, title: copy("lists.new"), footer: el("Button", { onPress: act("CREATE"), loading: bind("saving"), ...button }) },
    el("FormField", { label: copy("new.field"), value: bind("name"), onChangeText: act("TYPE_NAME", true), disabled: bind("saving"), ...field }),
  ),
});
const editItem = (footer: unknown) => ({
  root: el(
    "Screen",
    { backLabel: bind("listName"), onBack: act("BACK"), title: copy("edit.title"), footer },
    el(
      "Form",
      {},
      el("FormField", { label: copy("edit.name"), value: bind("name"), onChangeText: act("TYPE_NAME", true), disabled: bind("saving") }),
      el("Stepper", { label: copy("edit.quantity"), value: bind("quantity"), lessLabel: copy("edit.less"), moreLabel: copy("edit.more"), onLess: act("LESS"), onMore: act("MORE"), atMinimum: bind("atMinimum") }),
      el("FormField", { label: copy("edit.note"), value: bind("note"), onChangeText: act("TYPE_NOTE", true), disabled: bind("saving"), multiline: true }),
      el("Button", { label: copy("edit.remove"), onPress: act("REMOVE"), variant: "danger", disabled: bind("saving") }),
    ),
  ),
});
const save = el("Button", { label: copy("edit.save"), onPress: act("SAVE"), disabled: bind("cannotSave"), loading: bind("saving") });

const three = [
  { id: "groceries", title: "Groceries", detail: "4 items" },
  { id: "camping", title: "Camping", detail: "6 items" },
  { id: "books", title: "Books to read", detail: "3 items" },
];
const groceries = [["Milk", ""], ["Eggs", "2"], ["Bread", ""], ["Coffee", ""]].map(([title, detail]) => ({ id: `groceries-${title}`, title, detail, removeLabel: `Remove ${title}` }));
const lists = { lists: three, changed: "" };
const one = { name: "Groceries", items: groceries, count: "4 items", draft: "", draftEmpty: true, adding: false, deleting: false, changed: "" };
const edit = { listName: "Groceries", name: "Eggs", quantity: "2", note: "", atMinimum: false, cannotSave: true, saving: false };

export default {
  metadata: { name: "Lists App", version: "0.1.0", packageName: "@example/lists-screens", description: "Four screens: all lists, a new list, one list, and editing an item." },
  kit: "../examples/list-kit/kit.json",
  copy: {
    "lists.title": "Lists",
    "lists.new": "New list",
    "lists.loading": "Loading your lists",
    "lists.emptyTitle": "No lists yet",
    "lists.emptyBody": "Lists you make show up here",
    "lists.loadFailed": "Couldn’t load your lists",
    "lists.deleted": "{name} deleted",
    "new.field": "Name",
    "new.create": "Create list",
    "new.taken": "Name already used",
    "new.failed": "Couldn’t create {name}",
    "one.field": "Add an item",
    "one.add": "Add",
    "one.loading": "Loading this list",
    "one.emptyTitle": "This list is empty",
    "one.emptyBody": "Items you add show up here",
    "one.removed": "{name} removed",
    "one.addFailed": "Couldn’t add {name}",
    "one.loadFailed": "Couldn’t load this list",
    "one.delete": "Delete list",
    "one.deleteTitle": "Delete {name}?",
    "one.deleteBody": "Its items are deleted too",
    "one.deleteYes": "Delete",
    "one.deleteNo": "Cancel",
    "one.deleteFailed": "Couldn’t delete {name}",
    "edit.title": "Edit item",
    "edit.name": "Name",
    "edit.quantity": "Quantity",
    "edit.less": "One less",
    "edit.more": "One more",
    "edit.note": "Note",
    "edit.save": "Save",
    "edit.remove": "Remove item",
    "edit.failed": "Couldn’t save {name}",
    "shared.undo": "Undo",
    "shared.retry": "Try again",
  },
  copyRules: { noEmDash: true, curlyApostrophes: true },
  colors: [], spacing: [], radius: [], typography: [], components: [], flows: [],
  screens: {
    Lists: {
      model: { lists: { list: { id: "string", title: "string", detail: "string" } }, changed: "string" },
      actions: { OPEN_LIST: "string", NEW_LIST: null, RELOAD: null },
      states: {
        loading: { root: el("Screen", { title: copy("lists.title") }, el("LoadingRows", { label: copy("lists.loading") })) },
        ready: allLists(newList),
        deleted: allLists(el("Form", {}, el("Notice", { message: copy("lists.deleted", { name: bind("changed") }) }), newList)),
        loadFailed: { root: el("Screen", { title: copy("lists.title") }, el("Message", { title: copy("lists.loadFailed"), action: el("Button", { label: copy("shared.retry"), onPress: act("RELOAD") }) })) },
      },
      scenarios: {
        loading: { state: "loading", model: { ...lists, lists: [] } },
        empty: { state: "ready", model: { ...lists, lists: [] } },
        lists: { state: "ready", model: lists },
        deleted: { state: "deleted", model: { lists: three.slice(1), changed: "Groceries" } },
        loadFailed: { state: "loadFailed", model: { ...lists, lists: [] } },
      },
    },
    NewList: {
      model: { name: "string", nameEmpty: "boolean", saving: "boolean" },
      actions: { BACK: null, TYPE_NAME: "string", CREATE: null },
      states: {
        ready: newListScreen({ label: copy("new.create"), disabled: bind("nameEmpty") }),
        nameTaken: newListScreen({ label: copy("new.taken"), disabled: true }, { invalid: true }),
        createFailed: {
          root: el(
            "Screen",
            { ...back, title: copy("lists.new"), footer: notice("new.failed", "name", "shared.retry", "CREATE") },
            el("FormField", { label: copy("new.field"), value: bind("name"), onChangeText: act("TYPE_NAME", true) }),
          ),
        },
      },
      scenarios: {
        empty: { state: "ready", model: { name: "", nameEmpty: true, saving: false } },
        typing: { state: "ready", model: { name: "Camping", nameEmpty: false, saving: false } },
        creating: { state: "ready", model: { name: "Camping", nameEmpty: false, saving: true } },
        nameTaken: { state: "nameTaken", model: { name: "Groceries", nameEmpty: false, saving: false } },
        createFailed: { state: "createFailed", model: { name: "Camping", nameEmpty: false, saving: false } },
      },
    },
    OneList: {
      model: {
        name: "string",
        items: { list: { id: "string", title: "string", detail: "string", removeLabel: "string" } },
        count: "string", draft: "string", draftEmpty: "boolean", adding: "boolean", deleting: "boolean", changed: "string",
      },
      actions: { BACK: null, TYPE: "string", ADD: null, OPEN_ITEM: "string", REMOVE: "string", UNDO: null, DELETE: null, CONFIRM_DELETE: null, CANCEL_DELETE: null, RELOAD: null },
      states: {
        loading: { root: el("Screen", { ...back, title: bind("name") }, el("LoadingRows", { label: copy("one.loading") })) },
        ready: oneList(),
        removed: oneList({ footer: notice("one.removed", "changed", "shared.undo", "UNDO") }),
        addFailed: oneList({ footer: notice("one.addFailed", "changed", "shared.retry", "ADD") }),
        confirmDelete: oneList({
          overlay: el("ConfirmSheet", {
            title: copy("one.deleteTitle", { name: bind("name") }), description: copy("one.deleteBody"), confirmLabel: copy("one.deleteYes"), cancelLabel: copy("one.deleteNo"),
            onConfirm: act("CONFIRM_DELETE"), onCancel: act("CANCEL_DELETE"), loading: bind("deleting"),
          }),
        }),
        deleteFailed: oneList({ footer: notice("one.deleteFailed", "name", "shared.retry", "CONFIRM_DELETE") }),
        loadFailed: { root: el("Screen", { ...back, title: bind("name") }, el("Message", { title: copy("one.loadFailed"), action: el("Button", { label: copy("shared.retry"), onPress: act("RELOAD") }) })) },
      },
      scenarios: {
        loading: { state: "loading", model: { ...one, items: [], count: "" } },
        empty: { state: "ready", model: { ...one, items: [], count: "" } },
        items: { state: "ready", model: one },
        adding: { state: "ready", model: { ...one, draft: "Butter", draftEmpty: false, adding: true } },
        removed: { state: "removed", model: { ...one, items: groceries.filter((i) => i.title !== "Bread"), count: "3 items", changed: "Bread" } },
        addFailed: { state: "addFailed", model: { ...one, draft: "Butter", draftEmpty: false, changed: "Butter" } },
        confirmDelete: { state: "confirmDelete", model: one },
        deleting: { state: "confirmDelete", model: { ...one, deleting: true } },
        deleteFailed: { state: "deleteFailed", model: one },
        loadFailed: { state: "loadFailed", model: { ...one, items: [], count: "" } },
      },
    },
    EditItem: {
      model: { listName: "string", name: "string", quantity: "string", note: "string", atMinimum: "boolean", cannotSave: "boolean", saving: "boolean" },
      actions: { BACK: null, TYPE_NAME: "string", TYPE_NOTE: "string", LESS: null, MORE: null, REMOVE: null, SAVE: null },
      states: { ready: editItem(save), saveFailed: editItem(notice("edit.failed", "name", "shared.retry", "SAVE")) },
      scenarios: {
        unchanged: { state: "ready", model: edit },
        changed: { state: "ready", model: { ...edit, quantity: "3", note: "Free range", cannotSave: false } },
        nameEmpty: { state: "ready", model: { ...edit, name: "", quantity: "1", atMinimum: true } },
        saving: { state: "ready", model: { ...edit, quantity: "3", note: "Free range", cannotSave: false, saving: true } },
        saveFailed: { state: "saveFailed", model: { ...edit, quantity: "3", note: "Free range", cannotSave: false } },
      },
    },
  },
};
