# DawaCheck

**Before you buy medicine, see the maker's record.**

Live: <https://dawacheck-sigma.vercel.app>

Every month India's medicine regulator (CDSCO) tests medicines taken from shops and hospitals and publishes the batches that failed, with the maker's name and the reason. It is a long table, so nobody notices when the same maker fails again and again.

DawaCheck is an AI agent that reads those records, remembers them, and tells a buyer the maker's history in a few lines. Every line links to the official record. It also remembers which makers that buyer uses, and warns them when a new failure is published.

## Who it is for

The purchase manager of a hospital pharmacy, a pharmacy chain or a medicine distributor. One question: "Should I buy from this maker?"

## Where the data comes from

The public "Not of Standard Quality" list published by CDSCO:
<https://cdscoonline.gov.in/CDSCO/viewPublicNSQDrug>

Each record has the medicine, the batch number, the maker and factory address, the written reason the batch failed, the lab that tested it, and the month it was reported.

`npm run fetch-data` downloads every published month and saves it as `data/nsq-snapshot.json`. The app reads live data when it can and falls back to this saved copy when the source is slow or down.

## How it works

1. **Fetch.** A buyer types a maker or a medicine. The agent reads the official records.
2. **Remember.** The records are saved into long-term memory ([Hindsight](https://hindsight.vectorize.io/)), together with what the buyer tells it.
3. **Brief.** The agent writes a short summary: how many batches failed, when, and for what reason. A checker removes any line it cannot match to a stored official record.
4. **Follow up.** When a new month is published, the agent compares it with the makers this buyer uses and raises an alert.

Three agents share the work in one room ([Band](https://www.band.ai)): one fetches records, one recalls the history, one checks every citation. A person approves the final call.

## Agents in a Band room

Three agents work in a [Band](https://www.band.ai) room with the buyer:

- **DawaCheck Memory**: "check SAI Parenterals" gets the maker's history from memory, then asks the Checker to verify it. Reply "hold" or "keep buying" and the decision is saved to memory.
- **DawaCheck Checker**: matches every cited record against the official data and re-checks the newest one live on the CDSCO site.
- **DawaCheck Fetcher**: reads CDSCO's newest list live and names the makers on it who already have a long record.

Run them with the app running: `npm run agents`. Each agent needs its ID and key in `.env` (see `.env.example`).

## Why it needs memory

- The same maker is written several different ways in the source. Memory joins them.
- One month says little. The pattern only shows across many months.
- It remembers what this buyer purchased and reported, so the warnings are about them.

## What it does not do

A failed batch is one batch that failed one test. It is not a verdict on a company. DawaCheck shows the regulator's own published records and adds no judgement of its own. The buyer decides.

The source records that a batch failed and why. It does not publish recalls or penalties, so DawaCheck does not claim to know what happened afterwards.

## Setup

```bash
npm install
cp .env.example .env    # then fill in your own keys
npm run fetch-data      # optional: refresh the saved copy of the records
```

Never commit `.env`.

## Project layout

| Path | What it holds |
| --- | --- |
| `data/nsq-snapshot.json` | Saved copy of the official records |
| `scripts/fetch-nsq.mjs` | Downloads the records from the source |
| `lib/makers.mjs` | Joins the many spellings of one maker into one maker |
| `scripts/build-makers.mjs` | Builds `data/makers.json`, one entry per maker |
| `data/makers.json` | Every maker with its failed batches, months and spellings |
| `lib/hindsight.mjs` | Saves records into memory, recalls them, and asks memory for patterns |
| `lib/checker.mjs` | Keeps only cited records that match the official data |
| `app/api/brief` | The maker brief: official counts plus checked patterns from memory |
| `app/api/notes` | Saves what the buyer says about a maker |
| `scripts/init-bank.mjs`, `scripts/load-memory.mjs` | Set up the memory bank and load makers into it |
| `band/agents.mts` | The three Band agents: Memory, Checker and Fetcher |
| `.env.example` | The keys the project needs, without values |
