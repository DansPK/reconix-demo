/* The small Markdown subset the assistant's replies use, as blocks (paragraphs, headings,
   lists, quotes, rules, code with its language, tables with their alignment). Pure and
   unit-tested; components/assistant/message-text.tsx renders the blocks as React elements.
   Nothing here is HTML: every piece stays text. */

export type Align = "left" | "center" | "right" | null;

export type Block =
  | { kind: "p"; text: string }
  | { kind: "h"; level: 3 | 4; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "quote"; text: string }
  | { kind: "hr" }
  | { kind: "code"; lang: string; text: string }
  | { kind: "table"; head: string[]; align: Align[]; rows: string[][] };

const BULLET = /^\s*[-*•+]\s+/;
const NUMBER = /^\s*\d{1,3}[.)]\s+/;
const HEADING = /^\s*(#{1,6})\s+/;
const QUOTE = /^\s*>\s?/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
// an opening fence: three or more of one marker (a ``` line with a backtick after it is inline code)
const FENCE = /^\s*(`{3,}(?=[^`]*$)|~{3,})\s*([\w+#.-]{0,24})/;
// a table's separator line, matched on the trimmed line (linear: no nested repeats)
const TABLE_SEP = /^\|?\s*:?-+:?(?:\s*\|\s*:?-+:?)*\s*\|?$/;
const MAX_COLUMNS = 12;

/** The cells of a table line ("| a | b |" → ["a", "b"]); `\|` stays a bar inside a cell. */
export function cells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "");
  return trimmed
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, "|"))
    .slice(0, MAX_COLUMNS);
}

const alignOf = (sep: string): Align => {
  const s = sep.trim();
  if (s.startsWith(":") && s.endsWith(":")) return "center";
  if (s.endsWith(":")) return "right";
  return s.startsWith(":") ? "left" : null;
};

/** `line` closes a code block opened with `fence`: the same marker, at least as many, nothing else. */
const closesFence = (line: string, fence: string) => {
  const t = line.trim();
  return t.length >= fence.length && t === fence[0].repeat(t.length);
};

/** A table's start still on its way: its header line, then at most a separator line that isn't
    whole yet ("|:--|:"), with no table line before them. */
const PARTIAL_SEP = /^\|?[\s:|-]*$/;

/**
 * The text of a reply that is still streaming, without a table's start that hasn't become a
 * table yet. Until its separator line arrives, a header line ("| Finding | Severity |") reads as
 * a paragraph: shown, it would flash as raw bars and then turn into the table's head a moment
 * later. Held back here, the table appears once, with its head. Only the end of the text is
 * held; a finished reply is parsed whole.
 */
export function holdPendingTable(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let end = lines.length;
  if (end > 1 && lines[end - 1] === "") end -= 1; // the header line has ended, nothing after it yet
  const isBar = (i: number) => i >= 0 && lines[i].trim().startsWith("|");
  let start = end - 1;
  // the last line is a separator still arriving under a header line
  if (start > 0 && isBar(start - 1) && PARTIAL_SEP.test(lines[start].trim()) && !TABLE_SEP.test(lines[start].trim())) start -= 1;
  // a header line with nothing under it yet, and no table above it (a row of a table shows as one)
  if (!isBar(start) || isBar(start - 1)) return text;
  if (start + 1 < end && TABLE_SEP.test(lines[start + 1].trim())) return text;
  // inside a code block still open, a line with bars is code: shown as it comes
  if (lines.slice(0, start).filter((l) => FENCE.test(l)).length % 2 === 1) return text;
  return lines.slice(0, start).join("\n");
}

/** Splits reply text into blocks (pure; unit-tested). */
export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
    para = [];
  };
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = FENCE.exec(line);
    if (fence) {
      flush();
      const code: string[] = [];
      for (i += 1; i < lines.length && !closesFence(lines[i], fence[1]); i++) code.push(lines[i]);
      blocks.push({ kind: "code", lang: fence[2].toLowerCase(), text: code.join("\n") });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    // a table: a line with bars, then a separator line (| --- | :-: |)
    if (line.includes("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1].trim()) && lines[i + 1].includes("|")) {
      flush();
      const head = cells(line);
      const align = cells(lines[i + 1]).map(alignOf);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i].includes("|") && lines[i].trim(); i++) {
        const row = cells(lines[i]);
        rows.push(head.map((_, c) => row[c] ?? ""));
      }
      i -= 1;
      blocks.push({ kind: "table", head, align: head.map((_, c) => align[c] ?? null), rows });
      continue;
    }
    if (RULE.test(line)) {
      flush();
      blocks.push({ kind: "hr" });
      continue;
    }
    const list = BULLET.test(line) ? "ul" : NUMBER.test(line) ? "ol" : null;
    if (list) {
      flush();
      const item = line.replace(list === "ul" ? BULLET : NUMBER, "");
      const last = blocks[blocks.length - 1];
      if (last && last.kind === list) last.items.push(item);
      else blocks.push({ kind: list, items: [item] });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: "h", level: heading[1].length <= 2 ? 3 : 4, text: line.replace(HEADING, "").trimEnd().replace(/\s#+$/, "").trimEnd() }); // linear: no backtracking on long lines
      continue;
    }
    if (QUOTE.test(line)) {
      flush();
      const text = line.replace(QUOTE, "");
      const last = blocks[blocks.length - 1];
      if (last && last.kind === "quote") last.text += ` ${text}`;
      else blocks.push({ kind: "quote", text });
      continue;
    }
    const last = blocks[blocks.length - 1];
    // a wrapped line right under a list item belongs to it
    if (!para.length && last && (last.kind === "ul" || last.kind === "ol") && /^\s{2,}/.test(line)) {
      last.items[last.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    para.push(line.trim());
  }
  flush();
  return blocks;
}
