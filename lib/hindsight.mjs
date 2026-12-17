// Talks to Hindsight, the long-term memory.
//
// Three things happen here:
//   retain  - save failed batches (and buyer notes) into memory
//   recall  - pull back what memory holds about one maker
//   reflect - ask memory to describe the maker's pattern, citing record IDs
//
// Keys come from the environment: HINDSIGHT_API_URL, HINDSIGHT_API_KEY,
// HINDSIGHT_BANK_ID. Never hard-code them.

import { batchMemory, makerTag } from './memoryText.mjs';

const RETAIN_CHUNK = 25;

function settings() {
  const base = (process.env.HINDSIGHT_API_URL ?? '').replace(/\/$/, '');
  const key = process.env.HINDSIGHT_API_KEY ?? '';
  const bank = process.env.HINDSIGHT_BANK_ID ?? 'dawacheck-nsq';
  if (!base || !key) throw new Error('HINDSIGHT_API_URL and HINDSIGHT_API_KEY must be set.');
  return { base, key, bank };
}

async function request(method, path, body) {
  const { base, key, bank } = settings();
  const response = await fetch(`${base}/v1/default/banks/${bank}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Hindsight ${response.status} on ${method} ${path || '/'}: ${text.slice(0, 300)}`);
  }
  return text ? JSON.parse(text) : {};
}

/** What this bank is for. Set once by scripts/init-bank.mjs. */
export const BANK_SETUP = {
  name: 'DawaCheck: medicine maker records',
  mission:
    "This bank remembers India's official records of medicine batches that failed government quality tests " +
    "(the CDSCO 'Not of Standard Quality' lists), grouped by maker, and what one buyer tells us about the makers " +
    'they buy from. It helps a hospital or pharmacy purchase manager see a maker\'s quality history before buying.',
  retain_mission:
    'Keep each failed batch as its own fact: the maker, the medicine, the batch number, the month, what went wrong ' +
    'in plain words, and the official record ID. Copy the record ID exactly. Keep what a buyer reports about a maker ' +
    'as a separate fact with its date.',
  observations_mission:
    "Form observations about each maker's pattern over time: which kind of failure repeats, over how many months, " +
    'whether the failures are recent or old, and which medicines are involved. Name the record IDs behind each ' +
    'observation. Describe the record; never judge a company as a whole.',
  reflect_mission:
    "Answer only from the stored official records and the buyer's own notes. Describe what the records show and cite " +
    'record IDs. Never call a company bad or unsafe, never give medical advice, and say plainly when the records are ' +
    'few or old.',
  enable_observations: true,
};

/** Create the bank, or update its settings if it already exists. */
export async function setUpBank() {
  return request('PUT', '', BANK_SETUP);
}

/**
 * Save failed batches into memory, a few at a time.
 * With wait=false Hindsight processes them in the background.
 * With wait=true each call returns only once the facts are stored, so a
 * question asked straight after can cite them; the chunks run side by side.
 */
export async function retainBatches(records, { wait = false } = {}) {
  const chunks = [];
  for (let start = 0; start < records.length; start += RETAIN_CHUNK) {
    chunks.push(records.slice(start, start + RETAIN_CHUNK));
  }
  const send = (chunk) => request('POST', '/memories', { items: chunk.map(batchMemory), async: !wait });
  if (wait) {
    await Promise.all(chunks.map(send));
  } else {
    for (const chunk of chunks) await send(chunk);
  }
  return records.length;
}

/** Save something the buyer said about a maker, such as "we buy their paracetamol". */
export async function retainBuyerNote({ makerKey, note, buyer = 'buyer', at = new Date() }) {
  const stamp = at.toISOString();
  return request('POST', '/memories', {
    async: false,
    items: [
      {
        content: `On ${stamp.slice(0, 10)}, the buyer said about this maker: "${note}"`,
        timestamp: stamp,
        document_id: `note-${makerKey.replace(/\s+/g, '-')}-${stamp}`,
        tags: ['note', makerTag(makerKey), `buyer:${buyer}`],
        metadata: { maker: makerKey, buyer },
      },
    ],
  });
}

export const DECISIONS = {
  hold: 'Hold purchases from',
  keep: 'Keep buying from',
  stop: 'Stop buying from',
};

/**
 * Save a buying decision. It carries the maker's record at the time, so
 * memory can learn which kinds of record make this team hold or keep buying.
 */
export async function retainDecision({ makerKey, makerName, kind, record, source = 'website', at = new Date() }) {
  const verb = DECISIONS[kind];
  if (!verb) throw new Error(`Unknown decision: ${kind}`);
  const stamp = at.toISOString();
  return request('POST', '/memories', {
    async: false,
    items: [
      {
        content:
          `On ${stamp.slice(0, 10)}, the buying team decided: ${verb} ${makerName}. ` +
          `At that time the official record for ${makerName} showed ${record}. Decided in the ${source}.`,
        timestamp: stamp,
        document_id: `decision-${makerKey.replace(/\s+/g, '-')}-${stamp}`,
        tags: ['note', 'decision', `decision:${kind}`, makerTag(makerKey)],
        metadata: { maker: makerKey, decision: kind, source },
      },
    ],
  });
}

/** The standing summary of how this team decides: a Hindsight mental model. */
export const TEAM_MODEL = {
  id: 'team-buying-rules',
  name: 'Team buying rules',
  source_query:
    "From this buying team's past decisions to hold, keep buying or stop buying from medicine makers, and the official " +
    'record each maker had when the decision was made, write the rules this team follows, in plain words. Give 2 to 5 ' +
    'short rules. Each rule names at least one past decision, with the maker and the date, as its example. If only one ' +
    'decision exists, say what was decided and that more decisions are needed to see a pattern. Do not judge any company.',
  tags: ['decision'],
  max_tokens: 600,
  trigger: { refresh_after_consolidation: true, tags_match: 'any_strict' },
};

async function requestOrNull(method, path, body) {
  try {
    return await request(method, path, body);
  } catch (error) {
    if (/Hindsight 404/.test(String(error))) return null;
    throw error;
  }
}

/** Create the team model if it does not exist yet. */
export async function ensureTeamModel() {
  const existing = await requestOrNull('GET', `/mental-models/${TEAM_MODEL.id}`);
  if (existing) return existing;
  return request('POST', '/mental-models', TEAM_MODEL);
}

/** Ask Hindsight to rewrite the team model from the latest decisions. */
export async function refreshTeamModel() {
  await ensureTeamModel();
  return request('POST', `/mental-models/${TEAM_MODEL.id}/refresh`, {});
}

/** What memory currently says about how this team decides. */
export async function getTeamModel() {
  const model = await requestOrNull('GET', `/mental-models/${TEAM_MODEL.id}?detail=full`);
  if (!model) return null;
  const content = typeof model.content === 'string' ? model.content.trim() : '';
  return {
    content: /^generating/i.test(content) ? '' : content,
    refreshedAt: model.last_refreshed_at ?? null,
    stale: Boolean(model.is_stale),
  };
}

/** Everything memory holds about one maker, as Hindsight returns it. */
export async function recallMaker(makerKey, query, { budget = 'mid', maxTokens = 4000 } = {}) {
  const data = await request('POST', '/memories/recall', {
    query: query ?? `quality test failures of ${makerKey}`,
    tags: [makerTag(makerKey)],
    tags_match: 'any_strict',
    budget,
    max_tokens: maxTokens,
  });
  return data.results ?? [];
}

/** What we ask memory for: patterns, each backed by record IDs we can check. */
export const BRIEF_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    patterns: {
      type: 'array',
      maxItems: 5,
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          why: { type: 'string' },
          record_ids: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'why', 'record_ids'],
      },
    },
    buyer_notes: { type: 'array', items: { type: 'string' } },
    team_note: { type: 'string' },
  },
  required: ['summary', 'patterns', 'buyer_notes'],
};

/**
 * Ask memory to describe one maker's quality pattern.
 * `facts` are numbers we computed from the official data ourselves; memory is
 * asked for patterns and must cite record IDs, which the checker verifies.
 */
export async function reflectMaker(makerKey, facts) {
  const query =
    `A hospital pharmacy buyer is deciding whether to buy from the maker "${facts.name}". ` +
    'Describe the patterns in this maker\'s failed quality tests: which problems repeat, over which months, ' +
    'and for which medicines. Cite the record ID of every failure you mention, copied exactly. ' +
    'Include anything the buyer has said about this maker. ' +
    'In team_note, if this buying team has decided to hold, keep buying or stop buying from another maker whose record ' +
    'looked similar, name that maker, the decision and its date in one sentence; otherwise leave team_note empty. ' +
    'Start the summary with the number of failed batches and the months they span. ' +
    'Describe the records only: do not judge the company, and do not use words such as consistent, poor, ' +
    'unsafe, negligent or reliable about it.';
  const context =
    `Counted directly from the official data: ${facts.batches} failed batches across ${facts.months} months, ` +
    `from ${facts.firstMonth} to ${facts.lastMonth}. Most common problems: ` +
    facts.reasons.map((reason) => `${reason.kind} (${reason.count})`).join(', ') +
    '.';
  return request('POST', '/reflect', {
    query,
    context,
    budget: 'mid',
    tags: [makerTag(makerKey), 'decision'],
    tags_match: 'any_strict',
    response_schema: BRIEF_SCHEMA,
  });
}
