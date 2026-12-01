import Link from "next/link";
import {
  BookOpen,
  FileText,
  Layers,
  LayoutGrid,
  Sparkles,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { viewPath, type View } from "@/components/dashboard/view-name";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PHONE } from "@/components/ui/scroll-options";
import { DOCS } from "@/lib/docs-nav";

type NavItem = { icon: LucideIcon; label: string; view: View };
type DocItem = { icon: LucideIcon; label: string; href: string };

const VIEWS: NavItem[] = [
  { icon: LayoutGrid, label: "Overview", view: "overview" },
  { icon: Sparkles, label: "AI Assistant", view: "assistant" },
  { icon: Layers, label: "Assessments", view: "assessments" },
  { icon: TriangleAlert, label: "Findings", view: "findings" },
  { icon: FileText, label: "Reports", view: "reports" },
];
const DOC_ITEMS: DocItem[] = [
  { icon: BookOpen, label: "Documentation", href: DOCS.home },
];

const NAV_CLASS = "dash-navbtn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * The rail (no logo at its top): the views, then the docs. Server-compatible: on the docs pages
 * and in loading skeletons (`onSelect` omitted) it renders purely on the server; inside the client
 * `Viewer` (`onSelect` given) a view is a button that switches in place.
 */
export function Sidebar({
  active,
  onSelect,
  docsActive = false,
  currentRunId = null,
}: {
  active: View | null;
  onSelect?: (v: View) => void;
  docsActive?: boolean;
  currentRunId?: string | null;
}) {
  return (
    // a strip that scrolls sideways (no bar drawn) only on a phone; elsewhere a plain rail, which
    // must never clip its tooltips (styles/frame.css)
    <ScrollArea as="aside" className="dash-sidebar border-border" viewportClassName="dash-sidebar-viewport" media={PHONE} axis="x" hideScrollbars>
      <nav aria-label="Views" className="flex flex-1 flex-col items-center gap-2 py-3">
        {VIEWS.map((item) => {
          const Icon = item.icon;
          const label = item.label;
          const isCurrent = active === item.view;
          const content = (
            <>
              {item.view === "assistant" ? (
                // breathes with the open assistant (breath.ts); only the icon scales, the button
                // and its click area stay put
                <span className="dash-ai-icon" data-breath="scale" aria-hidden>
                  <span className="dash-ai-halo" data-breath="glow" />
                  <Icon className="size-[18px]" strokeWidth={1.6} />
                </span>
              ) : (
                <Icon className="size-[18px]" strokeWidth={1.6} aria-hidden />
              )}
              <span role="tooltip" className="dash-tip">
                {label}
              </span>
            </>
          );
          return onSelect ? (
            <button
              key={item.view}
              type="button"
              onClick={() => onSelect(item.view)}
              data-view={item.view}
              // the active marker (.dash-navbtn::after, motion.css) slides in once on this
              // attribute: no loop, nothing on the icon or the label
              data-active={isCurrent ? "true" : undefined}
              aria-current={isCurrent ? "page" : undefined}
              aria-label={label}
              className={NAV_CLASS}
            >
              {content}
            </button>
          ) : (
            <Link
              key={item.view}
              href={viewPath(item.view, currentRunId)}
              data-view={item.view}
              data-active={isCurrent ? "true" : undefined}
              aria-current={isCurrent ? "page" : undefined}
              aria-label={label}
              className={NAV_CLASS}
            >
              {content}
            </Link>
          );
        })}
      </nav>
      <div className="flex flex-col items-center gap-2 pb-3">
        {DOC_ITEMS.map((item) => {
          const Icon = item.icon;
          const here = active === null && docsActive;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              data-active={here ? "true" : undefined}
              aria-current={here ? "page" : undefined}
              className={NAV_CLASS}
            >
              <Icon className="size-[18px]" strokeWidth={1.6} aria-hidden />
              <span role="tooltip" className="dash-tip">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </ScrollArea>
  );
}
