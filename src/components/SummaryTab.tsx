import { useMemo, useState } from 'react';
import type { MemberOption, WorklogRecord } from '../types';
import { formatDurationJapanese, getTodayIsoDate } from '../utils/time';
import {
  buildMemberChoices,
  buildMemberResolver,
  filterSummaryRecords,
  groupSummaryRecords,
  subcategoryKeyFn,
  type SummaryGroupRow,
} from '../utils/summary';

interface SummaryTabProps {
  records: WorklogRecord[];
  members?: MemberOption[];
}

export function SummaryTab({ records, members = [] }: SummaryTabProps) {
  const [targetMonth, setTargetMonth] = useState<string>(getTodayIsoDate().slice(0, 7));
  const [selectedMemberKey, setSelectedMemberKey] = useState<string>('ALL');

  const memberResolver = useMemo(
    () => buildMemberResolver(records, members),
    [records, members]
  );

  const memberChoices = useMemo(
    () => buildMemberChoices(records, members, memberResolver),
    [records, members, memberResolver]
  );

  const memberNameOverrides = useMemo(
    () => new Map(members.map((m) => [m.id, m.name])),
    [members]
  );

  const effectiveMemberKey = useMemo(() => {
    if (selectedMemberKey === 'ALL') return 'ALL';
    return memberChoices.some((c) => c.key === selectedMemberKey) ? selectedMemberKey : 'ALL';
  }, [selectedMemberKey, memberChoices]);

  const selectedMemberLabel = useMemo(() => {
    if (effectiveMemberKey === 'ALL') return '';
    return memberChoices.find((c) => c.key === effectiveMemberKey)?.label || '';
  }, [effectiveMemberKey, memberChoices]);

  const filteredRecords = useMemo(
    () => filterSummaryRecords(records, targetMonth, effectiveMemberKey, members, memberResolver),
    [records, targetMonth, effectiveMemberKey, members, memberResolver]
  );

  const totalMinutes = useMemo(
    () => filteredRecords.reduce((sum, r) => sum + r.workMinutes, 0),
    [filteredRecords]
  );

  const byMember = useMemo(
    () =>
      groupSummaryRecords(filteredRecords, (r) => [r.memberId, r.memberName], {
        labelOverrides: memberNameOverrides,
        customKeyResolver: memberResolver,
      }),
    [filteredRecords, memberNameOverrides, memberResolver]
  );
  const byProject = useMemo(
    () => groupSummaryRecords(filteredRecords, (r) => [r.projectId, r.projectName]),
    [filteredRecords]
  );
  const byCategory = useMemo(
    () => groupSummaryRecords(filteredRecords, (r) => [r.categoryId, r.categoryName]),
    [filteredRecords]
  );
  const bySubcategory = useMemo(
    () => groupSummaryRecords(filteredRecords, subcategoryKeyFn),
    [filteredRecords]
  );

  const renderCard = (
    title: string,
    rows: SummaryGroupRow[],
    options?: { hint?: string; onRowClick?: (row: SummaryGroupRow) => void }
  ) => (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
        {options?.hint && <span className="text-[11px] text-slate-400">{options.hint}</span>}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">データがありません。</p>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const pct = totalMinutes > 0 ? Math.round((row.minutes / totalMinutes) * 100) : 0;
            const barWidth = Math.min(100, Math.max(0, pct));
            const content = (
              <>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                  <span className="min-w-0 break-words font-medium text-slate-800">
                    {row.label}
                  </span>
                  <span className="shrink-0 text-xs text-slate-500">
                    <strong className="text-sm text-slate-900">
                      {formatDurationJapanese(row.minutes)}
                    </strong>{' '}
                    （{row.count}件 / {barWidth}%）
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </>
            );
            if (options?.onRowClick) {
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => options.onRowClick?.(row)}
                  className="-mx-2 block w-[calc(100%+1rem)] cursor-pointer rounded-lg px-2 py-1 text-left transition hover:bg-teal-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40"
                >
                  {content}
                </button>
              );
            }
            return <div key={row.id}>{content}</div>;
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5">
            <label htmlFor="summary-month" className="text-xs font-medium text-slate-500">
              集計対象月
            </label>
            <input
              id="summary-month"
              type="month"
              value={targetMonth}
              onChange={(e) => setTargetMonth(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
            />
            {targetMonth && (
              <button
                type="button"
                onClick={() => setTargetMonth('')}
                className="cursor-pointer text-xs font-medium text-teal-700 hover:underline"
              >
                全期間表示
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <label htmlFor="summary-member" className="text-xs font-medium text-slate-500">
              メンバー
            </label>
            <select
              id="summary-member"
              value={effectiveMemberKey}
              onChange={(e) => setSelectedMemberKey(e.target.value)}
              className="h-9 max-w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
            >
              <option value="ALL">全員（チーム全体）</option>
              {memberChoices.map((choice) => (
                <option key={choice.key} value={choice.key}>
                  {choice.label}
                </option>
              ))}
            </select>
            {effectiveMemberKey !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedMemberKey('ALL')}
                className="cursor-pointer text-xs font-medium text-teal-700 hover:underline"
              >
                全員に戻す
              </button>
            )}
          </div>
        </div>

        <div className="text-right">
          <div className="text-xs text-slate-500">
            {effectiveMemberKey === 'ALL'
              ? 'チーム合計稼働'
              : `${selectedMemberLabel} の合計稼働`}
          </div>
          <div className="text-2xl font-bold text-teal-700">
            {formatDurationJapanese(totalMinutes)}
          </div>
          <div className="text-xs text-slate-400">全 {filteredRecords.length} 件</div>
        </div>
      </div>

      {effectiveMemberKey === 'ALL' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {renderCard('メンバー別', byMember, {
            hint: 'クリックで個人別表示',
            onRowClick: (row) => setSelectedMemberKey(row.id),
          })}
          {renderCard('プロジェクト別', byProject)}
          {renderCard('業務区分別', byCategory)}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {renderCard('プロジェクト別', byProject)}
          {renderCard('業務区分別', byCategory)}
          {renderCard('作業詳細（小区分）別', bySubcategory)}
        </div>
      )}
    </div>
  );
}
