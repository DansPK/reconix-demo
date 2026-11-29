/* What every scroll area (components/ui/scroll-area.tsx, the page's own included) is set up with:
   which bars an axis draws, the media queries an area may scroll under (each with the name its
   CSS uses, styles/scrollbars.css), and how long a bar stays after the last scroll or pointer
   move. Plain data, so it is unit-tested without a browser. */

/** Which way a scroll area scrolls: down, sideways, or both. */
export type ScrollAxis = "y" | "x" | "both";

/** A bar Radix draws (its `orientation`). */
export type ScrollBar = "vertical" | "horizontal";

/** The fixed desktop frame (styles/frame.css): only there do the content area and the panes
    scroll inside themselves; elsewhere the page scrolls. */
export const FIXED_FRAME = "(min-width: 1280px) and (min-height: 760px)";

/** A phone (styles/frame.css): the sidebar becomes a strip under the top bar. */
export const PHONE = "(max-width: 767.98px)";

/** Two panes side by side (styles/ui.css .ui-split). */
export const TWO_PANES = "(min-width: 1024px)";

/** Each media query an area may scroll under, with the name styles/scrollbars.css gives it
    (`data-media`): CSS can't read the query from the markup, so the overflow under it is
    written out there, and it applies before the scripts start too. */
const MEDIA_NAMES: Record<string, string> = {
  [FIXED_FRAME]: "fixed-frame",
  [PHONE]: "phone",
  [TWO_PANES]: "two-panes",
};

/** The CSS name of `media` (styles/scrollbars.css); a query without one is a mistake. */
export function mediaName(media: string): string {
  const name = MEDIA_NAMES[media];
  if (!name) throw new Error(`ScrollArea: no scroll rules for the media query "${media}" (scroll-options.ts)`);
  return name;
}

/** A drawn bar fades this long after the last scroll or pointer move over its area. */
export const HIDE_DELAY_MS = 800;

/** The bars an area draws: one per axis it scrolls, none when hidden (it still scrolls by
    wheel, touch, trackpad and keys). */
export function scrollBars(axis: ScrollAxis = "y", hidden = false): ScrollBar[] {
  if (hidden) return [];
  if (axis === "y") return ["vertical"];
  if (axis === "x") return ["horizontal"];
  return ["vertical", "horizontal"];
}
