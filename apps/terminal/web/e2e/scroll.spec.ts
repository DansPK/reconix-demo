/* Scrolling and the responsive frame (docs/WEB_REDESIGN_V2_PLAN.md §6). The dashboard scrolls
   natively at every size: on the fixed desktop frame (≥1280×760) its content area is the one
   scroller, elsewhere the page is. The window itself never scrolls: each scroller is the viewport
   of a scroll area (support.ts PAGE_SCROLLER, CONTENT_SCROLLER), so every check reads and moves
   that viewport and asserts it really moved. Real wheel, keyboard and touch input move it; nothing
   overflows sideways or hangs out of reach; and the docs scroll the same way. The wheel tests
   run with motion on, because the old bug (Lenis taking the wheel on the dashboard) only existed
   with motion on. The assistant's own scroller is e2e/scroll-assistant.spec.ts (run on its own:
   it writes conversations).
   The long view they scroll is the Report of the run with twelve findings (its findings table):
   on the fixed frame the Findings view
   scrolls its list pane, not the content area (e2e/findings.spec.ts). */
import { type CDPSession, type Page } from "@playwright/test";

import { expect, test } from "./fixtures";

import { CONTENT_SCROLLER, frames, OPEN_VIEW, PAGE_SCROLLER, pageScroll, scrollPageTo, sideways, signIn, sizeLabel as label } from "./support";

const SIZES = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 }, // a tablet held upright
  { width: 844, height: 390 }, // a phone held sideways: wide enough for the rail, too short for it to stick
  { width: 390, height: 844 },
];
const fixedFrame = (s: { width: number; height: number }) => s.width >= 1280 && s.height >= 760;
/** The longest view: the Report of the run with twelve findings, whose findings table is longer
    than a screen (the Report lists the assessment's findings, not its versions). */
const LONG_RUN = "20260929-112000-8c51_RCX-002";
type View = { name: string; path: string };
const LONG_REPORT: View = { name: "reports (one assessment)", path: `/reports/${LONG_RUN}` };
/* `/reports` opens the first assessment's Report (dashboard-page.tsx), so it is listed by the
   address it is reached by. */
const VIEWS: View[] = [
  { name: "overview", path: "/" },
  { name: "findings", path: "/findings" },
  { name: "assessments", path: "/assessments" },
  { name: "reports", path: "/reports" },
  LONG_REPORT,
];

// the wheel and touch tests run with motion on (the project's default is reduced, for speed)
test.use({ reducedMotion: "no-preference" });

/* Known faults by size and view (none today): the check for that pair is expected to FAIL, and
   fails with "remove this entry" once the fault is gone, so a stale entry can't hide a new one. */
const KNOWN_OVERHANG = new Set<string>([]);
const KNOWN_SIDEWAYS = new Set<string>([]);

type Scroll = { kind: "content" | "page"; top: number; range: number };

/** Whatever scrolls the open view: the content area's viewport on the fixed frame (it scrolls
    there only), else the page's scroller. */
function scrollState(page: Page): Promise<Scroll> {
  return page.evaluate(
    ([contentSel, pageSel]) => {
      const content = document.querySelector(contentSel)!;
      const y = getComputedStyle(content).overflowY;
      if (y === "auto" || y === "scroll") return { kind: "content" as const, top: content.scrollTop, range: content.scrollHeight - content.clientHeight };
      const root = document.querySelector(pageSel)!;
      return { kind: "page" as const, top: root.scrollTop, range: root.scrollHeight - root.clientHeight };
    },
    [CONTENT_SCROLLER, PAGE_SCROLLER] as const,
  );
}

/** Scroll whatever scrolls the open view to its end, at once; returns where it ended. */
async function scrollToEnd(page: Page) {
  await page.evaluate(
    ([contentSel, pageSel]) => {
      for (const sel of [contentSel, pageSel]) {
        const el = document.querySelector(sel)!;
        el.scrollTo({ top: el.scrollHeight, behavior: "instant" });
      }
    },
    [CONTENT_SCROLLER, PAGE_SCROLLER] as const,
  );
  await frames(page, 3); // layout and the scroll position have settled
  return scrollState(page);
}

/** Wait until the open view stops changing size (the intro animates cards in). */
async function settled(page: Page) {
  let last = "";
  await expect
    .poll(async () => {
      const now = JSON.stringify(await scrollState(page));
      const same = now === last;
      last = now;
      return same;
    }, { intervals: [300] })
    .toBe(true);
}

async function open(page: Page, view: View) {
  await page.goto(view.path);
  await expect(page.locator(OPEN_VIEW).first()).toBeVisible();
  await settled(page);
}

/** Real wheel input over the open view, sent until its end is reached (or the time runs out:
    then the poll fails with how far from the end it got); returns where it ended. */
async function wheelToEnd(page: Page, x: number, y: number, timeout = 15_000) {
  await page.mouse.move(x, y);
  await expect
    .poll(
      async () => {
        const s = await scrollState(page);
        if (s.range - s.top > 1) await page.mouse.wheel(0, 800);
        return s.range - s.top;
      },
      { timeout, intervals: [150], message: "the wheel did not reach the end of the view" },
    )
    .toBeLessThanOrEqual(1);
  return scrollState(page);
}

/** How far the lowest visible piece of the open view (text, a control, or a box with a border or
    a fill, such as a card) hangs below what can be seen, with the view scrolled to its end
    (≤ 0: everything is reachable). Things inside an inner box that scrolls or clips are that
    box's business and are skipped, and so are decorations (aria-hidden, the globe's canvas). */
async function overhang(page: Page) {
  await scrollToEnd(page);
  return page.evaluate(([contentSel, viewSel]) => {
    const main = document.querySelector("main")!;
    const scroller = document.querySelector(contentSel)!; // the content area's own scroller: not an inner box
    const frame = main.closest<HTMLElement>(".dash-frame")!;
    const fr = frame.getBoundingClientRect();
    const floor = Math.min(main.getBoundingClientRect().bottom, fr.bottom - parseFloat(getComputedStyle(frame).borderBottomWidth), innerHeight);
    const view = document.querySelector(viewSel);
    let worst = { by: -Infinity, what: "" };
    const inInnerBox = (el: Element) => {
      for (let p = el.parentElement; p && p !== scroller; p = p.parentElement) {
        if (getComputedStyle(p).overflowY !== "visible") return true;
      }
      return false;
    };
    for (const el of view ? Array.from(view.querySelectorAll<HTMLElement>("*")) : []) {
      if (el.closest('[aria-hidden="true"]') || el.tagName === "CANVAS") continue;
      const s = getComputedStyle(el);
      const text = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
      const surface = parseFloat(s.borderBottomWidth) > 0 || s.backgroundColor !== "rgba(0, 0, 0, 0)" || s.backgroundImage !== "none";
      if (!text && !surface && !el.matches("a, button, input, textarea, select, [tabindex]")) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const r = el.getBoundingClientRect();
      if (!r.height || inInnerBox(el)) continue;
      if (r.bottom - floor > worst.by) worst = { by: Math.round(r.bottom - floor), what: `${el.tagName}.${el.classList[0] ?? ""} "${el.textContent!.trim().slice(0, 40)}"` };
    }
    return worst;
  }, [CONTENT_SCROLLER, OPEN_VIEW] as const);
}

/** Sidebar links that can't be brought fully on screen (scrolled into view as far as the page
    and the rail allow), or that the frame or the rail cuts off. */
function unreachableRail(page: Page) {
  return page.evaluate((pageSel) => {
    const rail = document.querySelector("aside")!;
    const missed: string[] = [];
    for (const el of Array.from(rail.querySelectorAll<HTMLElement>("a[href], button"))) {
      el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      const r = el.getBoundingClientRect();
      const box = rail.getBoundingClientRect();
      const frame = rail.closest(".dash-frame")!.getBoundingClientRect();
      const inside = (outer: DOMRect) => r.top >= outer.top - 0.5 && r.bottom <= outer.bottom + 0.5 && r.left >= outer.left - 0.5 && r.right <= outer.right + 0.5;
      const onScreen = r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
      // the rail itself only clips sideways (the phone strip scrolls); the frame clips everything
      const railClips = getComputedStyle(rail).overflowX !== "visible";
      if (!onScreen || !inside(frame) || (railClips && !inside(box))) missed.push(el.getAttribute("aria-label") ?? el.textContent!.trim());
    }
    document.querySelector(pageSel)!.scrollTo({ top: 0, behavior: "instant" });
    return missed;
  }, PAGE_SCROLLER);
}

/** A one-finger swipe upwards (content moves up), as touch events. */
async function swipeUp(page: Page, cdp: CDPSession, x: number, from: number, to: number) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from }] });
  for (let i = 1; i <= 12; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: from + ((to - from) * i) / 12 }] });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

// ---- the wheel (the owner's bug) ------------------------------------------------------------

for (const size of [SIZES[0], SIZES[2]]) {
  test.describe(`the owner's sizes, ${label(size)}`, () => {
    test.use({ viewport: size });

    for (const view of [VIEWS[0], LONG_REPORT]) {
      test(`the wheel scrolls the ${view.name} view to its end, in the content area`, async ({ page }) => {
        await signIn(page);
        await open(page, view);
        const start = await scrollState(page);
        expect(start.kind).toBe("content"); // the fixed frame: the content area scrolls, not the page
        if (view !== VIEWS[0]) expect(start.range).toBeGreaterThan(200); // its twelve findings don't fit
        const end = await wheelToEnd(page, size.width * 0.6, size.height * 0.6);
        expect(end.top, "the wheel moved the content area").toBeGreaterThanOrEqual(end.range - 1);
        if (view !== VIEWS[0]) expect(end.top).toBeGreaterThan(200);
        expect((await pageScroll(page)).top, "the page's scroller stays put").toBe(0);
      });
    }
  });
}

// ---- every size: reachable, nothing sideways, the right scroller ----------------------------

for (const size of SIZES) {
  test.describe(`at ${label(size)}`, () => {
    test.use({ viewport: size, reducedMotion: "reduce" });

    test("every view reaches its bottom, nothing overflows sideways, the composer is in view", async ({ page }) => {
      test.setTimeout(120_000); // eight views, the assistant and a docs page, three browsers at a time
      await signIn(page);
      for (const view of VIEWS) {
        await open(page, view);
        const s = await scrollState(page);
        expect(s.kind, `${view.name} scrolls the ${fixedFrame(size) ? "content area" : "page"}`).toBe(fixedFrame(size) ? "content" : "page");
        const key = `${label(size)} ${view.name}`;
        const low = await overhang(page);
        if (KNOWN_OVERHANG.has(key)) expect(low.by, `${key} reaches its bottom now: remove this entry from KNOWN_OVERHANG`).toBeGreaterThanOrEqual(1);
        else expect(low.by, `${view.name}: ${low.what} hangs out of reach`).toBeLessThanOrEqual(1);
        const wide = await sideways(page);
        expect(wide.page, `${view.name}: the page scrolls sideways`).toBe(0);
        // the content area clips sideways, so anything wider than it would be cut off unseen
        if (KNOWN_SIDEWAYS.has(key)) expect(wide.content, `${key} fits sideways now: remove this entry from KNOWN_SIDEWAYS`).toBeGreaterThan(0);
        else expect(wide.content, `${view.name}: content is cut off at the side`).toBe(0);
      }
      expect(await unreachableRail(page), "sidebar links out of reach").toEqual([]);
      // the window never scrolls (html and body hide their overflow, styles/scrollbars.css): the
      // page's scroller does, and it is never hidden to "fix" scrolling
      expect(await page.locator(PAGE_SCROLLER).evaluate((el) => getComputedStyle(el).overflowY)).toBe("scroll");
      expect(await page.evaluate(() => document.scrollingElement!.scrollTop), "the window itself scrolled").toBe(0);

      // the assistant: the composer is on screen without scrolling the page
      await page.goto("/assistant");
      const composer = page.getByRole("textbox", { name: /^Ask about/ }).last();
      await expect(composer).toBeVisible();
      const b = (await composer.boundingBox())!;
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height, "the composer is below the fold").toBeLessThanOrEqual(size.height);
      expect((await sideways(page)).page).toBe(0);

      // a docs page: its scroller (the content area on the fixed frame, else the page) scrolls to
      // its foot and nothing hangs out sideways
      await page.goto("/docs/commands#add-on"); // the longest group page, opened at a part
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("h2#add-on")).toBeInViewport();
      const docs = await scrollState(page);
      expect(docs.kind).toBe(fixedFrame(size) ? "content" : "page");
      expect(docs.range, "the docs page is longer than a screen").toBeGreaterThan(200);
      await expect
        .poll(async () => { const s = await scrollToEnd(page); return Math.round(s.range - s.top); }, { message: "the docs page reaches its foot" })
        .toBeLessThanOrEqual(1);
      expect((await scrollState(page)).top, "the docs page moved").toBeGreaterThan(200);
      expect((await sideways(page)).page, "the docs page scrolls sideways").toBeLessThanOrEqual(0);
    });
  });

  test.describe(`the wheel at ${label(size)}, motion on`, () => {
    test.use({ viewport: size });

    test("scrolls the reports view to its end", async ({ page }) => {
      await signIn(page);
      await open(page, LONG_REPORT);
      const end = await wheelToEnd(page, size.width * 0.6, size.height * 0.7);
      expect(end.kind).toBe(fixedFrame(size) ? "content" : "page");
      expect(end.range).toBeGreaterThan(0);
      expect(end.top, "the wheel moved it").toBeGreaterThan(0);
    });
  });
}

// ---- keyboard, touch, the sidebar on a long page --------------------------------------------

test.describe("on the fixed frame (1366×768)", () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test("PageDown, Space, the arrows, End and Home scroll the content once it has focus", async ({ page }) => {
    await signIn(page);
    await open(page, LONG_REPORT); // more than a screen of range here; each key is tried from the top
    await page.getByRole("heading", { name: "Report", level: 1 }).click(); // focus lands in the content
    const top = async () => (await scrollState(page)).top;
    for (const [key, least] of [["PageDown", 200], ["Space", 200], ["ArrowDown", 1]] as const) {
      await page.keyboard.press(key);
      await expect.poll(top, { message: `${key} scrolls the content` }).toBeGreaterThanOrEqual(least);
      await page.keyboard.press("Home");
      await expect.poll(top).toBe(0);
    }
    await page.keyboard.press("End");
    await expect.poll(async () => { const s = await scrollState(page); return s.range - s.top; }).toBeLessThanOrEqual(1);
    await page.keyboard.press("Home");
    await expect.poll(top).toBe(0);
  });
});

for (const size of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
  test.describe(`touch at ${label(size)}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: size.width < 768 });

    test("a swipe scrolls the reports view", async ({ page, context }) => {
      await signIn(page);
      await open(page, LONG_REPORT);
      const cdp = await context.newCDPSession(page);
      await swipeUp(page, cdp, size.width * 0.6, size.height * 0.8, size.height * 0.3);
      await expect.poll(async () => (await scrollState(page)).top).toBeGreaterThan(100);
    });
  });
}

test.describe("on a tablet (1024×768) the page scrolls", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("and the sidebar stays in reach at the bottom of a long view", async ({ page }) => {
    await signIn(page);
    await open(page, VIEWS[1]);
    const { range } = await pageScroll(page);
    expect(range, "the Findings view is longer than the tablet's screen").toBeGreaterThan(200);
    await scrollPageTo(page, range);
    await expect.poll(async () => (await pageScroll(page)).top, { message: "the page's scroller reached its end" }).toBeGreaterThanOrEqual(range - 1);
    const overview = page.locator('nav[aria-label="Views"] button[aria-label="Overview"]');
    const box = await overview.boundingBox();
    expect(box && box.y >= 0 && box.y + box.height <= 768).toBe(true);
    await overview.click();
    await expect(overview).toHaveAttribute("aria-current", "page");
  });
});

// ---- the docs share the dashboard's frame and its native scrolling ----------------------------

test.describe("the docs", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("scroll in the content area, follow their own hash links, and lead back to the dashboard", async ({ page }) => {
    await page.goto("/docs/getting-started");
    await expect(page.locator("html[data-hydrated]")).toHaveCount(1);
    await page.mouse.move(900, 500);
    await page.mouse.wheel(0, 600);
    // the fixed frame: the content area scrolls, never the page
    await expect.poll(() => page.locator(CONTENT_SCROLLER).evaluate((el) => el.scrollTop)).toBeGreaterThan(200);
    expect((await pageScroll(page)).top).toBe(0);

    await page.locator(CONTENT_SCROLLER).evaluate((el) => el.scrollTo(0, 0));
    // "On this page" lists the group's pages: one further down the same page
    const target = page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Installation", exact: true });
    const hash = (await target.getAttribute("href"))!;
    expect(hash).toBe("#installation");
    await target.click();
    // nosemgrep: detect-non-literal-regexp
    await expect(page).toHaveURL(new RegExp(`${hash}$`));
    // the heading lands near the top of the content area (below the top bar), at its scroll-margin-top
    const top = async () =>
      page.evaluate((h) => {
        const content = document.querySelector(".dash-content")!.getBoundingClientRect().top;
        return Math.round(document.querySelector(h)!.getBoundingClientRect().top - content);
      }, hash);
    await expect.poll(top, { timeout: 5000 }).toBeLessThan(60);
    expect(await top(), "the heading is inside the content area").toBeGreaterThanOrEqual(0);

    await page.locator('nav[aria-label="Views"] a[aria-label="Reports"]').click();
    await page.waitForURL((url) => url.pathname.startsWith("/reports/"));
    await open(page, LONG_REPORT); // the first assessment's Report is short: scroll the long one
    const end = await wheelToEnd(page, 900, 600);
    expect(end.range).toBeGreaterThan(0);
  });
});
