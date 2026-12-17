import { NextResponse } from "next/server";
import { checkStock, dataFacts, type StockItem } from "@/lib/records";

export const dynamic = "force-dynamic";

// POST /api/check  { "items": [{ "batch": "24RS14", "medicine": "Iron Sucrose", "maker": "SAI Parenterals" }] }
// Checks each item against the official list of failed batches. Up to 500 items.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const items: StockItem[] = Array.isArray(body.items)
    ? body.items
        .map((item: Record<string, unknown>) => ({
          batch: String(item.batch ?? "").trim().slice(0, 60),
          medicine: String(item.medicine ?? "").trim().slice(0, 160),
          maker: String(item.maker ?? "").trim().slice(0, 200),
        }))
        .filter((item: StockItem) => item.batch)
    : [];
  if (!items.length) return NextResponse.json({ error: "Give at least one batch number." }, { status: 400 });
  if (items.length > 500) return NextResponse.json({ error: "Check at most 500 items at a time." }, { status: 400 });

  const facts = dataFacts();
  return NextResponse.json({ checkedAgainst: { records: facts.records, lastMonth: facts.lastMonth, source: facts.source }, results: checkStock(items) });
}
