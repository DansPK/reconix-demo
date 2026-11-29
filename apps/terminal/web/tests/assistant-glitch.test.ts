/* Two visual glitches of the AI Assistant, as pure rules:
   - on every load the composer showed a "Checking the AI model…" warning for a moment, then
     dropped it, moving the welcome and the composer (modelWarning, the page's placeholder);
   - while a reply streamed, a table's header line showed as raw bars until its separator line
     arrived, then turned into the table (holdPendingTable). */
import { describe, expect, it } from "vitest";

import { modelWarning } from "@/components/assistant/model-picker-rules";
import { holdPendingTable, parseBlocks } from "@/lib/assistant/markdown";

const NO_MODEL = { configured: false, name: "", provider: "", local: false, reason: "No model answers yet." };
const MODEL = { configured: true, name: "deepseek-chat", provider: "DeepSeek", local: false, reason: "" };

describe("the warning above the composer", () => {
  // demo: the model is read before the first byte, so the page has no placeholder model
  it("does not show while the page's model part is still on its way", () => {
    expect(modelWarning(NO_MODEL, true)).toBeNull();
  });

  it("shows the reason once the model is known and none can answer", () => {
    expect(modelWarning(NO_MODEL, false)).toBe("No model answers yet.");
  });

  it("never shows while a model answers", () => {
    expect(modelWarning(MODEL, false)).toBeNull();
    expect(modelWarning(MODEL, true)).toBeNull();
  });
});

describe("a table's start while a reply streams", () => {
  const intro = "Here is what the saved data shows:\n\n";

  it("holds back a header line still arriving", () => {
    expect(holdPendingTable(`${intro}| Finding | Sev`)).toBe(intro.slice(0, -1));
  });

  it("holds back a whole header line until its separator comes", () => {
    const shown = holdPendingTable(`${intro}| Finding | Severity |\n`);
    expect(parseBlocks(shown)).toEqual([{ kind: "p", text: "Here is what the saved data shows:" }]);
  });

  it("holds back a header line under a separator not whole yet", () => {
    expect(parseBlocks(holdPendingTable(`${intro}| Finding | Severity |\n|:--|:`))).toEqual([{ kind: "p", text: "Here is what the saved data shows:" }]);
    expect(parseBlocks(holdPendingTable(`${intro}| Finding | Severity |\n|`))).toHaveLength(1);
  });

  it("shows the table as soon as its separator is whole", () => {
    const text = `${intro}| Finding | Severity |\n|:--|:-:|`;
    expect(holdPendingTable(text)).toBe(text);
    expect(parseBlocks(text).at(-1)).toMatchObject({ kind: "table", head: ["Finding", "Severity"], rows: [] });
  });

  it("shows a row still arriving in its table", () => {
    const text = `${intro}| Finding | Severity |\n|:--|:-:|\n| F-001 | Hi`;
    expect(holdPendingTable(text)).toBe(text);
  });

  it("leaves text without a table start, and bars inside an open code block, alone", () => {
    expect(holdPendingTable("a | b")).toBe("a | b");
    expect(holdPendingTable("Done.\n")).toBe("Done.\n");
    const code = "```bash\ncurl -s x \\\n| jq '.items[]'";
    expect(holdPendingTable(code)).toBe(code);
  });

  it("the header line never shows as a paragraph at any point of the stream", () => {
    const reply = `${intro}| Finding | Severity | CVSS |\n|:--|:-:|--:|\n| F-001 | High | 7.5 |\n\nDone.`;
    for (let n = 1; n <= reply.length; n++) {
      const blocks = parseBlocks(holdPendingTable(reply.slice(0, n)));
      const bars = blocks.filter((b) => b.kind === "p" && b.text.includes("|"));
      expect(bars, `after ${n} characters`).toEqual([]);
    }
  });
});
