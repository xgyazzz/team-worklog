import type { DraftEntry, WorklogRecord } from '../types';
import { formatClockCell, formatMinutesToClock } from './time';

export interface OverlapConflict {
  source: 'record' | 'draft';
  conflictKey: string;
  draftId?: string;
  workDate: string;
  startTime: string;
  endTime: string;
  projectName: string;
  memo: string;
}

const MINUTES_PER_DAY = 24 * 60;

/**
 * 時刻文字列（HH:mm / '25:30 / GASの1899 Date文字列）を 00:00 起点の分数へ変換する
 */
export function parseClockToMinutes(raw: string): number | null {
  const clock = formatClockCell(raw);
  const match = clock.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || minutes < 0 || minutes >= 60) {
    return null;
  }
  const total = hours * 60 + minutes;
  if (total < 0 || total > 28 * 60) return null;
  return total;
}

/**
 * YYYY-MM-DD を UTC基準の通算日数へ変換する（厳密なカレンダー妥当性も検証）
 */
export function parseIsoDateToDayNumber(isoDate: string): number | null {
  const s = String(isoDate || '').trim();
  const match = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return Math.floor(ms / 86400000);
}

function intervalsOverlap(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && startB < endA;
}

export function isSameMember(
  record: Pick<WorklogRecord, 'memberId' | 'memberName'>,
  member: { id: string; name: string }
): boolean {
  const recId = String(record.memberId || '').trim();
  return recId ? recId === member.id : String(record.memberName || '').trim() === member.name;
}

export interface FindOverlapParams {
  workDate: string;
  startMinutes: number;
  endMinutes: number;
  member: { id: string; name: string } | null | undefined;
  records: WorklogRecord[];
  draftEntries: DraftEntry[];
  excludeDraftId?: string;
}

/**
 * 指定された作業時間帯と重なる有効な登録済みレコード・作業リスト内エントリを返す。
 * 24:00〜28:00 の深夜跨ぎも考慮し、前日・翌日のレコードとの重なりも検出する。
 */
export function findOverlappingWorklogs({
  workDate,
  startMinutes,
  endMinutes,
  member,
  records,
  draftEntries,
  excludeDraftId,
}: FindOverlapParams): OverlapConflict[] {
  if (!member || endMinutes <= startMinutes) return [];
  const normalizedTargetDate = String(workDate || '').trim();
  const targetDay = parseIsoDateToDayNumber(normalizedTargetDate);
  if (targetDay === null) return [];

  const targetStart = targetDay * MINUTES_PER_DAY + startMinutes;
  const targetEnd = targetDay * MINUTES_PER_DAY + endMinutes;
  const conflicts: OverlapConflict[] = [];
  const keyCounts = new Map<string, number>();

  for (const r of records) {
    if (r.status === 'cancelled') continue;
    if (!isSameMember(r, member)) continue;

    const recordDate = String(r.workDate || '').trim();
    const rDay = parseIsoDateToDayNumber(recordDate);
    if (rDay === null || Math.abs(rDay - targetDay) > 1) continue;

    const rStartMin = parseClockToMinutes(r.startTime);
    const rEndMin = parseClockToMinutes(r.endTime);
    if (rStartMin === null || rEndMin === null || rEndMin <= rStartMin) continue;

    const rStart = rDay * MINUTES_PER_DAY + rStartMin;
    const rEnd = rDay * MINUTES_PER_DAY + rEndMin;
    if (!intervalsOverlap(targetStart, targetEnd, rStart, rEnd)) continue;

    const startLabel = formatMinutesToClock(rStartMin);
    const endLabel = formatMinutesToClock(rEndMin);
    const baseKey = `record:${r.requestId}:${recordDate}:${startLabel}-${endLabel}:${r.projectId || r.projectName}:${r.memo}`;
    const count = (keyCounts.get(baseKey) || 0) + 1;
    keyCounts.set(baseKey, count);

    conflicts.push({
      source: 'record',
      conflictKey: count === 1 ? baseKey : `${baseKey}#${count}`,
      workDate: recordDate,
      startTime: startLabel,
      endTime: endLabel,
      projectName: r.projectName,
      memo: r.memo,
    });
  }

  for (const d of draftEntries) {
    if (excludeDraftId && d.id === excludeDraftId) continue;
    if (d.endMinutes <= d.startMinutes) continue;

    const dStart = targetDay * MINUTES_PER_DAY + d.startMinutes;
    const dEnd = targetDay * MINUTES_PER_DAY + d.endMinutes;
    if (!intervalsOverlap(targetStart, targetEnd, dStart, dEnd)) continue;

    const startLabel = formatMinutesToClock(d.startMinutes);
    const endLabel = formatMinutesToClock(d.endMinutes);
    conflicts.push({
      source: 'draft',
      conflictKey: `draft:${d.id}:${startLabel}-${endLabel}`,
      draftId: d.id,
      workDate: normalizedTargetDate,
      startTime: startLabel,
      endTime: endLabel,
      projectName: d.projectName,
      memo: d.memo,
    });
  }

  return conflicts;
}

/**
 * 重複承諾状態を識別するためのシグネチャを生成する。
 * draft 同士の重複は順番に依存しない対称な署名にして、追加時承諾後の再確認を防ぐ。
 */
export function buildOverlapSignature(
  memberId: string,
  workDate: string,
  entry: Pick<DraftEntry, 'id' | 'startMinutes' | 'endMinutes'>,
  conflict: OverlapConflict
): string {
  const normalizedDate = String(workDate || '').trim();
  if (conflict.source === 'draft' && conflict.draftId) {
    const conflictRange = `${parseClockToMinutes(conflict.startTime) ?? conflict.startTime}-${parseClockToMinutes(conflict.endTime) ?? conflict.endTime}`;
    const entryRange = `${entry.startMinutes}-${entry.endMinutes}`;
    const pair = [
      `${entry.id}:${entryRange}`,
      `${conflict.draftId}:${conflictRange}`,
    ].sort();
    return `${memberId}|${normalizedDate}|draft-pair|${pair[0]}|${pair[1]}`;
  }
  return `${memberId}|${normalizedDate}|${entry.startMinutes}-${entry.endMinutes}|${conflict.conflictKey}`;
}

function sanitizeInlineText(raw: string): string {
  return String(raw || '').replace(/[\r\n\t]+/g, ' ').trim();
}

export function formatConflictLine(conflict: OverlapConflict, targetWorkDate: string): string {
  const normalizedTarget = String(targetWorkDate || '').trim();
  const sourceLabel = conflict.source === 'draft' ? '入力中リスト' : '登録済';
  const datePrefix = conflict.workDate !== normalizedTarget ? `${conflict.workDate} ` : '';
  const memoText = sanitizeInlineText(conflict.memo);
  const chars = Array.from(memoText);
  const shortMemo = chars.length > 28 ? `${chars.slice(0, 28).join('')}…` : memoText;
  const projectText = sanitizeInlineText(conflict.projectName);
  const project = projectText ? ` [${projectText}]` : '';
  return `・${sourceLabel}：${datePrefix}${conflict.startTime}〜${conflict.endTime}${project}${shortMemo ? ` ${shortMemo}` : ''}`;
}

/**
 * 送信時の未承諾重複メッセージ一覧を収集する（draft 同士の重複は1ペア1回にまとめる）
 */
export function collectUnacknowledgedOverlaps(
  entries: DraftEntry[],
  member: { id: string; name: string },
  workDate: string,
  records: WorklogRecord[]
): string[] {
  const acknowledgedSet = new Set<string>();
  for (const entry of entries) {
    for (const key of entry.acknowledgedOverlapKeys || []) {
      acknowledgedSet.add(key);
    }
  }

  const lines: string[] = [];
  const seenDraftPairs = new Set<string>();

  for (const entry of entries) {
    const conflicts = findOverlappingWorklogs({
      workDate,
      startMinutes: entry.startMinutes,
      endMinutes: entry.endMinutes,
      member,
      records,
      draftEntries: entries,
      excludeDraftId: entry.id,
    });

    for (const c of conflicts) {
      const sig = buildOverlapSignature(member.id, workDate, entry, c);
      if (acknowledgedSet.has(sig)) continue;

      if (c.source === 'draft' && c.draftId) {
        const pairKey = [entry.id, c.draftId].sort().join('|');
        if (seenDraftPairs.has(pairKey)) continue;
        seenDraftPairs.add(pairKey);
      }

      const entryRange = `${formatMinutesToClock(entry.startMinutes)}〜${formatMinutesToClock(entry.endMinutes)}`;
      lines.push(
        `[今回の作業 ${entryRange}] ${formatConflictLine(c, workDate).replace(/^・/, '↔ ')}`
      );
    }
  }

  return lines;
}
