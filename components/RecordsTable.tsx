"use client";

import { useState } from "react";
import type { FailedRecord } from "./types";
import Kinds from "./Kinds";
import { monthLong, monthShort, plural } from "@/lib/format";

type Props = {
  records: FailedRecord[];
  month: string | null;
  onClearMonth: () => void;
  source: string;
};

/** Every failed batch on record for this maker, newest first. */
export default function RecordsTable({ records, month, onClearMonth, source }: Props) {
  const [all, setAll] = useState(false);
  const rows = month ? records.filter((record) => record.month === month) : records;
  const open = all || Boolean(month);

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">
          {month ? `Failed batches in ${monthLong(month)}` : "Every failed batch on record"}
          <span className="ml-2 font-normal text-muted">({plural(rows.length, "record")})</span>
        </h2>
        {month ? (
          <button type="button" onClick={onClearMonth} className="min-h-11 text-sm font-bold text-teal-700 underline-offset-4 hover:underline">
            Show all months
          </button>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setAll(!all)}
            className="min-h-11 rounded-lg border-2 border-teal-700 px-4 text-sm font-bold text-teal-800 transition-colors hover:bg-teal-50"
          >
            {all ? "Hide the records" : "Show the records"}
          </button>
        )}
      </div>

      {open && (
      <div className="mt-4 max-h-[28rem] overflow-auto">
        <table className="w-full min-w-[640px] text-left">
          <thead className="sticky top-0 bg-white">
            <tr className="border-b border-line">
              <th scope="col" className="label py-2 pr-4">Month</th>
              <th scope="col" className="label py-2 pr-4">Medicine</th>
              <th scope="col" className="label py-2 pr-4">Batch</th>
              <th scope="col" className="label py-2 pr-4">What went wrong</th>
              <th scope="col" className="label py-2">Tested by</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((record) => (
              <tr key={record.id} className="align-top">
                <td className="whitespace-nowrap py-3 pr-4 text-muted">{monthShort(record.month)}</td>
                <td className="py-3 pr-4">
                  <span className="font-bold">{record.product}</span>
                  <details className="mt-1 text-sm text-muted">
                    <summary className="cursor-pointer select-none">The regulator&apos;s wording</summary>
                    <p className="mt-1">{record.reason}</p>
                  </details>
                </td>
                <td className="py-3 pr-4 font-mono text-sm">{record.batch || "—"}</td>
                <td className="py-3 pr-4">
                  <Kinds kinds={record.kinds} />
                </td>
                <td className="py-3 text-sm text-muted">{record.testedBy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      <p className="mt-3 text-sm text-muted">
        Source:{" "}
        <a href={source} target="_blank" rel="noreferrer" className="font-bold text-teal-700 underline underline-offset-4">
          CDSCO list of medicines declared Not of Standard Quality
        </a>
        . On that page, choose the year and month to find each batch.
      </p>
    </section>
  );
}
