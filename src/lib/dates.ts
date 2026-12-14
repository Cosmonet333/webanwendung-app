// `cards.due_date` ist Postgres `date`: immer als `YYYY-MM-DD` aus lokalen Datumsteilen.
// Nie `toISOString()` verwenden, das rechnet nach UTC um und verschiebt den Tag.

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Lokales Kalenderdatum als `YYYY-MM-DD`. */
export function toDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** `YYYY-MM-DD` als lokales Datum um Mitternacht. */
export function fromDateOnly(value: string): Date {
  const match = DATE_ONLY.exec(value);
  if (!match) return new Date(NaN);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Gültiges Kalenderdatum im Format `YYYY-MM-DD` (z. B. kein 31.02.). */
export function isDateOnly(value: string): boolean {
  const date = fromDateOnly(value);
  return !Number.isNaN(date.getTime()) && toDateOnly(date) === value;
}

/** Anzeige, z. B. „31.12.2026“. */
export function formatDue(value: string): string {
  const date = fromDateOnly(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' }).format(date);
}
