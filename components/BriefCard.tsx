"use client";

import { useState } from "react";
import { BrainCircuit, CircleAlert, ShieldCheck } from "lucide-react";
import type { BriefResult } from "./types";
import Kinds from "./Kinds";
import { monthShort, plural } from "@/lib/format";

type Props =
  | { state: "loading"; learning: boolean }
  | { state: "error"; message: string }
  | { state: "ready"; result: BriefResult };

// Memory sometimes says "no notes yet" in several ways; those are not notes.
const EMPTY_NOTE = /\bno (?:additional |other |personal )?(?:notes|opinions|comments)\b|currently consist|has not (?:said|recorded)|nothing (?:else )?(?:has been )?(?:said|recorded)/i;

export default function BriefCard(props: Props) {
  return (
    <section aria-live="polite" className="card animate-rise p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <BrainCircuit aria-hidden className="h-6 w-6 text-teal-700" />
          What memory found
        </h2>
        {props.state === "ready" && <CheckedBadge checks={props.result.checks} />}
      </div>

      {props.state === "loading" && (
        <div className="mt-5 space-y-3" role="status">
          <p className="text-muted">
            {props.learning
              ? "Still working. If memory has not seen this maker before, it is saving the official records first…"
              : "Asking memory for this maker's pattern and checking every record it cites…"}
          </p>
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-4 animate-pulse rounded bg-canvas" style={{ width: `${92 - row * 18}%` }} />
          ))}
        </div>
      )}

      {props.state === "error" && (
        <p className="mt-4 flex items-start gap-2 text-stop-700">
          <CircleAlert aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
          {props.message}
        </p>
      )}

      {props.state === "ready" && <Ready result={props.result} />}
    </section>
  );
}

function CheckedBadge({ checks }: { checks: BriefResult["checks"] }) {
  const dropped = checks.droppedIds.length;
  return (
    <span className={`chip ${dropped ? "border-warn-200 bg-warn-50 text-warn-800" : "border-ok-700/30 bg-ok-50 text-ok-700"}`}>
      <ShieldCheck aria-hidden className="h-4 w-4" />
      {checks.verified} of {checks.cited} cited records match the official list
      {dropped ? `; ${dropped} removed` : ""}
    </span>
  );
}

function Ready({ result }: { result: BriefResult }) {
  const notes = result.brief.buyerNotes.filter((note) => note.trim() && !EMPTY_NOTE.test(note));
  const facts = result.memory.byType.world ?? 0;
  const observations = result.memory.byType.observation ?? 0;

  return (
    <div className="mt-4 space-y-5">
      <p className="text-lg leading-relaxed">{result.brief.summary}</p>

      {result.brief.patterns.length === 0 && (
        <p className="text-muted">Memory found no pattern it could back with an official record.</p>
      )}

      <ol className="space-y-4">
        {result.brief.patterns.map((pattern) => (
          <Pattern key={pattern.title} pattern={pattern} />
        ))}
      </ol>

      {result.brief.teamNote && (
        <div className="rounded-lg border border-warn-200 bg-warn-50 p-4">
          <h3 className="label text-warn-800">Your team decided this before</h3>
          <p className="mt-1">{result.brief.teamNote}</p>
        </div>
      )}

      {notes.length > 0 && (
        <div className="rounded-lg border border-teal-100 bg-teal-50 p-4">
          <h3 className="label text-teal-800">What you told me about this maker</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      <MemorySteps result={result} />

      <p className="text-sm text-muted">
        Memory holds {plural(result.memory.recalled, "item")} about this maker: {plural(facts, "fact")} from the official
        records and {plural(observations, "pattern")} it formed on its own.
        {result.memory.learnedNow ? " It learned this maker just now, on your question." : ""}
      </p>
    </div>
  );
}

function Pattern({ pattern }: { pattern: BriefResult["brief"]["patterns"][number] }) {
  const [all, setAll] = useState(false);
  const shown = all ? pattern.records : pattern.records.slice(0, 3);
  return (
    <li className="rounded-lg border border-line p-4">
      <h3 className="text-lg font-bold">{pattern.title}</h3>
      <p className="mt-1 text-muted">{pattern.why}</p>
      <ul className="mt-3 divide-y divide-line">
        {shown.map((record) => (
          <li key={record.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
            <span>
              <span className="font-bold">{record.product}</span>
              <span className="ml-2 font-mono text-sm text-muted">batch {record.batch || "not stated"}</span>
            </span>
            <span className="flex items-center gap-3 text-sm text-muted">
              <Kinds kinds={record.kinds} />
              <span className="whitespace-nowrap">{monthShort(record.month)}</span>
            </span>
          </li>
        ))}
      </ul>
      {pattern.records.length > 3 && (
        <button type="button" className="mt-2 text-sm font-bold text-teal-700 underline-offset-4 hover:underline" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${pattern.records.length} records`}
        </button>
      )}
    </li>
  );
}

const seconds = (ms?: number) => (ms ? `${(ms / 1000).toFixed(1)} s` : "");

/** The Hindsight calls behind this answer, in order, so the memory work is visible. */
function MemorySteps({ result }: { result: BriefResult }) {
  const { memory, checks } = result;
  const steps = [
    {
      call: "retain",
      did: memory.learnedNow
        ? `saved ${plural(memory.retained ?? 0, "official record")} into memory, just now`
        : "already knew this maker from earlier questions",
      time: memory.learnedNow ? seconds(memory.ms?.retain) : "",
    },
    { call: "recall", did: `found ${plural(memory.recalled, "memory", "memories")} about this maker`, time: seconds(memory.ms?.recall) },
    { call: "reflect", did: "wrote this brief from those memories", time: seconds(memory.ms?.reflect) },
    { call: "check", did: `${checks.verified} of ${checks.cited} cited records match the official list`, time: "" },
  ];
  return (
    <div className="border-t border-line pt-4">
      <h3 className="label">What memory did for this answer</h3>
      <ol className="mt-2 grid gap-2 sm:grid-cols-2">
        {steps.map((step) => (
          <li key={step.call} className="flex items-baseline gap-2 rounded-lg bg-canvas px-3 py-2 text-sm">
            <span className="font-mono font-medium text-teal-800">{step.call}</span>
            <span className="flex-1">{step.did}</span>
            {step.time && <span className="font-mono text-xs text-muted">{step.time}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
