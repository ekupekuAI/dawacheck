import { NextResponse } from "next/server";
import { getTeamModel } from "@/lib/hindsight.mjs";

export const dynamic = "force-dynamic";

// GET /api/team  ->  what memory has learned about how this team decides
export async function GET() {
  try {
    const model = await getTeamModel();
    return NextResponse.json({ rules: model?.content ?? "", refreshedAt: model?.refreshedAt ?? null });
  } catch (error) {
    return NextResponse.json(
      { error: "Memory could not be reached.", detail: error instanceof Error ? error.message.slice(0, 200) : "" },
      { status: 503 },
    );
  }
}
