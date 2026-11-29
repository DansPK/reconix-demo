"use client";

/* Two panes: a list on the left and the chosen item's detail on the right (≥1024 px wide); on
   smaller screens one pane at a time, the list or the detail, with Back above the detail. The
   view decides which pane a small screen shows (`pane`) and what Back does (usually a history
   entry back to the list). On the fixed desktop frame each pane scrolls on its own
   (styles/ui.css .ui-split; a ScrollArea that is a plain box elsewhere). */
import { ArrowLeft } from "lucide-react";

import { ScrollArea } from "@/components/ui/scroll-area";
import { FIXED_FRAME } from "@/components/ui/scroll-options";
import { cn } from "@/lib/utils";

export function ListDetail({
  list,
  detail,
  pane,
  onBack,
  backLabel = "Back to the list",
  listLabel,
  className,
  hideListScrollbars = false,
}: {
  list: React.ReactNode;
  detail: React.ReactNode;
  pane: "list" | "detail"; // the pane a small screen shows
  onBack: () => void;
  backLabel?: string;
  listLabel: string; // the list pane's accessible name
  className?: string;
  hideListScrollbars?: boolean; // the list pane scrolls with no bar drawn
}) {
  return (
    <div className={cn("ui-split", className)} data-pane={pane}>
      <ScrollArea
        as="section"
        hostProps={{ "aria-label": listLabel }}
        className="ui-split-list"
        viewportClassName="ui-split-list-viewport"
        media={FIXED_FRAME}
        hideScrollbars={hideListScrollbars}
      >
        {list}
      </ScrollArea>
      <ScrollArea className="ui-split-detail" viewportClassName="ui-split-detail-viewport" media={FIXED_FRAME}>
        <button type="button" onClick={onBack} className="ui-split-back">
          <ArrowLeft className="size-3.5" aria-hidden /> {backLabel}
        </button>
        {detail}
      </ScrollArea>
    </div>
  );
}
