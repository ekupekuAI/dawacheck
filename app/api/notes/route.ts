import { NextResponse } from "next/server";
import { getMaker } from "@/lib/records";
import { DECISIONS, refreshTeamModel, retainBuyerNote, retainDecision } from "@/lib/hindsight.mjs";
import { monthLong } from "@/lib/format";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// POST /api/notes
//   { "maker": "<key>", "note": "We buy their paracetamol." }      a note
//   { "maker": "<key>", "decision": "hold" | "keep" | "stop" }    a team decision
// Both are saved into memory. A decision also asks memory to update the
// team's buying rules.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const maker = getMaker(String(body.maker ?? ""));
  if (!maker) return NextResponse.json({ error: "Unknown maker." }, { status: 404 });

  try {
    const decision = String(body.decision ?? "");
    if (decision) {
      if (!(decision in DECISIONS)) return NextResponse.json({ error: "Unknown decision." }, { status: 400 });
      const top = maker.reasons
        .slice(0, 2)
        .map((reason) => `${reason.kind.toLowerCase()} (${reason.count})`)
        .join(" and ");
      const record = `${maker.batches} failed batches across ${maker.months.length} months, the latest in ${monthLong(maker.lastMonth)}, mostly ${top}`;
      await retainDecision({
        makerKey: maker.key,
        makerName: maker.name,
        kind: decision,
        record,
        source: body.source === "band" ? "Band buying room" : "DawaCheck app",
      });
      // The rules are rewritten in the background; the next view shows them.
      await refreshTeamModel().catch(() => null);
      return NextResponse.json({ saved: true, decision });
    }

    const note = String(body.note ?? "").trim();
    if (note.length < 3 || note.length > 500) {
      return NextResponse.json({ error: "Write a note of 3 to 500 characters." }, { status: 400 });
    }
    await retainBuyerNote({ makerKey: maker.key, note });
    return NextResponse.json({ saved: true });
  } catch (error) {
    return NextResponse.json(
      { error: "Memory could not be reached. Nothing was saved.", detail: error instanceof Error ? error.message.slice(0, 200) : "" },
      { status: 503 },
    );
  }
}
