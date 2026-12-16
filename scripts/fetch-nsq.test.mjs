import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthKey, recordId, tidy, toRecord } from './fetch-nsq.mjs';

test('tidy collapses padding and trims', () => {
  assert.equal(tidy('  Orchid Bio-Tech Ltd.  ,65,   Roorkee '), 'Orchid Bio-Tech Ltd. ,65, Roorkee');
  assert.equal(tidy(null), '');
});

test('monthKey makes months sort as text', () => {
  assert.equal(monthKey('Sep', 2026), '2026-09');
  assert.equal(monthKey('Jan', 2024), '2024-01');
  assert.ok(monthKey('Dec', 2025) < monthKey('Jan', 2026));
  assert.throws(() => monthKey('Sept', 2026));
});

test('recordId is stable and ignores letter case', () => {
  const row = { makerRaw: 'ABC Pharma, Baddi', batch: 'B-12', product: 'Paracetamol Tablets IP', month: '2026-09' };
  assert.equal(recordId(row), recordId({ ...row, makerRaw: 'abc pharma, baddi' }));
  assert.notEqual(recordId(row), recordId({ ...row, batch: 'B-13' }));
  assert.match(recordId(row), /^[0-9a-f]{12}$/);
});

test('toRecord maps the source field names to ours', () => {
  const raw = {
    str_product_name: 'Oxytocin Injection IP',
    str_brand_name: 'NA',
    str_batch_no: 'TP2OX-20',
    dt_manufacturing_date: 'Dec-2025',
    dt_expiry_date: 'Nov-2027',
    str_manufactured_by: 'Bio Medica Laboratories Ltd. (Unit 2),11-B  Sanwer Road, Indore-452015',
    str_nsq_result: 'The sample does not comply  with respect to the test for Sterility.',
    str_reporting_source: 'CDSCO Labs',
    str_reported_by_lab_or_state: 'RDTL, Guwahati',
  };
  const record = toRecord(raw, '2026-10');
  assert.equal(record.month, '2026-10');
  assert.equal(record.batch, 'TP2OX-20');
  assert.equal(record.makerRaw, 'Bio Medica Laboratories Ltd. (Unit 2),11-B Sanwer Road, Indore-452015');
  assert.equal(record.reason, 'The sample does not comply with respect to the test for Sterility.');
  assert.equal(record.testedBy, 'RDTL, Guwahati');
  assert.equal(record.id, recordId(record));
});
