const DAY_MS = 24 * 60 * 60 * 1000;

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });
const fullDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "2-digit",
  month: "long",
});
const timeFormatter = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  // "2026-12-10" é uma data civil: ler ao meio-dia local evita recuar um dia em UTC-3.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDay(value: string | null | undefined): string {
  const date = parseDate(value);
  return date ? dateFormatter.format(date).replace(".", "") : "—";
}

export function formatDateTime(value: string | null | undefined): string {
  const date = parseDate(value);
  if (!date) return "—";
  return `${dateFormatter.format(date).replace(".", "")} · ${timeFormatter.format(date)}`;
}

export function formatToday(now: Date = new Date()): string {
  return fullDateFormatter.format(now);
}

/** "há 2 dias", "há 3 h", "agora" — usado para ordenar visualmente a urgência. */
export function relativeTime(value: string | null | undefined, now: Date = new Date()): string {
  const date = parseDate(value);
  if (!date) return "sem data";
  const diff = now.getTime() - date.getTime();
  if (diff < 0) {
    const ahead = Math.abs(diff);
    if (ahead < DAY_MS) return `em ${Math.max(1, Math.round(ahead / (60 * 60 * 1000)))} h`;
    return `em ${Math.round(ahead / DAY_MS)} d`;
  }
  if (diff < 60 * 60 * 1000) return "agora";
  if (diff < DAY_MS) return `há ${Math.round(diff / (60 * 60 * 1000))} h`;
  if (diff < 30 * DAY_MS) return `há ${Math.round(diff / DAY_MS)} d`;
  return `há ${Math.round(diff / (30 * DAY_MS))} mês${diff >= 60 * DAY_MS ? "es" : ""}`;
}

export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return currencyFormatter.format(value);
}

/** Formata um telefone brasileiro/E.164 sem inventar dígitos. */
export function formatPhone(value: string | null | undefined): string {
  if (!value) return "—";
  const digits = value.replace(/\D/g, "");
  if (digits.length === 13 && digits.startsWith("55")) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  if (digits.length === 12 && digits.startsWith("55")) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return value;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
