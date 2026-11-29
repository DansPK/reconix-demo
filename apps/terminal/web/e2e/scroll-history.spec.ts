/* Back and Forward bring the page back to where it was read. The window never scrolls (the page's
   scroller is the viewport of its scroll area, components/ui/page-scroll.tsx), so the browser's
   own scroll restoration has nothing to restore: PageScroll saves the viewport's position per
   history entry (lib/page-scroll-memory.ts) and puts it back when the entry is shown again. A new
   page opens at its top. Below the fixed desktop frame only: on it the content area scrolls. */
import { type Page } from "@playwright/test";

import { expect, test } from "./fixtures";

import { frames, hydrated, PAGE_SCROLLER, pageScroll, scrollPageTo, sizeLabel } from "./support";

const SIZES = [
  { width: 390, height: 844 }, // a phone
  { width: 1024, height: 768 }, // a small laptop: narrower than the fixed frame
];
/** How far the docs index is scrolled before leaving it. */
const READ_AT = 2185;

/** Follow the first in-app link to `href` without moving the page first (a locator's click would
    scroll it into view): the click a person makes where they are reading. */
const follow = (page: Page, href: string) =>
  page.locator(`${PAGE_SCROLLER} a[href="${href}"]`).first().evaluate((a: HTMLAnchorElement) => a.click());

for (const size of SIZES) {
  test.describe(`at ${sizeLabel(size)}`, () => {
    test.use({ viewport: size });

    test("Back returns to the scroll position the page was left at, Forward to the next one's", async ({ page }) => {
      await page.goto("/docs");
      await hydrated(page);
      await scrollPageTo(page, READ_AT);
      const left = (await pageScroll(page)).top;
      expect(left, "the docs index is long enough to scroll").toBeGreaterThan(1000);

      await follow(page, "/docs/getting-started");
      await page.waitForURL((url) => url.pathname === "/docs/getting-started");
      // a new page opens at its top
      await expect.poll(async () => (await pageScroll(page)).top).toBeLessThan(5);
      // read a little way down it, with the wheel (a person's scroll)
      await page.mouse.move(size.width / 2, size.height / 2);
      await page.mouse.wheel(0, 600);
      await expect.poll(async () => (await pageScroll(page)).top).toBeGreaterThan(100);
      await frames(page, 4);
      const second = (await pageScroll(page)).top;

      await page.goBack();
      await page.waitForURL((url) => url.pathname === "/docs");
      await expect.poll(async () => (await pageScroll(page)).top, { timeout: 5000 }).toBe(left);

      await page.goForward();
      await page.waitForURL((url) => url.pathname === "/docs/getting-started");
      await expect.poll(async () => (await pageScroll(page)).top, { timeout: 5000 }).toBe(second);
    });
  });
}

test.describe("printing", () => {
  test.use({ viewport: { width: 1024, height: 700 } });

  test("prints the whole page, not the part the screen shows", async ({ page }) => {
    await page.goto("/docs");
    await hydrated(page);
    await page.emulateMedia({ media: "print" });
    const sizes = await page.locator(PAGE_SCROLLER).evaluate((el) => ({
      shown: el.clientHeight,
      content: el.scrollHeight,
      doc: document.documentElement.scrollHeight,
    }));
    // the page's viewport grows to its content: nothing is cut off at the screen's height
    expect(sizes.shown).toBe(sizes.content);
    expect(sizes.doc).toBeGreaterThan(700 * 3);
  });
});
