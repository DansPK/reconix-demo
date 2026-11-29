"use client";

/* The assistant's message box: a rounded box with the shared draft on top (the Overview's Ask
   bar edits the same one), growing with its text up to 8 lines and then scrolling with the app's
   own bar (the text area sits in a ScrollArea and never shows a native bar), and a row under it with the
   model chip on the left (it opens the model picker above the box) and, on the right, the hint
   "Enter to send · Shift+Enter for new line" (Esc to stop while a reply is written; hidden on a
   phone) and the round send button (Stop while a reply is written). Enter sends, Shift+Enter
   starts a new line, Esc stops a reply being written. A counter shows near the 4,000-character
   limit. When asking isn't possible here, the box is disabled and the reason is shown above it;
   the chip stays usable (choosing a model is how asking becomes possible). The picker's own forms
   sit outside this form: only the text area is in it, the send button joins it by its id. No
   microphone: the app has no voice input. */
import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { ArrowUp, Square } from "lucide-react";
import { MAX_QUESTION } from "@/lib/assistant/request";
import { focusIsResting } from "@/lib/scroll";
import { useAssistant } from "./assistant-provider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ModelChip } from "./model-chip";
import { createStopGuard, type Stamped } from "./stop-guard";
import { modelWarning } from "./model-picker-rules";
import { useAutoResize } from "./use-auto-resize";

const COUNT_FROM = MAX_QUESTION - 500;

export const Composer = forwardRef<HTMLTextAreaElement, { label: string; disabledReason: string | null }>(function Composer({ label, disabledReason }, ref) {
  const { info, draft, setDraft, ask, busy, stop, opening } = useAssistant();
  const field = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const formId = useId();
  useImperativeHandle(ref, () => field.current as HTMLTextAreaElement, []);
  useAutoResize(field, box, draft);

  const disabled = disabledReason !== null;
  // the warning above says why (assistant-view.tsx); while the model is still being checked there
  // is none yet, so the box says it itself
  const explainedAbove = disabled && modelWarning(info.model, info.modelPending === true) !== null;
  const empty = !draft.trim();
  // A direct address opens the assistant before the model's part of the page has streamed in
  // ("Checking the AI model…"): the open lands on a disabled box and can't focus it. Once the box
  // can be used it takes the focus, if the focus is only resting (lib/scroll.ts) and the
  // assistant is open (not inert).
  const wasDisabled = useRef(disabled);
  useEffect(() => {
    const box = field.current;
    if (wasDisabled.current && !disabled && box && !box.closest("[inert]") && focusIsResting()) box.focus({ preventScroll: true });
    wasDisabled.current = disabled;
  }, [disabled]);
  // a double click on Send must not stop the answer it started (stop-guard.ts)
  const [guard] = useState(createStopGuard);
  const sendClick = useRef<Stamped | null>(null); // the click on Send that submits the form
  /** `clicked`: sent by the Send button (the form's submit), not by Enter in the text area. */
  const send = (e?: React.FormEvent | React.KeyboardEvent, clicked = false) => {
    e?.preventDefault();
    const click = clicked ? sendClick.current : null;
    sendClick.current = null;
    if (!busy && !disabled && !empty && ask()) guard.sent(click);
  };
  const length = draft.length;
  const tone = length >= MAX_QUESTION ? "danger" : length >= MAX_QUESTION - 100 ? "warning" : undefined;

  return (
    <div className="ac-moving-border">
      <div className="ac-moving-border-inner ai-composer border-0" data-disabled={disabled ? "" : undefined}>
      <form id={formId} onSubmit={(e) => send(e, true)}>
        <ScrollArea className="ai-composer-scroll" viewportClassName="ai-composer-scroll-viewport" viewportRef={box}>
        <textarea
          ref={field}
          rows={1}
          value={draft}
          maxLength={MAX_QUESTION}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
            else if (e.key === "Escape" && busy) {
              e.preventDefault();
              stop();
            }
          }}
          aria-label={label}
          aria-describedby={explainedAbove ? "ai-composer-reason" : undefined}
          placeholder={!disabled ? "Ask anything about your assessments…" : explainedAbove ? "Asking isn't available here (see above)" : (disabledReason ?? "")}
        />
        </ScrollArea>
      </form>
      <div className="ai-composer-bar">
        <ModelChip />
        <span className="ai-composer-end">
          {!disabled && (
            <span className="ai-composer-hint">
              {busy ? (
                <>
                  <kbd className="ai-picker-kbd">Esc</kbd> to stop
                </>
              ) : (
                <>
                  <kbd className="ai-picker-kbd">Enter</kbd> to send · <kbd className="ai-picker-kbd">Shift+Enter</kbd> new line
                </>
              )}
            </span>
          )}
          {length >= COUNT_FROM && (
            <span className="ai-counter" data-tone={tone} aria-live="polite">
              {length.toLocaleString("en-US")} / {MAX_QUESTION.toLocaleString("en-US")}
            </span>
          )}
          {busy ? (
            // not the second half of a double click on Send (stop-guard.ts)
            <button type="button" onClick={(e) => guard.mayStop(e) && stop()} aria-label="Stop the answer" title="Stop (Esc)" className="ai-send" data-stop="">
              <Square className="size-3 fill-current" aria-hidden />
            </button>
          ) : (
            <button
              type="submit"
              form={formId}
              onClick={(e) => {
                sendClick.current = { timeStamp: e.timeStamp };
              }}
              aria-label="Send"
              title={disabled ? (disabledReason ?? undefined) : opening ? "Opening the conversation…" : empty ? "Type a question first" : "Send (Enter)"}
              disabled={disabled || empty || opening}
              className="ai-send"
            >
              <ArrowUp className="size-4" strokeWidth={2.4} aria-hidden />
            </button>
          )}
        </span>
      </div>
      </div>
    </div>
  );
});
