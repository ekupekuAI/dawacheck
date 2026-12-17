"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CircleAlert, FileUp, ScanLine, ShieldQuestion, TriangleAlert } from "lucide-react";
import Kinds from "./Kinds";
import { monthLong, monthShort, plural } from "@/lib/format";

type Match = {
  id: string;
  month: string;
  product: string;
  batch: string;
  makerKey: string;
  makerName: string;
  kinds: string[];
  reason: string;
  testedBy: string;
};
type Result = {
  medicine: string;
  batch: string;
  maker: string;
  status: "failed" | "maker-record" | "not-listed";
  makerBatches: number;
  matches: Match[];
};

async function check(items: { batch: string; medicine?: string; maker?: string }[]) {
  const response = await fetch("/api/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "The check did not work.");
  return data.results as Result[];
}

/** Reads a CSV with quoted fields. Enough for a stock list exported from a spreadsheet. */
function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim()));
}

/** Finds the medicine, batch and maker columns, whatever the header says. */
function toItems(rows: string[][]) {
  if (!rows.length) return [];
  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  const find = (pattern: RegExp) => header.findIndex((cell) => pattern.test(cell));
  let batch = find(/batch|lot/);
  let medicine = find(/medicine|product|drug|item|name/);
  let maker = find(/maker|manufactur|company|mfr|mfd/);
  const hasHeader = batch >= 0;
  if (!hasHeader) [medicine, batch, maker] = [0, 1, 2];
  return rows
    .slice(hasHeader ? 1 : 0)
    .map((cells) => ({
      medicine: medicine >= 0 ? (cells[medicine] ?? "").trim() : "",
      batch: (cells[batch] ?? "").trim(),
      maker: maker >= 0 ? (cells[maker] ?? "").trim() : "",
    }))
    .filter((item) => item.batch);
}

export default function CheckMedicine({ records, lastMonth, source }: { records: number; lastMonth: string; source: string }) {
  const [batch, setBatch] = useState("");
  const [medicine, setMedicine] = useState("");
  const [single, setSingle] = useState<Result | null>(null);
  const [stock, setStock] = useState<Result[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState<"single" | "stock" | null>(null);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  async function checkOne(event: React.FormEvent) {
    event.preventDefault();
    if (!batch.trim()) return;
    setBusy("single");
    setError("");
    try {
      setSingle((await check([{ batch, medicine }]))[0]);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The check did not work.");
    } finally {
      setBusy(null);
    }
  }

  async function checkFile(text: string, name: string) {
    setBusy("stock");
    setError("");
    setFileName(name);
    try {
      const items = toItems(parseCsv(text));
      if (!items.length) throw new Error("No batch numbers found. The file needs a column called batch.");
      setStock(await check(items.slice(0, 500)));
    } catch (problem) {
      setStock(null);
      setError(problem instanceof Error ? problem.message : "The check did not work.");
    } finally {
      setBusy(null);
    }
  }

  const failed = stock?.filter((row) => row.status === "failed").length ?? 0;
  const watch = stock?.filter((row) => row.status === "maker-record").length ?? 0;

  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="text-2xl font-bold">
          Dawa<span className="text-teal-700">Check</span>
        </Link>
        <Link href="/" className="inline-flex items-center gap-1 font-bold text-teal-700 underline-offset-4 hover:underline">
          <ArrowLeft aria-hidden className="h-4 w-4" />
          Check a maker
        </Link>
      </header>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <section className="card p-6 sm:p-8">
        <p className="font-mono text-sm font-medium uppercase tracking-widest text-teal-700">Check a medicine</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Is the medicine in your hand on the failed list?</h1>
        <p className="mt-3 text-lg text-muted">
          Type the batch number printed on the strip, bottle or box. It is checked against all{" "}
          {records.toLocaleString("en-IN")} batches the government has declared not of standard quality, up to{" "}
          {monthLong(lastMonth)}.
        </p>

        <form onSubmit={checkOne} className="mt-6 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="batch" className="label">
              Batch number
            </label>
            <input
              id="batch"
              required
              value={batch}
              onChange={(event) => setBatch(event.target.value)}
              placeholder="e.g. 24RS14"
              autoComplete="off"
              className="mt-1 h-12 w-full rounded-lg border-2 border-line px-3 font-mono text-lg uppercase focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="medicine" className="label">
              Medicine name <span className="font-normal normal-case">(optional)</span>
            </label>
            <input
              id="medicine"
              value={medicine}
              onChange={(event) => setMedicine(event.target.value)}
              placeholder="e.g. Iron Sucrose"
              className="mt-1 h-12 w-full rounded-lg border-2 border-line px-3 text-lg focus:border-teal-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy === "single" || !batch.trim()}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-teal-700 px-6 font-bold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
          >
            <ScanLine aria-hidden className="h-5 w-5" />
            {busy === "single" ? "Checking…" : "Check"}
          </button>
        </form>

        <div aria-live="polite">{single && <SingleResult result={single} records={records} lastMonth={lastMonth} />}</div>
      </section>

      <section className="card min-w-0 p-6 sm:p-8">
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <FileUp aria-hidden className="h-6 w-6 text-teal-700" />
          Check your whole stock
        </h2>
        <p className="mt-2 text-muted">
          Upload your pharmacy&apos;s stock list as a CSV file with a batch column (and medicine and maker columns if you
          have them). Every batch is checked in seconds. The file is read in your browser; only the batch numbers and
          names are checked.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            id="stock-file"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (file) checkFile(await file.text(), file.name);
              event.target.value = "";
            }}
          />
          <label
            htmlFor="stock-file"
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-teal-700 px-5 font-bold text-white transition-colors hover:bg-teal-800"
          >
            <FileUp aria-hidden className="h-5 w-5" />
            Upload a stock list
          </label>
          <button
            type="button"
            disabled={busy === "stock"}
            onClick={async () => checkFile(await (await fetch("/sample-stock.csv")).text(), "sample-stock.csv")}
            className="min-h-11 rounded-lg border-2 border-teal-700 px-5 font-bold text-teal-800 transition-colors hover:bg-teal-50 disabled:opacity-50"
          >
            Try the sample stock list
          </button>
          <a href="/sample-stock.csv" download className="text-sm text-teal-700 underline underline-offset-4">
            Download the sample
          </a>
        </div>
        <p className="mt-2 text-sm text-muted">
          The sample mixes real failed batches from the official list with made-up rows.
        </p>

        {error && (
          <p className="mt-4 flex items-start gap-2 text-stop-700">
            <CircleAlert aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
            {error}
          </p>
        )}
        {busy === "stock" && <p className="mt-4 text-muted">Checking {fileName}…</p>}

        {stock && busy !== "stock" && (
          <div className="mt-6 animate-rise">
            <p className="text-lg">
              <span className="font-bold">{fileName}</span>: {plural(stock.length, "batch", "batches")} checked.{" "}
              <span className="font-bold text-stop-700">{plural(failed, "batch", "batches")} on the failed list.</span>{" "}
              {watch > 0 && <span className="font-bold text-warn-800">{plural(watch, "more is", "more are")} from makers with a long record.</span>}
            </p>
            <div className="mt-4 max-h-[30rem] overflow-auto">
              <table className="w-full min-w-[520px] text-left">
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className="label py-2 pr-4">Result</th>
                    <th scope="col" className="label py-2 pr-4">Medicine</th>
                    <th scope="col" className="label py-2 pr-4">Batch</th>
                    <th scope="col" className="label py-2">What the records say</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[...stock]
                    .sort((a, b) => order(a.status) - order(b.status))
                    .map((row, index) => (
                      <tr key={`${row.batch}-${index}`} className="align-top">
                        <td className="py-3 pr-4">
                          <Status status={row.status} />
                        </td>
                        <td className="py-3 pr-4">
                          <span className="font-bold">{row.medicine || row.matches[0]?.product || "—"}</span>
                          {row.maker && <span className="block text-sm text-muted">{row.maker}</span>}
                        </td>
                        <td className="py-3 pr-4 font-mono text-sm">{row.batch}</td>
                        <td className="py-3 text-sm">
                          {row.status === "failed" &&
                            row.matches.map((match) => (
                              <span key={match.id} className="mb-1 block">
                                Failed in {monthShort(match.month)}: <Kinds kinds={match.kinds} />
                              </span>
                            ))}
                          {row.status === "maker-record" && (
                            <span>
                              This batch is not listed, but the maker has {row.makerBatches} failed batches on record.
                            </span>
                          )}
                          {row.status === "not-listed" && <span className="text-muted">Not on the failed list.</span>}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
      </div>

      <p className="mt-6 text-sm leading-relaxed text-muted">
        &ldquo;Not on the failed list&rdquo; is not a guarantee of quality: the government tests a sample of batches, not
        every batch. If a medicine you have is on the list, speak to your pharmacist or supplier; do not stop a prescribed
        medicine without medical advice. Source:{" "}
        <a href={source} target="_blank" rel="noreferrer" className="underline underline-offset-4">
          CDSCO
        </a>
        .
      </p>
    </div>
  );
}

function order(status: Result["status"]) {
  return status === "failed" ? 0 : status === "maker-record" ? 1 : 2;
}

function Status({ status }: { status: Result["status"] }) {
  if (status === "failed")
    return (
      <span className="chip border-stop-700/30 bg-stop-50 font-bold text-stop-700">
        <TriangleAlert aria-hidden className="h-4 w-4" />
        Failed
      </span>
    );
  if (status === "maker-record")
    return (
      <span className="chip border-warn-200 bg-warn-50 font-bold text-warn-800">
        <CircleAlert aria-hidden className="h-4 w-4" />
        Watch maker
      </span>
    );
  return (
    <span className="chip border-line bg-canvas text-muted">
      <ShieldQuestion aria-hidden className="h-4 w-4" />
      Not listed
    </span>
  );
}

function SingleResult({ result, records, lastMonth }: { result: Result; records: number; lastMonth: string }) {
  if (result.status !== "failed") {
    return (
      <div className="mt-6 animate-rise rounded-xl border-2 border-line bg-canvas p-5">
        <p className="flex items-center gap-2 text-xl font-bold">
          <ShieldQuestion aria-hidden className="h-6 w-6 text-muted" />
          Batch {result.batch.toUpperCase()} is not on the government&apos;s failed list
        </p>
        <p className="mt-2 text-muted">
          Checked against {records.toLocaleString("en-IN")} failed batches up to {monthLong(lastMonth)}. Not every batch is
          tested, so this is not a guarantee of quality.
        </p>
      </div>
    );
  }
  return (
    <div className="mt-6 animate-rise rounded-xl border-2 border-stop-700/40 bg-stop-50 p-5">
      <p className="flex items-center gap-2 text-xl font-bold text-stop-700">
        <TriangleAlert aria-hidden className="h-6 w-6" />
        This batch failed a government quality test
      </p>
      {result.matches.length > 1 && (
        <p className="mt-1 text-sm text-muted">
          {result.matches.length} records share this batch number. Check which medicine and maker match the one you have.
        </p>
      )}
      <ul className="mt-4 space-y-4">
        {result.matches.map((match) => (
          <li key={match.id} className="rounded-lg bg-white p-4">
            <p className="text-lg font-bold">{match.product}</p>
            <p className="mt-1 text-muted">
              Batch <span className="font-mono">{match.batch}</span> · made by{" "}
              <Link href={`/?maker=${encodeURIComponent(match.makerKey)}`} className="font-bold text-teal-700 underline underline-offset-4">
                {match.makerName}
              </Link>{" "}
              · reported in {monthLong(match.month)}
            </p>
            <div className="mt-3">
              <Kinds kinds={match.kinds} />
            </div>
            <details className="mt-3 text-sm text-muted">
              <summary className="cursor-pointer select-none">The regulator&apos;s wording</summary>
              <p className="mt-1">{match.reason}</p>
              <p className="mt-1">Tested by {match.testedBy}.</p>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
