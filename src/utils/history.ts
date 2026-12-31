import type { WorklogRecord } from '../types';

export interface HistoryFilterState {
  monthFilter: string;
  memberFilter: string;
  projectFilter: string;
  categoryFilter: string;
  subcategoryFilter: string;
  showCancelled: boolean;
}

export function extractUniqueSorted(values: Array<string | null | undefined>): string[] {
  return Array.from(
    new Set(values.filter((v): v is string => typeof v === 'string' && v !== ''))
  ).sort((a, b) => a.localeCompare(b, 'ja'));
}

export function extractSubcategoryOptions(
  records: WorklogRecord[],
  categoryFilter: string
): string[] {
  const scoped =
    categoryFilter === 'ALL'
      ? records
      : records.filter((r) => r.categoryName === categoryFilter);
  return extractUniqueSorted(scoped.map((r) => r.subcategoryName));
}

export function resolveEffectiveFilter(value: string, options: string[]): string {
  if (value === 'ALL') return 'ALL';
  return options.includes(value) ? value : 'ALL';
}

export function filterHistoryRecords(
  records: WorklogRecord[],
  filters: HistoryFilterState
): WorklogRecord[] {
  return records
    .filter((r) => (filters.showCancelled ? true : r.status !== 'cancelled'))
    .filter((r) => (filters.memberFilter === 'ALL' ? true : r.memberName === filters.memberFilter))
    .filter((r) =>
      filters.projectFilter === 'ALL' ? true : r.projectName === filters.projectFilter
    )
    .filter((r) =>
      filters.categoryFilter === 'ALL' ? true : r.categoryName === filters.categoryFilter
    )
    .filter((r) =>
      filters.subcategoryFilter === 'ALL' ? true : r.subcategoryName === filters.subcategoryFilter
    )
    .filter((r) => (filters.monthFilter ? r.workDate.startsWith(filters.monthFilter) : true))
    .sort((a, b) => {
      const byDate = b.workDate.localeCompare(a.workDate);
      if (byDate !== 0) return byDate;
      const timeDiff = (Date.parse(b.submittedAt) || 0) - (Date.parse(a.submittedAt) || 0);
      return timeDiff !== 0 ? timeDiff : b.submittedAt.localeCompare(a.submittedAt);
    });
}
