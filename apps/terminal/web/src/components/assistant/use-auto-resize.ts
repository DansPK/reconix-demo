"use client";

/* Grows the message box with its text. The text area itself never scrolls (its native bar is
   never drawn): it is always as tall as its text, inside a ScrollArea (`box`, its viewport) that
   holds up to `maxLines` lines and scrolls the rest with the app's own bar. As the caret moves
   (typing, pasting, the arrow keys, a click) the box scrolls just enough to keep the caret's line
   in view, the way a text area that scrolls itself would. Done in JS because CSS field-sizing is
   Chrome-only. Runs when the value changes (typed, or set from the Ask bar), when the box's width
   changes (the text wraps differently) and when the caret moves. */
import { useCallback, useEffect, useLayoutEffect } from "react";

import { maxBoxHeight, scrollForCaret } from "./composer-fit";

/** The styles a copy of the text area needs to wrap its text the same way. */
const COPIED = [
  "boxSizing", "width", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
  "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight",
  "textTransform", "wordSpacing", "tabSize", "textIndent",
] as const;

const ZERO_WIDTH_SPACE = "\u200b";

/** The top of the caret's line in `el`, from the top of the text area: measured on a hidden copy
    that wraps the text before the caret the same way. */
function caretTop(el: HTMLTextAreaElement): number {
  const style = getComputedStyle(el);
  const copy = document.createElement("div");
  for (const name of COPIED) copy.style[name] = style[name];
  Object.assign(copy.style, { position: "absolute", visibility: "hidden", top: "0", left: "-9999px", whiteSpace: "pre-wrap", overflowWrap: "break-word" });
  copy.textContent = el.value.slice(0, el.selectionEnd);
  const mark = document.createElement("span");
  mark.textContent = ZERO_WIDTH_SPACE;
  copy.appendChild(mark);
  document.body.appendChild(copy);
  const top = mark.offsetTop;
  copy.remove();
  return top;
}

/** Scroll `area` so the caret's line in `el` is in view (only while `el` has the focus). */
function revealCaret(el: HTMLTextAreaElement, area: HTMLElement): void {
  if (document.activeElement !== el) return;
  const style = getComputedStyle(el);
  const top = scrollForCaret({
    caretTop: caretTop(el),
    line: parseFloat(style.lineHeight) || 22,
    scrollTop: area.scrollTop,
    clientHeight: area.clientHeight,
    padTop: parseFloat(style.paddingTop) || 0,
    padBottom: parseFloat(style.paddingBottom) || 0,
  });
  if (top !== null) area.scrollTo({ top, behavior: "instant" });
}

/** Make `el` as tall as its text and `area` at most `maxLines` lines, then keep the caret in view. */
function fitBox(el: HTMLTextAreaElement, area: HTMLElement, maxLines: number): void {
  const style = getComputedStyle(el);
  const line = parseFloat(style.lineHeight) || 22;
  const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  area.style.maxHeight = `${maxBoxHeight(line, pad, maxLines)}px`;
  const scrolled = area.scrollTop; // "auto" below shrinks the text area for a moment
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
  area.scrollTo({ top: scrolled, behavior: "instant" });
  revealCaret(el, area);
}

export function useAutoResize(
  ref: React.RefObject<HTMLTextAreaElement | null>,
  box: React.RefObject<HTMLElement | null>,
  value: string,
  maxLines = 8,
) {
  const fit = useCallback(() => {
    if (ref.current && box.current) fitBox(ref.current, box.current, maxLines);
  }, [ref, box, maxLines]);

  useLayoutEffect(fit, [fit, value]);

  // the caret moves without the value changing: the arrow keys, Home / End, a click
  useEffect(() => {
    const moved = () => {
      if (ref.current && box.current) revealCaret(ref.current, box.current);
    };
    document.addEventListener("selectionchange", moved);
    return () => document.removeEventListener("selectionchange", moved);
  }, [ref, box]);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth;
        fit();
      }
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref, fit]);
}
