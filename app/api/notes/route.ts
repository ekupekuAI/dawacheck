import { NextResponse } from "next/server";
import { getMaker } from "@/lib/records";
import { retainBuyerNote } from "@/lib/hindsight.mjs";

export const dynamic = "force-dynamic";

// POST /api/notes  { "maker": "<key>", "note": "We buy their paracetamol." }
// Saves what the buyer says about a maker into memory.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const key = String(body.maker ?? "");
  const note = String(body.note ?? "").trim();

  if (!getMaker(key)) {
    return NextResponse.json({ error: "Unknown maker." }, { status: 404 });
  }
  if (note.length < 3 || note.length > 500) {
    return NextResponse.json({ error: "Write a note of 3 to 500 characters." }, { status: 400 });
  }

  try {
    await retainBuyerNote({ makerKey: key, note });
    return NextResponse.json({ saved: true });
  } catch (error) {
    return NextResponse.json(
      { error: "Memory could not be reached. The note was not saved.", detail: error instanceof Error ? error.message.slice(0, 200) : "" },
      { status: 503 },
    );
  }
}
