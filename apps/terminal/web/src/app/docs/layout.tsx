import { CardCursorLight } from "@/components/dashboard/card-cursor-light";
import { ContentArea } from "@/components/dashboard/content-area";
import { HydratedMark } from "@/components/dashboard/hydrated-mark";
import { Sidebar } from "@/components/dashboard/sidebar";
import { DocsTopBar } from "@/components/docs-top-bar";
import { requireSignedIn } from "@/lib/auth/guard";

/**
 * Chrome for every /docs/** route: the dashboard's own frame (the same sidebar, a top bar and
 * the content area), so the documentation is one more tab of the local viewer, not a separate
 * site. The sidebar's views link back to their paths (`/findings`, …); its Documentation item is the one marked.
 * The session check is the second lock behind src/proxy.ts, and it makes the docs render per
 * request, so they carry the proxy's CSP nonce like every other page. Server component.
 *
 * The docs scroll natively, like the dashboard (frame.css): on the fixed desktop frame the
 * content area is the scroller, elsewhere the page (components/ui/page-scroll.tsx).
 * `data-docs` turns off the dashboard's intro reveal (the docs have no intro) and turns on
 * smooth hash links on whichever scrolls (the content area: dashboard.css; the page's scroller:
 * styles/scrollbars.css).
 */
export default async function DocsLayout({ children }: { children: React.ReactNode }) {
  await requireSignedIn();
  return (
    <div className="dash-page" data-docs="">
      <HydratedMark />
      <CardCursorLight />
      <div className="dash-frame">
        <Sidebar active={null} docsActive />
        <DocsTopBar />
        <ContentArea focusable>{children}</ContentArea>
      </div>
    </div>
  );
}
