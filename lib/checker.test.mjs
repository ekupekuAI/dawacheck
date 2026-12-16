import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBrief, readRecordId } from './checker.mjs';

const own = new Map([
  ['aaaaaaaaaaaa', { id: 'aaaaaaaaaaaa' }],
  ['bbbbbbbbbbbb', { id: 'bbbbbbbbbbbb' }],
]);

test('IDs that belong to this maker are kept', () => {
  const result = checkBrief(
    { summary: 's', patterns: [{ title: 'Particles', why: 'w', record_ids: ['aaaaaaaaaaaa', 'bbbbbbbbbbbb'] }], buyer_notes: [] },
    own,
  );
  assert.deepEqual(result.patterns[0].recordIds, ['aaaaaaaaaaaa', 'bbbbbbbbbbbb']);
  assert.equal(result.checks.cited, 2);
  assert.equal(result.checks.verified, 2);
});

test('an ID that is not this maker\'s is dropped', () => {
  const result = checkBrief(
    { summary: 's', patterns: [{ title: 'Particles', why: 'w', record_ids: ['aaaaaaaaaaaa', 'made-up-id'] }], buyer_notes: [] },
    own,
  );
  assert.deepEqual(result.patterns[0].recordIds, ['aaaaaaaaaaaa']);
  assert.deepEqual(result.checks.droppedIds, ['made-up-id']);
  assert.equal(result.checks.verified, 1);
});

test('a pattern with no provable record is dropped whole', () => {
  const result = checkBrief(
    { summary: 's', patterns: [{ title: 'Invented', why: 'w', record_ids: ['zzz'] }], buyer_notes: [] },
    own,
  );
  assert.equal(result.patterns.length, 0);
  assert.deepEqual(result.checks.droppedPatterns, ['Invented']);
});

test('the same ID cited twice counts once', () => {
  const result = checkBrief(
    { summary: 's', patterns: [{ title: 'p', why: 'w', record_ids: ['aaaaaaaaaaaa', 'aaaaaaaaaaaa '] }], buyer_notes: [] },
    own,
  );
  assert.equal(result.checks.cited, 1);
});

test('a real ID wrapped in other text is still recognised', () => {
  assert.equal(readRecordId('record:AAAAAAAAAAAA'), 'aaaaaaaaaaaa');
  assert.equal(readRecordId('nsq-bbbbbbbbbbbb'), 'bbbbbbbbbbbb');
  assert.equal(readRecordId('Official record bbbbbbbbbbbb.'), 'bbbbbbbbbbbb');
  const result = checkBrief(
    { summary: 's', patterns: [{ title: 'p', why: 'w', record_ids: ['record:aaaaaaaaaaaa', 'nsq-bbbbbbbbbbbb'] }], buyer_notes: [] },
    own,
  );
  assert.equal(result.checks.verified, 2);
});

test('a wrapped ID that is not a real record is still dropped', () => {
  const result = checkBrief(
    { summary: 's', patterns: [{ title: 'p', why: 'w', record_ids: ['record:cccccccccccc', 'abc'] }], buyer_notes: [] },
    own,
  );
  assert.equal(result.checks.verified, 0);
  assert.equal(result.patterns.length, 0);
});

test('an empty answer is handled', () => {
  const result = checkBrief(undefined, own);
  assert.equal(result.patterns.length, 0);
  assert.equal(result.checks.cited, 0);
});
