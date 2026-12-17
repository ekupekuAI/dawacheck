import { NextResponse } from "next/server";
import { SOURCE_URL, getMaker } from "@/lib/records";
import { recallMaker, reflectMaker, retainBatches } from "@/lib/hindsight.mjs";
import { checkBrief } from "@/lib/checker.mjs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Recalled = { type?: string; text?: string };

function countTypes(results: Recalled[]) {
  const byType: Record<string, number> = {};
  for (const result of results) {
    const type = result.type ?? "other";
    byType[type] = (byType[type] ?? 0) + 1;
  }
  return byType;
}

// GET /api/brief?maker=<key>
// The maker's record from the official data, plus the patterns memory finds,
// with every cited record checked against the official data.
export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("maker") ?? "";
  const maker = getMaker(key);
  if (!maker) {
    return NextResponse.json({ error: "No failed batches are on record for this maker." }, { status: 404 });
  }

  try {
    // 1. Does memory know this maker yet? If not, learn it now, and wait
    //    until the records are stored so the answer can cite them.
    const timer = () => { const start = Date.now(); return () => Date.now() - start; };
    let took = timer();
    let recalled = (await recallMaker(maker.key)) as Recalled[];
    let recallMs = took();
    let learnedNow = false;
    let retainMs = 0;
    if (recalled.length === 0) {
      took = timer();
      await retainBatches(maker.records, { wait: true });
      retainMs = took();
      learnedNow = true;
      took = timer();
      recalled = (await recallMaker(maker.key)) as Recalled[];
      recallMs = took();
    }

    // 2. Ask memory for the patterns, with our own counts as context.
    const facts = {
      name: maker.name,
      batches: maker.batches,
      months: maker.months.length,
      firstMonth: maker.firstMonth,
      lastMonth: maker.lastMonth,
      reasons: maker.reasons.slice(0, 4),
    };
    // 3. Keep only what matches this maker's official records. If nothing
    //    matched, memory was probably still filing them: ask once more.
    const byId = new Map(maker.records.map((record) => [record.id, record]));
    took = timer();
    let checked = checkBrief((await reflectMaker(maker.key, facts)).structured_output, byId);
    if (checked.checks.verified === 0 && checked.checks.cited > 0) {
      await sleep(4000);
      checked = checkBrief((await reflectMaker(maker.key, facts)).structured_output, byId);
    }
    const reflectMs = took();

    return NextResponse.json({
      source: SOURCE_URL,
      maker: {
        key: maker.key,
        name: maker.name,
        batches: maker.batches,
        months: maker.months.length,
        firstMonth: maker.firstMonth,
        lastMonth: maker.lastMonth,
        states: maker.states,
        spellings: maker.spellings,
        reasons: maker.reasons,
        perMonth: maker.perMonth,
      },
      brief: {
        summary: checked.summary,
        buyerNotes: checked.buyerNotes,
        teamNote: checked.teamNote,
        patterns: checked.patterns.map((pattern: { title: string; why: string; recordIds: string[] }) => ({
          title: pattern.title,
          why: pattern.why,
          records: pattern.recordIds.map((id) => {
            const record = byId.get(id)!;
            return {
              id,
              month: record.month,
              product: record.product,
              batch: record.batch,
              kinds: record.kinds,
              reason: record.reason,
              testedBy: record.testedBy,
            };
          }),
        })),
      },
      checks: checked.checks,
      memory: {
        recalled: recalled.length,
        byType: countTypes(recalled),
        learnedNow,
        retained: learnedNow ? maker.records.length : 0,
        ms: { retain: retainMs, recall: recallMs, reflect: reflectMs },
      },
    });
  } catch (error) {
    // Memory is down or slow: still show the official record, and say so.
    return NextResponse.json(
      {
        source: SOURCE_URL,
        maker: { key: maker.key, name: maker.name, batches: maker.batches, months: maker.months.length },
        error: "Memory could not be reached, so only the official counts are shown.",
        detail: error instanceof Error ? error.message.slice(0, 200) : String(error),
      },
      { status: 503 },
    );
  }
}
