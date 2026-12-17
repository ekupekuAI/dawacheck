// Shapes of what the app's API routes return.

export type MakerHit = {
  key: string;
  name: string;
  batches: number;
  months: number;
  lastMonth: string;
  states: string[];
};

export type FailedRecord = {
  id: string;
  month: string;
  product: string;
  brand: string;
  batch: string;
  madeOn: string;
  expiresOn: string;
  makerRaw: string;
  reason: string;
  testedBy: string;
  reportedBy: string;
  kinds: string[];
};

export type MakerDetail = {
  key: string;
  name: string;
  batches: number;
  months: string[];
  spellings: number;
  states: string[];
  pins: string[];
  firstMonth: string;
  lastMonth: string;
  perMonth: { month: string; count: number }[];
  reasons: { kind: string; count: number }[];
  records: FailedRecord[];
};

export type BriefRecord = {
  id: string;
  month: string;
  product: string;
  batch: string;
  kinds: string[];
  reason: string;
  testedBy: string;
};

export type BriefResult = {
  source: string;
  brief: {
    summary: string;
    buyerNotes: string[];
    teamNote: string;
    patterns: { title: string; why: string; records: BriefRecord[] }[];
  };
  checks: { cited: number; verified: number; droppedIds: string[]; droppedPatterns: string[] };
  memory: {
    recalled: number;
    byType: Record<string, number>;
    learnedNow: boolean;
    retained?: number;
    ms?: { retain: number; recall: number; reflect: number };
  };
};

export type DataFacts = {
  source: string;
  fetchedAt: string;
  lastMonth: string;
  records: number;
  makers: number;
  repeatMakers: number;
  lastMonthCount: number;
  trend: { month: string; count: number }[];
};
