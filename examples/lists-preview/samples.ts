import type { ListsModel } from "./generated/src/screens/Lists";
import type { OneListModel } from "./generated/src/screens/OneList";

export type Item = { id: string; name: string; quantity: number; note: string };
export type ItemList = { id: string; name: string; items: Item[] };

const make = (id: string, name: string, items: [string, number?, string?][]): ItemList => ({
  id,
  name,
  items: items.map(([title, quantity = 1, note = ""]) => ({ id: `${id}-${title}`, name: title, quantity, note })),
});

export const startingLists: ItemList[] = [
  make("groceries", "Groceries", [["Milk"], ["Eggs", 2], ["Bread"], ["Coffee"]]),
  make("camping", "Camping", [["Tent"], ["Sleeping bags", 4], ["Flashlight", 2], ["Matches"], ["Rope"], ["First aid kit"]]),
  make("books", "Books to read", [["Dune"], ["Emma"], ["Beloved"]]),
];

export const countOf = (n: number) => (n === 0 ? "" : n === 1 ? "1 item" : `${n} items`);
export const listRows = (lists: ItemList[]): ListsModel["lists"] => lists.map((l) => ({ id: l.id, title: l.name, detail: countOf(l.items.length) || "Empty" }));
export const itemRows = (items: Item[]): OneListModel["items"] =>
  items.map((i) => ({ id: i.id, title: i.name, detail: i.quantity > 1 ? String(i.quantity) : "", removeLabel: `Remove ${i.name}` }));

const groceries = startingLists[0]?.items ?? [];
/** The samples that design/lists-app.ts names. */
export const listSamples: Record<string, ListsModel["lists"]> = { none: [], three: listRows(startingLists), afterDelete: listRows(startingLists.slice(1)) };
export const itemSamples: Record<string, OneListModel["items"]> = { none: [], four: itemRows(groceries), afterRemove: itemRows(groceries.filter((i) => i.name !== "Bread")) };
