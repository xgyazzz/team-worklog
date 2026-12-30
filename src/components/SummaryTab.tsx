import { useMemo, useState } from 'react';
import type { WorklogRecord } from '../types';
import { formatDurationJapanese, getTodayIsoDate } from '../utils/time';

interface SummaryTabProps {
  records: WorklogRecord[];
}

interface GroupRow {
  label: string;
  minutes: number;
  count: number;
}

function groupBy(records: WorklogRecord[], keyFn: (r: WorklogRecord) => string): GroupRow[] {
  const map = new Map<string, GroupRow>();
  for (const r of records) {
    const key = keyFn(r) || '未分類';
    const current = map.get(key) || { label: key, minutes: 0, count: 0 };
    current.minutes += r.workMinutes;
    current.count += 1;
    map.set(key, current);
  }
  return Array.from(map.values()).sort((a, b) => b.minutes - a.minutes);
}

export function SummaryTab({ records }: SummaryTabProps) {
  const [targetMonth, setTargetMonth] = useState<string>(getTodayIsoDate().slice(0, 7));

  const monthRecords = useMemo(
    () =>
      records
        .filter((r) => r.status !== 'cancelled')
        .filter((r) => (targetMonth ? r.workDate.startsWith(targetMonth) : true)),
    [records, targetMonth]
  );

  const totalMinutes = useMemo(
    () => monthRecords.reduce((sum, r) => sum + r.workMinutes, 0),
    [monthRecords]
  );

  const byMember = useMemo(
    () => groupBy(monthRecords, (r) => r.memberName),
    [monthRecords]
  );
  const byProject = useMemo(
    () => groupBy(monthRecords, (r) => r.projectName),
    [monthRecords]
  );
  const byCategory = useMemo(
    () => groupBy(monthRecords, (r) => r.categoryName),
    [monthRecords]
  );

  const renderCard = (title: string, rows: GroupRow[]) => (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <h3 className="mb-4 text-sm font-bold text-slate-800">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">データがありません。</p>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const pct = totalMinutes > 0 ? Math.round((row.minutes / totalMinutes) * 100) : 0;
            return (
              <div key={row.label}>
                <div className="mb-1 flex items-baseline justify-between text-sm">
                  <span className="font-medium text-slate-800">{row.label}</span>
                  <span className="text-xs text-slate-500">
                    <strong className="text-sm text-slate-900">
                      {formatDurationJapanese(row.minutes)}
                    </strong>{' '}
                    （{row.count}件 / {pct}%）
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all"
                    style={{ width: `${Math.max(pct, 2)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-500">集計対象月</label>
          <input
            type="month"
            value={targetMonth}
            onChange={(e) => setTargetMonth(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
          />
          {targetMonth && (
            <button
              type="button"
              onClick={() => setTargetMonth('')}
              className="text-xs font-medium text-teal-700 hover:underline"
            >
              全期間表示
            </button>
          )}
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">チーム合計稼働</div>
          <div className="text-2xl font-bold text-teal-700">
            {formatDurationJapanese(totalMinutes)}
          </div>
          <div className="text-xs text-slate-400">全 {monthRecords.length} 件</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {renderCard('メンバー別', byMember)}
        {renderCard('プロジェクト別', byProject)}
        {renderCard('業務区分別', byCategory)}
      </div>
    </div>
  );
}
