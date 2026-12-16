// Joins the many spellings of one medicine maker into one maker.
//
// The published records write the same maker in many ways:
//   "M/s.Martin & brown bio-sciences pvt. Ltd, K.No.918/419, ..."
//   "MARTIN & BROWN BIO-SCIENCES PVT. LTD., K.NO. 918/419, ..."
//   "M/s. Martin & Brown Bio- sciences Pvt. Ltd. K.no. 918/419 ..."
// makerKey() turns all of these into "martin and brown bioscience".

const BLANK = /^(?:not applicable|not mentioned|not available|unknown|n\.?\s?\/?\s?a\.?|nil|none|-+)?$/i;

// "M/s." or "Ms." in front of a name. A bare "MS" is left alone so that
// names such as "MSN Laboratories" survive.
const HONORIFIC = /^(?:m\s*\/\s*s\.?|ms\.)\s*/i;

// Some records put the batch details first: "B. No.: X, ..., Mfd by: M/s. Name, ..."
const MADE_BY = /^.*\b(?:mfd|mfg|manufactured)\.?\s*by\s*[:.-]?\s*/i;

// Leftovers that are not a maker's name (a stray address word, or nothing).
const NOT_A_NAME = new Set(['nil', 'nm', 'ltd', 'limited', 'plot', 'na']);

// Words that mark where the name stops and the address starts.
const ADDRESS_START =
  /\s+\(?(?:plot\b|k\.?\s?no\b|kh\.?\s?no\b|khasra\b|survey\b|sy\.?\s?no\b|s\.?\s?no\b|village\b|vill\b|behind\b|near\b|opp\b|a\s+unit\s+of\b|unit\s+of\b|unit\b|at\s*:)/i;

// Company words that carry no identity.
const DROP_WORDS = new Set(['pvt', 'private', 'ltd', 'limited', 'llp', 'inc', 'india', 'p', 'i']);

// Different endings of the same word.
const SAME_WORD = new Map([
  ['pharmaceuticals', 'pharma'],
  ['pharmaceutical', 'pharma'],
  ['laboratories', 'lab'],
  ['laboratory', 'lab'],
  ['labs', 'lab'],
  ['sciences', 'science'],
  ['biosciences', 'bioscience'],
  ['lifesciences', 'lifescience'],
  ['formulations', 'formulation'],
  ['ind', 'industries'],
  ['inds', 'industries'],
]);

// Two words that are often written as one.
const JOINED = [
  [/\bbio science\b/g, 'bioscience'],
  [/\blife science\b/g, 'lifescience'],
  [/\bhealth care\b/g, 'healthcare'],
  [/\bbio tech\b/g, 'biotech'],
];

const STATES = [
  ['Himachal Pradesh', /himachal|\bh\.?\s?p\.?(?![a-z])|\bbaddi\b|\bsolan\b|paonta|nalagarh|kangra/i],
  ['Uttarakhand', /uttarakhand|uttaranchal|\bu\.?\s?k\.?(?![a-z])|roorkee|haridwar|dehradun|selaqui|rudrapur/i],
  ['Uttar Pradesh', /uttar pradesh|\bu\.?\s?p\.?(?![a-z])|\bnoida\b|ghaziabad/i],
  ['Madhya Pradesh', /madhya pradesh|\bm\.?\s?p\.?(?![a-z])|indore|pithampur/i],
  ['Telangana', /telangana|\bt\.?\s?s\.?(?![a-z])|hyderabad|secunderabad|sangareddy|medchal|rangareddy/i],
  ['Andhra Pradesh', /andhra|\ba\.p\.(?![a-z])/i],
  ['Gujarat', /gujarat|\bguj\b|ahmedabad|vadodara|ankleshwar|\bvapi\b/i],
  ['Maharashtra', /maharashtra|mumbai|\bpune\b|\bthane\b|nashik|nagpur|palghar/i],
  ['Sikkim', /sikkim/i],
  ['Punjab', /punjab|mohali|derabassi|amritsar|ludhiana/i],
  ['Haryana', /haryana|bahadurgarh|panchkula|faridabad|gurgaon|gurugram|sonipat|karnal/i],
  ['Rajasthan', /rajasthan|jaipur/i],
  ['West Bengal', /west bengal|kolkata|\bw\.?\s?b\.?(?![a-z])/i],
  ['Tamil Nadu', /tamil\s?nadu|chennai|\bt\.?\s?n\.?(?![a-z])/i],
  ['Karnataka', /karnataka|bengaluru|bangalore/i],
  ['Kerala', /kerala/i],
  ['Goa', /\bgoa\b/i],
  ['Delhi', /delhi/i],
  ['Jammu and Kashmir', /jammu|\bj\s?&\s?k\b/i],
  ['Assam', /assam|guwahati/i],
  ['Odisha', /odisha|orissa/i],
  ['Bihar', /bihar|patna/i],
  ['Jharkhand', /jharkhand/i],
  ['Chhattisgarh', /chhattisgarh|chattisgarh/i],
  ['Puducherry', /puducherry|pondicherry/i],
  ['Daman and Diu', /\bdaman\b|dadra|silvassa/i],
];

function tidy(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

/** The maker's name as written, without "M/s." and without the address. */
export function makerName(raw) {
  let text = tidy(raw)
    .replace(/\.(?=[A-Za-z])/g, '. ') // "Ltd.Behind 47" -> "Ltd. Behind 47"
    .replace(MADE_BY, '')
    .replace(HONORIFIC, '');
  if (BLANK.test(text)) return '';

  text = text.split(',')[0];

  const addressAt = text.search(ADDRESS_START);
  if (addressAt > 0) text = text.slice(0, addressAt);

  // Door and plot numbers: the name ends before the first word holding a digit.
  const words = text.split(' ');
  const numberAt = words.findIndex((word, position) => position > 0 && /\d/.test(word));
  if (numberAt > 0) text = words.slice(0, numberAt).join(' ');

  return text.replace(/[\s.,;:-]+$/, '').trim();
}

/** One stable key per maker, whatever the spelling. */
export function makerKey(raw) {
  const name = makerName(raw);
  if (!name) return 'unknown';

  let text = name
    .toLowerCase()
    .replace(/\./g, ' ')
    .replace(/\s*&\s*/g, ' and ')
    .replace(/(\w)-\s*(\w)/g, '$1$2') // "bio-sciences" and "bio- sciences" -> "biosciences"
    .replace(/[^a-z0-9 ]/g, ' ');

  const words = tidy(text)
    .split(' ')
    .filter((word) => word && !DROP_WORDS.has(word))
    .map((word) => SAME_WORD.get(word) ?? word);

  text = words.join(' ');
  for (const [pattern, joined] of JOINED) text = text.replace(pattern, joined);

  // A stray address word, a bare number or nothing at all is not a maker.
  if (!/[a-z]/.test(text) || NOT_A_NAME.has(text)) return 'unknown';

  return text;
}

/** The 6-digit PIN code of the factory, or '' when the record has none. */
export function pinCode(raw) {
  const matches = [...tidy(raw).matchAll(/(?<!\d)([1-8]\d{2})\s?(\d{3})(?!\d)/g)];
  if (!matches.length) return '';
  const last = matches[matches.length - 1]; // the PIN comes near the end; plot numbers come first
  return last[1] + last[2];
}

/** The state the factory is in, or '' when the record does not say. */
export function stateOf(raw) {
  const text = tidy(raw);
  for (const [state, pattern] of STATES) {
    if (pattern.test(text)) return state;
  }
  return '';
}

/** How many single-letter edits turn one word into the other. */
export function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = a[i - 1] === b[j - 1] ? diagonal : 1 + Math.min(diagonal, row[j], row[j - 1]);
      diagonal = above;
    }
  }
  return row[b.length];
}

/**
 * Are two maker keys the same name with a typing slip?
 *
 * Joining two different companies would wrongly blame one of them, which is
 * worse than leaving one company split in two. So this is strict:
 *   - "wingsbiotech" and "wings biotech" (only spacing differs): same.
 *   - Otherwise at most one letter may differ (two in long names), and
 *     if the first word differs, that word must be 5+ letters long and
 *     differ by one letter only. "dm pharma" and "yl pharma" stay apart.
 */
export function isTypingSlip(a, b) {
  const plainA = a.replace(/ /g, '');
  const plainB = b.replace(/ /g, '');
  if (plainA === plainB) return true;

  const allowed = Math.min(plainA.length, plainB.length) >= 14 ? 2 : 1;
  if (editDistance(plainA, plainB) > allowed) return false;

  const firstA = a.split(' ')[0];
  const firstB = b.split(' ')[0];
  if (firstA === firstB) return true;
  return Math.min(firstA.length, firstB.length) >= 5 && editDistance(firstA, firstB) <= 1;
}

/**
 * Typing slips: "Sai parentrals" and "SAI Parenterals" at the same PIN code
 * are one maker. Two keys are joined only when they share a PIN code and
 * isTypingSlip() says they are the same name.
 * Returns a Map of misspelled key -> the key it belongs to.
 */
export function findTypingSlips(records) {
  const batches = new Map();
  const keysAtPin = new Map();
  for (const record of records) {
    const key = makerKey(record.makerRaw);
    if (key === 'unknown') continue;
    batches.set(key, (batches.get(key) ?? 0) + 1);
    const pin = pinCode(record.makerRaw);
    if (!pin) continue;
    if (!keysAtPin.has(pin)) keysAtPin.set(pin, new Set());
    keysAtPin.get(pin).add(key);
  }

  const slips = new Map();
  for (const keys of keysAtPin.values()) {
    const sorted = [...keys].sort((a, b) => batches.get(b) - batches.get(a) || a.localeCompare(b));
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const main = sorted[i];
        const other = sorted[j];
        if (slips.has(other) || slips.has(main)) continue;
        if (isTypingSlip(main, other)) slips.set(other, main);
      }
    }
  }
  return slips;
}

/**
 * Group records by maker.
 * Returns a Map of key -> { key, name, batches, months, spellings, states, pins, recordIds }.
 */
export function buildMakerIndex(records) {
  const index = new Map();
  const slips = findTypingSlips(records);

  for (const record of records) {
    const ownKey = makerKey(record.makerRaw);
    const key = slips.get(ownKey) ?? ownKey;
    let maker = index.get(key);
    if (!maker) {
      maker = { key, names: new Map(), raws: new Set(), months: new Set(), states: new Set(), pins: new Set(), recordIds: [] };
      index.set(key, maker);
    }
    const name = makerName(record.makerRaw);
    if (name) maker.names.set(name, (maker.names.get(name) ?? 0) + 1);
    maker.raws.add(record.makerRaw);
    maker.months.add(record.month);
    const state = stateOf(record.makerRaw);
    if (state) maker.states.add(state);
    const pin = pinCode(record.makerRaw);
    if (pin) maker.pins.add(pin);
    maker.recordIds.push(record.id);
  }

  const result = new Map();
  for (const [key, maker] of index) {
    const mostUsedName = [...maker.names.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? 'Maker not stated';
    result.set(key, {
      key,
      name: mostUsedName,
      batches: maker.recordIds.length,
      months: [...maker.months].sort(),
      spellings: maker.raws.size,
      states: [...maker.states].sort(),
      pins: [...maker.pins].sort(),
      recordIds: maker.recordIds,
    });
  }
  return result;
}
