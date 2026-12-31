import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Info,
  Link as LinkIcon,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import type { DraftEntry, MasterConfig, SubmitPayload, WorklogRecord } from '../types';
import {
  BREAK_TIME_OPTIONS,
  calcWorkMinutes,
  END_TIME_OPTIONS,
  formatDurationCompact,
  formatDurationJapanese,
  formatMinutesToClock,
  isSameYearMonth,
  START_TIME_OPTIONS,
} from '../utils/time';
import { isSafeHttpUrl } from '../utils/sanitize';
import {
  buildOverlapSignature,
  collectUnacknowledgedOverlaps,
  findOverlappingWorklogs,
  formatConflictLine,
  isSameMember,
  type OverlapConflict,
} from '../utils/overlap';

interface RegisterTabProps {
  master: MasterConfig;
  records: WorklogRecord[];
  selectedMemberId: string;
  onSelectMember: (memberId: string) => void;
  workDate: string;
  onChangeWorkDate: (date: string) => void;
  onSubmit: (payload: SubmitPayload) => Promise<{
    requestId: string;
    slackPreview: string;
    slackNotified: boolean;
    notification?: string;
    alreadyCancelled?: boolean;
    mode: 'gas' | 'demo';
  }>;
  onCancelRequest: (requestId: string) => Promise<void>;
  isSubmitting: boolean;
}

export function RegisterTab({
  master,
  records,
  selectedMemberId,
  onSelectMember,
  workDate,
  onChangeWorkDate,
  onSubmit,
  onCancelRequest,
  isSubmitting,
}: RegisterTabProps) {
  const activeMembers = useMemo(
    () => master.members.filter((m) => m.active),
    [master.members]
  );
  const activeProjects = useMemo(
    () => master.projects.filter((p) => p.active),
    [master.projects]
  );
  const activeCategories = useMemo(
    () =>
      master.categories
        .filter((c) => c.active)
        .map((c) => ({
          ...c,
          subcategories: c.subcategories.filter((s) => s.active),
        }))
        .filter((c) => c.subcategories.length > 0),
    [master.categories]
  );

  const [draftEntries, setDraftEntries] = useState<DraftEntry[]>([]);
  const [projectId, setProjectId] = useState<string>(activeProjects[0]?.id || '');
  const [categoryId, setCategoryId] = useState<string>(activeCategories[0]?.id || '');
  const [subcategoryId, setSubcategoryId] = useState<string>(
    activeCategories[0]?.subcategories[0]?.id || ''
  );
  const [startMinutes, setStartMinutes] = useState<number>(19 * 60);
  const [endMinutes, setEndMinutes] = useState<number>(20 * 60);
  const [breakMinutes, setBreakMinutes] = useState<number>(0);
  const [memo, setMemo] = useState<string>('');
  const [artifactUrl, setArtifactUrl] = useState<string>('');
  const [dailyNote, setDailyNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const [lastSubmitted, setLastSubmitted] = useState<{
    requestId: string;
    slackPreview: string;
    slackNotified: boolean;
    notification?: string;
    alreadyCancelled?: boolean;
    mode: 'gas' | 'demo';
  } | null>(null);

  const effectiveProjectId = activeProjects.some((p) => p.id === projectId)
    ? projectId
    : activeProjects[0]?.id || '';
  const effectiveCategory =
    activeCategories.find((c) => c.id === categoryId) || activeCategories[0];
  const effectiveSubcategoryId = effectiveCategory?.subcategories.some(
    (s) => s.id === subcategoryId
  )
    ? subcategoryId
    : effectiveCategory?.subcategories[0]?.id || '';

  const durationCheck = useMemo(
    () => calcWorkMinutes(startMinutes, endMinutes, breakMinutes),
    [startMinutes, endMinutes, breakMinutes]
  );

  const selectedMember = useMemo(
    () => activeMembers.find((m) => m.id === selectedMemberId),
    [activeMembers, selectedMemberId]
  );

  const monthlyTotalMinutes = useMemo(() => {
    if (!selectedMember) return 0;
    return records
      .filter(
        (r) =>
          r.status !== 'cancelled' &&
          isSameMember(r, selectedMember) &&
          isSameYearMonth(r.workDate, workDate)
      )
      .reduce((sum, r) => sum + r.workMinutes, 0);
  }, [records, selectedMember, workDate]);

  const draftTotalMinutes = useMemo(
    () => draftEntries.reduce((sum, e) => sum + e.workMinutes, 0),
    [draftEntries]
  );

  const currentOverlaps = useMemo(() => {
    if (!selectedMember || !durationCheck.valid) return [];
    return findOverlappingWorklogs({
      workDate,
      startMinutes,
      endMinutes,
      member: selectedMember,
      records,
      draftEntries,
    });
  }, [selectedMember, durationCheck.valid, workDate, startMinutes, endMinutes, records, draftEntries]);

  const draftRowOverlapMap = useMemo(() => {
    const map = new Map<string, OverlapConflict[]>();
    if (!selectedMember) return map;
    for (const item of draftEntries) {
      const conflicts = findOverlappingWorklogs({
        workDate,
        startMinutes: item.startMinutes,
        endMinutes: item.endMinutes,
        member: selectedMember,
        records,
        draftEntries,
        excludeDraftId: item.id,
      });
      if (conflicts.length > 0) {
        map.set(item.id, conflicts);
      }
    }
    return map;
  }, [selectedMember, draftEntries, workDate, records]);

  const handleCategoryChange = (nextCatId: string) => {
    setCategoryId(nextCatId);
    const cat = activeCategories.find((c) => c.id === nextCatId);
    if (cat && cat.subcategories[0]) {
      setSubcategoryId(cat.subcategories[0].id);
    }
  };

  const buildCurrentFormEntry = (): DraftEntry | null => {
    if (!durationCheck.valid) {
      setFormError(durationCheck.error || '時間帯を確認してください。');
      return null;
    }
    if (!memo.trim()) {
      setFormError('作業メモを入力してください。');
      return null;
    }
    if (!isSafeHttpUrl(artifactUrl)) {
      setFormError('成果物URLは http:// または https:// から始まる形式で入力してください。');
      return null;
    }
    const pj = activeProjects.find((p) => p.id === effectiveProjectId);
    const sub = effectiveCategory?.subcategories.find(
      (s) => s.id === effectiveSubcategoryId
    );
    if (!pj || !effectiveCategory || !sub) {
      setFormError('プロジェクトまたは業務区分を選択してください。');
      return null;
    }

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      projectId: pj.id,
      projectName: pj.name,
      categoryId: effectiveCategory.id,
      categoryName: effectiveCategory.name,
      subcategoryId: sub.id,
      subcategoryName: sub.name,
      startMinutes,
      endMinutes,
      breakMinutes,
      workMinutes: durationCheck.workMinutes,
      memo: memo.trim(),
      artifactUrl: artifactUrl.trim(),
    };
  };

  const confirmOverlapProceed = (
    targetLabel: string,
    lines: string[],
    actionLabel: string
  ): boolean => {
    const previewLines = lines.slice(0, 4);
    const extraCount = lines.length - previewLines.length;
    const message = [
      `${targetLabel}は、すでに記録されている作業と時間が重なっています。`,
      '',
      ...previewLines,
      ...(extraCount > 0 ? [`・ほか ${extraCount}件`] : []),
      '',
      `並行作業などでこのまま${actionLabel}しますか？`,
      '（時間を修正する場合は「キャンセル」を押してください）',
    ].join('\n');
    return window.confirm(message);
  };

  const handleAddDraft = () => {
    setFormError('');
    const entry = buildCurrentFormEntry();
    if (!entry) return;
    if (draftEntries.length >= 20) {
      setFormError('1回の登録は20件までです。');
      return;
    }
    let acknowledgedKeys: string[] | undefined;
    if (selectedMember && currentOverlaps.length > 0) {
      const rangeLabel = `${formatMinutesToClock(entry.startMinutes)}〜${formatMinutesToClock(entry.endMinutes)}`;
      const lines = currentOverlaps.map((c) => formatConflictLine(c, workDate));
      if (!confirmOverlapProceed(`選択した時間帯（${rangeLabel}）`, lines, 'リストに追加')) {
        return;
      }
      acknowledgedKeys = currentOverlaps.map((c) =>
        buildOverlapSignature(selectedMember.id, workDate, entry, c)
      );
    }
    const nextEntry = acknowledgedKeys ? { ...entry, acknowledgedOverlapKeys: acknowledgedKeys } : entry;
    setDraftEntries((prev) => [...prev, nextEntry]);
    setMemo('');
    setArtifactUrl('');
    // 次の作業を入れやすいように開始時刻を前回の終了時刻へ自動スライド（28:00未満のとき）
    if (endMinutes < 28 * 60) {
      setStartMinutes(endMinutes);
      setEndMinutes(Math.min(endMinutes + 60, 28 * 60));
    }
    setBreakMinutes(0);
  };

  const handleRemoveDraft = (id: string) => {
    setDraftEntries((prev) => prev.filter((item) => item.id !== id));
  };

  const buildPayloadForSubmit = (): { payload: SubmitPayload; entries: DraftEntry[] } | null => {
    setFormError('');
    if (!workDate || draftEntries.length > 20) {
      setFormError('対象日を選び、作業は1回20件以内で登録してください。');
      return null;
    }
    if (!selectedMember) {
      setFormError('メンバーを選択してください。');
      return null;
    }

    let entriesToSend = [...draftEntries];
    // リストが空でも、下のフォームに作業メモが入力されていれば1件報告としてそのまま送れる
    if (entriesToSend.length === 0) {
      const single = buildCurrentFormEntry();
      if (!single) return null;
      entriesToSend = [single];
    } else if (memo.trim()) {
      // リストに項目があり、さらにフォームにも入力途中のメモがある場合は自動追加せず注意喚起
      setFormError(
        '入力欄に未追加の作業メモがあります。「＋ 追加」を押してリストに入れてから登録するか、入力欄を空にしてください。'
      );
      return null;
    }

    return {
      entries: entriesToSend,
      payload: {
        memberId: selectedMember.id,
        memberName: selectedMember.name,
        workDate,
        dailyNote: dailyNote.trim(),
        entries: entriesToSend.map((e) => ({
          projectId: e.projectId,
          categoryId: e.categoryId,
          subcategoryId: e.subcategoryId,
          projectName: e.projectName,
          categoryName: e.categoryName,
          subcategoryName: e.subcategoryName,
          startTime: formatMinutesToClock(e.startMinutes),
          endTime: formatMinutesToClock(e.endMinutes),
          breakMinutes: e.breakMinutes,
          workMinutes: e.workMinutes,
          memo: e.memo,
          artifactUrl: e.artifactUrl,
        })),
      },
    };
  };

  const handleSubmit = async () => {
    const built = buildPayloadForSubmit();
    if (!built || !selectedMember) return;
    const { payload, entries } = built;

    const unackedLines = collectUnacknowledgedOverlaps(entries, selectedMember, workDate, records);
    if (unackedLines.length > 0) {
      if (!confirmOverlapProceed('登録しようとしている時間帯', unackedLines, '登録してSlack通知')) {
        return;
      }
    }

    try {
      const result = await onSubmit(payload);
      setLastSubmitted(result);
      setDraftEntries([]);
      setMemo('');
      setArtifactUrl('');
      setDailyNote('');
      setShowPreview(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '登録に失敗しました。');
    }
  };

  const previewPayload = useMemo<SubmitPayload | null>(() => {
    if (!selectedMember) return null;
    const list =
      draftEntries.length > 0
        ? draftEntries
        : memo.trim() && durationCheck.valid
          ? [
              {
                projectId: effectiveProjectId,
                categoryId: effectiveCategory?.id || "",
                subcategoryId: effectiveSubcategoryId,
                projectName:
                  activeProjects.find((p) => p.id === effectiveProjectId)?.name || '',
                categoryName: effectiveCategory?.name || '',
                subcategoryName:
                  effectiveCategory?.subcategories.find(
                    (s) => s.id === effectiveSubcategoryId
                  )?.name || '',
                startMinutes,
                endMinutes,
                breakMinutes,
                workMinutes: durationCheck.workMinutes,
                memo: memo.trim(),
                artifactUrl: artifactUrl.trim(),
              },
            ]
          : [];
    if (list.length === 0) return null;
    return {
      memberId: selectedMember.id,
      memberName: selectedMember.name,
      workDate,
      dailyNote: dailyNote.trim(),
      entries: list.map((e) => ({
        projectId: e.projectId,
        categoryId: e.categoryId,
        subcategoryId: e.subcategoryId,
        projectName: e.projectName,
        categoryName: e.categoryName,
        subcategoryName: e.subcategoryName,
        startTime: formatMinutesToClock(e.startMinutes),
        endTime: formatMinutesToClock(e.endMinutes),
        breakMinutes: e.breakMinutes,
        workMinutes: e.workMinutes,
        memo: e.memo,
        artifactUrl: e.artifactUrl,
      })),
    };
  }, [
    activeProjects,
    artifactUrl,
    breakMinutes,
    dailyNote,
    draftEntries,
    durationCheck.valid,
    durationCheck.workMinutes,
    effectiveCategory,
    effectiveProjectId,
    effectiveSubcategoryId,
    endMinutes,
    memo,
    selectedMember,
    startMinutes,
    workDate,
  ]);

  const isLastSubmittedCancelled = useMemo(() => {
    if (!lastSubmitted) return false;
    if (lastSubmitted.alreadyCancelled) return true;
    const matching = records.filter((r) => r.requestId === lastSubmitted.requestId);
    return matching.length > 0 && matching.every((r) => r.status === 'cancelled');
  }, [lastSubmitted, records]);

  const effectiveSummaryMinutes =
    draftEntries.length > 0
      ? draftTotalMinutes
      : memo.trim() && durationCheck.valid
        ? durationCheck.workMinutes
        : 0;

  return (
    <div className="space-y-5">
      {/* 上部バー：メンバー・対象日・対象月の累計稼働 */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label
              htmlFor="member-select"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              メンバー
            </label>
            <select
              id="member-select"
              value={selectedMember?.id || ''}
              onChange={(e) => onSelectMember(e.target.value)}
              className="h-10 min-w-[180px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-xs focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="">自分の名前を選択</option>
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="work-date"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              対象日（過去日の遡り入力可）
            </label>
            <input
              id="work-date"
              type="date"
              value={workDate}
              onChange={(e) => onChangeWorkDate(e.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-xs focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        <div className="text-left sm:text-right">
          <div className="text-xs font-medium text-slate-500">対象月の累計稼働</div>
          <div className="text-2xl font-bold tracking-tight text-slate-900">
            {formatDurationJapanese(monthlyTotalMinutes)}
          </div>
          <div className="text-xs text-slate-400">
            {workDate.slice(0, 7)}（月全体）
          </div>
        </div>
      </div>

      {/* 登録完了バナー */}
      {lastSubmitted && (
        <div className="rounded-xl border border-teal-200 bg-teal-50/80 p-4 text-sm text-teal-950">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
              <div>
                <div className="font-semibold">
                  {isLastSubmittedCancelled
                    ? `この申請はすでに取消済みです（申請ID: ${lastSubmitted.requestId}）`
                    : `稼働を登録しました（申請ID: ${lastSubmitted.requestId}）`}
                </div>
                <div className="mt-0.5 text-xs text-teal-800">
                  {isLastSubmittedCancelled
                    ? '新しく記録する場合は、このままもう一度「登録してSlackへ通知」を押してください。'
                    : lastSubmitted.mode === 'demo'
                      ? `デモモードのためブラウザ内に保存しました（本番GAS連携時は ${master.slackChannelLabel} へ自動通知されます）。`
                      : lastSubmitted.slackNotified
                        ? `スプレッドシートへ記録し、${master.slackChannelLabel} へ通知しました。`
                        : `登録済みです。Slack通知は「${lastSubmitted.notification || '未確認'}」です。再登録は不要です。`}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {!isLastSubmittedCancelled && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`申請ID ${lastSubmitted.requestId} を取り消しますか？`)) return;
                    try {
                      await onCancelRequest(lastSubmitted.requestId);
                      setLastSubmitted(null);
                    } catch (err) {
                      setFormError(err instanceof Error ? err.message : '取り消しに失敗しました。');
                    }
                  }}
                  className="rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  この申請を取り消す
                </button>
              )}
              <button
                type="button"
                onClick={() => setLastSubmitted(null)}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                閉じる
              </button>
            </div>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-teal-200/80 bg-white p-3 text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
            {lastSubmitted.slackPreview}
          </pre>
        </div>
      )}

      {/* 本日の作業リスト */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-800">
            本日の作業リスト
            {draftEntries.length > 0 && (
              <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700">
                {draftEntries.length}件
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-400">
            下のフォームから1件ずつ追加してまとめて登録できます（1件のみなら追加せずそのまま送信も可）
          </p>
        </div>

        {draftEntries.length === 0 ? (
          <div className="px-5 py-6 text-center text-sm text-slate-400">
            まだリストに作業は追加されていません。下のフォームから入力してください。
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">プロジェクト</th>
                  <th className="px-4 py-2.5">業務区分 / 作業詳細</th>
                  <th className="px-4 py-2.5">時間帯（休憩）</th>
                  <th className="px-4 py-2.5">実働</th>
                  <th className="px-4 py-2.5">作業メモ・成果物URL</th>
                  <th className="px-4 py-2.5 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {draftEntries.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-semibold text-slate-800">
                      {item.projectName}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{item.categoryName}</div>
                      <div className="text-xs text-slate-500">{item.subcategoryName}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div>
                        {formatMinutesToClock(item.startMinutes)} 〜{' '}
                        {formatMinutesToClock(item.endMinutes)}
                      </div>
                      <div className="text-xs text-slate-400">
                        休憩 {formatDurationCompact(item.breakMinutes)}
                      </div>
                      {draftRowOverlapMap.has(item.id) && (
                        <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          <AlertTriangle className="h-3 w-3" />
                          時間重複あり
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatDurationJapanese(item.workMinutes)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div>{item.memo}</div>
                      {item.artifactUrl && (
                        <a
                          href={item.artifactUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs text-teal-700 hover:underline"
                        >
                          <LinkIcon className="h-3 w-3" />
                          成果物リンク
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveDraft(item.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        削除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 作業を追加フォーム */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-800">作業を追加</h2>
          <p className="text-xs text-slate-400">
            業務区分を選ぶと作業詳細の候補が自動で切り替わります
          </p>
        </div>

        {/* 1段目：プロジェクト・大区分・小区分 */}
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <div>
            <label
              htmlFor="project-select"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              プロジェクト
            </label>
            <select
              id="project-select"
              value={effectiveProjectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              {activeProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="category-select"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              業務区分（大区分）
            </label>
            <select
              id="category-select"
              value={effectiveCategory?.id || ''}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              {activeCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="subcategory-select"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              作業詳細（小区分）
            </label>
            <select
              id="subcategory-select"
              value={effectiveSubcategoryId}
              onChange={(e) => setSubcategoryId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              {(effectiveCategory?.subcategories || []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* プロジェクト使い分けの補足 */}
        {master.projectGuideText && (
          <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
            <span>{master.projectGuideText}</span>
          </div>
        )}

        {/* 2段目：時間・休憩・実働・作業メモ・追加ボタン */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-12">
          <div className="lg:col-span-2">
            <label
              htmlFor="start-time"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              開始
            </label>
            <select
              id="start-time"
              value={startMinutes}
              onChange={(e) => setStartMinutes(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              {START_TIME_OPTIONS.map((opt) => (
                <option key={opt.minutes} value={opt.minutes}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="end-time"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              終了（25:30は翌1:30）
            </label>
            <select
              id="end-time"
              value={endMinutes}
              onChange={(e) => setEndMinutes(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              {END_TIME_OPTIONS.map((opt) => (
                <option key={opt.minutes} value={opt.minutes}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="break-time"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              休憩
            </label>
            <select
              id="break-time"
              value={breakMinutes}
              onChange={(e) => setBreakMinutes(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              {BREAK_TIME_OPTIONS.map((opt) => (
                <option key={opt.minutes} value={opt.minutes}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <div className="mb-1 text-xs font-medium text-slate-500">実働</div>
            <div
              className={`flex h-10 items-center justify-center rounded-lg border px-2 text-sm font-bold ${
                durationCheck.valid
                  ? 'border-slate-200 bg-slate-100 text-slate-900'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {durationCheck.valid
                ? formatDurationJapanese(durationCheck.workMinutes)
                : 'エラー'}
            </div>
          </div>

          <div className="col-span-2 sm:col-span-4 lg:col-span-4 flex items-end">
            <button
              type="button"
              onClick={handleAddDraft}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              リストに追加
            </button>
          </div>
        </div>

        {/* 3段目：作業メモ・成果物URL */}
        <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-8">
            <label
              htmlFor="work-memo"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              作業メモ（必須）
            </label>
            <input
              id="work-memo"
              type="text"
              maxLength={1000} value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="例：集計画面の絞り込み機能実装と単体テスト追加"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <div className="md:col-span-4">
            <label
              htmlFor="artifact-url"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              成果物URL（任意）
            </label>
            <input
              id="artifact-url"
              type="url"
              maxLength={1500} value={artifactUrl}
              onChange={(e) => setArtifactUrl(e.target.value)}
              placeholder="https://..."
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        {currentOverlaps.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
              <span>時間帯が重複しています（このまま追加・登録も可能です）</span>
            </div>
            <ul className="mt-1.5 space-y-0.5 pl-5 text-amber-800">
              {currentOverlaps.slice(0, 3).map((c) => (
                <li key={c.conflictKey}>{formatConflictLine(c, workDate)}</li>
              ))}
              {currentOverlaps.length > 3 && (
                <li>・ほか {currentOverlaps.length - 3}件と重複しています</li>
              )}
            </ul>
          </div>
        )}

        {formError && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}
      </section>

      {/* 下部サマリー＆送信バー */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="shrink-0 lg:min-w-[150px]">
            <div className="text-xs font-medium text-slate-500">本日の作業時間合計</div>
            <div className="text-2xl font-bold text-teal-700">
              {formatDurationJapanese(effectiveSummaryMinutes)}
            </div>
          </div>

          <div className="flex-1">
            <label
              htmlFor="daily-note"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              今日の一言（任意・{master.slackChannelLabel} 通知の末尾に反映）
            </label>
            <input
              id="daily-note"
              type="text"
              maxLength={500} value={dailyNote}
              onChange={(e) => setDailyNote(e.target.value)}
              placeholder="例：画面イメージの試作まで完了しました"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Eye className="h-4 w-4" />
              通知確認
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {isSubmitting ? '送信中...' : '登録してSlackへ通知'}
            </button>
          </div>
        </div>

        {showPreview && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="mb-2.5 text-xs font-semibold text-slate-600">
              Slack通知プレビュー（送信先：{master.slackChannelLabel}）
            </div>
            {!previewPayload ? (
              <p className="text-xs text-slate-500">
                作業を追加するとSlack通知のプレビューが表示されます。
              </p>
            ) : (
              <div className="rounded-md bg-white p-3.5 shadow-xs border-l-4 border-[#2eb886]">
                <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 text-sm">
                  <div>
                    <div className="text-xs font-bold text-slate-900">氏名</div>
                    <div className="mt-0.5 text-slate-800">{previewPayload.memberName}</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">日付</div>
                    <div className="mt-0.5 text-slate-800">{previewPayload.workDate}</div>
                  </div>
                  {previewPayload.entries.map((e, idx) => (
                    <div key={idx} className="contents">
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {previewPayload.entries.length > 1 ? `作業時間 (${idx + 1})` : '作業時間'}
                        </div>
                        <div className="mt-0.5 text-slate-800">
                          {(Math.round((e.workMinutes / 60) * 100) / 100).toFixed(2)}h（
                          {formatDurationJapanese(e.workMinutes)}）
                        </div>
                        <div className="text-xs text-slate-500">
                          {e.startTime}〜{e.endTime}
                          {e.breakMinutes > 0 ? ` / 休憩${e.breakMinutes}分` : ''}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          業務内容 {e.projectName}：{e.categoryName}
                        </div>
                        <div className="mt-0.5 text-slate-800">
                          [{e.subcategoryName}] {e.memo}
                        </div>
                        {e.artifactUrl && (
                          <div className="mt-0.5 truncate text-xs text-teal-700">
                            {e.artifactUrl}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {previewPayload.dailyNote && (
                    <div className="sm:col-span-2">
                      <div className="text-xs font-bold text-slate-900">今日の一言</div>
                      <div className="mt-0.5 text-slate-800">{previewPayload.dailyNote}</div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
