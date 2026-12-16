"use client";

import { useState } from "react";
import { MessageSquarePlus } from "lucide-react";

type Props = {
  makerKey: string;
  makerName: string;
  onSaved: (note: string) => void;
};

const QUICK = ["We buy from them.", "A batch from them gave us trouble.", "We stopped buying from them."];

/** Lets the buyer tell memory something about this maker. */
export default function NotesBox({ makerKey, makerName, onSaved }: Props) {
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");

  async function save(text: string) {
    const trimmed = text.trim();
    if (trimmed.length < 3) return;
    setState("saving");
    const response = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maker: makerKey, note: trimmed }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setState("error");
      setMessage(data.error ?? "The note was not saved.");
      return;
    }
    setState("saved");
    setNote("");
    onSaved(trimmed);
  }

  return (
    <section className="card p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <MessageSquarePlus aria-hidden className="h-5 w-5 text-teal-700" />
        Tell memory about {makerName}
      </h2>
      <p className="mt-1 text-muted">What you say is remembered and shapes the next answer about this maker.</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {QUICK.map((quick) => (
          <button
            key={quick}
            type="button"
            disabled={state === "saving"}
            onClick={() => save(quick)}
            className="min-h-11 rounded-full border border-teal-600 px-4 text-teal-800 transition-colors hover:bg-teal-50 disabled:opacity-50"
          >
            {quick}
          </button>
        ))}
      </div>

      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          save(note);
        }}
      >
        <label htmlFor="note" className="sr-only">
          Your note about {makerName}
        </label>
        <input
          id="note"
          className="min-h-11 flex-1 rounded-lg border-2 border-line px-3 focus:border-teal-600 focus:outline-none"
          placeholder="Or write your own, e.g. Batch 24RS14 was returned by our ward"
          value={note}
          maxLength={500}
          onChange={(event) => setNote(event.target.value)}
        />
        <button
          type="submit"
          disabled={state === "saving" || note.trim().length < 3}
          className="min-h-11 rounded-lg bg-teal-700 px-5 font-bold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
        >
          {state === "saving" ? "Saving…" : "Remember this"}
        </button>
      </form>

      <p role="status" className="mt-2 min-h-6 text-sm">
        {state === "saved" && <span className="text-ok-700">Saved to memory. Asking again with your note…</span>}
        {state === "error" && <span className="text-stop-700">{message}</span>}
      </p>
    </section>
  );
}
