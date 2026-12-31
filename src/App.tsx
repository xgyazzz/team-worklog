import { useEffect, useMemo, useState } from 'react';
import { BarChart3, ClipboardList, KeyRound, List, Settings } from 'lucide-react';
import type {
  ActiveTab,
  ConnectionConfig,
  MasterConfig,
  SubmitPayload,
  WorklogRecord,
} from './types';
import { DEFAULT_MASTER_CONFIG } from './data/defaultMaster';
import {
  cancelWorklog,
  fetchBootstrapData,
  loadConnectionConfig,
  initialDemo, recall, remember, validEndpoint,
  resetDemoData,
  saveLocalMaster,
  submitWorklog,
} from './services/worklogApi';
import { getTodayIsoDate } from './utils/time';
import { RegisterTab } from './components/RegisterTab';
import { HistoryTab } from './components/HistoryTab';
import { SummaryTab } from './components/SummaryTab';
import { SettingsTab } from './components/SettingsTab';

const MEMBER_STORAGE_KEY = 'member';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('register');
  const [mode, setMode] = useState<'gas' | 'demo'>(initialDemo() ? 'demo' : 'gas');
  const [connection, setConnection] = useState<ConnectionConfig>(() =>
    loadConnectionConfig()
  );
  const [master, setMaster] = useState<MasterConfig>(DEFAULT_MASTER_CONFIG);
  const [records, setRecords] = useState<WorklogRecord[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    () => recall(MEMBER_STORAGE_KEY) || ''
  );
  const [workDate, setWorkDate] = useState<string>(() => getTodayIsoDate());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [syncWarning, setSyncWarning] = useState<string>('');
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [keyInput, setKeyInput] = useState<string>('');
  const [keyError, setKeyError] = useState<string>('');
  const [unlocking, setUnlocking] = useState<boolean>(false);

  const [saveKey, setSaveKey] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  const isAuthErrorMessage = (msg: string) =>
    msg.includes('アクセスキー') || msg.includes('合言葉') || msg.includes('ブラウザを更新してください');

  const syncWithBackend = async (conn: ConnectionConfig) => {
    setIsLoading(true);
    try {
      if (!initialDemo() && !validEndpoint(conn.endpointUrl)) {
        setSyncWarning('接続先が未設定です。管理者に連絡してください。');
        return;
      }
      if (!initialDemo() && !conn.accessKey) {
        setAuthRequired(true);
        return;
      }
      const data = await fetchBootstrapData(conn);
      setMode(data.mode);
      setMaster(data.master);
      setRecords(data.records);
      setHasLoaded(true);
      setAuthRequired(false);
      setSyncWarning('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '接続できません。';
      if (initialDemo()) {
        setSyncWarning('デモを開けません。ブラウザの保存設定を確認してください。');
      } else if (isAuthErrorMessage(msg)) {
        setAuthRequired(true);
        setKeyError(msg);
      } else {
        setAuthRequired(false);
        setSyncWarning(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      const data = await fetchBootstrapData(connection);
      setRecords(data.records);
      setMaster(data.master);
      setHasLoaded(true);
      setAuthRequired(false);
      setSyncWarning('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '更新できませんでした。';
      if (!initialDemo() && isAuthErrorMessage(msg)) {
        setAuthRequired(true);
        setKeyError(msg);
        setSyncWarning('');
      } else {
        setSyncWarning(msg);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKey = keyInput.trim();
    if (!trimmedKey) {
      setKeyError('合言葉（アクセスキー）を入力してください。');
      return;
    }
    setUnlocking(true);
    setKeyError('');
    const nextConfig: ConnectionConfig = {
      endpointUrl: connection.endpointUrl,
      accessKey: trimmedKey,
    };
    try {
      const data = await fetchBootstrapData(nextConfig);
      if (!remember('key', saveKey ? trimmedKey : '') && saveKey) {
        alert('合言葉を保存できません。次回はもう一度入力してください。');
      }
      setConnection(nextConfig);
      setMode(data.mode);
      setMaster(data.master);
      setRecords(data.records);
      setHasLoaded(true);
      setAuthRequired(false);
      setSyncWarning('');
      setKeyInput('');
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : '接続に失敗しました。');
    } finally {
      setUnlocking(false);
    }
  };

  useEffect(() => {
    void syncWithBackend(connection);
  }, []);

  const activeMembers = useMemo(
    () => master.members.filter((m) => m.active),
    [master.members]
  );

  const effectiveMember = useMemo(() => {
    return (
      activeMembers.find((m) => m.id === selectedMemberId) || null
    );
  }, [activeMembers, selectedMemberId]);

  const handleSelectMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    remember(MEMBER_STORAGE_KEY, memberId);
  };

  const handleSubmit = async (payload: SubmitPayload) => {
    setIsSubmitting(true);
    try {
      const result = await submitWorklog(connection, payload);
      setRecords((prev) => [...result.addedRecords, ...prev.filter(r => r.requestId !== result.requestId)]);
      return {
        requestId: result.requestId,
        slackPreview: result.slackPreview,
        slackNotified: result.slackNotified,
        notification: result.notification,
        alreadyCancelled: result.alreadyCancelled,
        mode: result.mode,
      };
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateLocalMaster = (nextMaster: MasterConfig) => {
    setMaster(nextMaster);
    if (mode === 'demo') {
      saveLocalMaster(nextMaster);
    }
  };

  const handleResetDemo = () => {
    const reset = resetDemoData();
    setMaster(reset.master);
    setRecords(reset.records);
  };

  const handleCancelRecord = async (requestId: string) => {
    setIsSubmitting(true);
    try {
      const state = await cancelWorklog(connection, requestId);
      setRecords(prev => prev.map(r => r.requestId === requestId ? {...r, status: 'cancelled'} : r));
      if (mode === 'gas' && state !== '送信済') alert('取消済みです。Slack通知は「' + (state || '未確認') + '」です。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const tabs: Array<{ id: ActiveTab; label: string; icon: typeof ClipboardList }> = [
    { id: 'register', label: '稼働登録', icon: ClipboardList },
    { id: 'history', label: '稼働一覧', icon: List },
    { id: 'summary', label: '集計', icon: BarChart3 },
    { id: 'settings', label: 'タグ・連携設定', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* ヘッダー */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4">
            <div className="flex items-center gap-2.5 py-3.5">
              <span className="h-3 w-3 rounded-sm bg-teal-700" />
              <span className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                {master.appTitle}
              </span>
            </div>

            <nav className="flex items-center gap-1" aria-label="メインナビゲーション">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-label={tab.label}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-3.5 text-sm font-medium transition ${
                      active
                        ? 'border-teal-700 text-teal-800'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 py-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                mode === 'gas'
                  ? isLoading || authRequired || !validEndpoint(connection.endpointUrl) || Boolean(syncWarning)
                    ? 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                    : 'bg-teal-50 text-teal-800 ring-1 ring-teal-200'
                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              {mode === 'gas'
                ? isLoading || authRequired || !validEndpoint(connection.endpointUrl) || Boolean(syncWarning)
                  ? '未接続'
                  : 'GAS連携中'
                : 'デモモード'}
            </span>
            {!isLoading && !authRequired && !syncWarning && mode === 'gas' && validEndpoint(connection.endpointUrl) && (
              <button disabled={refreshing || isSubmitting} onClick={refresh} className="text-xs text-teal-800 underline">
                {refreshing ? '更新中…' : '最新に更新'}
              </button>
            )}
            {effectiveMember && (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                {effectiveMember.name}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* メインコンテンツ */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {syncWarning && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
            <span>{syncWarning}</span>
            <div className="flex items-center gap-3">
              {!initialDemo() && validEndpoint(connection.endpointUrl) && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void syncWithBackend(connection)}
                  className="rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                >
                  再試行
                </button>
              )}
              <button
                type="button"
                className="underline"
                onClick={() => {
                  if (confirm('画面を再読み込みしますか？（未送信の入力がある場合は消えます）')) {
                    location.reload();
                  }
                }}
              >
                再読み込み
              </button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            マスタ設定と稼働データを読み込んでいます...
          </div>
        ) : (!initialDemo() && !validEndpoint(connection.endpointUrl)) || (!hasLoaded && Boolean(syncWarning)) ? null : authRequired ? (
          <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-3 flex items-center gap-2 text-teal-800">
              <KeyRound className="h-5 w-5" />
              <h1 className="text-base font-bold">チーム合言葉（アクセスキー）を入力</h1>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-slate-600">
              チームから案内された合言葉を入力してください。共有端末では保存しないでください。
            </p>
            <form onSubmit={handleUnlock} className="space-y-3">
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="合言葉（アクセスキー）を入力"
                autoFocus
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <label className="block text-sm">
                <input type="checkbox" checked={saveKey} onChange={e => setSaveKey(e.target.checked)} /> この端末に合言葉を保存する
              </label>
              {keyError && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {keyError}
                </div>
              )}
              <button
                type="submit"
                disabled={unlocking}
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {unlocking ? '接続確認中...' : '接続する'}
              </button>
            </form>
          </div>
        ) : (
          <>
            <fieldset className="min-w-0" disabled={refreshing || isSubmitting}>
            <div hidden={activeTab !== 'register'}>
              <RegisterTab
                master={master}
                records={records}
                selectedMemberId={effectiveMember?.id || ''}
                onSelectMember={handleSelectMember}
                workDate={workDate}
                onChangeWorkDate={setWorkDate}
                onSubmit={handleSubmit}
                onCancelRequest={handleCancelRecord}
                isSubmitting={isSubmitting}
              />
            </div>
            {activeTab === 'history' && (
              <HistoryTab
                records={records}
                currentMemberName={effectiveMember?.name || ''}
                onCancelRequest={handleCancelRecord}
              />
            )}
            {activeTab === 'summary' && <SummaryTab records={records} members={master.members} />}
            {activeTab === 'settings' && (
              <SettingsTab
                mode={mode}
                master={master}
                onUpdateLocalMaster={handleUpdateLocalMaster}
                onResetDemo={handleResetDemo}
              />
            )}
            </fieldset>
          </>
        )}
      </main>
    </div>
  );
}
