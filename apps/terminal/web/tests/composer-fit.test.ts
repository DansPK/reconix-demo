/* The message box's growth (components/assistant/composer-fit.ts, used by use-auto-resize.ts):
   the scroll area holds up to 8 lines, and scrolls just enough to keep the caret's line in view. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { maxBoxHeight, scrollForCaret } from "@/components/assistant/composer-fit";

describe("maxBoxHeight", () => {
  it("is eight 22 px lines plus the text area's padding", () => {
    expect(maxBoxHeight(22, 20, 8)).toBe(196);
  });

  it("rounds a fractional line height", () => {
    expect(maxBoxHeight(21.6, 20, 8)).toBe(193);
  });
});

describe("scrollForCaret", () => {
  const view = { line: 22, clientHeight: 196, padTop: 14, padBottom: 6 };

  it("leaves the box alone while the caret's line is in view", () => {
    expect(scrollForCaret({ ...view, caretTop: 14, scrollTop: 0 })).toBeNull();
    expect(scrollForCaret({ ...view, caretTop: 14 + 7 * 22, scrollTop: 0 })).toBeNull(); // the 8th line
  });

  it("scrolls down so the caret's line sits at the bottom, its padding under it (typing at the end)", () => {
    const caretTop = 14 + 19 * 22; // the 20th line of a long paste
    expect(scrollForCaret({ ...view, caretTop, scrollTop: 0 })).toBe(caretTop + 22 + 6 - 196);
  });

  it("scrolls up to a caret above the visible lines (Home, the arrow keys)", () => {
    expect(scrollForCaret({ ...view, caretTop: 14, scrollTop: 300 })).toBe(0);
    expect(scrollForCaret({ ...view, caretTop: 14 + 5 * 22, scrollTop: 300 })).toBe(5 * 22);
  });
});

describe("the message box", () => {
  const web = join(__dirname, "..");
  const read = (path: string) => readFileSync(join(web, path), "utf8");

  it("puts the text area in a ScrollArea, which takes the max height", () => {
    const composer = read("src/components/assistant/composer.tsx");
    expect(composer).toMatch(/<ScrollArea className="ai-composer-scroll"[^>]*viewportRef=\{box\}>\s*<textarea/);
    expect(composer).toContain("useAutoResize(field, box, draft)");
    const hook = read("src/components/assistant/use-auto-resize.ts");
    expect(hook).toContain("area.style.maxHeight");
    expect(hook).not.toContain("overflowY"); // the text area never scrolls itself
  });

  it("never draws the text area's native bar", () => {
    const css = read("src/styles/assistant.css");
    const start = css.indexOf(".ai-composer textarea {");
    expect(css.slice(start, css.indexOf("}", start))).toContain("overflow: hidden;");
  });
});
