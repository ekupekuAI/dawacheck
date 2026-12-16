// Small display helpers shared by the screens.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-09" -> "Sep 2026" */
export function monthShort(month: string) {
  const [year, number] = month.split("-");
  return `${MONTHS[Number(number) - 1] ?? "?"} ${year}`;
}

/** "2026-09" -> "September 2026" */
export function monthLong(month: string) {
  const [year, number] = month.split("-");
  return `${MONTHS_LONG[Number(number) - 1] ?? "?"} ${year}`;
}

/** Every month from first to last, inclusive: ["2025-11", "2025-12", "2026-01"] */
export function monthRange(first: string, last: string) {
  const out: string[] = [];
  let [year, month] = first.split("-").map(Number);
  const [endYear, endMonth] = last.split("-").map(Number);
  while (year < endYear || (year === endYear && month <= endMonth)) {
    out.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return out;
}

export function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString("en-IN")} ${count === 1 ? one : many}`;
}
