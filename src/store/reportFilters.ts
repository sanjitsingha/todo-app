import { useSyncExternalStore } from 'react';

import type { DateChoice, ReportType } from '@/lib/activity';

export type ReportFilters = {
  /** Which actions to show. None ticked means all of them. */
  types: readonly ReportType[];
  /**
   * Which categories' todos to show, by id, with NO_CATEGORY (src/lib/categories.ts) for the
   * todos in none. None ticked means all of them.
   */
  categoryIds: readonly string[];
  /** Starts on today, like the web app. */
  date: DateChoice;
};

// A plain module store, so the filter sheets (src/app/report-actions.tsx,
// report-categories.tsx, report-date.tsx) can change what the Reporting tab shows. Kept until
// the app closes.
let filters: ReportFilters = { types: [], categoryIds: [], date: 'today' };
const listeners = new Set<() => void>();

export function setReportFilters(changes: Partial<ReportFilters>) {
  filters = { ...filters, ...changes };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getFilters = () => filters;

/** The Reporting tab's filters. Re-renders when they change. */
export function useReportFilters(): ReportFilters {
  return useSyncExternalStore(subscribe, getFilters);
}
