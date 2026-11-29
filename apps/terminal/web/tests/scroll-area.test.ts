/* The shared scroll area (components/ui/scroll-area.tsx, Radix UI Scroll Area) and what it is set
   up with (components/ui/scroll-options.ts): the bars an axis draws, the media queries' CSS names,
   and the markup it renders before the scripts start (the server's HTML): a host box with the
   viewport inside, the viewport carrying the props and the axis, the content inside it. Also:
   OverlayScrollbars is gone for good, and the page itself scrolls in a ScrollArea. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { overflows, ScrollArea } from "@/components/ui/scroll-area";
import { FIXED_FRAME, HIDE_DELAY_MS, mediaName, PHONE, scrollBars, TWO_PANES } from "@/components/ui/scroll-options";

describe("scrollBars", () => {
  it("draws one bar per axis that scrolls", () => {
    expect(scrollBars()).toEqual(["vertical"]);
    expect(scrollBars("x")).toEqual(["horizontal"]);
    expect(scrollBars("both")).toEqual(["vertical", "horizontal"]);
  });

  it("draws none when hidden (the area still scrolls)", () => {
    expect(scrollBars("y", true)).toEqual([]);
    expect(scrollBars("both", true)).toEqual([]);
  });

  it("fades a bar about 0.8 s after the last scroll or move", () => {
    expect(HIDE_DELAY_MS).toBe(800);
  });
});

describe("media queries", () => {
  it("names the frame's breakpoints as frame.css writes them", () => {
    expect(FIXED_FRAME).toBe("(min-width: 1280px) and (min-height: 760px)");
    expect(TWO_PANES).toBe("(min-width: 1024px)");
    expect(PHONE).toBe("(max-width: 767.98px)");
  });

  it("gives each its CSS name, and refuses a query scrollbars.css has no rules for", () => {
    expect(mediaName(FIXED_FRAME)).toBe("fixed-frame");
    expect(mediaName(PHONE)).toBe("phone");
    expect(mediaName(TWO_PANES)).toBe("two-panes");
    expect(() => mediaName("(min-width: 1px)")).toThrow(/no scroll rules/);
  });

  it("has the same queries in scrollbars.css", () => {
    const css = readFileSync(join(__dirname, "../src/styles/scrollbars.css"), "utf8");
    for (const [query, name] of [[FIXED_FRAME, "fixed-frame"], [PHONE, "phone"], [TWO_PANES, "two-panes"]]) {
      expect(css).toContain(`@media ${query}`);
      expect(css).toContain(`[data-media="${name}"]`);
    }
  });
});

/** The server's HTML for a ScrollArea with `props` around a paragraph. */
const html = (props: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(ScrollArea, props as never, createElement("p", null, "text")));

describe("ScrollArea markup", () => {
  it("is a host box with the viewport inside, the content inside that holding the children", () => {
    const out = html({ className: "box", viewportClassName: "inside" });
    expect(out).toMatch(/^<div class="ui-scroll box" dir="ltr" style="--radix-scroll-area-corner-width:0px;[^"]*">/);
    expect(out).toMatch(/<div data-radix-scroll-area-viewport="" data-scroll-viewport="" data-axis="y" class="ui-scroll-viewport inside" style="[^"]*"><div class="ui-scroll-content"><p>text<\/p><\/div><\/div>/);
  });

  it("leaves the host's position to the CSS, so a sticky pane or an absolute dropdown stays one", () => {
    expect(html({})).not.toMatch(/position:relative/);
    expect(html({ style: { position: "absolute" } })).toMatch(/^<div[^>]*style="[^"]*position:absolute/);
  });

  it("leaves the content's display to the CSS (Radix's own is a table)", () => {
    expect(html({})).not.toContain("display:table");
  });

  it("puts the host's tag, style and landmark on the host, everything else on the viewport", () => {
    const out = html({ as: "section", style: { maxHeight: 10 }, hostProps: { "aria-label": "Findings list" }, role: "log", tabIndex: 0, "aria-label": "Conversation" });
    expect(out).toMatch(/^<section class="ui-scroll" aria-label="Findings list" dir="ltr" style="--radix[^"]*max-height:10px">/);
    expect(out).toMatch(/<div data-radix-scroll-area-viewport="" role="log" tabindex="0" aria-label="Conversation"/);
  });

  it("marks the axis, and names a media-gated viewport's query (its overflow is in the CSS)", () => {
    expect(html({ axis: "x" })).toContain('data-axis="x"');
    expect(html({ media: FIXED_FRAME })).toContain('data-media="fixed-frame"');
    expect(html({})).not.toContain("data-media");
  });

  it("draws a bar per axis, with no thumb until Radix has measured (the CSS hides it then)", () => {
    expect(html({})).toMatch(/<div data-orientation="vertical" class="ui-scroll-bar"[^>]*><\/div>/);
    expect(html({ axis: "both" }).match(/class="ui-scroll-bar"/g)).toHaveLength(2);
    expect(html({ hideScrollbars: true })).not.toContain("ui-scroll-bar");
    expect(html({ media: FIXED_FRAME })).not.toContain("ui-scroll-bar"); // not before the query is known
  });

  it("is no tab stop before it is measured, even with a label", () => {
    const out = html({ label: "Code" });
    expect(out).not.toContain("tabindex");
    expect(out).not.toContain('role="region"');
  });
});

describe("overflows", () => {
  const box = (scrollWidth: number, clientWidth: number, scrollHeight: number, clientHeight: number) =>
    ({ scrollWidth, clientWidth, scrollHeight, clientHeight }) as HTMLElement;

  it("is true when the content is wider or taller than the box", () => {
    expect(overflows(box(400, 300, 100, 100))).toBe(true);
    expect(overflows(box(300, 300, 500, 100))).toBe(true);
  });

  it("ignores a one-pixel rounding difference", () => {
    expect(overflows(box(301, 300, 101, 100))).toBe(false);
  });
});

/** Every file under `dir`, recursively. */
const filesIn = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });

describe("one scrollbar library", () => {
  const web = join(__dirname, "..");

  it("has no OverlayScrollbars left: no dependency, no import, no class", () => {
    const pkg = JSON.parse(readFileSync(join(web, "package.json"), "utf8"));
    expect(Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((d) => d.startsWith("overlayscrollbars"))).toEqual([]);
    const left = filesIn(join(web, "src")).filter((f) => /overlayscrollbars|os-scrollbar|os-theme/i.test(readFileSync(f, "utf8")));
    expect(left).toEqual([]);
  });

  it("wraps every page in the page's own ScrollArea", () => {
    const layout = readFileSync(join(web, "src/app/layout.tsx"), "utf8");
    expect(layout).toContain("<PageScroll>{children}</PageScroll>");
    const page = readFileSync(join(web, "src/components/ui/page-scroll.tsx"), "utf8");
    expect(page).toContain("data-page-viewport");
  });
});
