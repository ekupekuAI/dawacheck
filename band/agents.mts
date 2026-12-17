// DawaCheck's three agents in a Band room.
//
//   @DawaCheck Memory   "check unicure"  -> the maker's history from memory,
//                       then asks the Checker to verify the cited records.
//                       "hold" / "keep buying" -> saves the buyer's decision.
//   @DawaCheck Checker  verifies every cited record against the official data
//                       and re-checks the newest one live on the CDSCO site.
//   @DawaCheck Fetcher  reads CDSCO's newest list live and names the makers
//                       with a long record who appear in it again.
//
// Run, with the DawaCheck app running (APP_URL, default http://localhost:3100):
//   npx tsx --env-file=.env band/agents.mts

import { readFileSync } from "node:fs";
import { Agent, GenericAdapter } from "@band-ai/sdk";
import { makerKey } from "../lib/makers.mjs";
import { reasonKinds } from "../lib/reasons.mjs";

const APP = (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");
const CDSCO = "https://cdscoonline.gov.in/CDSCO";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Handler = ConstructorParameters<typeof GenericAdapter>[0];
type Turn = Parameters<Handler>[0];
type FailedBatch = { id: string; month: string; product: string; batch: string; makerRaw: string; reason: string };
type MakerEntry = { key: string; name: string; batches: number; recordIds: string[] };

function need(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing from .env`);
  return value;
}

const agents = {
  memory: { agentId: need("BAND_MEMORY_AGENT_ID"), apiKey: need("BAND_MEMORY_API_KEY") },
  checker: { agentId: need("BAND_CHECKER_AGENT_ID"), apiKey: need("BAND_CHECKER_API_KEY") },
  fetcher: { agentId: need("BAND_FETCHER_AGENT_ID"), apiKey: need("BAND_FETCHER_API_KEY") },
};

// The official data, read once.
const snapshot = JSON.parse(readFileSync(new URL("../data/nsq-snapshot.json", import.meta.url), "utf8"));
const makerList: MakerEntry[] = JSON.parse(readFileSync(new URL("../data/makers.json", import.meta.url), "utf8")).list;
const recordsById = new Map<string, FailedBatch>(snapshot.records.map((record: FailedBatch) => [record.id, record]));
const makersByKey = new Map(makerList.map((maker) => [maker.key, maker]));

// What the room is talking about, so the Checker and a decision know which maker.
const rooms = new Map<string, { key: string; name: string; recordIds: string[]; askedBy: string }>();

/** "@DawaCheck Memory check Unicure" -> "check Unicure" */
function clean(content: string) {
  return content
    .replace(/@\[\[[^\]]+\]\]/g, " ")
    .replace(/@?DawaCheck\s+(?:Memory|Checker|Fetcher)\b/gi, " ")
    .replace(/(^|\s)@\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "2026-09" -> "Sep 2026" */
function monthShort(month: string) {
  const [year, number] = month.split("-");
  return `${MONTHS[Number(number) - 1]} ${year}`;
}

async function getJson(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) throw new Error(data.error ?? `HTTP ${response.status}`);
  return data;
}

async function safely(turn: Turn, work: () => Promise<void>) {
  try {
    await work();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    await turn.tools.sendMessage(`Sorry, that did not work: ${reason}`, [turn.message.senderId]);
  }
}

// ---------------------------------------------------------------- Memory

const memory: Handler = async (turn) =>
  safely(turn, async () => {
    const { message, tools, roomId } = turn;
    const text = clean(message.content);
    const decision = text.match(/^(hold|keep buying|keep|stop buying|stop)\b/i);

    if (decision) {
      const current = rooms.get(roomId);
      if (!current) {
        await tools.sendMessage("Ask me about a maker first, then tell me your decision.", [message.senderId]);
        return;
      }
      const kind = /keep/i.test(decision[1]) ? "keep" : /stop/i.test(decision[1]) ? "stop" : "hold";
      const verb = { hold: "Hold purchases from", keep: "Keep buying from", stop: "Stop buying from" }[kind];
      await getJson(`${APP}/api/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maker: current.key, decision: kind, source: "band" }),
      });
      await tools.sendMessage(
        `Saved to memory: "${verb} ${current.name}." Memory is updating your team's buying rules, and the next brief on this maker, here or in the DawaCheck app, will include your decision.`,
        [message.senderId],
      );
      return;
    }

    const query = text.replace(/^(?:please\s+)?(?:check|about|look\s*up|tell me about|what about)\s+/i, "").replace(/[?.!]+$/, "");
    if (query.length < 2) {
      await tools.sendMessage('Tell me a maker to look up, for example "check Unicure".', [message.senderId]);
      return;
    }

    const found = await getJson(`${APP}/api/makers?q=${encodeURIComponent(query)}`);
    const hit = found.makers?.[0];
    if (!hit) {
      await tools.sendMessage(`No maker called "${query}" has a failed batch in the official records.`, [message.senderId]);
      return;
    }

    const result = await getJson(`${APP}/api/brief?maker=${encodeURIComponent(hit.key)}`);
    const patterns = result.brief.patterns as { title: string; why: string; records: { id: string; month: string }[] }[];
    const recordIds = [...new Set(patterns.flatMap((pattern) => pattern.records.map((record) => record.id)))];
    rooms.set(roomId, { key: hit.key, name: hit.name, recordIds, askedBy: message.senderId });

    const lines = [
      `${hit.name} (${hit.states.join(", ") || "state not stated"})`,
      result.brief.summary,
      "",
      ...patterns.slice(0, 4).map((pattern) => {
        const latest = pattern.records.map((record) => record.month).sort().at(-1);
        return `- ${pattern.title}: ${pattern.records.length} records${latest ? `, latest ${monthShort(latest)}` : ""}`;
      }),
      "",
      `Memory holds ${result.memory.recalled} items on this maker.${result.memory.learnedNow ? " I learned it just now." : ""}`,
      `I cited ${recordIds.length} official records. Checker, please verify them.`,
    ];
    await tools.sendMessage(lines.join("\n"), [message.senderId, agents.checker.agentId]);
  });

// ---------------------------------------------------------------- Checker

/** Is this batch on CDSCO's live list for its month? */
async function liveCheck(record: FailedBatch) {
  const [year, number] = record.month.split("-");
  const url = `${CDSCO}/filteredNsqDrugTable?month=${MONTHS[Number(number) - 1]}-${year}&source=All&tab=nsq`;
  const data = await getJson(url, { headers: { "User-Agent": "Mozilla/5.0 (DawaCheck checker)" } });
  const tidy = (value: unknown) => String(value ?? "").replace(/\s+/g, "").toLowerCase();
  return (data.aaData ?? []).some((row: Record<string, unknown>) => tidy(row.str_batch_no) === tidy(record.batch));
}

const checker: Handler = async (turn) =>
  safely(turn, async () => {
    const { message, tools, roomId } = turn;
    const current = rooms.get(roomId);
    if (!current) {
      await tools.sendMessage("There is nothing to verify yet. Ask DawaCheck Memory about a maker first.", [message.senderId]);
      return;
    }

    const own = new Set(makersByKey.get(current.key)?.recordIds ?? []);
    const verified = current.recordIds.filter((id) => own.has(id) && recordsById.has(id));
    const newest = verified.map((id) => recordsById.get(id)!).sort((a, b) => b.month.localeCompare(a.month))[0];

    let live = "";
    if (newest) {
      try {
        live = (await liveCheck(newest))
          ? `I also re-checked the newest one live on the CDSCO site: ${newest.product}, batch ${newest.batch} (${monthShort(newest.month)}), failed because: ${reasonKinds(newest.reason).join(", ").toLowerCase()}. It is listed.`
          : `I could not find the newest one (batch ${newest.batch}, ${monthShort(newest.month)}) on the live CDSCO list right now, so I rely on the saved copy for it.`;
      } catch {
        live = "The live CDSCO site did not answer, so I checked against the saved copy of the official list only.";
      }
    }

    const dropped = current.recordIds.length - verified.length;
    const lines = [
      `Verified ${verified.length} of ${current.recordIds.length} cited records against the official CDSCO data${dropped ? `; ${dropped} could not be matched and should be ignored` : ""}.`,
      live,
      "",
      `Your call on ${current.name}: reply to DawaCheck Memory with "hold" or "keep buying".`,
    ].filter((line, index, all) => line || all[index - 1]);
    await tools.sendMessage(lines.join("\n"), [current.askedBy]);
  });

// ---------------------------------------------------------------- Fetcher

const fetcher: Handler = async (turn) =>
  safely(turn, async () => {
    const { message, tools } = turn;
    const data = await getJson(`${CDSCO}/publicNsqDrugTable`, { headers: { "User-Agent": "Mozilla/5.0 (DawaCheck fetcher)" } });
    const rows = (data.aaData ?? []) as Record<string, string>[];
    if (!rows.length) {
      await tools.sendMessage("CDSCO's latest list is empty right now. Try again later.", [message.senderId]);
      return;
    }

    const monthLabel = String(rows[0].dt_reporting_month_year ?? "the latest month").trim();
    const inMonth = new Map<string, { name: string; count: number }>();
    for (const row of rows) {
      const key = makerKey(row.str_manufactured_by);
      if (key === "unknown") continue;
      const entry = inMonth.get(key) ?? { name: String(row.str_manufactured_by).split(",")[0].trim(), count: 0 };
      entry.count += 1;
      inMonth.set(key, entry);
    }

    const repeaters = [...inMonth.entries()]
      .map(([key, entry]) => ({ ...entry, past: makersByKey.get(key)?.batches ?? 0, name: makersByKey.get(key)?.name ?? entry.name }))
      .filter((entry) => entry.past >= 5)
      .sort((a, b) => b.past - a.past)
      .slice(0, 5);

    const lines = [
      `CDSCO's newest list (${monthLabel}) has ${rows.length} failed batches from ${inMonth.size} makers.`,
      repeaters.length ? "Makers on it who already have a long record:" : "None of them has a long record yet.",
      ...repeaters.map((entry) => `- ${entry.name}: ${entry.count} this month, ${entry.past} on record`),
      "",
      "Ask DawaCheck Memory about any of them.",
    ];
    await tools.sendMessage(lines.join("\n"), [message.senderId]);
  });

// ---------------------------------------------------------------- Run

const running = [
  Agent.create({ adapter: new GenericAdapter(memory), config: agents.memory }),
  Agent.create({ adapter: new GenericAdapter(checker), config: agents.checker }),
  Agent.create({ adapter: new GenericAdapter(fetcher), config: agents.fetcher }),
];

console.log(`DawaCheck agents connecting to Band. App: ${APP}. Press Ctrl+C to stop.`);
await Promise.all(running.map((agent) => agent.run()));
