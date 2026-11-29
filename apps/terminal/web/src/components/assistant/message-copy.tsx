/* The small row under a chat message with its Copy button: under the operator's bubble on the
   right, under the assistant's reply on the left. It shows on hover and while focused inside
   (always on touch screens), fading in without moving anything (assistant.css .ai-msg-actions).

   What is copied is exactly the text the message shows, as the page already holds it (masked by
   the server, never unmasked here): the operator's line as typed, and for a reply the model's
   Markdown source (readable as plain text, keeps code fences and lists). The verified cards,
   "Knowledge used" and sources are not part of it. No row while a reply is still being written,
   on a failed or empty reply, or on a message with no text. */
import { CopyButton } from "@/components/ui/copy-button";
import type { ChatMessage } from "./types";

/** The text the Copy row copies for `m`, or null when the message gets no Copy row. */
export function copyTextOf(m: ChatMessage): string | null {
  if (!m.content.trim()) return null;
  if (m.role === "assistant" && (m.state === "streaming" || m.state === "error")) return null;
  return m.content;
}

export function MessageCopy({ m }: { m: ChatMessage }) {
  const text = copyTextOf(m);
  if (text === null) return null;
  return (
    <div className="ai-msg-actions" data-side={m.role === "user" ? "end" : "start"}>
      <CopyButton text={text} label={m.role === "user" ? "Copy your message" : "Copy the answer"} />
    </div>
  );
}
