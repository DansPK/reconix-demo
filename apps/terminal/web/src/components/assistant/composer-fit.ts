/* The arithmetic behind the message box's growth (use-auto-resize.ts): how tall its scroll area
   may get, and how far to scroll that area so the caret stays in view. Plain functions, so they
   are unit-tested without a browser. */

/** The scroll area's greatest height: `maxLines` lines plus the text area's own padding. */
export function maxBoxHeight(lineHeight: number, padding: number, maxLines: number): number {
  return Math.round(lineHeight * maxLines + padding);
}

export interface CaretView {
  caretTop: number; // the caret line's top, from the top of the text area (its padding included)
  line: number; // one line's height
  scrollTop: number; // the scroll area now
  clientHeight: number; // the scroll area's visible height
  padTop: number; // the text area's padding, kept in view around the caret
  padBottom: number;
}

/** Where the scroll area must scroll to so the caret's line is wholly in view (with the text
    area's padding around it), or null when it is in view already. */
export function scrollForCaret(v: CaretView): number | null {
  const top = v.caretTop - v.padTop;
  const bottom = v.caretTop + v.line + v.padBottom;
  if (top < v.scrollTop) return Math.max(0, top);
  if (bottom > v.scrollTop + v.clientHeight) return bottom - v.clientHeight;
  return null;
}
