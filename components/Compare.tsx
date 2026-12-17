"use client";

import { Fragment, useState } from "react";
import { Scale } from "lucide-react";
import { monthLong, plural } from "@/lib/format";

type Props = {
  makerName: string;
  withMemory: string | null;
  official: { batches: number; lastMonth: string };
};

/** Shows **bold** and "- " list lines from the plain AI's answer as text, nothing else. */
function Plain({ text }: { text: string }) {
  const bold = (line: string) =>
    line.split(/\*\*(.+?)\*\*/g).map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : <Fragment key={index}>{part}</Fragment>));
  return (
    <div className="mt-2 space-y-2 leading-relaxed">
      {text
        .replace(/^#+\s*/gm, "")
        .split(/\n+/)
        .filter((line) => line.trim())
        .map((line, index) =>
          /^\s*[-*•]\s+/.test(line) ? (
            <p key={index} className="pl-4 -indent-3">
              • {bold(line.replace(/^\s*[-*•]\s+/, ""))}
            </p>
          ) : (
            <p key={index}>{bold(line)}</p>
          ),
        )}
    </div>
  );
}

/**
 * The same question asked of a plain AI with no memory, next to what
 * DawaCheck's memory said. This is the before-and-after.
 */
export default function Compare({ makerName, withMemory, official }: Props) {
  const [answer, setAnswer] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  async function ask() {
    setState("loading");
    const response = await fetch("/api/baseline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ makerName }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setState("error");
      setAnswer(data.error ?? "The plain AI could not be reached.");
      return;
    }
    setState("idle");
    setAnswer(data.answer);
  }

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Scale aria-hidden className="h-5 w-5 text-teal-700" />
          With memory and without
        </h2>
        <button
          type="button"
          onClick={ask}
          disabled={state === "loading"}
          className="min-h-11 rounded-lg border-2 border-teal-700 px-4 font-bold text-teal-800 transition-colors hover:bg-teal-50 disabled:opacity-50"
        >
          {state === "loading" ? "Asking…" : answer ? "Ask again" : "Ask a plain AI the same question"}
        </button>
      </div>
      <p className="mt-1 text-muted">
        Question: &ldquo;Should my hospital buy from {makerName}? What is its quality record?&rdquo;
      </p>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-line bg-canvas p-4">
          <h3 className="label">Plain AI, no memory</h3>
          {answer ? <Plain text={answer} /> : <p className="mt-2 text-muted">Press the button to see what an AI says without the records.</p>}
          {answer && state !== "error" && (
            <p className="mt-3 border-t border-line pt-3 text-sm font-bold text-warn-800">
              It answered from general knowledge, not records. The official records show{" "}
              {plural(official.batches, "failed batch", "failed batches")}, the latest in {monthLong(official.lastMonth)}.
            </p>
          )}
        </div>
        <div className="rounded-lg border border-teal-100 bg-teal-50 p-4">
          <h3 className="label text-teal-800">DawaCheck, with memory</h3>
          <p className="mt-2 leading-relaxed">{withMemory ?? <span className="text-muted">Waiting for memory…</span>}</p>
        </div>
      </div>
    </section>
  );
}
