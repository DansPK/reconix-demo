import { describe, expect, it } from "vitest";

import { impactView } from "@/lib/impact";

describe("impactView", () => {
  it("shows the finding's own impact first", () => {
    expect(impactView("Data leak", { impact: "AI text" })).toEqual({ text: "Data leak", fromAi: false });
  });
  it("falls back to the AI impact, marked as AI", () => {
    expect(impactView("", { impact: "AI text" })).toEqual({ text: "AI text", fromAi: true });
  });
  it("is empty when neither says anything, so nothing is drawn", () => {
    for (const notes of [undefined, null, {}, { explanation: "Why", impact: " " }, { impact: "", model: null }]) {
      expect(impactView("", notes)).toEqual({ text: "", fromAi: false });
    }
  });
});
