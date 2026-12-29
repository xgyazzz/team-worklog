import { useMemo, useState } from 'react';
import { Download, Link as LinkIcon } from 'lucide-react';
import type { WorklogRecord } from '../types';
import { formatDurationJapanese } from '../utils/time';
import { sanitizeSpreadsheetCell } from '../utils/sanitize';

interface HistoryTabProps {
  records: WorklogRecord[];
}

export function HistoryTab({ records }: HistoryTabProps) {
  const [memberFilter, setMemberFilter] = useState<string>('ALL');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [monthFilter, setMonthFilter] = useState<string>('');

  const members = useMemo(
    () => Array.from(new Set(records.map((r) => r.memberName))).sort(),
    [records]
  );
  const projects = useMemo(
    () => Array.from(new Set(records.map((r) => r.projectName))).sort(),
    [records]
  );

  const filtered = useMemo(() => {
    return records
      .filter((r) => (memberFilter === 'ALL' ? true : r.memberName === memberFilter))
      .filter((r) => (projectFilter === 'ALL' ? true : r.projectName === projectFilter))
      .filter((r) => (monthFilter ? r.workDate.startsWith(monthFilter) : true))
      .sort((a, b) =>
        b.workDate === a.workDate
          ? b.submittedAt.localeCompare(a.submittedAt)
          : b.workDate.localeCompare(a.workDate)
      );
  }, [records, memberFilter, projectFilter, monthFilter]);

  const totalMinutes = useMemo(
    () => filtered.reduce((sum, r) => sum + r.workMinutes, 0),
    [filtered]
  );

  const handleExportCsv = () => {
    const headers = [
      '申請ID',
      '対象日',
      'メンバー',
      'プロジェクト',
      '業務区分',
      '作業詳細',
      '開始',
      '終了',
      '休憩(分)',
      '実働(分)',
      '作業メモ',
      '成果物URL',
      '今日の一言',
    ];
    const rows = filtered.map((r) =>
      [
        r.requestId,
        r.workDate,
        r.memberName,
        r.projectName,
        r.categoryName,
        r.subcategoryName,
        r.startTime,
        r.endTime,
        String(r.breakMinutes),
        String(r.workMinutes),
        sanitizeSpreadsheetCell(r.memo),
        sanitizeSpreadsheetCell(r.artifactUrl),
        sanitizeSpreadsheetCell(r.dailyNote),
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',')
    );
    const bom = '\uFEFF';
    const csv = bom + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `worklog_${monthFilter || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              対象月
            </label>
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              メンバー
            </label>
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
            >
              <option value="ALL">全員</option>
              {members.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              プロジェクト
            </label>
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
            >
              <option value="ALL">すべて</option>
              {projects.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-slate-500">表示中合計（{filtered.length}件）</div>
            <div className="text-lg font-bold text-teal-700">
              {formatDurationJapanese(totalMinutes)}
            </div>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV出力
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5">対象日</th>
                <th className="px-4 py-2.5">メンバー</th>
                <th className="px-4 py-2.5">プロジェクト</th>
                <th className="px-4 py-2.5">業務区分 / 作業詳細</th>
                <th className="px-4 py-2.5">時間</th>
                <th className="px-4 py-2.5">実働</th>
                <th className="px-4 py-2.5">作業メモ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    該当する稼働履歴がありません。
                  </td>
                </tr>
              ) : (
                filtered.map((r, idx) => (
                  <tr key={`${r.requestId}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-700">
                      {r.workDate}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-800">
                      {r.memberName}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-semibold text-slate-800">
                      {r.projectName}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800">{r.categoryName}</div>
                      <div className="text-xs text-slate-500">{r.subcategoryName}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                      {r.startTime} 〜 {r.endTime}
                      {r.breakMinutes > 0 && `（休${r.breakMinutes}m）`}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-bold text-slate-900">
                      {formatDurationJapanese(r.workMinutes)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div>{r.memo}</div>
                      {r.artifactUrl && (
                        <a
                          href={r.artifactUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs text-teal-700 hover:underline"
                        >
                          <LinkIcon className="h-3 w-3" />
                          リンク
                        </a>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
