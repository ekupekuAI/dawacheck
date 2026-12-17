// "Is the medicine in my hand on the failed list?"
//
// Batch numbers are printed differently on strips and in the official list
// ("24RS-14", "24 RS 14", "24rs14"), so both sides are normalised before they
// are compared. A batch number is not unique across makers, so every match is
// shown with its maker and medicine for the person to confirm.

import { makerKey } from './makers.mjs';

/** "24rs-14 " -> "24RS14" */
export function normaliseBatch(value) {
  return String(value ?? '')
    .toUpperCase()
    .replace(/^(?:B\.?\s*NO\.?|BATCH(?:\s*NO\.?)?)\s*[:.-]?\s*/, '')
    .replace(/[^A-Z0-9]/g, '');
}

/** The words of a medicine name worth comparing: "Paracetamol Tablets IP 500 mg" -> ["paracetamol"] */
export function medicineWords(value) {
  const common = new Set(['tablet', 'tablets', 'tab', 'capsule', 'capsules', 'cap', 'injection', 'inj', 'syrup', 'suspension', 'ip', 'bp', 'usp', 'mg', 'ml', 'gm', 'g', 'for', 'and', 'with', 'oral', 'solution', 'drops', 'cream', 'gel']);
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z ]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !common.has(word));
}

/** Index the official records by normalised batch number. */
export function buildBatchIndex(records) {
  const index = new Map();
  for (const record of records) {
    const batch = normaliseBatch(record.batch);
    if (batch.length < 3) continue; // "NA", "-" and the like
    if (!index.has(batch)) index.set(batch, []);
    index.get(batch).push(record);
  }
  return index;
}

/**
 * Check one item from a stock list.
 * Returns { status: 'failed' | 'maker-record' | 'not-listed', matches, makerBatches }.
 *   failed        the batch number is on the failed list (matches lists them;
 *                 if a medicine or maker was given, only matching ones count)
 *   maker-record  the batch is not listed, but the maker has 5+ failed batches
 *   not-listed    neither
 */
export function checkItem({ batch, medicine = '', maker = '' }, batchIndex, makerBatches) {
  const wanted = normaliseBatch(batch);
  let matches = wanted.length >= 3 ? batchIndex.get(wanted) ?? [] : [];

  const words = medicineWords(medicine);
  if (words.length && matches.length) {
    const close = matches.filter((record) => medicineWords(record.product).some((word) => words.includes(word)));
    if (close.length) matches = close;
  }
  const givenMaker = maker ? makerKey(maker) : '';
  if (givenMaker && givenMaker !== 'unknown' && matches.length) {
    const same = matches.filter((record) => makerKey(record.makerRaw) === givenMaker);
    if (same.length) matches = same;
  }

  const count = givenMaker && givenMaker !== 'unknown' ? makerBatches.get(givenMaker) ?? 0 : 0;
  if (matches.length) return { status: 'failed', matches, makerBatches: count };
  if (count >= 5) return { status: 'maker-record', matches: [], makerBatches: count };
  return { status: 'not-listed', matches: [], makerBatches: count };
}
