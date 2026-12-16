// Downloads India's published list of medicine batches that failed quality
// tests (CDSCO "Not of Standard Quality" alerts) and saves one tidy file:
// data/nsq-snapshot.json
//
// Usage:  node scripts/fetch-nsq.mjs            every published month
//         node scripts/fetch-nsq.mjs 2024       only 2024 and later
//
// The source needs no key. We wait a little between requests to be polite.

import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = 'https://cdscoonline.gov.in/CDSCO';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (DawaCheck data fetch)' };
const PAUSE_MS = 300;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Collapse runs of spaces and trim. The source pads many values. */
export function tidy(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

/** "Sep", 2026 -> "2026-09" so months sort correctly as text. */
export function monthKey(monthName, year) {
  const index = MONTHS.indexOf(monthName);
  if (index < 0) throw new Error(`Unknown month name: ${monthName}`);
  return `${year}-${String(index + 1).padStart(2, '0')}`;
}

/** The source gives no record ID, so we make a stable one. */
export function recordId(row) {
  const key = [row.makerRaw, row.batch, row.product, row.month].join('|').toLowerCase();
  return createHash('sha1').update(key).digest('hex').slice(0, 12);
}

/** Turn one raw source row into our own field names. */
export function toRecord(raw, month) {
  const row = {
    month,
    product: tidy(raw.str_product_name),
    brand: tidy(raw.str_brand_name),
    batch: tidy(raw.str_batch_no),
    madeOn: tidy(raw.dt_manufacturing_date),
    expiresOn: tidy(raw.dt_expiry_date),
    makerRaw: tidy(raw.str_manufactured_by),
    reason: tidy(raw.str_nsq_result),
    testedBy: tidy(raw.str_reported_by_lab_or_state),
    reportedBy: tidy(raw.str_reporting_source),
  };
  return { id: recordId(row), ...row };
}

async function getJson(path) {
  const response = await fetch(BASE + path, { headers: HEADERS });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
  // The source sends JSON with a text/plain label, so parse it ourselves.
  return JSON.parse(await response.text());
}

async function main() {
  const fromYear = Number(process.argv[2] ?? 0);
  const years = (await getJson('/reportingYears?tab=nsq')).map(Number).filter((y) => y >= fromYear);

  const byId = new Map();
  const perMonth = {};

  for (const year of years) {
    const months = await getJson(`/publicReportingMonths?year=${year}&tab=nsq`);
    for (const name of months) {
      const month = monthKey(name, year);
      const data = await getJson(`/filteredNsqDrugTable?month=${name}-${year}&source=All&tab=nsq`);
      const rows = data.aaData ?? [];
      for (const raw of rows) {
        const record = toRecord(raw, month);
        byId.set(record.id, record);
      }
      perMonth[month] = rows.length;
      console.log(`${month}  ${String(rows.length).padStart(4)} records`);
      await sleep(PAUSE_MS);
    }
  }

  const records = [...byId.values()].sort(
    (a, b) => a.month.localeCompare(b.month) || a.makerRaw.localeCompare(b.makerRaw) || a.batch.localeCompare(b.batch),
  );

  const snapshot = {
    source: `${BASE}/viewPublicNSQDrug`,
    fetchedAt: new Date().toISOString(),
    note: 'Each record is one medicine batch that failed a government lab test. It is not a verdict on the maker.',
    perMonth,
    total: records.length,
    records,
  };

  const outFile = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'nsq-snapshot.json');
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, JSON.stringify(snapshot, null, 1) + '\n', 'utf8');
  console.log(`\nSaved ${records.length} records from ${Object.keys(perMonth).length} months to ${outFile}`);
}

// Run only when called directly, so tests can import the helpers above.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
