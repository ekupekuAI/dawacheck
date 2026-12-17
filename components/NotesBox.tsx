"use client";

import { useState } from "react";
import { CircleCheck, CirclePause, CircleStop, MessageSquarePlus } from "lucide-react";

export type Saved = { kind: "note"; note: string } | { kind: "decision"; decision: "hold" | "keep" | "stop" };

type Props = {
  makerKey: string;
  makerName: string;
  onSaved: (saved: Saved) => void;
};

const DECISION_BUTTONS = [
  { decision: "hold" as const, label: "Hold purchases", icon: CirclePause, style: "border-warn-200 bg-warn-50 text-warn-800 hover:border-warn-800" },
  { decision: "keep" as const, label: "Keep buying", icon: CircleCheck, style: "border-ok-700/30 bg-ok-50 text-ok-700 hover:border-ok-700" },
  { decision: "stop" as const, label: "Stop buying", icon: CircleStop, style: "border-stop-700/30 bg-stop-50 text-stop-700 hover:border-stop-700" },
];

const QUICK_NOTES = ["We buy from them.", "A batch from them gave us trouble."];

/** The team's decision on this maker, and anything else the buyer wants memory to keep. */
export default function NotesBox({ makerKey, makerName, onSaved }: Props) {
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");

  async function send(body: Record<string, string>, saved: Saved, done: string) {
    setState("saving");
    const response = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maker: makerKey, ...body }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setState("error");
      setMessage(data.error ?? "Nothing was saved.");
      return;
    }
    setState("saved");
    setMessage(done);
    onSaved(saved);
  }

  function saveNote(text: string) {
    const trimmed = text.trim();
    if (trimmed.length < 3) return;
    setNote("");
    send({ note: trimmed }, { kind: "note", note: trimmed }, "Saved to memory. Asking again with your note…");
  }

  return (
    <section className="card border-2 border-teal-100 p-5">
      <h2 className="flex items-start gap-2 text-lg font-bold leading-snug">
        <MessageSquarePlus aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
        Your team&apos;s decision on {makerName}
      </h2>
      <p className="mt-1 text-sm text-muted">Memory keeps every decision and learns how your team decides.</p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {DECISION_BUTTONS.map(({ decision, label, icon: Icon, style }) => (
          <button
            key={decision}
            type="button"
            disabled={state === "saving"}
            onClick={() => send({ decision }, { kind: "decision", decision }, `Saved: "${label}". Memory is updating your team's rules…`)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border-2 px-1 py-2 text-center text-sm font-bold leading-tight transition-colors disabled:opacity-50 ${style}`}
          >
            <Icon aria-hidden className="h-5 w-5" />
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <p className="label">Or tell memory something</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {QUICK_NOTES.map((quick) => (
            <button
              key={quick}
              type="button"
              disabled={state === "saving"}
              onClick={() => saveNote(quick)}
              className="min-h-11 rounded-full border border-teal-600 px-3 text-sm text-teal-800 transition-colors hover:bg-teal-50 disabled:opacity-50"
            >
              {quick}
            </button>
          ))}
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            saveNote(note);
          }}
        >
          <label htmlFor="note" className="sr-only">
            Your note about {makerName}
          </label>
          <input
            id="note"
            className="min-h-11 min-w-0 flex-1 rounded-lg border-2 border-line px-3 focus:border-teal-600 focus:outline-none"
            placeholder="e.g. Batch 24RS14 was returned by our ward"
            value={note}
            maxLength={500}
            onChange={(event) => setNote(event.target.value)}
          />
          <button
            type="submit"
            disabled={state === "saving" || note.trim().length < 3}
            className="min-h-11 shrink-0 rounded-lg bg-teal-700 px-4 font-bold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
          >
            {state === "saving" ? "Saving…" : "Save"}
          </button>
        </form>
      </div>

      <p role="status" className="mt-2 text-sm empty:hidden">
        {state === "saved" && <span className="text-ok-700">{message}</span>}
        {state === "error" && <span className="text-stop-700">{message}</span>}
      </p>
    </section>
  );
}
