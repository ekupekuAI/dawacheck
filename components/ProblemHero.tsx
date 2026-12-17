"use client";

import { useState, type ReactNode } from "react";
import { monthLong, monthShort } from "@/lib/format";
import type { DataFacts } from "./types";

const TEAL = "#0B7C93";
const AMBER = "#8A4B06";

/** A bar with a 4px rounded top and a square bottom on the baseline. */
function barPath(x: number, y: number, width: number, base: number) {
  const r = Math.min(4, width / 2, base - y);
  return `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${base}Z`;
}

/**
 * The opening screen: the size of the problem in one sentence, the search box
 * (passed in as children), three numbers and a chart of failed batches
 * published each month.
 */
export default function ProblemHero({ facts, children }: { facts: DataFacts; children?: ReactNode }) {
  const [hover, setHover] = useState<number | null>(null);
  const trend = facts.trend;
  const first = trend.slice(0, 12);
  const last = trend.slice(-12);
  const average = (rows: { count: number }[]) => rows.reduce((sum, row) => sum + row.count, 0) / Math.max(1, rows.length);
  const growth = Math.round(average(last) / Math.max(1, average(first)));

  // Chart geometry, in viewBox units.
  const W = 720;
  const H = 220;
  const left = 36;
  const right = 74;
  const top = 26;
  const bottom = 28;
  const plotW = W - left - right;
  const base = H - bottom;
  const max = Math.max(...trend.map((row) => row.count));
  const yMax = Math.ceil(max / 100) * 100;
  const y = (value: number) => base - (value / yMax) * (base - top);
  const slot = plotW / trend.length;
  const barW = Math.min(24, slot - 2);
  const xOf = (index: number) => left + index * slot + (slot - barW) / 2;
  const grid = Array.from({ length: yMax / 100 }, (_, index) => (index + 1) * 100);
  const lastIndex = trend.length - 1;
  const shown = hover ?? lastIndex;

  return (
    <section className="card overflow-hidden">
      <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        <div>
          <p className="font-mono text-sm font-medium uppercase tracking-widest text-teal-700">The problem</p>
          <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">
            In {monthLong(facts.lastMonth)} alone, {facts.lastMonthCount} batches of medicine failed India&apos;s
            government quality tests.
          </h1>
          <p className="mt-3 text-lg leading-relaxed text-muted">
            The list is public, but nobody adds it up, so the same makers keep failing and buyers keep ordering.
            DawaCheck remembers every record and shows you a maker&apos;s history before you buy.
          </p>
          {children && <div className="mt-6">{children}</div>}
        </div>

        <figure className="min-w-0">
          <dl className="mb-6 grid grid-cols-3 gap-4">
            <Tile value={facts.records.toLocaleString("en-IN")} label="failed batches on record since 2019" />
            <Tile value={facts.repeatMakers.toLocaleString("en-IN")} label="makers failed three times or more" />
            <Tile value={`${growth}×`} label="more failures listed each month than in 2024" />
          </dl>
          <figcaption className="text-sm font-bold">Failed batches published each month</figcaption>
          <p className="text-sm text-muted">
            {monthLong(trend[0].month)} to {monthLong(facts.lastMonth)}, central and state labs
          </p>

          <div className="relative mt-3">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Failed batches per month, from ${trend[0].count} in ${monthLong(trend[0].month)} to ${trend[lastIndex].count} in ${monthLong(trend[lastIndex].month)}`}>
              {grid.map((value) => (
                <g key={value}>
                  <line x1={left} x2={W - right} y1={y(value)} y2={y(value)} stroke="#D7E0E4" strokeWidth={1} />
                  <text x={left - 6} y={y(value) + 4} textAnchor="end" fontSize={11} fill="#4A5A63">
                    {value}
                  </text>
                </g>
              ))}
              <line x1={left} x2={W - right} y1={base} y2={base} stroke="#4A5A63" strokeWidth={1} />

              {trend.map((row, index) => (
                <path
                  key={row.month}
                  d={barPath(xOf(index), y(row.count), barW, base)}
                  fill={index === lastIndex ? AMBER : TEAL}
                  opacity={hover === null || hover === index ? 1 : 0.45}
                />
              ))}

              {/* Year marks along the bottom */}
              {trend.map((row, index) =>
                row.month.endsWith("-01") ? (
                  <text key={`year-${row.month}`} x={xOf(index)} y={H - 8} fontSize={11} fill="#4A5A63">
                    {row.month.slice(0, 4)}
                  </text>
                ) : null,
              )}

              {/* Direct label on the newest month */}
              <text x={xOf(lastIndex) + barW + 6} y={y(trend[lastIndex].count) + 4} fontSize={12} fontWeight={700} fill="#0F1E26">
                {trend[lastIndex].count}
              </text>
              <text x={xOf(lastIndex) + barW + 6} y={y(trend[lastIndex].count) + 18} fontSize={11} fill="#4A5A63">
                {monthShort(trend[lastIndex].month)}
              </text>

              {/* Hover targets, wider and taller than the bars */}
              {trend.map((row, index) => (
                <rect
                  key={`hit-${row.month}`}
                  x={left + index * slot}
                  y={top}
                  width={slot}
                  height={base - top}
                  fill="transparent"
                  onMouseEnter={() => setHover(index)}
                  onMouseLeave={() => setHover(null)}
                >
                  <title>{`${monthLong(row.month)}: ${row.count} failed batches`}</title>
                </rect>
              ))}
            </svg>
          </div>

          <p className="mt-2 text-sm" aria-live="polite">
            <span className="font-bold">{monthLong(trend[shown].month)}:</span> {trend[shown].count} failed batches
          </p>

          <details className="mt-2 text-sm text-muted">
            <summary className="cursor-pointer select-none">See the numbers</summary>
            <table className="mt-2 w-full max-w-xs">
              <tbody>
                {trend.map((row) => (
                  <tr key={row.month} className="border-b border-line">
                    <td className="py-1">{monthLong(row.month)}</td>
                    <td className="py-1 text-right font-mono">{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </figure>
      </div>
    </section>
  );
}

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-1 text-sm leading-snug text-muted">{label}</dt>
      <dd className="text-2xl font-bold text-teal-800 sm:text-3xl">{value}</dd>
    </div>
  );
}
