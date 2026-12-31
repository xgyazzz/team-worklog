import { describe, expect, it } from 'vitest';
import type { DraftEntry, WorklogRecord } from '../types';
import {
  buildOverlapSignature,
  collectUnacknowledgedOverlaps,
  findOverlappingWorklogs,
  formatConflictLine,
  isSameMember,
  parseClockToMinutes,
  parseIsoDateToDayNumber,
} from './overlap';

const member = { id: 'mem_01', name: '山田 太郎' };

function makeRecord(overrides: Partial<WorklogRecord> = {}): WorklogRecord {
  return {
    requestId: 'WL-req-1',
    submittedAt: '2026-12-31T10:00:00+09:00',
    workDate: '2026-12-31',
    memberId: 'mem_01',
    memberName: '山田 太郎',
    projectName: '案件A',
    categoryName: '開発',
    subcategoryName: '実装',
    startTime: '19:00',
    endTime: '20:00',
    breakMinutes: 0,
    workMinutes: 60,
    memo: '機能実装',
    artifactUrl: '',
    dailyNote: '',
    status: 'active',
    ...overrides,
  };
}

function makeDraft(overrides: Partial<DraftEntry> = {}): DraftEntry {
  return {
    id: 'draft-1',
    projectId: 'pj_01',
    projectName: '案件A',
    categoryId: 'cat_dev',
    categoryName: '開発',
    subcategoryId: 'sub_1',
    subcategoryName: '実装',
    startMinutes: 19 * 60,
    endMinutes: 20 * 60,
    breakMinutes: 0,
    workMinutes: 60,
    memo: '下書き作業',
    artifactUrl: '',
    ...overrides,
  };
}

describe('overlap utilities', () => {
  it('parses clock formats including GAS date strings, 9:00, and 28:00', () => {
    expect(parseClockToMinutes('9:00')).toBe(9 * 60);
    expect(parseClockToMinutes('19:00')).toBe(19 * 60);
    expect(parseClockToMinutes("'25:30")).toBe(25 * 60 + 30);
    expect(parseClockToMinutes('28:00')).toBe(28 * 60);
    expect(parseClockToMinutes('Sun Dec 31 1899 09:15:00 GMT+0900 (日本標準時)')).toBe(9 * 60 + 15);
    expect(parseClockToMinutes('19:60')).toBeNull();
    expect(parseClockToMinutes('28:05')).toBeNull();
    expect(parseClockToMinutes('invalid')).toBeNull();
  });

  it('validates ISO dates strictly', () => {
    expect(parseIsoDateToDayNumber('2026-12-31')).not.toBeNull();
    expect(parseIsoDateToDayNumber('2026-02-30')).toBeNull();
    expect(parseIsoDateToDayNumber('bad-date')).toBeNull();
  });

  it('detects overlapping records on the same day and ignores touching boundaries', () => {
    const records = [makeRecord({ startTime: '19:00', endTime: '20:00' })];

    // Touching before & after -> no overlap
    expect(
      findOverlappingWorklogs({
        workDate: '2026-12-31',
        startMinutes: 18 * 60,
        endMinutes: 19 * 60,
        member,
        records,
        draftEntries: [],
      })
    ).toHaveLength(0);
    expect(
      findOverlappingWorklogs({
        workDate: '2026-12-31',
        startMinutes: 20 * 60,
        endMinutes: 21 * 60,
        member,
        records,
        draftEntries: [],
      })
    ).toHaveLength(0);

    // Partial & containing overlaps -> detected
    expect(
      findOverlappingWorklogs({
        workDate: '2026-12-31',
        startMinutes: 19 * 60 + 30,
        endMinutes: 20 * 60 + 30,
        member,
        records,
        draftEntries: [],
      })
    ).toHaveLength(1);
    expect(
      findOverlappingWorklogs({
        workDate: '2026-12-31',
        startMinutes: 18 * 60 + 30,
        endMinutes: 20 * 60 + 30,
        member,
        records,
        draftEntries: [],
      })
    ).toHaveLength(1);
  });

  it('detects late-night overlaps crossing midnight and ignores 2+ days apart', () => {
    const prevNight = makeRecord({
      requestId: 'WL-prev',
      workDate: '2026-12-30',
      startTime: '23:00',
      endTime: '26:00', // 12/31 02:00
    });
    const twoDaysAgo = makeRecord({
      requestId: 'WL-old',
      workDate: '2026-12-29',
      startTime: '24:00',
      endTime: '28:00',
    });

    // Next day 01:00-02:30 overlaps 12/30 23:00-26:00, not 12/29
    const conflicts = findOverlappingWorklogs({
      workDate: '2026-12-31',
      startMinutes: 1 * 60,
      endMinutes: 2 * 60 + 30,
      member,
      records: [prevNight, twoDaysAgo],
      draftEntries: [],
    });
    expect(conflicts).toHaveLength(1);
    expect(formatConflictLine(conflicts[0], '2026-12-31')).toContain('2026-12-30 23:00〜26:00');

    // Next day 02:00-03:00 touches boundary -> no overlap
    expect(
      findOverlappingWorklogs({
        workDate: '2026-12-31',
        startMinutes: 2 * 60,
        endMinutes: 3 * 60,
        member,
        records: [prevNight],
        draftEntries: [],
      })
    ).toHaveLength(0);

    // Reverse direction: late-night entry on 12/30 (24:00-28:00) overlaps 12/31 01:30-02:30
    const nextMorning = makeRecord({
      requestId: 'WL-next',
      workDate: '2026-12-31',
      startTime: '01:30',
      endTime: '02:30',
      status: undefined,
    });
    expect(
      findOverlappingWorklogs({
        workDate: '2026-12-30',
        startMinutes: 24 * 60,
        endMinutes: 28 * 60,
        member,
        records: [nextMorning],
        draftEntries: [],
      })
    ).toHaveLength(1);
  });

  it('ignores cancelled records, other members, and malformed rows, while matching legacy rows by name', () => {
    const records = [
      makeRecord({ requestId: 'WL-cancelled', status: 'cancelled' }),
      makeRecord({ requestId: 'WL-other', memberId: 'mem_02', memberName: '佐藤 花子' }),
      makeRecord({ requestId: 'WL-bad-time', startTime: 'invalid', endTime: '20:00' }),
      makeRecord({
        requestId: 'WL-legacy',
        memberId: '   ',
        memberName: '山田 太郎',
        workDate: '2026-12-31 ',
        startTime: '19:15',
        endTime: '19:45',
      }),
    ];

    expect(isSameMember(records[3], member)).toBe(true);
    const conflicts = findOverlappingWorklogs({
      workDate: '2026-12-31',
      startMinutes: 19 * 60,
      endMinutes: 20 * 60,
      member,
      records,
      draftEntries: [],
    });
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].conflictKey).toContain('WL-legacy');
    expect(conflicts[0].workDate).toBe('2026-12-31');
  });

  it('produces unique conflictKeys when identical rows exist inside the same requestId', () => {
    const records = [
      makeRecord({ requestId: 'WL-same', categoryName: '開発', memo: '同じメモ' }),
      makeRecord({ requestId: 'WL-same', categoryName: '調査', memo: '同じメモ' }),
      makeRecord({ requestId: 'WL-same', categoryName: '運用', memo: '同じメモ' }),
    ];

    const conflicts = findOverlappingWorklogs({
      workDate: '2026-12-31',
      startMinutes: 19 * 60,
      endMinutes: 20 * 60,
      member,
      records,
      draftEntries: [],
    });
    expect(conflicts).toHaveLength(3);
    const keys = new Set(conflicts.map((c) => c.conflictKey));
    expect(keys.size).toBe(3);
  });

  it('sanitizes control characters and truncates surrogate pairs safely in formatConflictLine', () => {
    const line = formatConflictLine(
      {
        source: 'record',
        conflictKey: 'k1',
        workDate: '2026-12-31',
        startTime: '19:00',
        endTime: '20:00',
        projectName: '案件\nA',
        memo: 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふ\r\n🚀終了',
      },
      '2026-12-31'
    );
    expect(line).not.toContain('\n');
    expect(line).not.toContain('\r');
    expect(line).toContain('[案件 A]');
    expect(line).toContain('はひふ…');

    const emojiCut = formatConflictLine(
      {
        source: 'record',
        conflictKey: 'k2',
        workDate: '2026-12-31',
        startTime: '19:00',
        endTime: '20:00',
        projectName: '案件A',
        memo: '😀'.repeat(30),
      },
      '2026-12-31'
    );
    // Ensure valid UTF-16 without unpaired surrogates
    expect(emojiCut).toContain(`${'😀'.repeat(28)}…`);
    expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(emojiCut)).toBe(false);
  });

  it('tracks symmetric draft-pair acknowledgments and resets naturally when drafts/date/member change', () => {
    const d1 = makeDraft({ id: 'd1', startMinutes: 19 * 60, endMinutes: 20 * 60 });
    const d2Base = makeDraft({ id: 'd2', startMinutes: 19 * 60 + 30, endMinutes: 20 * 60 + 30 });

    // Acknowledge d2 against d1 when adding d2
    const conflictsAtAdd = findOverlappingWorklogs({
      workDate: '2026-12-31',
      startMinutes: d2Base.startMinutes,
      endMinutes: d2Base.endMinutes,
      member,
      records: [],
      draftEntries: [d1],
    });
    expect(conflictsAtAdd).toHaveLength(1);
    const sig = buildOverlapSignature(member.id, '2026-12-31', d2Base, conflictsAtAdd[0]);
    const d2 = { ...d2Base, acknowledgedOverlapKeys: [sig] };

    // At submit time, d1 -> d2 is also considered acknowledged (no duplicate dialog!)
    expect(collectUnacknowledgedOverlaps([d1, d2], member, '2026-12-31', [])).toHaveLength(0);

    // Changing workDate or member re-triggers warning
    expect(collectUnacknowledgedOverlaps([d1, d2], member, '2026-12-30', [])).toHaveLength(1);
    expect(
      collectUnacknowledgedOverlaps([d1, d2], { id: 'mem_02', name: '佐藤 花子' }, '2026-12-31', [])
    ).toHaveLength(1);

    // Removing d1 and adding a new d3 at the same time re-triggers warning
    const d3 = makeDraft({ id: 'd3', startMinutes: 19 * 60, endMinutes: 20 * 60 });
    expect(collectUnacknowledgedOverlaps([d2, d3], member, '2026-12-31', [])).toHaveLength(1);

    // Unacknowledged pair added without member selected -> warns exactly once after member selected
    const u1 = makeDraft({ id: 'u1', startMinutes: 10 * 60, endMinutes: 11 * 60 });
    const u2 = makeDraft({ id: 'u2', startMinutes: 10 * 60 + 30, endMinutes: 11 * 60 + 30 });
    expect(collectUnacknowledgedOverlaps([u1, u2], member, '2026-12-31', [])).toHaveLength(1);
  });
});
