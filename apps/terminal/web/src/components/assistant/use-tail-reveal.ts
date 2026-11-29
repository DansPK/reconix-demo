"use client";

/* A reply's text as it should show now: the whole of it, except right after the saved answer
   brought the end the API held back (ChatMessage.revealFrom): then a beginning of it that grows
   to the whole over REVEAL_MS (lib/assistant/reveal.ts). Under prefers-reduced-motion it shows
   at once. The conversation's stick-to-bottom follows the growth only while the reader is at the
   bottom, one small step a frame (use-stick-to-bottom.ts). */
import { useEffect, useState } from "react";

import { revealTail, type RevealClock, shouldReveal } from "@/lib/assistant/reveal";
import { reducedMotion } from "./motion-env";

const browserClock: RevealClock = {
  now: () => performance.now(),
  frame: (step) => requestAnimationFrame(step),
  cancel: (id) => cancelAnimationFrame(id),
};

export function useTailReveal(text: string, from: number | undefined): string {
  const [step, setStep] = useState<{ text: string; length: number } | null>(null);
  const animate = typeof window !== "undefined" && shouldReveal(from, text.length, reducedMotion());
  useEffect(() => {
    if (!animate) return;
    return revealTail(from ?? 0, text.length, (length) => setStep({ text, length }), browserClock);
  }, [animate, from, text]);
  if (!animate) return text;
  // until the first frame, what was on screen already: never the whole text at once
  return text.slice(0, step?.text === text ? step.length : (from ?? 0));
}
