/* A code block in a reply: its language as a label, Copy (only this block's code), and the code itself, which scrolls
   sideways inside the message instead of widening it (a ScrollArea, a named tab stop while it
   does). Plain text: nothing is highlighted or run. */
import { CopyButton } from "@/components/ui/copy-button";
import { ScrollArea } from "@/components/ui/scroll-area";

export function CodeBlock({ lang, code }: { lang: string; code: string }) {
  return (
    <figure className="ai-code">
      <figcaption className="ai-code-head">
        <span>{lang || "text"}</span>
        <CopyButton text={code} label={`Copy ${lang || "text"} code`} />
      </figcaption>
      <ScrollArea axis="x" label={`${lang || "Text"} code`}>
        <pre>
          <code>{code}</code>
        </pre>
      </ScrollArea>
    </figure>
  );
}
