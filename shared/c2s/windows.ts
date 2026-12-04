/**
 * Janelas de 7, 15 e 30 dias.
 *
 * A API documenta `created_gte` e `created_lt` sobre a data de criação do lead — não
 * existe filtro documentado pela data da visita. A app usa sempre a criação e di-lo
 * na interface.
 */

export const WINDOW_DAYS = [7, 15, 30] as const;

export type WindowDays = (typeof WINDOW_DAYS)[number];

export interface WindowRange {
  days: WindowDays;
  /** ISO 8601 UTC, enviado como `created_gte`. */
  from: string;
  /** ISO 8601 UTC, enviado como `created_lt`. */
  to: string;
  fromDate: Date;
  toDate: Date;
  label: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function windowRange(days: WindowDays, now: Date = new Date()): WindowRange {
  const toDate = new Date(now.getTime());
  const fromDate = new Date(now.getTime() - days * DAY_MS);
  return {
    days,
    from: fromDate.toISOString(),
    to: toDate.toISOString(),
    fromDate,
    toDate,
    label: `Últimos ${days} dias`,
  };
}

export function isWindowDays(value: number): value is WindowDays {
  return (WINDOW_DAYS as readonly number[]).includes(value);
}
