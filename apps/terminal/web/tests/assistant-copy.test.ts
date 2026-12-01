/* The Copy row under each AI Assistant chat message (components/assistant/message-copy.tsx) and
   the Copy button of a reply's code block (code-block.tsx): which messages get one, and what
   it writes to the clipboard (navigator.clipboard is mocked; the elements are walked as data,
   since the tests run in node without a DOM). */
import { Children, createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CodeBlock } from "@/components/assistant/code-block";
import { Message } from "@/components/assistant/message";
import { copyTextOf, MessageCopy } from "@/components/assistant/message-copy";
import { MessageText } from "@/components/assistant/message-text";
import type { ChatMessage } from "@/components/assistant/types";
import { CopyButton, copyText } from "@/components/ui/copy-button";

type Props = { children?: ReactNode; [key: string]: unknown };

const render = (m: ChatMessage) => renderToStaticMarkup(createElement(Message, { m }));

/** Every element of `type` in a tree, expanding the plain function components in `expand`. */
function findAll(node: ReactNode, type: unknown, expand: unknown[] = []): ReactElement<Props>[] {
  const found: ReactElement<Props>[] = [];
  const walk = (n: ReactNode) => {
    Children.forEach(n, (child) => {
      if (!isValidElement<Props>(child)) return;
      if (child.type === type) found.push(child);
      if (expand.includes(child.type)) walk((child.type as (p: Props) => ReactNode)(child.props));
      walk(child.props.children);
    });
  };
  walk(node);
  return found;
}

/** Press a CopyButton element: what it writes to the (mocked) clipboard. */
async function press(button: ReactElement<Props>): Promise<string[]> {
  const writeText = vi.fn<(text: string) => Promise<void>>(async () => undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  expect(await copyText(button.props.text as string | (() => string))).toBe("copied");
  return writeText.mock.calls.map((call) => call[0]);
}

afterEach(() => vi.unstubAllGlobals());

const user: ChatMessage = { id: "u1", role: "user", content: "List the HIGH findings for [MASKED:token]" };
const reply: ChatMessage = {
  id: "a1",
  role: "assistant",
  content: "Two **HIGH** findings.\n\n```bash\ncurl -s https://example.test/\n```",
  cards: [{ kind: "notice", tone: "info", title: "Hidden card data", body: "card body", steps: [], action: null }],
};

describe("copy row under a chat message", () => {
  it("renders for the operator's message and for a finished reply", () => {
    for (const m of [user, reply, { ...reply, state: "stopped" as const }]) {
      const html = render(m);
      expect(html).toContain("ai-msg-actions");
      expect(html).toContain(m.role === "user" ? "Copy your message" : "Copy the answer");
    }
    expect(render(user)).toContain('data-side="end"');
    expect(render(reply)).toContain('data-side="start"');
  });

  it("is not shown while a reply is streaming, on an error or on an empty placeholder", () => {
    const none: ChatMessage[] = [
      { ...reply, state: "streaming" },
      { ...reply, state: "error", detail: "boom" },
      { id: "a2", role: "assistant", content: "", state: "error" },
      { id: "a3", role: "assistant", content: "", state: "streaming" },
      { id: "a4", role: "assistant", content: "   " },
    ];
    for (const m of none) {
      expect(copyTextOf(m)).toBeNull();
      expect(render(m)).not.toContain("ai-msg-actions");
      expect(render(m)).not.toMatch(/Copy (your message|the answer)/);
    }
  });

  it("copies the operator's line exactly as the bubble shows it (masked)", async () => {
    const [button] = findAll(MessageCopy({ m: user }), CopyButton);
    expect(button.props.label).toBe("Copy your message");
    expect(await press(button)).toEqual(["List the HIGH findings for [MASKED:token]"]);
  });

  it("copies a reply's text as written, without its card data", async () => {
    const tree = Message({ m: reply });
    const [row] = findAll(tree, MessageCopy);
    const [button] = findAll(MessageCopy(row.props as { m: ChatMessage }), CopyButton);
    const [copied] = await press(button);
    expect(copied).toBe(reply.content);
    expect(copied).not.toContain("Hidden card data");
    expect(copied).not.toContain("card body");
  });
});

describe("copy button of a code block", () => {
  it("copies only that block's code", async () => {
    const text = "Intro\n\n```bash\necho one\n```\n\nBetween\n\n```python\nprint('two')\n```\n\nEnd";
    const blocks = findAll(MessageText({ text }), CodeBlock);
    expect(blocks).toHaveLength(2);
    const buttons = blocks.map((b) => findAll(CodeBlock(b.props as { lang: string; code: string }), CopyButton)[0]);
    expect(buttons.map((b) => b.props.label)).toEqual(["Copy bash code", "Copy python code"]);
    expect(await press(buttons[0])).toEqual(["echo one"]);
    expect(await press(buttons[1])).toEqual(["print('two')"]);
  });

  it("reports a failed copy instead of throwing", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: async () => Promise.reject(new Error("denied")) } });
    expect(await copyText("x")).toBe("failed");
  });
});
