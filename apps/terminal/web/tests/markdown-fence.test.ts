import { describe, expect, it } from "vitest";

import { parseBlocks } from "@/lib/assistant/markdown";

describe("Markdown code fences", () => {
  it("keeps a shorter fence inside a longer one as code", () => {
    expect(parseBlocks("````md\n```js\nlet a = 1;\n```\n````\nafter")).toEqual([
      { kind: "code", lang: "md", text: "```js\nlet a = 1;\n```" },
      { kind: "p", text: "after" },
    ]);
  });

  it("does not close on a fence line that has text after it", () => {
    expect(parseBlocks("```\n```not a closer\nbody\n```")).toEqual([{ kind: "code", lang: "", text: "```not a closer\nbody" }]);
  });

  it("does not close on the other marker, and closes on a longer fence", () => {
    expect(parseBlocks("~~~\n```\nbody\n~~~~  ")).toEqual([{ kind: "code", lang: "", text: "```\nbody" }]);
  });

  it("reads inline code at the start of a line as text", () => {
    expect(parseBlocks("```a``` is code")).toEqual([{ kind: "p", text: "```a``` is code" }]);
  });

  it("an unclosed block runs to the end (a reply still streaming)", () => {
    expect(parseBlocks("```js\nlet a")).toEqual([{ kind: "code", lang: "js", text: "let a" }]);
  });
});
