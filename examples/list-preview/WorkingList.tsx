import { useEffect, useRef, useState } from "react";
import { MyListScreen, type MyListModel, type MyListState } from "./generated/src/screens/MyList";
import { item, startingItems } from "./samples";

type Items = MyListModel["items"];

/** The app's half: the generated screen, unchanged, with real adding, removing and undo. Nothing is saved. */
export function WorkingList() {
  const [state, setState] = useState<MyListState>("loading");
  const [items, setItems] = useState<Items>([]);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [changed, setChanged] = useState("");
  const before = useRef<Items>([]);
  const nextId = useRef(1);

  useEffect(() => {
    const load = setTimeout(() => {
      setItems(startingItems);
      setState("ready");
    }, 900);
    return () => clearTimeout(load);
  }, []);

  useEffect(() => {
    if (state !== "removed") return;
    const hide = setTimeout(() => setState("ready"), 5000);
    return () => clearTimeout(hide);
  }, [state, changed, items]);

  const add = () => {
    const title = draft.trim();
    if (!title || adding) return;
    setAdding(true);
    setTimeout(() => {
      setItems((now) => [item(title, `new-${nextId.current++}`), ...now]);
      setDraft("");
      setAdding(false);
      setState("ready");
    }, 500);
  };

  const remove = (id: string) => {
    before.current = items;
    setChanged(items.find((i) => i.id === id)?.title ?? "");
    setItems(items.filter((i) => i.id !== id));
    setState("removed");
  };

  const undo = () => {
    setItems(before.current);
    setState("ready");
  };

  const count = items.length === 0 ? "" : items.length === 1 ? "1 item" : `${items.length} items`;
  return (
    <MyListScreen
      model={{ items, draft, draftEmpty: draft.trim() === "", adding, count, changed }}
      onAdd={add}
      onReload={() => setState("ready")}
      onRemove={remove}
      onType={setDraft}
      onUndo={undo}
      state={state}
    />
  );
}
