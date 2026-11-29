import { describe, expect, it } from "vitest";

import { clean } from "@/lib/assistant/context";
import { cleanTitle } from "@/lib/assistant/history-schema";
import { cut } from "@/lib/assistant/insights";
import { humanSize } from "@/lib/knowledge/format";
import { cutText } from "@/lib/text";

const wellFormed = (text: string) => !/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(text);

describe("cutting text", () => {
  it.each([9, 10, 11])("never leaves half an emoji (max %i)", (max) => {
    const emojis = "😀".repeat(100);
    for (const text of [cleanTitle(emojis, max), cut(emojis, max), clean(emojis, max), cutText(emojis, max)]) {
      expect(wellFormed(text)).toBe(true);
      expect(text.length).toBeLessThanOrEqual(max);
    }
  });

  it("leaves a whole emoji and short text alone", () => {
    expect(cutText("a😀b", 3)).toBe("a😀");
    expect(cutText("abc", 3)).toBe("abc");
  });
});

describe("humanSize", () => {
  it("moves to the next unit when rounding reaches 1024", () => {
    expect(humanSize(1_048_575)).toBe("1 MB");
    expect(humanSize(1024 ** 3 - 1)).toBe("1 GB");
    expect(humanSize(1023)).toBe("1023 B");
    expect(humanSize(1023.6)).toBe("1 KB");
    expect(humanSize(1023 * 1024)).toBe("1023 KB");
  });
});
