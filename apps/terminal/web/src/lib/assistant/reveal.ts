/* The end of a reply, shown gradually. The Core API holds back the last words of a streamed
   answer while it masks them (about 200 characters, rule S8) and sends them only with the saved
   answer (lib/assistant/reply.ts, the `final` frame). Dropped in at once, the last rows, a code
   block and the closing line appeared together and the conversation jumped by a screenful in one
   frame. Instead the page grows the shown part of the final text, frame by frame, over REVEAL_MS
   (components/assistant/use-tail-reveal.ts), through the same rendering as streaming.

   Presentation only: what is shown is always a beginning of the final, masked text, and at the
   end it is exactly that text. Nothing else is ever shown. Framework-free, so it is unit-tested
   with a stand-in clock. */

/** How long the held-back end takes to appear. */
export const REVEAL_MS = 300;

/** Where the reveal starts: how much of the final text was on screen already (the streamed text
    is normally its beginning; if the saved answer differs, only the part they share). */
export function revealStart(shown: string, final: string): number {
  const max = Math.min(shown.length, final.length);
  let i = 0;
  while (i < max && shown.charCodeAt(i) === final.charCodeAt(i)) i++;
  return i;
}

/** Whether the end is revealed over a moment: there is an unseen end, and the reader hasn't asked
    for reduced motion (then it shows at once). */
export function shouldReveal(from: number | undefined, length: number, reduced: boolean): from is number {
  return from !== undefined && from < length && !reduced;
}

/** How many characters show `elapsed` ms into the reveal: from `from` to `to`, evenly, whole. */
export function revealLength(from: number, to: number, elapsed: number, duration = REVEAL_MS): number {
  if (to <= from || duration <= 0 || elapsed >= duration) return Math.max(from, to);
  const share = Math.max(0, elapsed) / duration;
  return Math.min(to, from + Math.ceil((to - from) * share));
}

/** The browser's clock and frames, or a stand-in in tests. */
export interface RevealClock {
  now: () => number;
  frame: (step: () => void) => number;
  cancel: (id: number) => void;
}

/**
 * Calls `onStep(length)` once a frame, growing from `from` to `to` over `duration`, ending with
 * `to`. Returns how to stop it (a new final text, the message going away).
 */
export function revealTail(from: number, to: number, onStep: (length: number) => void, clock: RevealClock, duration = REVEAL_MS): () => void {
  const start = clock.now();
  let id = 0;
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    const length = revealLength(from, to, clock.now() - start, duration);
    onStep(length);
    if (length < to) id = clock.frame(tick);
  };
  id = clock.frame(tick);
  return () => {
    stopped = true;
    clock.cancel(id);
  };
}
