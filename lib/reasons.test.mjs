import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OTHER_KIND, countReasonKinds, reasonKinds } from './reasons.mjs';

// The reason texts below are real wording from the published records.

test('one failed test becomes one plain kind', () => {
  assert.deepEqual(reasonKinds('The sample does not conform to IP with respect to the test for Dissolution.'), ['Did not dissolve properly']);
  assert.deepEqual(reasonKinds('The sample does not comply as per I.P. 2022 with respect to the test for Sterility.'), ['Not sterile']);
});

test('a record can fail more than one test', () => {
  const kinds = reasonKinds('The sample does not conform to IP with respect to the tests of Uniformity of weight and Assay of Pregabalin .');
  assert.deepEqual(kinds, ['Uneven tablet weight or dose', 'Wrong amount of medicine']);
});

test('identification failures are flagged as possibly fake', () => {
  const kinds = reasonKinds('The sample does not conform to I.P. Specification with respect to Identification and Content of Azithromycin (0 CONTENT)');
  assert.ok(kinds.includes('Wrong identity (may be fake)'));
  assert.ok(kinds.includes('Wrong amount of medicine'));
});

test('water content is not counted as wrong amount of medicine', () => {
  assert.deepEqual(reasonKinds('The sample does not conform to IP in respect of Water content.'), ['Too much water']);
});

test('unknown wording still gets a label', () => {
  assert.deepEqual(reasonKinds('The sample does not conform to the claim.'), [OTHER_KIND]);
  assert.deepEqual(reasonKinds(null), [OTHER_KIND]);
});

test('countReasonKinds lists the most common kind first', () => {
  const counted = countReasonKinds([
    { reason: 'fails Dissolution' },
    { reason: 'fails Dissolution and Assay' },
    { reason: 'fails Sterility' },
  ]);
  assert.deepEqual(counted[0], { kind: 'Did not dissolve properly', count: 2 });
  assert.equal(counted.length, 3);
});
