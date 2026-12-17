# DawaCheck

**Before you buy medicine, see the maker's record.**

Live: <https://dawacheck-sigma.vercel.app>

Every month India's medicine regulator (CDSCO) tests medicines taken from shops and hospitals and publishes the batches that failed, with the maker's name and the reason. It is a long table, so nobody notices when the same maker fails again and again.

DawaCheck is an AI agent that reads those records, remembers them, and tells a buyer the maker's history in a few lines. Every line links to the official record. It also remembers what the buying team decided about each maker, learns the team's own buying rules from those decisions, and reminds the team of a similar past decision when a new maker comes up.

It does three things:

- **Check a maker** before you buy: the maker's full record, a short brief from memory, and the team's past decisions.
- **Check a medicine** (`/check`): type the batch number printed on a strip, or upload a whole stock list as a CSV, and see which batches are on the government's failed list.
- **Decide as a team**: Hold, Keep buying or Stop buying, from the website or from the Band room. Memory turns these decisions into "How your team decides".

## Write-ups and video

| | Link |
| --- | --- |
| Demo video | <https://youtu.be/BlbfvqoD2Wo> |
| Article (Gingam Ekansh): memory with checked citations | <https://medium.com/@gekansh2007/a-plain-llm-said-zero-alerts-hindsight-found-27-c1bd449fded7> |
| Article (Vaatsav Krishna Polisetty): team decisions and Band | <https://medium.com/@plkvk2007/hindsight-learned-our-buying-rules-from-three-clicks-12c72174014a> |
| LinkedIn (Gingam Ekansh) | <https://www.linkedin.com/feed/update/urn:li:activity:7539216469948174336/> |
| LinkedIn (Vaatsav Krishna Polisetty) | <https://www.linkedin.com/feed/update/urn:li:share:7539224685868343296/> |
| Reddit (Gingam Ekansh) | <https://www.reddit.com/r/AIMemory/s/4QHt2GyAwZ> |
| Reddit (Vaatsav Krishna Polisetty) | <https://www.reddit.com/r/aiagents/s/CqLFXXWbyx> |

## Who it is for

The purchase manager of a hospital pharmacy, a pharmacy chain or a medicine distributor. One question: "Should I buy from this maker?"

## Where the data comes from

The public "Not of Standard Quality" list published by CDSCO:
<https://cdscoonline.gov.in/CDSCO/viewPublicNSQDrug>

Each record has the medicine, the batch number, the maker and factory address, the written reason the batch failed, the lab that tested it, and the month it was reported.

`npm run fetch-data` downloads every published month and saves it as `data/nsq-snapshot.json` (7,256 records from January 2019 to October 2026 at the last fetch). The app reads this saved copy, so it keeps working when the source is slow or down. The Checker and Fetcher agents also read the source live.

## How it works

1. **Find.** A buyer types a maker's name. The 6,052 different spellings in the source are joined into 2,073 makers, so "M/s.Martin & brown bio-sciences pvt. Ltd" and "MARTIN & BROWN BIO-SCIENCES PVT. LTD." are one maker.
2. **Remember.** The maker's official records are saved into long-term memory ([Hindsight](https://hindsight.vectorize.io/)), together with what the buyer tells it.
3. **Brief.** Memory describes the maker's pattern: which problems repeat, for which medicines, over which months. A checker removes any line it cannot match to an official record.
4. **Follow up.** Makers the buyer marks "We buy from them" are watched, and flagged when a failure appears in the newest month. In Band, the Fetcher agent reads the newest list live.

Three agents share the work in one room ([Band](https://www.band.ai)): one fetches records, one recalls the history, one checks every citation. A person makes the final call.

## How Hindsight memory is used

All memory lives in one Hindsight bank (`dawacheck-nsq`). `scripts/init-bank.mjs` sets it up with a mission and separate instructions for saving, forming observations and answering (`BANK_SETUP` in `lib/hindsight.mjs`). The answering instruction forbids judging a company and asks for record IDs.

| Step | Hindsight call | What happens |
| --- | --- | --- |
| Save records | `retain` (`POST /memories`) | Each failed batch becomes one plain sentence, for example "In November 2025, a batch of Iron Sucrose Injection made by SAI Parenterals Limited in Telangana failed a government quality test… record 4ed07d894780", tagged `maker:<key>`, `month:<YYYY-MM>` and `record:<id>`. |
| Learn on the first question | `retain`, waiting for the result | A maker memory has never seen is saved before the answer is written, so the answer can cite it. Vivimed Labs, never seen before: 9 records, answered in 15 seconds. |
| Form patterns | Hindsight observations, automatic | Hindsight turns the facts into its own observations. For SAI Parenterals, 36 facts led to 33 observations, such as acidity failures being concentrated in one injection. |
| Recall one maker | `recall` with `tags: [maker:<key>]`, `tags_match: any_strict` | Everything memory holds about that maker, and nothing about any other. |
| Answer | `reflect` with a `response_schema` | Memory returns a summary and patterns, each with the record IDs behind it. Our own counts from the data are passed as context. |
| Buyer notes and decisions | `retain` with the maker tag and `decision:<hold/keep/stop>` | "Hold purchases" on the website, or "hold" in Band, is saved with the maker's record at that moment, and the next answer includes it, in both places. |
| Learn the team's rules | Hindsight mental model `team-buying-rules`, refreshed after each decision | Memory rewrites "How your team decides" from every decision so far. After three decisions it wrote: hold makers with many failures over a long period; keep buying when failures are few and old. |
| Recall similar decisions | `reflect` over the maker's tag plus `decision` | When the team opens a new maker, the brief adds "Your team decided this before" with the closest past decision about another maker. |
| Check | our code (`lib/checker.mjs`) | Every cited record ID is matched against the official data. Anything that does not match is dropped and counted. Live runs: 25 of 25, 18 of 18, 9 of 9. |

The website and the Band agents use the same bank, so a decision made in the Band room shows up in the website's next answer, and the other way round.

**With memory and without.** The website asks a plain model with no memory (`openai/gpt-oss-120b` on Groq) the same question and shows both answers side by side, with the official count underneath. In our test on 16 December 2026, the plain model said SAI Parenterals had no CDSCO alerts in five years; the official list holds 27 failed batches for that maker, the latest in November 2025. That gap is what the memory is for.

## Agents in a Band room

Three agents work in a [Band](https://www.band.ai) room with the buyer:

- **DawaCheck Memory**: "check SAI Parenterals" gets the maker's history from memory, then asks the Checker to verify it. Reply "hold" or "keep buying" and the decision is saved to memory.
- **DawaCheck Checker**: matches every cited record against the official data and re-checks the newest one live on the CDSCO site.
- **DawaCheck Fetcher**: reads CDSCO's newest list live and names the makers on it who already have a long record.

Run them with `npm run agents`. Each agent needs its ID and key in `.env` (see `.env.example`), and `APP_URL` tells them where the app is (the live site, or `http://localhost:3100` when it is empty).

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
| `app/api/notes` | Saves what the buyer says or decides about a maker |
| `app/api/team` | The team's buying rules, written by memory |
| `lib/batches.mjs`, `app/check`, `app/api/check` | Check a medicine: batch numbers and stock lists against the failed list |
| `scripts/init-bank.mjs`, `scripts/load-memory.mjs` | Set up the memory bank and load makers into it |
| `band/agents.mts` | The three Band agents: Memory, Checker and Fetcher |
| `.env.example` | The keys the project needs, without values |
