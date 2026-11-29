/* The frame's content area (`main.dash-content`, styles/frame.css), shared by the viewer, the
   docs and the loading skeletons: a ScrollArea that scrolls only on the fixed desktop frame and
   is a plain box elsewhere (the page scrolls there, and sticky children follow it). Its
   viewport (`.dash-content-viewport`) is the element that scrolls: it takes the focus, so the
   keys scroll it. */
import type { ReactNode } from "react";

import { ScrollArea } from "@/components/ui/scroll-area";
import { FIXED_FRAME } from "@/components/ui/scroll-options";

export function ContentArea({
  children,
  focusable = false,
  underAssistant = false,
  busy,
}: {
  children: ReactNode;
  /** tabIndex -1: focusable by script and click, so the keys scroll it (no tab stop). */
  focusable?: boolean;
  /** Under the open assistant it holds only the inert backdrop, so it stops scrolling: a
      scroller nothing inside can be focused is a WCAG 2.2 failure (QAL-002). */
  underAssistant?: boolean;
  busy?: boolean;
}) {
  const under = underAssistant ? "" : undefined;
  return (
    <ScrollArea
      as="main"
      className="dash-content"
      hostProps={{ "aria-busy": busy, "data-under-assistant": under }}
      viewportClassName="dash-content-viewport"
      media={FIXED_FRAME}
      tabIndex={focusable ? -1 : undefined}
      data-under-assistant={under}
    >
      {children}
    </ScrollArea>
  );
}
