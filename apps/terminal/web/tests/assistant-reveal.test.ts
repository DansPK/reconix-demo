/* The end of a reply that the Core API held back while masking (about 200 characters, S8) and
   sent only with the saved answer: shown over REVEAL_MS instead of all at once
   (lib/assistant/reveal.ts, components/assistant/use-tail-reveal.ts). Only a beginning of the
   final text is ever shown, and at the end exactly that text; under reduced motion it shows at
   once (the hook skips the reveal); the conversation follows the growth only while the reader
   is at the bottom (lib/scroll/stick-controller.ts). */
import { describe, expect, it } from "vitest";

import { holdPendingTable, parseBlocks } from "@/lib/assistant/markdown";
import { REVEAL_MS, revealLength, revealStart, revealTail, type RevealClock, shouldReveal } from "@/lib/assistant/reveal";
import { createStickToBottom } from "@/lib/scroll/stick-controller";

const STREAMED = "## Findings\n\nThe saved data shows two high findings.\n\n| Finding | Severity |\n|:--|:-:|\n| F-001 | High |\n";
const FINAL = `${STREAMED}| F-002 | High |\n| F-003 | Medium |\n\n\`\`\`bash\ncurl -s https://staging.example.com/api/v1/orders | jq '.items[]'\n\`\`\`\n\nThat is the summary.`;

/** A stand-in for the browser's frames: each `run()` is one frame, `ms` apart. */
function fakeClock(ms = 16): RevealClock & { run: () => boolean; pending: () => number } {
  let t = 0;
  let queue: (() => void)[] = [];
  return {
    now: () => t,
    frame: (step) => queue.push(step),
    cancel: () => {
      queue = [];
    },
    run: () => {
      const steps = queue;
      queue = [];
      t += ms;
      steps.forEach((s) => s());
      return queue.length > 0;
    },
    pending: () => queue.length,
  };
}

/** Every text the reveal shows, frame by frame, until it ends. */
function reveal(streamed: string, final: string): string[] {
  const clock = fakeClock();
  const shown: string[] = [];
  revealTail(revealStart(streamed, final), final.length, (n) => shown.push(final.slice(0, n)), clock);
  for (let i = 0; i < 1000 && clock.run(); i++);
  return shown;
}

describe("revealing the held-back end of a reply", () => {
  it("starts from what was on screen", () => {
    expect(revealStart(STREAMED, FINAL)).toBe(STREAMED.length);
    expect(revealStart("The answer is diff", "The answer differs")).toBe("The answer ".length); // only what they share
    expect(revealStart("", FINAL)).toBe(0);
  });

  it("shows the tail in steps over about REVEAL_MS, not in one frame", () => {
    const shown = reveal(STREAMED, FINAL);
    expect(shown.length).toBeGreaterThanOrEqual(Math.floor(REVEAL_MS / 16)); // one step a frame
    const lengths = shown.map((s) => s.length);
    expect(lengths[0]).toBeLessThan(FINAL.length);
    for (let i = 1; i < lengths.length; i++) expect(lengths[i]).toBeGreaterThanOrEqual(lengths[i - 1]);
    const tail = FINAL.length - STREAMED.length;
    const largest = Math.max(...lengths.map((n, i) => n - (i ? lengths[i - 1] : STREAMED.length)));
    expect(largest).toBeLessThanOrEqual(Math.ceil(tail / 15));
  });

  it("ends exactly on the final text and shows nothing else on the way", () => {
    const shown = reveal(STREAMED, FINAL);
    expect(shown.at(-1)).toBe(FINAL);
    for (const s of shown) expect(FINAL.startsWith(s)).toBe(true);
  });

  it("goes through the streaming rules: a table's head never shows as raw bars", () => {
    const head = "Two findings:\n\n";
    const final = `${head}| Finding | Severity |\n|:--|:-:|\n| F-001 | High |\n\nDone.`;
    for (const s of reveal(head, final)) {
      const bars = parseBlocks(holdPendingTable(s)).filter((b) => b.kind === "p" && b.text.includes("|"));
      expect(bars).toEqual([]);
    }
  });

  it("has nothing to reveal when the stream already showed it all (or under reduced motion, which skips it)", () => {
    expect(revealLength(FINAL.length, FINAL.length, 0)).toBe(FINAL.length);
    expect(revealLength(10, 50, REVEAL_MS)).toBe(50);
    expect(revealLength(10, 50, 0, 0)).toBe(50); // no duration: at once
    const shown = reveal(FINAL, FINAL);
    expect(shown).toEqual([FINAL]);
  });

  it("reduced motion shows the end at once; so does a reply with nothing held back", () => {
    const from = revealStart(STREAMED, FINAL);
    expect(shouldReveal(from, FINAL.length, false)).toBe(true);
    expect(shouldReveal(from, FINAL.length, true)).toBe(false); // prefers-reduced-motion
    expect(shouldReveal(FINAL.length, FINAL.length, false)).toBe(false); // the stream showed it all
    expect(shouldReveal(undefined, FINAL.length, false)).toBe(false); // a saved conversation opened
  });

  it("stops when asked (a new answer, the message gone)", () => {
    const clock = fakeClock();
    const seen: number[] = [];
    const stop = revealTail(0, 100, (n) => seen.push(n), clock);
    clock.run();
    stop();
    expect(clock.run()).toBe(false);
    expect(seen).toHaveLength(1);
  });
});

/** A scrolling box with what the stick-to-bottom controller touches. */
function box(scrollHeight: number, clientHeight = 300) {
  const handlers = new Map<string, () => void>();
  const b = {
    scrollTop: 0,
    scrollHeight,
    clientHeight,
    children: [] as Element[],
    moves: [] as number[],
    addEventListener: (type: string, fn: () => void) => handlers.set(type, fn),
    removeEventListener: (type: string) => handlers.delete(type),
    scrollTo({ top }: { top: number }) {
      b.user(top);
    },
    user(top: number) {
      const next = Math.max(0, Math.min(top, b.scrollHeight - b.clientHeight));
      if (next === b.scrollTop) return;
      b.moves.push(next - b.scrollTop);
      b.scrollTop = next;
      handlers.get("scroll")?.();
    },
  };
  return b;
}

describe("the conversation while the end is revealed", () => {
  // the reply's height follows the shown characters: 268 px for the whole tail, as measured
  const grow = (reader: "bottom" | "up") => {
    const b = box(1000);
    const stick = createStickToBottom<HTMLElement>({ onPinned: () => {}, reducedMotion: () => false });
    stick.ref(b as unknown as HTMLElement);
    if (reader === "up") b.user(400);
    b.moves = [];
    const from = revealStart(STREAMED, FINAL);
    const clock = fakeClock();
    revealTail(from, FINAL.length, (n) => {
      b.scrollHeight = 1000 + Math.round((268 * (n - from)) / (FINAL.length - from));
      stick.follow();
    }, clock);
    while (clock.run());
    return b;
  };

  it("follows the growth in small steps while the reader is at the bottom", () => {
    const b = grow("bottom");
    expect(b.scrollTop).toBe(1268 - 300);
    expect(Math.max(...b.moves)).toBeLessThanOrEqual(Math.ceil(268 / 15));
    expect(b.moves.length).toBeGreaterThan(10);
  });

  it("never moves a reader who scrolled up", () => {
    const b = grow("up");
    expect(b.scrollTop).toBe(400);
    expect(b.moves).toEqual([]);
  });
});
