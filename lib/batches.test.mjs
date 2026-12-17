import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBatchIndex, checkItem, medicineWords, normaliseBatch } from './batches.mjs';

const records = [
  { id: 'a', batch: '24RS14', product: 'Iron Sucrose Injection USP 100mg/5ml', makerRaw: 'SAI Parenterals Limited, Hyderabad-500055', month: '2025-11' },
  { id: 'b', batch: 'B-12', product: 'Paracetamol Tablets IP 500 mg', makerRaw: 'Alpha Remedies, Baddi', month: '2025-01' },
  { id: 'c', batch: 'B12', product: 'Cefixime Tablets IP', makerRaw: 'Beta Labs, Solan', month: '2025-02' },
  { id: 'd', batch: 'NA', product: 'Something', makerRaw: 'Gamma', month: '2025-03' },
];
const index = buildBatchIndex(records);
const makerBatches = new Map([['sai parenterals', 27], ['alpha remedies', 2]]);

test('batch numbers match however they are printed', () => {
  assert.equal(normaliseBatch('24rs-14 '), '24RS14');
  assert.equal(normaliseBatch('24 RS 14'), '24RS14');
  assert.equal(normaliseBatch('B.No.: 24RS14'), '24RS14');
  assert.equal(normaliseBatch('Batch No. 24RS14'), '24RS14');
});

test('medicine words leave out dose forms and units', () => {
  assert.deepEqual(medicineWords('Paracetamol Tablets IP 500 mg'), ['paracetamol']);
  assert.deepEqual(medicineWords('Iron Sucrose Injection USP 100mg/5ml'), ['iron', 'sucrose']);
});

test('a listed batch is reported as failed', () => {
  const result = checkItem({ batch: '24rs 14' }, index, makerBatches);
  assert.equal(result.status, 'failed');
  assert.deepEqual(result.matches.map((match) => match.id), ['a']);
});

test('a batch number shared by two makers shows both, unless the medicine tells them apart', () => {
  assert.equal(checkItem({ batch: 'B12' }, index, makerBatches).matches.length, 2);
  const narrowed = checkItem({ batch: 'B12', medicine: 'Paracetamol 500' }, index, makerBatches);
  assert.deepEqual(narrowed.matches.map((match) => match.id), ['b']);
});

test('an unlisted batch from a maker with a long record is flagged', () => {
  const result = checkItem({ batch: 'XYZ999', maker: 'M/s. SAI Parenterals Ltd.' }, index, makerBatches);
  assert.equal(result.status, 'maker-record');
  assert.equal(result.makerBatches, 27);
});

test('an unlisted batch is reported as not listed, never as safe', () => {
  assert.equal(checkItem({ batch: 'XYZ999' }, index, makerBatches).status, 'not-listed');
  assert.equal(checkItem({ batch: 'NA' }, index, makerBatches).status, 'not-listed');
});
