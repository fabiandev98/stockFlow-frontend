import { computed, ref, watch } from "vue";
import { useState } from "#imports";
import type { DashboardSummaryParams } from "~/types/dashboard";

export type DashboardPeriodPreset =
  | "today"
  | "last_7_days"
  | "month"
  | "last_30_days"
  | "custom";

export function useDashboardPeriod(includeExpirationWindow = false) {
  // Nuxt serializes useState from SSR to the client. Keeping one reference date
  // prevents a different timezone or midnight boundary from changing the HTML
  // during hydration.
  const referenceDate = useState("dashboard-period-reference-date", () => formatDateInput(new Date()));
  const selectedPeriod = ref<DashboardPeriodPreset>("month");
  const customStartDate = ref(formatDateInput(startOfMonth(parseDateInput(referenceDate.value))));
  const customEndDate = ref(referenceDate.value);
  const expirationWindowDays = ref(7);

  // While a custom range is being edited it can be momentarily invalid (start
  // after end, or a cleared field). Keep requesting the last valid range so an
  // intermediate edit never sends a request the API would reject.
  const appliedCustomRange = ref({ start_date: customStartDate.value, end_date: customEndDate.value });
  watch([customStartDate, customEndDate], ([start, end]) => {
    if (isValidRange(start, end)) {
      appliedCustomRange.value = { start_date: start, end_date: end };
    }
  });

  const params = computed<DashboardSummaryParams>(() => {
    const today = parseDateInput(referenceDate.value);
    let range: Pick<DashboardSummaryParams, "start_date" | "end_date">;

    if (selectedPeriod.value === "custom") {
      range = { ...appliedCustomRange.value };
    } else if (selectedPeriod.value === "today") {
      const date = formatDateInput(today);
      range = { start_date: date, end_date: date };
    } else if (selectedPeriod.value === "last_7_days") {
      range = {
        start_date: formatDateInput(addDays(today, -6)),
        end_date: formatDateInput(today),
      };
    } else if (selectedPeriod.value === "last_30_days") {
      range = {
        start_date: formatDateInput(addDays(today, -29)),
        end_date: formatDateInput(today),
      };
    } else {
      range = {
        start_date: formatDateInput(startOfMonth(today)),
        end_date: formatDateInput(today),
      };
    }

    return includeExpirationWindow
      ? { ...range, expiration_window_days: expirationWindowDays.value }
      : range;
  });

  return {
    selectedPeriod,
    customStartDate,
    customEndDate,
    expirationWindowDays,
    params,
  };
}

const DATE_INPUT = /^\d{4}-\d{2}-\d{2}$/;

function isValidRange(start: string, end: string): boolean {
  // ISO dates compare correctly as strings.
  return DATE_INPUT.test(start) && DATE_INPUT.test(end) && start <= end;
}

function parseDateInput(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addDays(date: Date, days: number): Date {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}
