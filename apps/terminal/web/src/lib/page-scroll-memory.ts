/* Where the page was scrolled to, per history entry. The window never scrolls (the page's
   scroller is the viewport of its scroll area, components/ui/page-scroll.tsx), so the browser and
   Next.js, which restore the window's scroll only, have nothing to restore on Back and Forward:
   PageScroll saves the viewport's position here and puts it back when the entry is shown again.

   An entry is named by the Navigation API's key (it stays the same when Next.js or the dashboard
   rewrites the entry in place), else by a key this module stamps into history.state. Positions
   live in sessionStorage (this tab only, gone when it closes), the newest MAX_ENTRIES kept; a
   blocked or full storage just forgets. */

const STORAGE_KEY = "reconix.page-scroll";
const STATE_KEY = "__reconixScrollKey";
export const MAX_ENTRIES = 50;

/** The part of sessionStorage this module uses. */
export type PositionStore = Pick<Storage, "getItem" | "setItem">;
type Positions = Record<string, number>;

function readAll(store: PositionStore): Positions {
  try {
    const raw = store.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Positions = {};
    for (const [key, top] of Object.entries(parsed)) if (typeof top === "number" && Number.isFinite(top) && top >= 0) out[key] = top;
    return out;
  } catch {
    return {};
  }
}

/** The saved position of entry `key`, or null when none was saved. */
export function readPosition(store: PositionStore, key: string): number | null {
  return readAll(store)[key] ?? null;
}

/** Save `top` for entry `key`, as the newest entry; the oldest past MAX_ENTRIES are dropped. */
export function savePosition(store: PositionStore, key: string, top: number): void {
  const all = readAll(store);
  delete all[key]; // re-added last: the newest
  all[key] = Math.max(0, Math.round(top));
  const keys = Object.keys(all);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) delete all[old];
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // storage blocked or full: Back simply lands where Next.js puts it
  }
}

/** The parts of `window` entryKey reads. */
export interface EntryWindow {
  navigation?: { currentEntry?: { key?: string } | null };
  history: Pick<History, "state" | "replaceState">;
}

/** The current history entry's key: the Navigation API's, else one stamped into history.state
    (kept beside Next.js's own fields: replaceState with them in place passes Next.js's patch). */
export function entryKey(win: EntryWindow, makeKey: () => string = () => Math.random().toString(36).slice(2)): string {
  const navKey = win.navigation?.currentEntry?.key;
  if (navKey) return `n:${navKey}`;
  const state: unknown = win.history.state;
  const stamped = state && typeof state === "object" ? (state as Record<string, unknown>)[STATE_KEY] : undefined;
  if (typeof stamped === "string") return `h:${stamped}`;
  const key = makeKey();
  const base = state && typeof state === "object" ? state : {};
  win.history.replaceState({ ...base, [STATE_KEY]: key }, "");
  return `h:${key}`;
}

/** Whether a click on `a` opens another page of the dashboard in this tab, at its top: a plain
    left click on a same-origin link to another address with no `#anchor` (a hash link lands on
    its anchor), not a download or a new tab. */
export function opensNewPage(a: Pick<HTMLAnchorElement, "getAttribute" | "hasAttribute" | "target">, e: Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">, here: URL): boolean {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  if (a.hasAttribute("download") || (a.target && a.target !== "_self")) return false;
  const raw = a.getAttribute("href");
  if (!raw) return false;
  let url: URL;
  try {
    url = new URL(raw, here);
  } catch {
    return false;
  }
  if (url.origin !== here.origin || url.hash) return false;
  return url.pathname !== here.pathname || url.search !== here.search;
}
