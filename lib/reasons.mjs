// Turns the regulator's wording for why a batch failed into plain words.
//
// "The sample does not conform to IP with respect to the test for Dissolution."
//   -> ["Did not dissolve properly"]
//
// One record can fail more than one test, so the answer is a list.

/** @type {Array<[string, RegExp]>} */
const KINDS = [
  ['Did not dissolve properly', /dissolution/i],
  ['Did not break up properly', /disintegration/i],
  ['Uneven tablet weight or dose', /uniformity of (?:weight|content|dosage)|weight variation|average weight/i],
  ['Wrong amount of medicine', /\bassay\b|\bcontent of\b(?! water)|\bpotency\b/i],
  ['Not sterile', /sterilit/i],
  ['Particles in the liquid', /particulate|visible particle|foreign matter/i],
  ['Wrong identity (may be fake)', /\bidentif|\bidentity\b|spurious/i],
  ['Looked wrong', /\bdescription\b|\bappearance\b|discolou?r/i],
  ['Impurities', /related substance|impurit|degradation/i],
  ['Wrong acidity (pH)', /\bpH\b/],
  ['Too much water', /water content|\bmoisture\b|loss on drying/i],
  ['Wrong volume or leaking', /extractable volume|fill volume|net content|leak/i],
  ['Label problem', /misbrand|label/i],
];

export const OTHER_KIND = 'Failed another test';

/**
 * The plain-word kinds of failure named in one reason text.
 * @param {unknown} reason
 * @returns {string[]}
 */
export function reasonKinds(reason) {
  const text = String(reason ?? '');
  const kinds = KINDS.filter(([, pattern]) => pattern.test(text)).map(([kind]) => kind);
  return kinds.length ? kinds : [OTHER_KIND];
}

/** Count kinds across many records, most common first: [{ kind, count }]. */
export function countReasonKinds(records) {
  const counts = new Map();
  for (const record of records) {
    for (const kind of reasonKinds(record.reason)) {
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([kind, count]) => ({ kind, count }))
    .sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind));
}
