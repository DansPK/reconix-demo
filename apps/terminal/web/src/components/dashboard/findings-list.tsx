"use client";

/* The Findings view's list pane: one page of rows (ten at most) and the pager under them
   (shown only with more than one page). With two panes (≥1024) the rows scroll on their own,
   with the pager kept in reach: under the filters on the fixed desktop frame, in a sticky pane
   one screen tall elsewhere (styles/findings.css); on a phone or tablet they grow with the
   window. The view owns the page and the selection (both in the address) and hands them
   down; the view turns the chosen page into an address change (filters.ts pagePatch keeps the
   selection when its row is on that page). */
import { useEffect, useRef } from "react";

import type { ListedFinding } from "@/components/dashboard/derive";
import { FINDING_ICON } from "@/components/dashboard/finding-icon";
import { AiReview, ScannerRating } from "@/components/dashboard/triage-labels";
import { Pagination } from "@/components/ui/pagination";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TWO_PANES } from "@/components/ui/scroll-options";
import { SeverityBadge } from "@/components/ui/status-badge";
import type { Paging } from "@/lib/paging";
import { isScroller, revealWithin } from "@/lib/scroll";

export function FindingsList({
  rows,
  currentKey,
  paging,
  onOpen,
  onPage,
}: {
  rows: ListedFinding[];
  currentKey: string | null; // the highlighted row (the selection, or the row a phone opened last)
  paging: Paging;
  onOpen: (key: string) => void;
  onPage: (page: number) => void;
}) {
  const rowsBox = useRef<HTMLDivElement>(null); // the element that scrolls the rows

  // When the rows scroll on their own (two panes), keep the selected one in view: Previous /
  // Next finding and deep links change it without a click on the row (lib/scroll.ts: by hand,
  // never scrollIntoView).
  useEffect(() => {
    const box = rowsBox.current;
    const row = box?.querySelector('[aria-current="true"]');
    if (box && row && isScroller(box)) revealWithin(row, box);
  }, [currentKey]);

  return (
    <div className="dash-findings-list">
      {/* no bar drawn: the rows scroll by wheel, touch, trackpad and the keys (styles/findings.css) */}
      <ScrollArea className="dash-findings-rows" viewportClassName="dash-findings-rows-viewport" viewportRef={rowsBox} media={TWO_PANES} hideScrollbars>
        <ul className="dash-findings-rows-list" aria-label="Findings">
          {rows.map((f, i) => {
            const Icon = FINDING_ICON[f.icon];
            return (
              <li key={f.key} className="ac-list-item" style={{ "--i": Math.min(i, 12) } as React.CSSProperties}>
                <button
                  type="button"
                  data-finding-key={f.key}
                  data-finding-id={f.id}
                  data-severity={f.severity}
                  aria-current={f.key === currentKey ? "true" : undefined}
                  onClick={() => onOpen(f.key)}
                  className="ui-row flex items-start gap-3 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="dash-tile mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg">
                    <Icon className="size-4 text-muted-foreground" strokeWidth={1.6} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-[12px] text-muted-foreground">{f.id}</span>
                      <SeverityBadge level={f.severity} />
                      <ScannerRating finding={f} compact />
                      {f.score != null && <span className="ml-auto font-mono text-[12px] tabnums text-foreground">{f.score.toFixed(1)}</span>}
                    </span>
                    <span className="mt-1 block truncate text-sm text-foreground">{f.title}</span>
                    <span className="mt-0.5 block truncate font-mono text-[12px] text-muted-foreground">{f.target}</span>
                    <AiReview finding={f} className="mt-0.5 block truncate text-[12px]" />
                    {f.run && <span className="mt-0.5 block truncate font-mono text-[11px] text-primary">{f.run.label}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </ScrollArea>
      <Pagination paging={paging} onPage={onPage} label="Finding pages" className="dash-findings-pager" />
    </div>
  );
}
