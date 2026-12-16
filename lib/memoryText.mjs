// Turns one official record into what we store in long-term memory:
// a plain sentence a person could read, plus tags so it can be found again
// exactly, and the record ID so every later claim can be checked.

import { makerKey, makerName, stateOf } from './makers.mjs';
import { reasonKinds } from './reasons.mjs';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-09" -> "September 2026" */
export function monthInWords(month) {
  const [year, number] = String(month).split('-');
  const name = MONTH_NAMES[Number(number) - 1];
  if (!name || !year) throw new Error(`Not a month: ${month}`);
  return `${name} ${year}`;
}

/** The tag that marks every memory about one maker. Tags cannot hold spaces. */
export function makerTag(key) {
  return `maker:${String(key).trim().replace(/\s+/g, '-')}`;
}

/** The tag that points back to one official record. */
export function recordTag(id) {
  return `record:${id}`;
}

/** One failed batch, ready to be saved into memory. */
export function batchMemory(record) {
  const key = makerKey(record.makerRaw);
  const name = makerName(record.makerRaw) || 'a maker the record does not name';
  const state = stateOf(record.makerRaw);
  const kinds = reasonKinds(record.reason);
  const brand = record.brand && !/^n\.?\/?a\.?$/i.test(record.brand) ? ` (brand: ${record.brand})` : '';

  const content = [
    `Official record ${record.id}.`,
    `In ${monthInWords(record.month)}, a batch of ${record.product}${brand} made by ${name}${state ? ` in ${state}` : ''} failed a government quality test.`,
    `Batch number: ${record.batch || 'not stated'}.`,
    `What went wrong, in plain words: ${kinds.join('; ')}.`,
    `The regulator's own wording: "${record.reason}"`,
    record.testedBy ? `Tested by: ${record.testedBy}.` : '',
    'Source: the CDSCO list of medicines declared Not of Standard Quality. This is one batch, not a verdict on the maker.',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    content,
    document_id: `nsq-${record.id}`,
    tags: ['nsq', makerTag(key), `month:${record.month}`, recordTag(record.id)],
    metadata: { record: record.id, maker: key, month: record.month, batch: record.batch },
  };
}
