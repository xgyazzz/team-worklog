import { describe, expect, it } from 'vitest';
import type { MemberOption, WorklogRecord } from '../types';
import {
  buildMemberChoices,
  buildMemberResolver,
  filterSummaryRecords,
  groupSummaryRecords,
  subcategoryKeyFn,
} from './summary';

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

describe('summary utilities', () => {
  const masterMembers: MemberOption[] = [
    { id: 'mem_01', name: '山田 太郎', active: true },
    { id: 'mem_02', name: '鈴木 花子', active: true },
    { id: 'mem_03', name: '田中 健太', active: false },
  ];

  it('excludes cancelled records and filters by month and member', () => {
    const records: WorklogRecord[] = [
      makeRecord({ requestId: 'WL-1', memberId: 'mem_01', workDate: '2026-12-05', workMinutes: 60 }),
      makeRecord({
        requestId: 'WL-2',
        memberId: 'mem_01',
        workDate: '2026-12-06',
        workMinutes: 120,
        status: 'cancelled',
      }),
      makeRecord({ requestId: 'WL-3', memberId: 'mem_01', workDate: '2026-11-28', workMinutes: 45 }),
      makeRecord({
        requestId: 'WL-4',
        memberId: 'mem_02',
        memberName: '鈴木 花子',
        workDate: '2026-12-07',
        workMinutes: 90,
      }),
    ];

    const decAll = filterSummaryRecords(records, '2026-12', 'ALL', masterMembers);
    expect(decAll.map((r) => r.requestId)).toEqual(['WL-1', 'WL-4']);

    const decMem1 = filterSummaryRecords(records, '2026-12', 'id:mem_01', masterMembers);
    expect(decMem1.map((r) => r.requestId)).toEqual(['WL-1']);

    const allPeriodMem1 = filterSummaryRecords(records, '', 'id:mem_01', masterMembers);
    expect(allPeriodMem1.map((r) => r.requestId)).toEqual(['WL-1', 'WL-3']);
  });

  it('resolves legacy records without memberId into the matching member filter', () => {
    const records: WorklogRecord[] = [
      makeRecord({ requestId: 'WL-OLD', memberId: '', memberName: '山田 太郎', workMinutes: 30 }),
      makeRecord({ requestId: 'WL-NEW', memberId: 'mem_01', memberName: '山田 太郎', workMinutes: 60 }),
    ];

    const filtered = filterSummaryRecords(records, '2026-12', 'id:mem_01', masterMembers);
    expect(filtered).toHaveLength(2);
    expect(filtered.reduce((s, r) => s + r.workMinutes, 0)).toBe(90);
  });

  it('keeps keys consistent across memberChoices, byMember, and filterSummaryRecords across months', () => {
    const records: WorklogRecord[] = [
      makeRecord({
        requestId: 'WL-NOV',
        workDate: '2026-11-20',
        memberId: 'mem_01',
        memberName: '山田 旧姓',
        workMinutes: 60,
      }),
      makeRecord({
        requestId: 'WL-DEC',
        workDate: '2026-12-10',
        memberId: '',
        memberName: '山田 旧姓',
        workMinutes: 45,
      }),
    ];

    const resolver = buildMemberResolver(records, masterMembers);
    const choices = buildMemberChoices(records, masterMembers, resolver);
    const decAll = filterSummaryRecords(records, '2026-12', 'ALL', masterMembers, resolver);
    const byMember = groupSummaryRecords(decAll, (r) => [r.memberId, r.memberName], {
      labelOverrides: new Map(masterMembers.map((m) => [m.id, m.name])),
      customKeyResolver: resolver,
    });

    expect(byMember).toHaveLength(1);
    expect(byMember[0].id).toBe('id:mem_01');
    expect(byMember[0].label).toBe('山田 太郎');
    expect(choices.some((c) => c.key === byMember[0].id)).toBe(true);

    const clickedMemberRecords = filterSummaryRecords(
      records,
      '2026-12',
      byMember[0].id,
      masterMembers,
      resolver
    );
    expect(clickedMemberRecords.reduce((s, r) => s + r.workMinutes, 0)).toBe(45);
  });

  it('does not merge ambiguous legacy records when two different memberIds share the same name', () => {
    const records: WorklogRecord[] = [
      makeRecord({ requestId: 'WL-A', workDate: '2026-11-01', memberId: 'mem_a', memberName: '同名 太郎', workMinutes: 30 }),
      makeRecord({ requestId: 'WL-B', workDate: '2026-12-01', memberId: 'mem_b', memberName: '同名 太郎', workMinutes: 60 }),
      makeRecord({ requestId: 'WL-LEGACY', workDate: '2026-12-02', memberId: '', memberName: '同名 太郎', workMinutes: 20 }),
    ];

    const resolver = buildMemberResolver(records, []);
    const decAll = filterSummaryRecords(records, '2026-12', 'ALL', [], resolver);
    const byMember = groupSummaryRecords(decAll, (r) => [r.memberId, r.memberName], {
      customKeyResolver: resolver,
    });

    expect(byMember.map((r) => [r.id, r.minutes])).toEqual([
      ['id:mem_b', 60],
      ['name:同名 太郎', 20],
    ]);

    const filteredB = filterSummaryRecords(records, '2026-12', 'id:mem_b', [], resolver);
    expect(filteredB.reduce((s, r) => s + r.workMinutes, 0)).toBe(60);
  });

  it('builds member choices including active zero-log members and excludes inactive members with only cancelled logs', () => {
    const records: WorklogRecord[] = [
      makeRecord({ requestId: 'WL-1', memberId: 'mem_01', memberName: '山田 旧姓' }),
      makeRecord({ requestId: 'WL-2', memberId: 'mem_03', memberName: '田中 健太', status: 'cancelled' }),
    ];

    const choices = buildMemberChoices(records, masterMembers);
    expect(choices).toEqual([
      { key: 'id:mem_01', label: '山田 太郎' },
      { key: 'id:mem_02', label: '鈴木 花子' },
    ]);
  });

  it('keeps same-named subcategories under different categories separate and handles partial/empty IDs safely', () => {
    const records: WorklogRecord[] = [
      makeRecord({
        requestId: 'WL-1',
        categoryId: 'cat_plan',
        categoryName: '企画・調査',
        subcategoryId: 'sub_plan_4',
        subcategoryName: 'その他',
        workMinutes: 40,
      }),
      makeRecord({
        requestId: 'WL-2',
        categoryId: 'cat_ops',
        categoryName: '運用・検証',
        subcategoryId: 'sub_ops_4',
        subcategoryName: 'その他',
        workMinutes: 80,
      }),
      makeRecord({
        requestId: 'WL-3',
        categoryId: '',
        categoryName: '運用・検証',
        subcategoryId: 'sub_ops_4',
        subcategoryName: 'その他',
        workMinutes: 20,
      }),
      makeRecord({
        requestId: 'WL-4',
        categoryId: '',
        categoryName: '',
        subcategoryId: '',
        subcategoryName: '',
        workMinutes: 0,
      }),
    ];

    const grouped = groupSummaryRecords(records, subcategoryKeyFn);
    expect(grouped).toHaveLength(3);
    expect(grouped[0]).toMatchObject({ label: '運用・検証 / その他', minutes: 100, count: 2 });
    expect(grouped[1]).toMatchObject({ label: '企画・調査 / その他', minutes: 40, count: 1 });
    expect(grouped[2]).toMatchObject({ label: '未分類 / 未分類', minutes: 0, count: 1 });
  });
});
