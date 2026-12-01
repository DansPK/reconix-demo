/* Text helpers any part may use. Pure: browser and server. */

/** `text` cut to at most `max` UTF-16 units (what `.length` and the schemas' limits count), never
    in the middle of a surrogate pair: half an emoji would show as "\ufffd". */
export function cutText(text: string, max: number): string {
  return text.length > max ? text.slice(0, max).replace(/[\ud800-\udbff]$/, "") : text;
}
