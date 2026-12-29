import type { MyListModel } from "./generated/src/screens/MyList";

export const item = (title: string, id = title) => ({ id, title, removeLabel: `Remove ${title}` });

/** The sample lists that design/list-app.ts names. */
export const samples: Record<string, MyListModel["items"]> = {
  none: [],
  four: ["Milk", "Eggs", "Bread", "Coffee"].map((t) => item(t)),
  afterRemove: ["Milk", "Bread", "Coffee"].map((t) => item(t)),
};
