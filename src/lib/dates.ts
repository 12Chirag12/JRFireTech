import { Temporal } from "temporal-polyfill";
import type { FrequencyType } from "./report-sections";

export function getTodayPlainDate(): string {
  return Temporal.Now.plainDateISO().toString();
}

export function parsePlainDate(value: string | null | undefined): Temporal.PlainDate | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    try {
      return Temporal.PlainDate.from(trimmed);
    } catch {
      return null;
    }
  }
  return null;
}

export function diffDaysFromToday(isoDate: string): number {
  const target = parsePlainDate(isoDate);
  if (!target) return 9999;
  const today = Temporal.Now.plainDateISO();
  return today.until(target, { largestUnit: "day" }).days;
}

export function formatDisplayDate(isoOrText: string | null | undefined): string {
  if (!isoOrText) return "—";
  const plain = parsePlainDate(isoOrText);
  if (!plain) return isoOrText;
  const dd = String(plain.day).padStart(2, "0");
  const mm = String(plain.month).padStart(2, "0");
  const yyyy = String(plain.year);
  return `${dd}/${mm}/${yyyy}`;
}

export function computeNextDueDate(
  currentDueDate: string,
  completedDate: string,
  frequency: FrequencyType,
  dueMonths: number[],
  customIntervalDays?: number | null
): string {
  const base = parsePlainDate(completedDate) ?? parsePlainDate(currentDueDate) ?? Temporal.Now.plainDateISO();

  if (frequency === "monthly") {
    return base.add({ months: 1 }).toString();
  }
  if (frequency === "quarterly") {
    return findNextFromMonths(base, dueMonths.length ? dueMonths : [3, 6, 9, 12], 3);
  }
  if (frequency === "half_yearly") {
    return findNextFromMonths(base, dueMonths.length ? dueMonths : [6, 12], 6);
  }
  if (frequency === "yearly") {
    return base.add({ years: 1 }).toString();
  }
  // custom
  if (customIntervalDays && customIntervalDays > 0) {
    return base.add({ days: customIntervalDays }).toString();
  }
  if (dueMonths.length > 0) {
    return findNextFromMonths(base, dueMonths, 1);
  }
  return base.add({ months: 1 }).toString();
}

function findNextFromMonths(
  fromDate: Temporal.PlainDate,
  dueMonths: number[],
  fallbackMonths: number
): string {
  const sorted = [...new Set(dueMonths)].filter((m) => m >= 1 && m <= 12).sort((a, b) => a - b);
  if (sorted.length === 0) {
    return fromDate.add({ months: fallbackMonths }).toString();
  }
  // Look for the next scheduled month strictly after fromDate's month in this year
  for (const m of sorted) {
    if (m > fromDate.month) {
      return Temporal.PlainDate.from({
        year: fromDate.year,
        month: m,
        day: Math.min(fromDate.day, daysInMonth(fromDate.year, m)),
      }).toString();
    }
  }
  // Otherwise wrap to first scheduled month next year
  const nextMonth = sorted[0];
  const nextYear = fromDate.year + 1;
  return Temporal.PlainDate.from({
    year: nextYear,
    month: nextMonth,
    day: Math.min(fromDate.day, daysInMonth(nextYear, nextMonth)),
  }).toString();
}

function daysInMonth(year: number, month: number): number {
  return Temporal.PlainYearMonth.from({ year, month }).daysInMonth;
}

export function getPeriodLabel(isoDate: string, frequency: FrequencyType): string {
  const d = parsePlainDate(isoDate) ?? Temporal.Now.plainDateISO();
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (frequency === "monthly") return `${monthNames[d.month - 1]} ${d.year}`;
  if (frequency === "quarterly") return `Q${Math.ceil(d.month / 3)} ${d.year}`;
  if (frequency === "half_yearly") return `H${d.month <= 6 ? 1 : 2} ${d.year}`;
  if (frequency === "yearly") return `FY ${d.year}`;
  return `${monthNames[d.month - 1]} ${d.year}`;
}

export function addMonthsToPlainDate(isoDate: string, months: number): string {
  const d = parsePlainDate(isoDate) ?? Temporal.Now.plainDateISO();
  return d.add({ months }).toString();
}

export function addYearsToPlainDate(isoDate: string, years: number): string {
  const d = parsePlainDate(isoDate) ?? Temporal.Now.plainDateISO();
  return d.add({ years }).toString();
}
