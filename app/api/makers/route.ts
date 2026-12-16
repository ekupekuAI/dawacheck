import { NextResponse } from "next/server";
import { dataFacts, searchMakers } from "@/lib/records";

// GET /api/makers?q=unicure  ->  makers whose name matches
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  return NextResponse.json({ query, makers: searchMakers(query), data: dataFacts() });
}
