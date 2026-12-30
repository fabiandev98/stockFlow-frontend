export function formatDisplayDate(value: string | null | undefined): string {
  if (!value) return "-";

  const [datePart] = value.split(/[T\s]/);
  const parts = datePart?.split("-") ?? [];

  if (parts.length !== 3) return value;

  const [year, month, day] = parts;
  if (!year || !month || !day) return value;

  return `${day}/${month}/${year}`;
}

/**
 * Today in the user's time zone, as date inputs expect it. `toISOString` alone
 * gives the UTC day, which in Colombia is already tomorrow after 7 p.m.
 */
export function todayInputDate(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);

  return local.toISOString().slice(0, 10);
}

export function formatReadableDate(value: string | null | undefined, locale = "es-CO"): string {
  if (!value) return "-";

  const [datePart] = value.split(/[T\s]/);
  if (!datePart || !/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return value;

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${datePart}T12:00:00`));
}
