import { useMemo, useState } from 'react';
import { Download, Link as LinkIcon, RotateCcw, Trash2 } from 'lucide-react';
import type { WorklogRecord } from '../types';
import { formatClockCell, formatDurationJapanese } from '../utils/time';
import { sanitizeSpreadsheetCell } from '../utils/sanitize';

interface HistoryTabProps {
  records: WorklogRecord[];
  currentMemberName?: string;
  onCancelRequest: (requestId: string) => Promise<void>;
  onPurgeRequest: (requestId: string) => Promise<void>;
}

export function HistoryTab({
  records,
  currentMemberName,
  onCancelRequest,
  onPurgeRequest,
}: HistoryTabProps) {
  const [memberFilter, setMemberFilter] = useState<string>('ALL');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [showCancelled, setShowCancelled] = useState<boolean>(true);
  const [busyId, setBusyId] = useState<string>('');
  const [actionError, setActionError] = useState<string>('');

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
      .filter((r) => (showCancelled ? true : r.status !== 'cancelled'))
      .filter((r) => (memberFilter === 'ALL' ? true : r.memberName === memberFilter))
      .filter((r) => (projectFilter === 'ALL' ? true : r.projectName === projectFilter))
      .filter((r) => (monthFilter ? r.workDate.startsWith(monthFilter) : true))
      .sort((a, b) =>
        b.workDate === a.workDate
          ? b.submittedAt.localeCompare(a.submittedAt)
          : b.workDate.localeCompare(a.workDate)
      );
  }, [records, memberFilter, projectFilter, monthFilter, showCancelled]);

  const activeFiltered = useMemo(
    () => filtered.filter((r) => r.status !== 'cancelled'),
    [filtered]
  );

  const totalMinutes = useMemo(
    () => activeFiltered.reduce((sum, r) => sum + r.workMinutes, 0),
    [activeFiltered]
  );

  const handleCancel = async (record: WorklogRecord) => {
    setActionError('');
    const otherMemberNotice =
      currentMemberName && record.memberName !== currentMemberName
        ? `⚠️ 現在選択中の「${currentMemberName}」さんではなく、「${record.memberName}」さんの申請です。\n\n`
        : '';
    const ok = window.confirm(
      `${otherMemberNotice}以下の申請を取り消しますか？\n\n日付：${record.workDate}\nメンバー：${record.memberName}\n申請ID：${record.requestId}\n\n※ 同じ申請IDでまとめて登録した項目もあわせて「取消済」になり、集計から除外されます。`
    );
    if (!ok) return;
    setBusyId(record.requestId);
    try {
      await onCancelRequest(record.requestId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '取り消しに失敗しました。');
    } finally {
      setBusyId('');
    }
  };

  const handlePurge = async (record: WorklogRecord) => {
    setActionError('');
    const otherMemberNotice =
      currentMemberName && record.memberName !== currentMemberName
        ? `⚠️ 現在選択中の「${currentMemberName}」さんではなく、「${record.memberName}」さんの申請です。\n\n`
        : '';
    const ok = window.confirm(
      `${otherMemberNotice}取消済みの申請（${record.requestId}）を一覧とスプレッドシートから完全に削除しますか？\n\n※ この操作は元に戻せません。`
    );
    if (!ok) return;
    setBusyId(record.requestId);
    try {
      await onPurgeRequest(record.requestId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '完全削除に失敗しました。');
    } finally {
      setBusyId('');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      '申請ID',
      'ステータス',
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
        r.status === 'cancelled' ? '取消済' : '有効',
        r.workDate,
        r.memberName,
        r.projectName,
        r.categoryName,
        r.subcategoryName,
        formatClockCell(r.startTime),
        formatClockCell(r.endTime),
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
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showCancelled}
              onChange={(e) => setShowCancelled(e.target.checked)}
              className="h-3.5 w-3.5 accent-teal-700"
            />
            取消済を表示
          </label>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-slate-500">
              有効合計（{activeFiltered.length}件）
            </div>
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

      {actionError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {actionError}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5">対象日</th>
                <th className="px-4 py-2.5">メンバー</th>
                <th className="px-4 py-2.5">プロジェクト</th>
                <th className="px-4 py-2.5">業務区分 / 作業詳細</th>
                <th className="px-4 py-2.5">時間</th>
                <th className="px-4 py-2.5">実働</th>
                <th className="px-4 py-2.5">作業メモ</th>
                <th className="px-4 py-2.5 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    該当する稼働履歴がありません。
                  </td>
                </tr>
              ) : (
                filtered.map((r, idx) => {
                  const isCancelled = r.status === 'cancelled';
                  const isBusy = busyId === r.requestId;
                  return (
                    <tr
                      key={`${r.requestId}-${idx}`}
                      className={
                        isCancelled
                          ? 'bg-slate-50/90 text-slate-400'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="px-4 py-3 whitespace-nowrap font-medium">
                        <div className={isCancelled ? 'line-through' : 'text-slate-700'}>
                          {r.workDate}
                        </div>
                        {isCancelled && (
                          <span className="mt-0.5 inline-block rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            取消済
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 whitespace-nowrap ${
                          isCancelled ? 'line-through' : 'text-slate-800'
                        }`}
                      >
                        {r.memberName}
                      </td>
                      <td
                        className={`px-4 py-3 whitespace-nowrap font-semibold ${
                          isCancelled ? 'line-through' : 'text-slate-800'
                        }`}
                      >
                        {r.projectName}
                      </td>
                      <td className={`px-4 py-3 ${isCancelled ? 'line-through' : ''}`}>
                        <div className={isCancelled ? '' : 'text-slate-800'}>
                          {r.categoryName}
                        </div>
                        <div className="text-xs text-slate-400">{r.subcategoryName}</div>
                      </td>
                      <td
                        className={`px-4 py-3 whitespace-nowrap text-xs ${
                          isCancelled ? 'line-through' : 'text-slate-600'
                        }`}
                      >
                        {formatClockCell(r.startTime)} 〜 {formatClockCell(r.endTime)}
                        {r.breakMinutes > 0 && `（休${r.breakMinutes}m）`}
                      </td>
                      <td
                        className={`px-4 py-3 whitespace-nowrap font-bold ${
                          isCancelled ? 'line-through' : 'text-slate-900'
                        }`}
                      >
                        {formatDurationJapanese(r.workMinutes)}
                      </td>
                      <td className={`px-4 py-3 ${isCancelled ? 'line-through' : 'text-slate-700'}`}>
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
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {isCancelled ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handlePurge(r)}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {isBusy ? '削除中...' : '完全削除'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleCancel(r)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {isBusy ? '処理中...' : '取り消し'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
