/* Bringing an element into view by hand, never with scrollIntoView: that would also move where
   the keyboard's Tab starts from, and it can drag an outer scroller along. The dashboard has one
   scroller at a time, the content area on the fixed desktop frame and the page elsewhere
   (styles/frame.css); the helpers find the one that scrolls the element and honour the content
   area's scroll padding, so nothing lands flush with an edge. The page's scroller is not the
   window but the viewport of the page's scroll area (components/ui/page-scroll.tsx), the window
   never scrolls. Browser only. */

const CONTENT = ".dash-content"; // the content area (frame.css): its scroll padding applies either way
const CONTENT_VIEWPORT = ".dash-content-viewport"; // the element that scrolls in it (content-area.tsx)

/** The page's scroller: the viewport of its scroll area (components/ui/page-scroll.tsx). */
export function pageViewport(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-page-viewport]");
}

/** How far the page is scrolled down (0 before the page's scroll area is there). */
export function pageScrollTop(): number {
  return pageViewport()?.scrollTop ?? 0;
}

/** Scroll the page to `top`, at once. */
export function scrollPageTo(top: number): void {
  pageViewport()?.scrollTo({ top, behavior: "instant" });
}

/** Whether the focus is only resting: nowhere, on <body>, or on the scroller focusPageScroller
    gave it so the keys scroll (the page's viewport or the content area's; a click on a card's
    background also puts it on the content area's), not on anything a person chose. */
export function focusIsResting(el: Element | null = document.activeElement): boolean {
  return !el || el === document.body || el === pageViewport() || el.matches(`${CONTENT_VIEWPORT}[tabindex]`);
}

/** Give the keys a scroller while nothing has the focus (on load, after a navigation): the
    content area when it is the one that scrolls (the fixed desktop frame) and takes the focus,
    else the page. Without a scroll and with no focus mark (both are tabIndex -1). */
export function focusPageScroller(): void {
  const current = document.activeElement;
  if (current && current !== document.body) return;
  const content = document.querySelector<HTMLElement>(`${CONTENT_VIEWPORT}[tabindex]`);
  const target = content && isScroller(content) ? content : pageViewport();
  target?.focus({ preventScroll: true });
}

/** Whether `el` scrolls its content vertically: overflow-y auto or scroll, and more content than
    it shows (a ScrollArea's viewport keeps overflow-y scroll with nothing to scroll). The
    document itself never counts (the window does not scroll): the element that scrolls is a
    ScrollArea's viewport (components/ui/scroll-area.tsx), the page's included. */
export function isScroller(el: Element): boolean {
  if (el === document.documentElement || el === document.body) return false;
  const overflow = getComputedStyle(el).overflowY;
  return (overflow === "auto" || overflow === "scroll") && el.scrollHeight > el.clientHeight;
}

/** `scroll-padding-block-start` of `el` in px (0 when auto). */
const paddingOf = (el: Element): number => parseFloat(getComputedStyle(el).scrollPaddingBlockStart) || 0;

interface Viewport {
  top: number; // in viewport coordinates
  bottom: number;
  padding: number; // the scroll padding kept at the top
  scrollBy: (dy: number, behavior: ScrollBehavior) => void;
}

/** The content area's scroll padding when `el` is in it (it applies on the page too), else 0. */
const contentPadding = (el: Element): number => {
  const content = el.closest(CONTENT);
  return content ? paddingOf(content) : 0;
};

/** The viewport that shows `el`: its nearest scrolling ancestor (the page's last), else the
    window, which does not scroll (before the page's scroll area is there). */
function viewportOf(el: HTMLElement): Viewport {
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (isScroller(node)) {
      const r = node.getBoundingClientRect();
      const scroller = node;
      const padding = node.hasAttribute("data-page-viewport") ? contentPadding(el) : paddingOf(node);
      return { top: r.top, bottom: r.bottom, padding, scrollBy: (dy, behavior) => scroller.scrollBy({ top: dy, behavior }) };
    }
  }
  return { top: 0, bottom: window.innerHeight, padding: contentPadding(el), scrollBy: () => {} };
}

/**
 * Scroll so the top of `el` sits at its viewport's padding edge: always, only when it is
 * `above` the viewport (turning a page from the bottom of a long list), or only when it is
 * `outside` the band between the viewport's edge and its padding (a pane that takes focus).
 */
export function revealTop(el: HTMLElement, { when = "outside", behavior = "instant" }: { when?: "always" | "above" | "outside"; behavior?: ScrollBehavior } = {}): void {
  const v = viewportOf(el);
  const top = el.getBoundingClientRect().top;
  const edge = v.top + v.padding;
  if (when === "above" && top >= v.top) return;
  if (when === "outside" && top >= v.top && top <= edge) return;
  v.scrollBy(top - edge, behavior);
}

/** Scroll so `el` is wholly in view, centred in its viewport, when any of it is out of view. */
export function revealCentred(el: HTMLElement): void {
  const v = viewportOf(el);
  const r = el.getBoundingClientRect();
  if (r.top >= v.top && r.bottom <= v.bottom) return;
  v.scrollBy(r.top - v.top - (v.bottom - v.top - r.height) / 2, "instant");
}

/** Scroll `scroller` the least that brings `el` wholly into it (a selected row in a list). */
export function revealWithin(el: Element, scroller: Element): void {
  const r = el.getBoundingClientRect();
  const s = scroller.getBoundingClientRect();
  const padding = paddingOf(scroller);
  if (r.top < s.top + padding) scroller.scrollBy({ top: r.top - s.top - padding, behavior: "instant" });
  else if (r.bottom > s.bottom - padding) scroller.scrollBy({ top: r.bottom - s.bottom + padding, behavior: "instant" });
}
