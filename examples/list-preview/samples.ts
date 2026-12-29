import type { MyListModel } from "./generated/src/screens/MyList";

export const item = (title: string, id = title) => ({ id, title, removeLabel: `Remove ${title}` });

/** What the working version starts with. */
export const startingItems: MyListModel["items"] = ["Milk", "Eggs", "Bread", "Coffee"].map((t) => item(t));
