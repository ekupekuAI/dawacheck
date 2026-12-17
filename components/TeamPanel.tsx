"use client";

import { useEffect, useState } from "react";
import { UsersRound } from "lucide-react";

/** Shows **bold** text from memory without rendering anything else as HTML. */
function Line({ text }: { text: string }) {
  return (
    <>
      {text.split(/\*\*(.+?)\*\*/g).map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : <span key={index}>{part}</span>))}
    </>
  );
}

/**
 * What memory has learned about how this buying team decides. Hindsight
 * rewrites it from the team's hold / keep buying decisions.
 */
export default function TeamPanel({ version }: { version: number }) {
  const [rules, setRules] = useState<string | null>(null);
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/team", { cache: "no-store" });
        const data = await response.json();
        if (cancelled) return;
        if (!response.ok) throw new Error(data.error);
        setRules(data.rules ?? "");
        setRefreshedAt(data.refreshedAt ?? null);
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }
    load();
    // After a decision, Hindsight rewrites the rules in the background: look again shortly.
    const again = version > 0 ? setTimeout(load, 12000) : undefined;
    return () => {
      cancelled = true;
      if (again) clearTimeout(again);
    };
  }, [version]);

  // Show the rules themselves: bullet lines when memory wrote a list,
  // otherwise its paragraphs. Headings and introductions are left out.
  const raw = (rules ?? "").split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const bullets = raw.filter((line) => /^(?:[-*•]|\d+[.)])\s+/.test(line));
  const lines = (bullets.length ? bullets : raw.filter((line) => !line.startsWith("#")))
    .map((line) => line.replace(/^(?:[-*•]|\d+[.)])\s+/, ""))
    .map((line) => {
      const match = line.match(/^\*\*(.+?)\*\*\s*(.*)$/);
      return match ? { rule: match[1], example: match[2] } : { rule: "", example: line };
    });

  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <UsersRound aria-hidden className="h-5 w-5 text-teal-700" />
        How your team decides
      </h2>
      <p className="mt-1 text-sm text-muted">Written by memory from your team&apos;s decisions. Click a rule to see the decision behind it.</p>

      {failed && <p className="mt-3 text-sm text-stop-700">Memory could not be reached.</p>}
      {!failed && rules === null && <div className="mt-3 h-16 animate-pulse rounded bg-canvas" />}
      {!failed && rules !== null && lines.length === 0 && (
        <p className="mt-3 text-sm text-muted">
          No decisions yet. Open a maker and press &ldquo;Hold purchases&rdquo; or &ldquo;Keep buying&rdquo;. After a few
          decisions, memory writes down your team&apos;s own rules.
        </p>
      )}
      {lines.length > 0 && (
        <ul className="mt-3 space-y-2 text-sm leading-relaxed">
          {lines.map((line, index) =>
            line.rule && line.example ? (
              <li key={index} className="rounded-lg bg-teal-50">
                <details>
                  <summary className="cursor-pointer select-none rounded-lg px-3 py-2 font-bold text-teal-900">{line.rule}</summary>
                  <p className="px-3 pb-3 text-xs text-muted">
                    <Line text={line.example} />
                  </p>
                </details>
              </li>
            ) : (
              <li key={index} className="rounded-lg bg-teal-50 px-3 py-2">
                {line.rule ? <p className="font-bold text-teal-900">{line.rule}</p> : <p className="line-clamp-3"><Line text={line.example} /></p>}
              </li>
            ),
          )}
        </ul>
      )}
      {refreshedAt && lines.length > 0 && (
        <p className="mt-2 text-xs text-muted">Updated {new Date(refreshedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
      )}
    </section>
  );
}
