import { NextResponse } from "next/server";
import { SOURCE_URL, getMaker } from "@/lib/records";

// GET /api/makers/unicure  ->  that maker's full record from the saved official data
export async function GET(_request: Request, { params }: { params: { key: string } }) {
  const maker = getMaker(decodeURIComponent(params.key));
  if (!maker) {
    return NextResponse.json({ error: "No failed batches are on record for this maker." }, { status: 404 });
  }
  return NextResponse.json({ maker, source: SOURCE_URL });
}
