// Saves chosen makers' failed batches into Hindsight.
//
// Usage:  node --env-file=.env scripts/load-memory.mjs "sai parenterals" "zee lab"
//         node --env-file=.env scripts/load-memory.mjs --demo
//
// Each maker is named by its key from data/makers.json.

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { retainBatches } from '../lib/hindsight.mjs';

// The makers used in the demo: the four with the longest records, and one
// from Telangana for a Hyderabad audience.
export const DEMO_MAKERS = ['unicure', 'jackson lab', 'martin and brown bioscience', 'zee lab', 'sai parenterals'];

const dataDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'data');
const snapshot = JSON.parse(await readFile(resolve(dataDir, 'nsq-snapshot.json'), 'utf8'));
const makers = JSON.parse(await readFile(resolve(dataDir, 'makers.json'), 'utf8')).list;

const byId = new Map(snapshot.records.map((record) => [record.id, record]));
const byKey = new Map(makers.map((maker) => [maker.key, maker]));

const args = process.argv.slice(2);
const keys = args.includes('--demo') ? DEMO_MAKERS : args;
if (!keys.length) {
  console.error('Name at least one maker key, or use --demo.');
  process.exit(1);
}

let total = 0;
for (const key of keys) {
  const maker = byKey.get(key);
  if (!maker) {
    console.error(`No maker with key "${key}" in data/makers.json. Skipping.`);
    continue;
  }
  const records = maker.recordIds.map((id) => byId.get(id)).filter(Boolean);
  const saved = await retainBatches(records);
  total += saved;
  console.log(`${maker.name}: sent ${saved} failed batches to memory`);
}
console.log(`\nDone. ${total} records sent. Hindsight processes them in the background; give it a minute.`);
