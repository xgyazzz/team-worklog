import { describe, expect, it } from 'vitest';
import type { WorklogRecord } from '../types';
import {
  extractSubcategoryOptions,
  extractUniqueSorted,
  filterHistoryRecords,
  resolveEffectiveFilter,
  type HistoryFilterState,
} from './history';

function makeRecord(overrides: Partial<WorklogRecord>): WorklogRecord {
  return {
    requestId: 'WL-1',
    submittedAt: '2026-12-10T20:00:00+09:00',
    workDate: '2026-12-10',
    memberId: 'mem_01',
    memberName: '山田 太郎',
    projectId: 'pj_01',
    projectName: 'Webサービス改善',
    categoryId: 'cat_dev',
    categoryName: '開発・実装',
    subcategoryId: 'sub_dev_1',
    subcategoryName: 'フロントエンド実装',
    startTime: '18:00',
    endTime: '19:30',
    breakMinutes: 0,
    workMinutes: 90,
    memo: 'テスト作業',
    artifactUrl: '',
    dailyNote: '',
    status: 'active',
    ...overrides,
  };
}

const DEFAULT_FILTERS: HistoryFilterState = {
  monthFilter: '',
  memberFilter: 'ALL',
  projectFilter: 'ALL',
  categoryFilter: 'ALL',
  subcategoryFilter: 'ALL',
  showCancelled: true,
};

describe('history filter utilities', () => {
  const records: WorklogRecord[] = [
    makeRecord({
      requestId: 'WL-1',
      workDate: '2026-12-10',
      categoryName: '開発・実装',
      subcategoryName: 'フロントエンド実装',
      workMinutes: 90,
    }),
    makeRecord({
      requestId: 'WL-2',
      workDate: '2026-12-11',
      categoryName: '開発・実装',
      subcategoryName: 'その他',
      workMinutes: 30,
    }),
    makeRecord({
      requestId: 'WL-3',
      workDate: '2026-12-12',
      categoryName: '運用・検証',
      subcategoryName: 'その他',
      workMinutes: 60,
    }),
    makeRecord({
      requestId: 'WL-4',
      workDate: '2026-12-13',
      categoryName: '運用・検証',
      subcategoryName: '動作確認・QA',
      workMinutes: 120,
      status: 'cancelled',
    }),
  ];

  it('filters by category and subcategory accurately', () => {
    const devOnly = filterHistoryRecords(records, {
      ...DEFAULT_FILTERS,
      categoryFilter: '開発・実装',
    });
    expect(devOnly.map((r) => r.requestId)).toEqual(['WL-2', 'WL-1']);

    const devOther = filterHistoryRecords(records, {
      ...DEFAULT_FILTERS,
      categoryFilter: '開発・実装',
      subcategoryFilter: 'その他',
    });
    expect(devOther.map((r) => r.requestId)).toEqual(['WL-2']);

    const allOther = filterHistoryRecords(records, {
      ...DEFAULT_FILTERS,
      subcategoryFilter: 'その他',
    });
    expect(allOther.map((r) => r.requestId)).toEqual(['WL-3', 'WL-2']);
  });

  it('scopes subcategory options to the selected category', () => {
    const devSubs = extractSubcategoryOptions(records, '開発・実装');
    expect(devSubs).toEqual(['その他', 'フロントエンド実装']);

    const opsSubs = extractSubcategoryOptions(records, '運用・検証');
    expect(opsSubs).toEqual(['その他', '動作確認・QA']);

    expect(resolveEffectiveFilter('フロントエンド実装', opsSubs)).toBe('ALL');
    expect(resolveEffectiveFilter('その他', opsSubs)).toBe('その他');
  });

  it('excludes cancelled records when showCancelled is false and drops empty/nullish option labels', () => {
    const activeOps = filterHistoryRecords(records, {
      ...DEFAULT_FILTERS,
      categoryFilter: '運用・検証',
      showCancelled: false,
    });
    expect(activeOps.map((r) => r.requestId)).toEqual(['WL-3']);

    expect(extractUniqueSorted(['', undefined, null, 'B', 'A', 'A'])).toEqual(['A', 'B']);
    expect(extractSubcategoryOptions(records, 'ALL')).toEqual([
      'その他',
      'フロントエンド実装',
      '動作確認・QA',
    ]);
    expect(resolveEffectiveFilter('ALL', [])).toBe('ALL');
  });

  it('handles combined filters, empty records, and same-day submittedAt descending sort', () => {
    const sameDayRecords: WorklogRecord[] = [
      makeRecord({
        requestId: 'WL-EARLY',
        workDate: '2026-12-10',
        submittedAt: '2026-12-10T10:00:00+09:00',
        memberName: '山田 太郎',
        projectName: 'Webサービス改善',
        categoryName: '開発・実装',
        subcategoryName: 'フロントエンド実装',
      }),
      makeRecord({
        requestId: 'WL-LATE',
        workDate: '2026-12-10',
        submittedAt: '2026-12-10T22:00:00+09:00',
        memberName: '山田 太郎',
        projectName: 'Webサービス改善',
        categoryName: '開発・実装',
        subcategoryName: 'フロントエンド実装',
      }),
      makeRecord({
        requestId: 'WL-EMPTY',
        workDate: '2026-12-10',
        categoryName: '',
        subcategoryName: '',
      }),
    ];

    const combined = filterHistoryRecords(sameDayRecords, {
      monthFilter: '2026-12',
      memberFilter: '山田 太郎',
      projectFilter: 'Webサービス改善',
      categoryFilter: '開発・実装',
      subcategoryFilter: 'フロントエンド実装',
      showCancelled: false,
    });
    expect(combined.map((r) => r.requestId)).toEqual(['WL-LATE', 'WL-EARLY']);
    expect(filterHistoryRecords([], DEFAULT_FILTERS)).toEqual([]);
  });
});
