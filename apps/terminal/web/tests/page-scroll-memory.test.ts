/* The page's scroll position per history entry (lib/page-scroll-memory.ts): saved and read back
   by entry, the newest MAX_ENTRIES kept, a broken or blocked storage forgets; the entry's key from
   the Navigation API or stamped into history.state beside Next.js's fields; and which link clicks
   open a new page at its top. */
import { describe, expect, it } from "vitest";

import { entryKey, MAX_ENTRIES, opensNewPage, readPosition, savePosition, type EntryWindow, type PositionStore } from "@/lib/page-scroll-memory";

function memoryStore(): PositionStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe("positions", () => {
  it("reads back what was saved for each entry, and null for an entry never saved", () => {
    const store = memoryStore();
    savePosition(store, "a", 2185);
    savePosition(store, "b", 130.6);
    expect(readPosition(store, "a")).toBe(2185);
    expect(readPosition(store, "b")).toBe(131);
    expect(readPosition(store, "c")).toBeNull();
    savePosition(store, "a", 0);
    expect(readPosition(store, "a")).toBe(0);
  });

  it("keeps the newest entries only", () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_ENTRIES + 5; i++) savePosition(store, `e${i}`, i);
    savePosition(store, "e2", 2); // saved again: the newest now
    expect(readPosition(store, "e0")).toBeNull();
    expect(readPosition(store, "e2")).toBe(2);
    expect(readPosition(store, `e${MAX_ENTRIES + 4}`)).toBe(MAX_ENTRIES + 4);
    expect(Object.keys(JSON.parse(store.data.get("reconix.page-scroll")!))).toHaveLength(MAX_ENTRIES);
  });

  it("forgets on a broken value or a storage that refuses, never throws", () => {
    const store = memoryStore();
    store.data.set("reconix.page-scroll", "{not json");
    expect(readPosition(store, "a")).toBeNull();
    store.data.set("reconix.page-scroll", JSON.stringify({ a: "12", b: -4, c: 7 }));
    expect([readPosition(store, "a"), readPosition(store, "b"), readPosition(store, "c")]).toEqual([null, null, 7]);
    const refusing: PositionStore = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(() => savePosition(refusing, "a", 1)).not.toThrow();
    expect(readPosition(refusing, "a")).toBeNull();
  });
});

describe("entryKey", () => {
  it("uses the Navigation API's key when there is one", () => {
    const win: EntryWindow = { navigation: { currentEntry: { key: "abc" } }, history: { state: null, replaceState: () => {} } };
    expect(entryKey(win)).toBe("n:abc");
  });

  it("else stamps a key into history.state beside what is there, and reads it back", () => {
    let state: unknown = { __NA: true, tree: 1 };
    const win: EntryWindow = {
      history: {
        get state() {
          return state;
        },
        replaceState: (next: unknown) => {
          state = next;
        },
      },
    };
    expect(entryKey(win, () => "k1")).toBe("h:k1");
    expect(state).toEqual({ __NA: true, tree: 1, __reconixScrollKey: "k1" });
    expect(entryKey(win, () => "k2")).toBe("h:k1");
  });
});

describe("opensNewPage", () => {
  const here = new URL("http://127.0.0.1:3100/docs?x=1");
  const link = (href: string | null, attrs: { target?: string; download?: boolean } = {}) => ({
    target: attrs.target ?? "",
    getAttribute: (name: string) => (name === "href" ? href : null),
    hasAttribute: (name: string) => name === "download" && !!attrs.download,
  });
  const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

  it("a plain click on a link to another address of the dashboard", () => {
    expect(opensNewPage(link("/docs/getting-started"), plain, here)).toBe(true);
    expect(opensNewPage(link("/docs?x=2"), plain, here)).toBe(true);
  });

  it("not a hash link, the same address, another site, a new tab, a download or a modified click", () => {
    expect(opensNewPage(link("/docs/getting-started#installation"), plain, here)).toBe(false);
    expect(opensNewPage(link("#installation"), plain, here)).toBe(false);
    expect(opensNewPage(link("/docs?x=1"), plain, here)).toBe(false);
    expect(opensNewPage(link("https://example.com/"), plain, here)).toBe(false);
    expect(opensNewPage(link("/docs/a", { target: "_blank" }), plain, here)).toBe(false);
    expect(opensNewPage(link("/report.pdf", { download: true }), plain, here)).toBe(false);
    expect(opensNewPage(link("/docs/a"), { ...plain, ctrlKey: true }, here)).toBe(false);
    expect(opensNewPage(link("/docs/a"), { ...plain, button: 1 }, here)).toBe(false);
    expect(opensNewPage(link(null), plain, here)).toBe(false);
  });
});
