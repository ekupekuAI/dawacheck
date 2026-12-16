// Reads data/nsq-snapshot.json, joins the spellings of each maker, and saves
// one entry per maker to data/makers.json.
//
// Usage:  node scripts/build-makers.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMakerIndex } from '../lib/makers.mjs';

const dataDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'data');

const snapshot = JSON.parse(await readFile(resolve(dataDir, 'nsq-snapshot.json'), 'utf8'));
const index = buildMakerIndex(snapshot.records);

const makers = [...index.values()]
  .filter((maker) => maker.key !== 'unknown')
  .sort((a, b) => b.batches - a.batches || a.key.localeCompare(b.key));

const unknown = index.get('unknown');
const rawSpellings = new Set(snapshot.records.map((record) => record.makerRaw)).size;

const output = {
  source: snapshot.source,
  builtFrom: snapshot.fetchedAt,
  note: 'One entry per maker after joining name spellings. A failed batch is not a verdict on the maker.',
  records: snapshot.total,
  rawSpellings,
  makers: makers.length,
  recordsWithNoMaker: unknown?.batches ?? 0,
  list: makers,
};

await writeFile(resolve(dataDir, 'makers.json'), JSON.stringify(output, null, 1) + '\n', 'utf8');

const atLeast = (n) => makers.filter((maker) => maker.batches >= n).length;
console.log(`${snapshot.total} records, ${rawSpellings} different spellings -> ${makers.length} makers`);
console.log(`makers with 3+ failed batches: ${atLeast(3)}   5+: ${atLeast(5)}   10+: ${atLeast(10)}`);
console.log(`records with no maker stated: ${output.recordsWithNoMaker}`);
console.log('\nMost failed batches:');
for (const maker of makers.slice(0, 12)) {
  console.log(
    `${String(maker.batches).padStart(4)} batches | ${String(maker.months.length).padStart(2)} months | ${String(maker.spellings).padStart(2)} spellings | ${maker.name} (${maker.states.join(', ') || 'state not stated'})`,
  );
}
