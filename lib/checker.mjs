// The checker: keeps only what can be proved.
//
// Memory writes patterns and names the official record IDs behind each one.
// Before anything reaches the screen, every ID is matched against this
// maker's own records from the saved government data. An ID that does not
// match is dropped. A pattern left with no matching record is dropped whole.

/**
 * A record ID is 12 hex characters. Memory sometimes wraps it, as in
 * "record:abc123def456" or "nsq-abc123def456", so read the ID out of the
 * wrapping. It must still match a real record to be kept.
 */
export function readRecordId(cited) {
  const text = String(cited ?? '').trim();
  const found = text.match(/(?<![0-9a-f])[0-9a-f]{12}(?![0-9a-f])/i);
  return found ? found[0].toLowerCase() : text;
}

/**
 * @param {{ summary?: string, patterns?: { title: string, why: string, record_ids: string[] }[], buyer_notes?: string[], team_note?: string }} brief
 * @param {Map<string, object>} makerRecords  this maker's records, by ID
 */
export function checkBrief(brief, makerRecords) {
  let cited = 0;
  let verified = 0;
  const droppedIds = [];
  const droppedPatterns = [];
  const patterns = [];

  for (const pattern of brief?.patterns ?? []) {
    const ids = [...new Set((pattern.record_ids ?? []).map(readRecordId))];
    cited += ids.length;
    const kept = [];
    for (const id of ids) {
      if (makerRecords.has(id)) kept.push(id);
      else droppedIds.push(id);
    }
    verified += kept.length;
    if (kept.length) {
      patterns.push({ title: pattern.title, why: pattern.why, recordIds: kept });
    } else {
      droppedPatterns.push(pattern.title);
    }
  }

  return {
    summary: brief?.summary ?? '',
    patterns,
    buyerNotes: brief?.buyer_notes ?? [],
    teamNote: typeof brief?.team_note === 'string' ? brief.team_note.trim() : '',
    checks: { cited, verified, droppedIds, droppedPatterns },
  };
}
