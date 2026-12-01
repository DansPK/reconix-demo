/* The Stop guard (components/assistant/stop-guard.ts): a double click on Send must not stop the
   reply it started, even when the main thread is busy and handles the second click late. */
import { afterEach, describe, expect, it, vi } from "vitest";

import { createStopGuard, STOP_GRACE_MS } from "@/components/assistant/stop-guard";

afterEach(() => vi.restoreAllMocks());

/** performance.now() as each handler runs: `times` in order. */
function handlersRunAt(...times: number[]) {
  const now = vi.spyOn(performance, "now");
  for (const t of times) now.mockReturnValueOnce(t);
}

describe("createStopGuard", () => {
  it("reads a double click on Send as one Send, even when its second click is handled late", () => {
    const guard = createStopGuard();
    handlersRunAt(1_000, 1_000 + STOP_GRACE_MS + 400); // a busy thread: handled 700 ms apart
    guard.sent({ timeStamp: 1_000 });
    expect(guard.mayStop({ timeStamp: 1_120 })).toBe(false); // the clicks were 120 ms apart
  });

  it("stops on a click on Stop that came after the grace time, however soon it is handled", () => {
    const guard = createStopGuard();
    handlersRunAt(5_000, 5_010);
    guard.sent({ timeStamp: 1_000 });
    expect(guard.mayStop({ timeStamp: 1_000 + STOP_GRACE_MS })).toBe(true);
  });

  it("stops at once after a question sent with Enter (no pointer was on Send)", () => {
    const guard = createStopGuard();
    handlersRunAt(1_000, 1_001);
    guard.sent(null);
    expect(guard.mayStop({ timeStamp: 1_001 })).toBe(true);
  });
});
