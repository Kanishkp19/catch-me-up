const DAY_MS = 86_400_000;

/** Writes a date for people. @returns For example "9 Dec 2026". */
export function shortDate(value: string | number): string {
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Names the last full day of a period, which the server stores as the start of the next day. @returns The date. */
export function dayBefore(value: string): string {
  return shortDate(Date.parse(value) - DAY_MS);
}
