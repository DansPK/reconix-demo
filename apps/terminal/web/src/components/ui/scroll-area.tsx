"use client";

/* Every box in the app whose content scrolls inside it, the page itself included
   (components/ui/page-scroll.tsx), drawn with Radix UI Scroll Area (themed in
   styles/scrollbars.css; set up in scroll-options.ts). Its parts:

     host      <Tag className={className}>   the box (Radix Root): size, border, padding, landmark
     viewport  <div …rest>                   the element that scrolls (and takes keyboard focus)
     content   <div class="ui-scroll-content"> what Radix measures; holds the children
     bars      one per axis that scrolls, over the content (no layout shift)

   Refs, scroll listeners, role/aria/tabIndex and `scroll-padding` belong on the viewport, so
   `viewportRef` and every other prop go there; `as`, `className`, `style` and `hostProps` go to
   the host. A layout the area's own CSS gives its inside (a flex column, a gap) goes on the
   content: `.x-viewport > .ui-scroll-content`. Native scrolling stays: wheel, touch, keyboard
   (arrows, Page Up / Down, Home / End once focus is in it), `scrollTop`, `scrollTo`,
   `overscroll-behavior` and sticky children. Which way it scrolls comes from the CSS
   (`data-axis`, `data-media`), so it is right before the scripts start and without them.

   A drawn bar shows while the pointer moves over the area or it scrolls, and fades
   HIDE_DELAY_MS after (`data-shown` on the host). `label` makes the viewport a named tab stop
   while its content overflows (a wide code block or table, a finding's evidence), so a keyboard
   reader can reach and scroll it; when it all fits it stays out of the Tab order. */
import * as Radix from "@radix-ui/react-scroll-area";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";

import { HIDE_DELAY_MS, mediaName, scrollBars, type ScrollAxis } from "@/components/ui/scroll-options";
import { cn } from "@/lib/utils";

type HostTag = "div" | "main" | "section" | "aside" | "nav";

export type ScrollAreaProps = Omit<HTMLAttributes<HTMLDivElement>, "className" | "style" | "children"> & {
  children: ReactNode;
  /** The host element: `main` for the content area, `section` for a named pane. */
  as?: HostTag;
  /** Classes of the host (the box). */
  className?: string;
  style?: CSSProperties;
  /** Landmark attributes of the host (a section's `aria-label`). */
  hostProps?: HTMLAttributes<HTMLElement> & { [data: `data-${string}`]: string | undefined };
  /** Classes of the viewport (the element that scrolls: `scroll-padding`, focus marks). */
  viewportClassName?: string;
  /** The viewport: the element to read `scrollTop` from, scroll and listen on. */
  viewportRef?: Ref<HTMLDivElement>;
  /** Which way it scrolls (default down). */
  axis?: ScrollAxis;
  /** Scrolls with no bar drawn. */
  hideScrollbars?: boolean;
  /** The tab stop's name while the content overflows. */
  label?: string;
  /**
   * A media query (scroll-options.ts): the box scrolls only while it matches (the fixed desktop
   * frame) and is a plain box otherwise, so sticky children follow the page.
   */
  media?: string;
};

/** Radix's content element sets `display: table` and `min-width: 100%`; the CSS sets them per
    axis instead (styles/scrollbars.css). */
const CONTENT_STYLE: CSSProperties = { display: undefined, minWidth: undefined };

/** Points a callback or object ref at `value`; returns how to let go of it again (a callback
    ref's own cleanup when it gives one, React 19 style). */
function attachRef<T>(ref: Ref<T> | undefined, value: T): () => void {
  if (typeof ref === "function") {
    const cleanup = ref(value);
    return typeof cleanup === "function" ? cleanup : () => ref(null);
  }
  if (ref) (ref as { current: T | null }).current = value;
  return () => {
    if (ref) (ref as { current: T | null }).current = null;
  };
}

/** Whether `el` has more content than it shows, either way. */
export function overflows(el: HTMLElement): boolean {
  return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
}

/** Whether `media` matches now (always true without one); false while the server's HTML is
    hydrated, the client's answer right after (and at once on a later mount). */
function useMediaMatch(media: string | undefined): boolean {
  const subscribe = useCallback(
    (changed: () => void) => {
      if (media === undefined) return () => {};
      const query = window.matchMedia(media);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    [media],
  );
  return useSyncExternalStore(
    subscribe,
    () => media === undefined || window.matchMedia(media).matches,
    () => media === undefined,
  );
}

/** Shows the bars (`data-shown` on the host) while the pointer moves over the area or it
    scrolls, and HIDE_DELAY_MS after. Set on the element, not in state: no render per move. */
function useShowOnActivity(host: RefObject<HTMLElement | null>, viewport: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const box = host.current;
    const el = viewport.current;
    if (!on || !box || !el) return;
    let timer = 0;
    const show = () => {
      box.setAttribute("data-shown", "");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => box.removeAttribute("data-shown"), HIDE_DELAY_MS);
    };
    box.addEventListener("pointermove", show, { passive: true });
    el.addEventListener("scroll", show, { passive: true });
    return () => {
      window.clearTimeout(timer);
      box.removeEventListener("pointermove", show);
      el.removeEventListener("scroll", show);
      box.removeAttribute("data-shown");
    };
  }, [host, viewport, on]);
}

/** Radix measures again when the viewport or the content resizes. An entrance animation (a
    transform) changes the overflow without either, so once one ends inside the area the content
    is nudged by a pixel for a frame, which makes Radix measure the settled size. */
function useRemeasureAfterAnimations(host: RefObject<HTMLElement | null>, content: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const box = host.current;
    if (!on || !box) return;
    let frame = 0;
    const remeasure = () => {
      const el = content.current;
      if (!el || frame) return;
      el.style.paddingBottom = "1px";
      frame = requestAnimationFrame(() => {
        frame = 0;
        el.style.paddingBottom = "";
      });
    };
    box.addEventListener("animationend", remeasure);
    return () => {
      box.removeEventListener("animationend", remeasure);
      cancelAnimationFrame(frame);
    };
  }, [host, content, on]);
}

/** Whether the viewport overflows (only with a label: the tab stop), measured whenever the
    viewport or its content resizes (a ResizeObserver also reports once at the start). */
function useOverflowStop(viewport: RefObject<HTMLElement | null>, content: RefObject<HTMLElement | null>, label: string | undefined): boolean {
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = viewport.current;
    if (label === undefined || !el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setScrolls(overflows(el)));
    observer.observe(el);
    if (content.current) observer.observe(content.current);
    return () => observer.disconnect();
  }, [viewport, content, label]);
  return scrolls;
}

export function ScrollArea({
  children,
  as: Host = "div",
  className,
  style,
  hostProps,
  viewportClassName,
  viewportRef,
  axis = "y",
  hideScrollbars = false,
  label,
  media,
  ...viewportProps
}: ScrollAreaProps) {
  const host = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const active = useMediaMatch(media);
  const bars = active ? scrollBars(axis, hideScrollbars) : [];
  useShowOnActivity(host, viewport, bars.length > 0);
  useRemeasureAfterAnimations(host, content, bars.length > 0);
  const scrolls = useOverflowStop(viewport, content, label);

  const attachViewport = useCallback(
    (el: HTMLDivElement) => {
      viewport.current = el;
      const letGo = attachRef(viewportRef, el);
      return () => {
        viewport.current = null;
        letGo();
      };
    },
    [viewportRef],
  );

  // the tab stop's attributes come last, so nothing in the props can override them
  const stop = label !== undefined && scrolls ? { tabIndex: 0, role: "region", "aria-label": label } : {};
  return (
    // type "always": Radix keeps the bars mounted; when they show is ours (data-shown, the CSS)
    // its inline `position: relative` dropped: the host's position is the CSS's (`.ui-scroll` is
    // relative; a sticky pane or an absolute dropdown says so in its own class)
    <Radix.Root asChild type="always" style={{ position: undefined, ...style }}>
      <Host ref={host as Ref<never>} className={cn("ui-scroll", className)} {...hostProps}>
        <Radix.Viewport
          disableImplicitContentElement
          data-media={media === undefined ? undefined : mediaName(media)}
          {...viewportProps}
          {...stop}
          ref={attachViewport}
          data-scroll-viewport=""
          data-axis={axis}
          className={cn("ui-scroll-viewport", viewportClassName)}
        >
          <Radix.Content ref={content} className="ui-scroll-content" style={CONTENT_STYLE}>
            {children}
          </Radix.Content>
        </Radix.Viewport>
        {bars.map((orientation) => (
          <Radix.Scrollbar key={orientation} orientation={orientation} className="ui-scroll-bar">
            <Radix.Thumb className="ui-scroll-thumb" />
          </Radix.Scrollbar>
        ))}
        {bars.length === 2 && <Radix.Corner className="ui-scroll-corner" />}
      </Host>
    </Radix.Root>
  );
}
