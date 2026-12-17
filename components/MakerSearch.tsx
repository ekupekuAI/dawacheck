"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { MakerHit } from "./types";
import { monthShort, plural } from "@/lib/format";

type Props = { onPick: (hit: MakerHit) => void; compact?: boolean };

/** A search box that suggests makers as you type. Arrow keys and Enter work. */
export default function MakerSearch({ onPick, compact = false }: Props) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<MakerHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const latest = useRef(0);
  const picked = useRef("");

  useEffect(() => {
    const typed = query.trim();
    if (typed.length < 2) {
      setHits([]);
      return;
    }
    // The box was filled by picking a maker: do not search again or reopen the list.
    if (typed === picked.current) return;
    const ticket = ++latest.current;
    const timer = setTimeout(async () => {
      const response = await fetch(`/api/makers?q=${encodeURIComponent(typed)}`);
      const data = await response.json();
      if (ticket === latest.current) {
        setHits(data.makers ?? []);
        setActive(0);
        setOpen(true);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  function choose(hit: MakerHit) {
    picked.current = hit.name;
    setQuery(hit.name);
    setOpen(false);
    onPick(hit);
  }

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className={compact ? "sr-only" : "label"}>
        Search a medicine maker
      </label>
      <div className={`flex items-center gap-3 rounded-xl border-2 border-line bg-white px-4 focus-within:border-teal-600 ${compact ? "" : "mt-2"}`}>
        <Search aria-hidden className="h-5 w-5 shrink-0 text-muted" />
        <input
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={open && hits.length > 0}
          aria-controls={listId}
          aria-activedescendant={open && hits[active] ? `${listId}-${active}` : undefined}
          autoComplete="off"
          className={`w-full bg-transparent text-lg outline-none placeholder:text-muted/70 ${compact ? "h-12" : "h-14"}`}
          placeholder={compact ? "Check another maker, e.g. Unicure or SAI Parenterals" : "Type a maker name, e.g. Unicure or SAI Parenterals"}
          value={query}
          onChange={(event) => {
            picked.current = "";
            setQuery(event.target.value);
          }}
          onFocus={() => hits.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(event) => {
            if (!open || !hits.length) return;
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => (index + 1) % hits.length);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => (index - 1 + hits.length) % hits.length);
            } else if (event.key === "Enter") {
              event.preventDefault();
              choose(hits[active]);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
        />
      </div>

      {open && query.trim().length >= 2 && (
        <ul id={listId} role="listbox" className="card absolute z-20 mt-2 max-h-96 w-full overflow-auto p-1 shadow-lg">
          {hits.length === 0 && <li className="px-4 py-3 text-muted">No maker with that name has a failed batch on record.</li>}
          {hits.map((hit, index) => (
            <li
              key={hit.key}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={`flex cursor-pointer items-center justify-between gap-4 rounded-lg px-4 py-3 ${
                index === active ? "bg-teal-50" : ""
              }`}
              onMouseDown={(event) => {
                event.preventDefault();
                choose(hit);
              }}
              onMouseEnter={() => setActive(index)}
            >
              <span>
                <span className="font-bold">{hit.name}</span>
                <span className="block text-sm text-muted">{hit.states.join(", ") || "State not stated"}</span>
              </span>
              <span className="text-right text-sm text-muted">
                {plural(hit.batches, "failed batch", "failed batches")}
                <span className="block">last: {monthShort(hit.lastMonth)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
