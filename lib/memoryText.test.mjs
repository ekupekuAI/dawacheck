import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batchMemory, makerTag, monthInWords, recordTag } from './memoryText.mjs';

const record = {
  id: 'abc123def456',
  month: '2026-10',
  product: 'Oxytocin Injection IP',
  brand: 'NA',
  batch: 'TP2OX-20',
  makerRaw: 'Bio Medica Laboratories Ltd. (Unit 2),11-B & 11C Sector-E, Sanwer Road, Industrial Area, Indore-452015',
  reason: 'The sample does not comply as per I.P. 2022 with respect to the test for Sterility.',
  testedBy: 'RDTL, Guwahati',
};

test('monthInWords reads like a person would say it', () => {
  assert.equal(monthInWords('2026-09'), 'September 2026');
  assert.equal(monthInWords('2019-01'), 'January 2019');
  assert.throws(() => monthInWords('2026-13'));
});

test('tags hold no spaces', () => {
  assert.equal(makerTag('martin and brown bioscience'), 'maker:martin-and-brown-bioscience');
  assert.equal(recordTag('abc123def456'), 'record:abc123def456');
});

test('a failed batch becomes a readable memory that can be traced back', () => {
  const memory = batchMemory(record);
  assert.equal(memory.document_id, 'nsq-abc123def456');
  assert.deepEqual(memory.tags, ['nsq', 'maker:bio-medica-lab', 'month:2026-10', 'record:abc123def456']);
  assert.match(memory.content, /^Official record abc123def456\./);
  assert.match(memory.content, /In October 2026, a batch of Oxytocin Injection IP made by Bio Medica Laboratories Ltd in Madhya Pradesh failed/);
  assert.match(memory.content, /Batch number: TP2OX-20\./);
  assert.match(memory.content, /in plain words: Not sterile\./);
  assert.match(memory.content, /with respect to the test for Sterility\."/);
  assert.match(memory.content, /not a verdict on the maker/);
  assert.equal(memory.metadata.maker, 'bio medica lab');
});

test('the brand is named only when the record gives one', () => {
  assert.doesNotMatch(batchMemory(record).content, /brand:/);
  assert.match(batchMemory({ ...record, brand: 'Azithral 500 Tablets' }).content, /\(brand: Azithral 500 Tablets\)/);
});
