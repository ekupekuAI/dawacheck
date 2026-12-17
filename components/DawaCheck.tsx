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
import { monthLong, monthShort } from "@/lib/format";

type Brief = { state: "loading"; learning: boolean } | { state: "error"; message: string } | { state: "ready"; result: BriefResult };
type MyMaker = { key: string; name: string; lastMonth: string };

const MY_MAKERS = "dawacheck:my-makers";

export default function DawaCheck({ facts, demo }: { facts: DataFacts; demo: { key: string; name: string }[] }) {
  // Once a maker has been opened, the opening banner shrinks to one line so
  // the maker's record is the first thing on screen.
  const [started, setStarted] = useState(false);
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
      setStarted(true);
      setMonth(null);
      setMaker(null);
      setBrief(null);
      window.scrollTo({ top: 0 });
      const response = await fetch(`/api/makers/${encodeURIComponent(key)}`);
      if (!response.ok) {
        setStarted(false);
        return;
      }
      const data = await response.json();
      setMaker(data.maker);
      askMemory(key);
    },
    [askMemory],
  );

  function goHome() {
    askTicket.current++;
    setStarted(false);
    setMaker(null);
    setBrief(null);
    setMonth(null);
    window.history.replaceState(null, "", window.location.pathname);
  }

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

  const watchList = (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <BellRing aria-hidden className="h-5 w-5 text-teal-700" />
        Makers you buy from
      </h2>
      {myMakers.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Open a maker and press &ldquo;Keep buying&rdquo;. It will be watched here.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {myMakers.map((entry) => {
            const fresh = entry.lastMonth === facts.lastMonth;
            return (
              <li key={entry.key}>
                <button
                  type="button"
                  onClick={() => open(entry.key)}
                  className="w-full rounded-lg border border-line px-3 py-2 text-left transition-colors hover:border-teal-600"
                >
                  <span className="font-bold">{entry.name}</span>
                  <span className={`block text-sm ${fresh ? "font-bold text-warn-800" : "text-muted"}`}>
                    {fresh ? `New failed batch in ${monthLong(facts.lastMonth)}` : `Last failure ${monthShort(entry.lastMonth)}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={goHome} className="text-left text-2xl font-bold" aria-label="DawaCheck home">
          Dawa<span className="text-teal-700">Check</span>
          <span className="ml-3 hidden text-base font-normal text-muted md:inline">Before you buy medicine, see the maker&apos;s record.</span>
        </button>
        <nav className="flex flex-wrap items-center gap-3">
          <span className="chip hidden border-line bg-white text-muted sm:inline-flex">Official CDSCO records, up to {monthLong(facts.lastMonth)}</span>
          <Link href="/check" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-700 px-4 font-bold text-white transition-colors hover:bg-teal-800">
            <ScanLine aria-hidden className="h-5 w-5" />
            Check a medicine
          </Link>
        </nav>
      </header>

      {!started && (
        <>
          <ProblemHero facts={facts}>
            <h2 className="mb-3 text-xl font-bold">Check a maker before you buy</h2>
            <MakerSearch onPick={(hit) => open(hit.key)} />
            <div className="mt-3 flex flex-wrap items-center gap-2">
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
          </ProblemHero>

          <div className="mt-5 grid gap-5 lg:grid-cols-3">
            <HowItWorks />
            <TeamPanel version={teamVersion} />
            {watchList}
          </div>
        </>
      )}

      {started && (
        <>
          <section className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:gap-6">
            <div className="min-w-0 flex-1">
              <MakerSearch compact onPick={(hit) => open(hit.key)} />
            </div>
            <p className="text-sm text-muted">
              <strong className="text-ink">{facts.lastMonthCount}</strong> batches failed in {monthLong(facts.lastMonth)}
              <span className="mx-2">·</span>
              <strong className="text-ink">{facts.records.toLocaleString("en-IN")}</strong> on record since 2019
              <span className="mx-2">·</span>
              <strong className="text-ink">{facts.repeatMakers}</strong> makers failed 3+ times
            </p>
          </section>

          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)]">
            <main className="min-w-0 space-y-5">
              {!maker && <div className="card h-72 animate-pulse" role="status" aria-label="Loading the maker's record" />}

              {maker && (
                <>
                  <section className="card animate-rise p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h1 className="flex items-center gap-2 text-2xl font-bold">
                          <Factory aria-hidden className="h-6 w-6 shrink-0 text-teal-700" />
                          {maker.name}
                        </h1>
                        <p className="mt-1 flex items-center gap-1 text-muted">
                          <MapPin aria-hidden className="h-4 w-4" />
                          {maker.states.join(", ") || "State not stated in the records"}
                        </p>
                      </div>
                      {maker.spellings > 1 && (
                        <span className="chip whitespace-normal border-teal-100 bg-teal-50 text-teal-800">
                          <Spline aria-hidden className="h-4 w-4 shrink-0" />
                          Written {maker.spellings} different ways in the records, joined into one maker
                        </span>
                      )}
                    </div>

                    <div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] xl:items-end">
                      <dl className="grid grid-cols-2 gap-4">
                        <Stat label="Failed batches" value={maker.batches.toLocaleString("en-IN")} />
                        <Stat label="Months with a failure" value={String(maker.months.length)} />
                        <Stat label="First and last" value={`${monthShort(maker.firstMonth)} – ${monthShort(maker.lastMonth)}`} />
                        <Stat label="Most common problem" value={topReason ? `${topReason.kind} (${topReason.count})` : "—"} />
                      </dl>
                      <div className="min-w-0">
                        <p className="label mb-2">Failed batches by month · click a month to see its records</p>
                        <Timeline
                          perMonth={maker.perMonth}
                          firstMonth={maker.firstMonth}
                          lastMonth={facts.lastMonth}
                          selected={month}
                          onSelect={setMonth}
                        />
                      </div>
                    </div>
                  </section>

                  {brief && <BriefCard {...brief} />}

                  <Compare
                    key={`compare-${maker.key}`}
                    makerName={maker.name}
                    withMemory={brief?.state === "ready" ? brief.result.brief.summary : null}
                    official={{ batches: maker.batches, lastMonth: maker.lastMonth }}
                  />

                  <RecordsTable records={maker.records} month={month} onClearMonth={() => setMonth(null)} source={facts.source} />
                </>
              )}
            </main>

            <aside className="space-y-5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto">
              {maker && <NotesBox key={maker.key} makerKey={maker.key} makerName={maker.name} onSaved={remember} />}
              <TeamPanel version={teamVersion} />
              {watchList}
            </aside>
          </div>
        </>
      )}

      <p className="mt-6 text-sm text-muted">
        A failed batch is one batch that failed one government lab test, not a verdict on the maker. DawaCheck shows the
        regulator&apos;s own records and adds no judgement. Data:{" "}
        <a href={facts.source} target="_blank" rel="noreferrer" className="underline underline-offset-4">
          CDSCO
        </a>
        , {facts.makers.toLocaleString("en-IN")} makers.
      </p>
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
