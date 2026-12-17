// Reads the saved official records and answers two questions:
//   searchMakers("unicure")  -> makers whose name matches
//   getMaker("unicure")      -> that maker's full record
//
// Server-side only: it reads files from disk.

import { readFileSync } from "node:fs";
import path from "node:path";
import { makerKey, makerName } from "./makers.mjs";
import { buildBatchIndex, checkItem } from "./batches.mjs";
import { countReasonKinds, reasonKinds } from "./reasons.mjs";

export type FailedBatch = {
  id: string;
  month: string; // "2026-09"
  product: string;
  brand: string;
  batch: string;
  madeOn: string;
  expiresOn: string;
  makerRaw: string;
  reason: string;
  testedBy: string;
  reportedBy: string;
};

export type MakerSummary = {
  key: string;
  name: string;
  batches: number;
  months: string[];
  spellings: number;
  states: string[];
  pins: string[];
  recordIds: string[];
};

export type MakerRecord = Omit<MakerSummary, "recordIds"> & {
  firstMonth: string;
  lastMonth: string;
  perMonth: { month: string; count: number }[];
  reasons: { kind: string; count: number }[];
  records: (FailedBatch & { kinds: string[] })[];
};

export const SOURCE_URL = "https://cdscoonline.gov.in/CDSCO/viewPublicNSQDrug";

type Loaded = {
  fetchedAt: string;
  lastMonth: string;
  total: number;
  byId: Map<string, FailedBatch>;
  makers: MakerSummary[];
  byKey: Map<string, MakerSummary>;
  perMonth: Record<string, number>;
};

let cache: Loaded | null = null;

function readJson(file: string) {
  return JSON.parse(readFileSync(path.join(process.cwd(), "data", file), "utf8"));
}

function load(): Loaded {
  if (cache) return cache;
  const snapshot = readJson("nsq-snapshot.json");
  const makerFile = readJson("makers.json");
  const byId = new Map<string, FailedBatch>();
  for (const record of snapshot.records as FailedBatch[]) byId.set(record.id, record);
  const makers = makerFile.list as MakerSummary[];
  const months = Object.keys(snapshot.perMonth).sort();
  cache = {
    fetchedAt: snapshot.fetchedAt,
    lastMonth: months[months.length - 1] ?? "",
    total: snapshot.total,
    byId,
    makers,
    byKey: new Map(makers.map((maker) => [maker.key, maker])),
    perMonth: snapshot.perMonth,
  };
  return cache;
}

/** Facts about the saved copy, for the page header. */
export function dataFacts() {
  const data = load();
  return {
    source: SOURCE_URL,
    fetchedAt: data.fetchedAt,
    lastMonth: data.lastMonth,
    records: data.total,
    makers: data.makers.length,
    repeatMakers: data.makers.filter((maker) => maker.batches >= 3).length,
    lastMonthCount: data.perMonth[data.lastMonth] ?? 0,
    // Failed batches published each month from January 2024, for the trend chart.
    trend: Object.entries(data.perMonth)
      .filter(([month]) => month >= "2024-01")
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count })),
  };
}

/** Makers whose name matches the typed text, most failed batches first. */
export function searchMakers(query: string, limit = 8) {
  const data = load();
  const typed = query.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (typed.length < 2) return [];

  // Also try the typed text through the same cleaning the maker names went
  // through, so "Zee Laboratories Ltd." finds "zee lab".
  const cleaned = makerKey(query);
  const needles = [...new Set([typed, cleaned === "unknown" ? typed : cleaned])];

  const scored: { maker: MakerSummary; score: number }[] = [];
  for (const maker of data.makers) {
    const name = maker.name.toLowerCase();
    let score = 0;
    for (const needle of needles) {
      if (maker.key === needle) score = Math.max(score, 3);
      else if (maker.key.startsWith(needle) || name.startsWith(needle)) score = Math.max(score, 2);
      else if (maker.key.includes(needle) || name.includes(needle)) score = Math.max(score, 1);
    }
    if (score > 0) scored.push({ maker, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || b.maker.batches - a.maker.batches)
    .slice(0, limit)
    .map(({ maker }) => ({
      key: maker.key,
      name: maker.name,
      batches: maker.batches,
      months: maker.months.length,
      lastMonth: maker.months[maker.months.length - 1],
      states: maker.states,
    }));
}

/** One maker's full record, newest failure first. Null when we have no such maker. */
export function getMaker(key: string): MakerRecord | null {
  const data = load();
  const maker = data.byKey.get(key);
  if (!maker) return null;

  const records = maker.recordIds
    .map((id) => data.byId.get(id))
    .filter((record): record is FailedBatch => Boolean(record))
    .sort((a, b) => b.month.localeCompare(a.month) || a.product.localeCompare(b.product));

  const counts = new Map<string, number>();
  for (const record of records) counts.set(record.month, (counts.get(record.month) ?? 0) + 1);
  const perMonth = [...counts.entries()].map(([month, count]) => ({ month, count })).sort((a, b) => a.month.localeCompare(b.month));

  const { recordIds: _ids, ...summary } = maker;
  return {
    ...summary,
    firstMonth: maker.months[0],
    lastMonth: maker.months[maker.months.length - 1],
    perMonth,
    reasons: countReasonKinds(records),
    records: records.map((record) => ({ ...record, kinds: reasonKinds(record.reason) })),
  };
}

/** Does this record ID exist in the saved official records? Used by the checker. */
export function isOfficialRecord(id: string) {
  return load().byId.has(id);
}

export type StockItem = { medicine?: string; batch: string; maker?: string };

let batchIndex: Map<string, FailedBatch[]> | null = null;

/**
 * Check a list of medicines (from a strip in hand or a stock file) against the
 * official failed list. At most 500 items per call.
 */
export function checkStock(items: StockItem[]) {
  const data = load();
  if (!batchIndex) batchIndex = buildBatchIndex([...data.byId.values()]) as Map<string, FailedBatch[]>;
  const makerBatches = new Map(data.makers.map((maker) => [maker.key, maker.batches]));
  return items.slice(0, 500).map((item) => {
    const result = checkItem(item, batchIndex!, makerBatches);
    return {
      medicine: item.medicine ?? "",
      batch: item.batch,
      maker: item.maker ?? "",
      status: result.status as "failed" | "maker-record" | "not-listed",
      makerBatches: result.makerBatches,
      matches: (result.matches as FailedBatch[]).slice(0, 5).map((record) => {
        const key = makerKey(record.makerRaw);
        return {
          id: record.id,
          month: record.month,
          product: record.product,
          batch: record.batch,
          makerKey: key,
          makerName: data.byKey.get(key)?.name ?? (makerName(record.makerRaw) || "Maker not stated"),
          kinds: reasonKinds(record.reason),
          reason: record.reason,
          testedBy: record.testedBy,
        };
      }),
    };
  });
}
