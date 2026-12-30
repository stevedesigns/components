import { useEffect, useRef, useState } from "react";
import { Animated, Easing } from "react-native";
import { EditItemScreen } from "./generated/src/screens/EditItem";
import { ListsScreen } from "./generated/src/screens/Lists";
import { NewListScreen } from "./generated/src/screens/NewList";
import { OneListScreen, type OneListState } from "./generated/src/screens/OneList";
import { countOf, itemRows, listRows, startingLists, type Item, type ItemList } from "./samples";

type Route = { at: "lists" } | { at: "new" } | { at: "list"; listId: string } | { at: "item"; listId: string; itemId: string };
const depth = { lists: 0, new: 1, list: 1, item: 2 } as const;
const wait = 500;

/** The app's half: the four generated screens, unchanged, with one set of data and real moves between them. Nothing is saved. */
export function WorkingApp() {
  const [route, setRoute] = useState<Route>({ at: "lists" });
  const [lists, setLists] = useState<ItemList[]>(startingLists);
  const [deleted, setDeleted] = useState("");
  const [listState, setListState] = useState<OneListState>("ready");
  const [removed, setRemoved] = useState({ name: "", before: [] as Item[] });
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", quantity: 1, note: "" });
  const nextId = useRef(1);

  const slide = useRef(new Animated.Value(0)).current;
  const go = (to: Route) => {
    slide.setValue(depth[to.at] < depth[route.at] ? -48 : 48);
    Animated.timing(slide, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    setBusy(false);
    setRoute(to);
  };

  useEffect(() => {
    if (!deleted) return;
    const hide = setTimeout(() => setDeleted(""), 4000);
    return () => clearTimeout(hide);
  }, [deleted]);
  useEffect(() => {
    if (listState !== "removed") return;
    const hide = setTimeout(() => setListState("ready"), 5000);
    return () => clearTimeout(hide);
  }, [listState, removed]);

  const list = "listId" in route ? lists.find((l) => l.id === route.listId) : undefined;
  const item = route.at === "item" ? list?.items.find((i) => i.id === route.itemId) : undefined;
  const setItems = (id: string, change: (items: Item[]) => Item[]) => setLists((now) => now.map((l) => (l.id === id ? { ...l, items: change(l.items) } : l)));

  const openList = (listId: string) => {
    setDeleted("");
    setDraft("");
    setListState("ready");
    go({ at: "list", listId });
  };
  const removeItem = (from: ItemList, id: string) => {
    setRemoved({ name: from.items.find((i) => i.id === id)?.name ?? "", before: from.items });
    setItems(from.id, (items) => items.filter((i) => i.id !== id));
    setListState("removed");
  };

  const screen = () => {
    if (route.at === "new") {
      const name = form.name.trim();
      const taken = lists.some((l) => l.name.toLowerCase() === name.toLowerCase());
      return (
        <NewListScreen
          model={{ name: form.name, nameEmpty: name === "", saving: busy }}
          onBack={() => go({ at: "lists" })}
          onCreate={() => {
            setBusy(true);
            setTimeout(() => {
              const id = `list-${nextId.current++}`;
              setLists((now) => [{ id, name, items: [] }, ...now]);
              openList(id);
            }, wait);
          }}
          onTypeName={(value) => setForm({ ...form, name: value })}
          state={taken && !busy ? "nameTaken" : "ready"}
        />
      );
    }
    if (route.at === "item" && list && item) {
      const name = form.name.trim();
      const same = name === item.name && form.quantity === item.quantity && form.note === item.note;
      return (
        <EditItemScreen
          model={{ listName: list.name, name: form.name, quantity: String(form.quantity), note: form.note, atMinimum: form.quantity <= 1, cannotSave: same || name === "", saving: busy }}
          onBack={() => go({ at: "list", listId: list.id })}
          onLess={() => setForm({ ...form, quantity: Math.max(1, form.quantity - 1) })}
          onMore={() => setForm({ ...form, quantity: form.quantity + 1 })}
          onRemove={() => {
            removeItem(list, item.id);
            go({ at: "list", listId: list.id });
          }}
          onSave={() => {
            setBusy(true);
            setTimeout(() => {
              setItems(list.id, (items) => items.map((i) => (i.id === item.id ? { ...i, ...form, name } : i)));
              go({ at: "list", listId: list.id });
            }, wait);
          }}
          onTypeName={(value) => setForm({ ...form, name: value })}
          onTypeNote={(value) => setForm({ ...form, note: value })}
          state="ready"
        />
      );
    }
    if (route.at === "list" && list) {
      const deleting = listState === "confirmDelete" && busy;
      return (
        <OneListScreen
          model={{ name: list.name, items: itemRows(list.items), count: countOf(list.items.length), draft, draftEmpty: draft.trim() === "", adding: busy && !deleting, deleting, changed: removed.name }}
          onAdd={() => {
            const name = draft.trim();
            if (!name || busy) return;
            setBusy(true);
            setTimeout(() => {
              setItems(list.id, (items) => [{ id: `item-${nextId.current++}`, name, quantity: 1, note: "" }, ...items]);
              setDraft("");
              setBusy(false);
              setListState("ready");
            }, wait);
          }}
          onBack={() => go({ at: "lists" })}
          onCancelDelete={() => setListState("ready")}
          onConfirmDelete={() => {
            setBusy(true);
            setTimeout(() => {
              setLists((now) => now.filter((l) => l.id !== list.id));
              setDeleted(list.name);
              go({ at: "lists" });
            }, wait);
          }}
          onDelete={() => setListState("confirmDelete")}
          onOpenItem={(itemId) => {
            const found = list.items.find((i) => i.id === itemId);
            if (!found) return;
            setForm({ name: found.name, quantity: found.quantity, note: found.note });
            setListState("ready");
            go({ at: "item", listId: list.id, itemId });
          }}
          onReload={() => setListState("ready")}
          onRemove={(id) => removeItem(list, id)}
          onRetryRemove={() => undefined}
          onType={setDraft}
          onUndo={() => {
            setItems(list.id, () => removed.before);
            setListState("ready");
          }}
          state={listState}
        />
      );
    }
    return (
      <ListsScreen
        model={{ lists: listRows(lists), changed: deleted }}
        onNewList={() => {
          setDeleted("");
          setForm({ name: "", quantity: 1, note: "" });
          go({ at: "new" });
        }}
        onOpenList={openList}
        onReload={() => undefined}
        state={deleted ? "deleted" : "ready"}
      />
    );
  };

  return <Animated.View style={{ flex: 1, transform: [{ translateX: slide }] }}>{screen()}</Animated.View>;
}
