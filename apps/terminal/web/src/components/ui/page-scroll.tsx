"use client";

/* The page's own scroll area: one full-screen ScrollArea around every page (the root layout
   mounts it once), so the page's bar is drawn like every other (scroll-area.tsx). The window
   itself never scrolls (html and body hide their overflow, styles/scrollbars.css): what used to
   follow the window follows this viewport (`[data-page-viewport]`, lib/scroll.ts pageViewport).

   The keys scroll it without a click: on load and after each navigation, while nothing else has
   the focus, the focus goes to the scroller the page is read in (lib/scroll.ts focusPageScroller),
   with no scroll and no focus mark (a tabIndex -1 stop, not in the Tab order).

   Back and Forward bring the page back to where it was read, as the browser does for a window:
   the viewport's position is saved per history entry (lib/page-scroll-memory.ts) and put back
   when the entry is shown again, and after a reload. A link to another page opens it at its top
   (Next.js would scroll the window, which never moves); a hash link lands on its anchor. */
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

import { ScrollArea } from "@/components/ui/scroll-area";
import { entryKey, opensNewPage, readPosition, savePosition, type EntryWindow } from "@/lib/page-scroll-memory";
import { focusPageScroller, pageViewport } from "@/lib/scroll";

/** How long a position is held against the page's own late moves (content still streaming in,
    Next.js scrolling the new segment into view), at most; and how many frames it must hold. */
const HOLD_MS = 2000;
const STEADY_FRAMES = 20;
/** A link click that opens a new page counts for the navigation that follows within this time. */
const CLICK_WINDOW_MS = 3000;
const USER_INPUT = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

function session(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

const currentKey = () => entryKey(window as unknown as EntryWindow);

export function PageScroll({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const memory = useRef<{
    key: string | null; // the entry the page is on, as last seen
    top: number; // the viewport's position, as last seen
    newPageAt: number; // when a link to a new page was clicked (0: none pending)
    poppedPath: string | null; // the address Back or Forward went to, until its render
    stop: (() => void) | null; // ends the hold in progress
    hold: (target: number) => void;
    path: string | null; // the address of the last render (null before the first)
  }>({ key: null, top: 0, newPageAt: 0, poppedPath: null, stop: null, hold: () => {}, path: null });

  useEffect(() => {
    const m = memory.current;
    const store = session();
    // read each time, never kept: the scroll area may render its viewport element anew
    const top = () => pageViewport()?.scrollTop ?? 0;

    const save = (key: string | null, top: number) => {
      if (key && store) savePosition(store, key, top);
    };

    /** Hold the viewport at `target` until it stays there, the time runs out, or the person scrolls. */
    const hold = (target: number) => {
      m.stop?.();
      const key = m.key; // the entry held: saved there, even once the address has moved on
      const started = performance.now();
      let steady = 0;
      let frame = 0;
      const finish = () => {
        cancelAnimationFrame(frame);
        for (const type of USER_INPUT) window.removeEventListener(type, finish, true);
        if (m.stop === finish) m.stop = null;
        m.top = top();
        save(key, m.top);
      };
      const step = () => {
        const viewport = pageViewport();
        if (viewport && Math.abs(viewport.scrollTop - target) > 1) {
          viewport.scrollTop = target;
          steady = 0;
        } else steady += 1;
        if (steady >= STEADY_FRAMES || performance.now() - started > HOLD_MS) return finish();
        frame = requestAnimationFrame(step);
      };
      for (const type of USER_INPUT) window.addEventListener(type, finish, { capture: true, passive: true });
      m.stop = finish;
      step();
    };
    m.hold = hold;

    // scroll events don't bubble: caught on the way down, the page's viewport only
    const onScroll = (e: Event) => {
      if (!(e.target instanceof Element) || !e.target.hasAttribute("data-page-viewport")) return;
      m.top = e.target.scrollTop;
      if (m.stop) return; // a held position is saved once it settles
      m.key = currentKey();
      save(m.key, m.top);
    };
    const onClick = (e: MouseEvent) => {
      m.stop?.();
      save(m.key, top()); // where the page was left, before the address changes
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (a && opensNewPage(a, e, new URL(window.location.href))) m.newPageAt = performance.now();
    };
    const onPop = () => {
      m.stop?.();
      save(m.key, top()); // the page has not moved yet: where the entry was left
      m.key = currentKey();
      m.poppedPath = window.location.pathname;
      m.newPageAt = 0;
      const saved = store ? readPosition(store, m.key) : null;
      if (saved !== null) hold(saved);
    };

    m.key = currentKey();
    m.top = top();
    // a reload, or Back into the dashboard from another site: where this entry was left
    const kind = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
    const saved = store && (kind === "reload" || kind === "back_forward") ? readPosition(store, m.key) : null;
    if (saved !== null && !window.location.hash) hold(saved);

    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      m.stop?.();
      document.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
    };
  }, []);

  useEffect(() => {
    focusPageScroller();
    const m = memory.current;
    const first = m.path === null;
    m.path = pathname;
    if (first) return; // the load itself: the mount effect has it
    const popped = m.poppedPath === pathname;
    m.poppedPath = null;
    if (popped) return; // Back or Forward: the popstate handler restores this entry
    m.stop?.(); // a page opened in place during a hold (leaving the assistant): it decides
    m.key = currentKey();
    const fresh = m.newPageAt > 0 && performance.now() - m.newPageAt < CLICK_WINDOW_MS;
    m.newPageAt = 0;
    // a new page opens at its top: Next.js scrolls the new segment into view, not to the top
    if (fresh && !window.location.hash) m.hold(0);
  }, [pathname]);

  return (
    <ScrollArea axis="both" className="ui-page" viewportClassName="ui-page-viewport" tabIndex={-1} data-page-viewport="">
      {children}
    </ScrollArea>
  );
}
