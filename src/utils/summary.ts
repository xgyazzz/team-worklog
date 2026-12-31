import type { MemberOption, WorklogRecord } from '../types';

export interface SummaryGroupRow {
  id: string;
  label: string;
  minutes: number;
  count: number;
}

export interface SummaryMemberChoice {
  key: string;
  label: string;
}

function buildKnownIdMap(
  records: WorklogRecord[],
  keyFn: (r: WorklogRecord) => [string | undefined, string],
  seed?: Array<[string, string]>
): Map<string, Set<string>> {
  const known = new Map<string, Set<string>>();
  if (seed) {
    for (const [id, label] of seed) {
      if (!id || !label) continue;
      if (!known.has(label)) known.set(label, new Set());
      known.get(label)!.add(id);
    }
  }
  for (const r of records) {
    const [id, label] = keyFn(r);
    if (!id || !label) continue;
    if (!known.has(label)) known.set(label, new Set());
    known.get(label)!.add(id);
  }
  return known;
}

function resolveKey(
  id: string | undefined,
  label: string,
  known: Map<string, Set<string>>
): string {
  const candidates = known.get(label);
  const resolved = id || (candidates?.size === 1 ? [...candidates][0] : '');
  return resolved ? 'id:' + resolved : 'name:' + label;
}

export function buildMemberResolver(
  records: WorklogRecord[],
  masterMembers: MemberOption[] = []
): (r: WorklogRecord) => string {
  const activeRecords = records.filter((r) => r.status !== 'cancelled');
  const known = buildKnownIdMap(
    activeRecords,
    (r) => [r.memberId, r.memberName],
    masterMembers.map((m) => [m.id, m.name])
  );
  return (r: WorklogRecord) => resolveKey(r.memberId, r.memberName, known);
}

export function buildMemberChoices(
  records: WorklogRecord[],
  masterMembers: MemberOption[] = [],
  memberResolver?: (r: WorklogRecord) => string
): SummaryMemberChoice[] {
  const activeRecords = records.filter((r) => r.status !== 'cancelled');
  const resolveMemberKey = memberResolver || buildMemberResolver(activeRecords, masterMembers);
  const map = new Map<string, string>();

  // 1. Master members (active first, inactive added only if present in active records)
  const masterById = new Map<string, MemberOption>();
  for (const m of masterMembers) {
    masterById.set(m.id, m);
    if (m.active) {
      map.set('id:' + m.id, m.name);
    }
  }

  // 2. Members that appear in active worklog records (including past/inactive members)
  for (const r of activeRecords) {
    const key = resolveMemberKey(r);
    if (!map.has(key)) {
      const masterMatch = key.startsWith('id:') ? masterById.get(key.slice(3)) : undefined;
      map.set(key, masterMatch?.name || r.memberName || '未分類');
    }
  }

  return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
}

export function filterSummaryRecords(
  records: WorklogRecord[],
  targetMonth: string,
  memberKey: string,
  masterMembers: MemberOption[] = [],
  memberResolver?: (r: WorklogRecord) => string
): WorklogRecord[] {
  const activeRecords = records.filter((r) => r.status !== 'cancelled');
  const resolveMemberKey =
    memberKey && memberKey !== 'ALL'
      ? memberResolver || buildMemberResolver(activeRecords, masterMembers)
      : null;

  return activeRecords
    .filter((r) => (targetMonth ? r.workDate.startsWith(targetMonth) : true))
    .filter((r) => (resolveMemberKey ? resolveMemberKey(r) === memberKey : true));
}

export function groupSummaryRecords(
  records: WorklogRecord[],
  keyFn: (r: WorklogRecord) => [string | undefined, string],
  options?: {
    labelOverrides?: Map<string, string>;
    seedKnown?: Array<[string, string]>;
    customKeyResolver?: (r: WorklogRecord) => string;
  }
): SummaryGroupRow[] {
  const map = new Map<string, SummaryGroupRow>();
  const known = options?.customKeyResolver
    ? null
    : buildKnownIdMap(records, keyFn, options?.seedKnown);

  for (const r of records) {
    const [id, rawLabel] = keyFn(r);
    const key = options?.customKeyResolver
      ? options.customKeyResolver(r)
      : resolveKey(id, rawLabel, known!);
    const preferredLabel =
      (key.startsWith('id:') ? options?.labelOverrides?.get(key.slice(3)) : undefined) ||
      rawLabel ||
      '未分類';
    const current = map.get(key) || {
      id: key,
      label: preferredLabel,
      minutes: 0,
      count: 0,
    };
    current.minutes += r.workMinutes;
    current.count += 1;
    map.set(key, current);
  }

  return Array.from(map.values()).sort((a, b) => b.minutes - a.minutes);
}

export function subcategoryKeyFn(r: WorklogRecord): [string | undefined, string] {
  const cat = r.categoryName || '未分類';
  const sub = r.subcategoryName || '未分類';
  const label = `${cat} / ${sub}`;
  const compositeId =
    r.categoryId && r.subcategoryId ? `${r.categoryId}::${r.subcategoryId}` : undefined;
  return [compositeId, label];
}
