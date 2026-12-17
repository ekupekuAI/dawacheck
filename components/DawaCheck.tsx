"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BellRing, Factory, MapPin, ScanLine, Spline } from "lucide-react";
import MakerSearch from "./MakerSearch";
import Timeline from "./Timeline";
import BriefCard from "./BriefCard";
import NotesBox, { type Saved } from "./NotesBox";
import Compare from "./Compare";
import RecordsTable from "./RecordsTable";
import HowItWorks from "./HowItWorks";
import ProblemHero from "./ProblemHero";
import TeamPanel from "./TeamPanel";
import type { BriefResult, DataFacts, MakerDetail } from "./types";
import { monthLong, monthShort, plural } from "@/lib/format";

type Brief = { state: "loading"; learning: boolean } | { state: "error"; message: string } | { state: "ready"; result: BriefResult };
type MyMaker = { key: string; name: string; lastMonth: string };

const MY_MAKERS = "dawacheck:my-makers";

export default function DawaCheck({ facts, demo }: { facts: DataFacts; demo: { key: string; name: string }[] }) {
  const [maker, setMaker] = useState<MakerDetail | null>(null);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [myMakers, setMyMakers] = useState<MyMaker[]>([]);
  const [teamVersion, setTeamVersion] = useState(0);
  const askTicket = useRef(0);

  useEffect(() => {
    try {
      setMyMakers(JSON.parse(localStorage.getItem(MY_MAKERS) ?? "[]"));
    } catch {
      setMyMakers([]);
    }
  }, []);

  const askMemory = useCallback(async (key: string) => {
    const ticket = ++askTicket.current;
    setBrief({ state: "loading", learning: false });
    const slow = setTimeout(() => ticket === askTicket.current && setBrief({ state: "loading", learning: true }), 9000);
    try {
      const response = await fetch(`/api/brief?maker=${encodeURIComponent(key)}`);
      const data = await response.json();
      if (ticket !== askTicket.current) return;
      if (!response.ok) setBrief({ state: "error", message: data.error ?? "Memory could not answer." });
      else setBrief({ state: "ready", result: data });
    } catch {
      if (ticket === askTicket.current) setBrief({ state: "error", message: "Memory could not be reached." });
    } finally {
      clearTimeout(slow);
    }
  }, []);

  const open = useCallback(
    async (key: string) => {
      setMonth(null);
      setMaker(null);
      const response = await fetch(`/api/makers/${encodeURIComponent(key)}`);
      if (!response.ok) return;
      const data = await response.json();
      setMaker(data.maker);
      askMemory(key);
    },
    [askMemory],
  );

  function remember(saved: Saved) {
    if (!maker) return;
    if (saved.kind === "decision") setTeamVersion((version) => version + 1);
    const buys = saved.kind === "note" ? /we buy from them/i.test(saved.note) : saved.decision === "keep";
    if (buys && !myMakers.some((entry) => entry.key === maker.key)) {
      const next = [...myMakers, { key: maker.key, name: maker.name, lastMonth: maker.lastMonth }];
      setMyMakers(next);
      localStorage.setItem(MY_MAKERS, JSON.stringify(next));
    }
    askMemory(maker.key);
  }

  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get("maker");
    if (key) open(key);
  }, [open]);

  const topReason = maker?.reasons[0];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-2xl font-bold">
          Dawa<span className="text-teal-700">Check</span>
          <span className="ml-3 hidden text-base font-normal text-muted sm:inline">Before you buy medicine, see the maker&apos;s record.</span>
        </p>
        <nav className="flex flex-wrap items-center gap-3">
          <Link href="/check" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-700 px-4 font-bold text-white transition-colors hover:bg-teal-800">
            <ScanLine aria-hidden className="h-5 w-5" />
            Check a medicine
          </Link>
          <span className="chip border-line bg-white text-muted">Official CDSCO records, up to {monthLong(facts.lastMonth)}</span>
        </nav>
      </header>

      <ProblemHero facts={facts} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <main className="min-w-0 space-y-6">
          <section id="search" className="card scroll-mt-6 p-6">
            <h2 className="mb-4 text-xl font-bold">Check a maker before you buy</h2>
            <MakerSearch onPick={(hit) => open(hit.key)} />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">Try:</span>
              {demo.map((entry) => (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() => open(entry.key)}
                  className="min-h-9 rounded-full border border-line px-3 text-sm transition-colors hover:border-teal-600 hover:bg-teal-50"
                >
                  {entry.name}
                </button>
              ))}
            </div>
          </section>

          {maker && (
            <>
              <section className="card animate-rise p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="flex items-center gap-2 text-2xl font-bold">
                      <Factory aria-hidden className="h-6 w-6 text-teal-700" />
                      {maker.name}
                    </h2>
                    <p className="mt-1 flex items-center gap-1 text-muted">
                      <MapPin aria-hidden className="h-4 w-4" />
                      {maker.states.join(", ") || "State not stated in the records"}
                    </p>
                  </div>
                  {maker.spellings > 1 && (
                    <span className="chip border-teal-100 bg-teal-50 text-teal-800">
                      <Spline aria-hidden className="h-4 w-4" />
                      Written {maker.spellings} different ways in the records, joined into one maker
                    </span>
                  )}
                </div>

                <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Stat label="Failed batches" value={maker.batches.toLocaleString("en-IN")} />
                  <Stat label="Months with a failure" value={String(maker.months.length)} />
                  <Stat label="First and last" value={`${monthShort(maker.firstMonth)} – ${monthShort(maker.lastMonth)}`} />
                  <Stat label="Most common problem" value={topReason ? `${topReason.kind} (${topReason.count})` : "—"} />
                </dl>

                <div className="mt-6">
                  <p className="label mb-2">Failed batches by month · click a month to see its records</p>
                  <Timeline
                    perMonth={maker.perMonth}
                    firstMonth={maker.firstMonth}
                    lastMonth={facts.lastMonth}
                    selected={month}
                    onSelect={setMonth}
                  />
                </div>
              </section>

              {brief && <BriefCard {...brief} />}

              <NotesBox key={maker.key} makerKey={maker.key} makerName={maker.name} onSaved={remember} />

              <Compare
                key={`compare-${maker.key}`}
                makerName={maker.name}
                withMemory={brief?.state === "ready" ? brief.result.brief.summary : null}
                official={{ batches: maker.batches, lastMonth: maker.lastMonth }}
              />

              <RecordsTable records={maker.records} month={month} onClearMonth={() => setMonth(null)} source={facts.source} />
            </>
          )}

          <p className="text-sm leading-relaxed text-muted">
            A failed batch is one batch that failed one government lab test. It is not a verdict on the maker. DawaCheck
            shows the regulator&apos;s own published records and adds no judgement of its own. The records say that a batch
            failed and why; they do not say what happened afterwards.
          </p>
        </main>

        <aside className="space-y-6">
          <section className="card p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <BellRing aria-hidden className="h-5 w-5 text-teal-700" />
              Makers you buy from
            </h2>
            {myMakers.length === 0 ? (
              <p className="mt-2 text-sm text-muted">
                Open a maker and press &ldquo;We buy from them.&rdquo; It will be watched here.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {myMakers.map((entry) => {
                  const fresh = entry.lastMonth === facts.lastMonth;
                  return (
                    <li key={entry.key}>
                      <button
                        type="button"
                        onClick={() => open(entry.key)}
                        className="w-full rounded-lg border border-line p-3 text-left transition-colors hover:border-teal-600"
                      >
                        <span className="font-bold">{entry.name}</span>
                        <span className={`mt-1 block text-sm ${fresh ? "font-bold text-warn-800" : "text-muted"}`}>
                          {fresh ? `New failed batch in ${monthLong(facts.lastMonth)}` : `Last failure ${monthShort(entry.lastMonth)}`}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <TeamPanel version={teamVersion} />
          <HowItWorks />
          <p className="px-1 text-sm text-muted">
            {plural(facts.makers, "maker")} in the records. Data:{" "}
            <a href={facts.source} target="_blank" rel="noreferrer" className="underline underline-offset-4">
              CDSCO
            </a>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd className="mt-1 text-xl font-bold">{value}</dd>
    </div>
  );
}
