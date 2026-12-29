import { useEffect, useMemo, useState } from 'react';
import { BarChart3, ClipboardList, List, Settings } from 'lucide-react';
import type {
  ActiveTab,
  ConnectionConfig,
  MasterConfig,
  SubmitPayload,
  WorklogRecord,
} from './types';
import { DEFAULT_MASTER_CONFIG } from './data/defaultMaster';
import {
  fetchBootstrapData,
  loadConnectionConfig,
  resetDemoData,
  saveConnectionConfig,
  saveLocalMaster,
  submitWorklog,
} from './services/worklogApi';
import { getTodayIsoDate } from './utils/time';
import { RegisterTab } from './components/RegisterTab';
import { HistoryTab } from './components/HistoryTab';
import { SummaryTab } from './components/SummaryTab';
import { SettingsTab } from './components/SettingsTab';

const MEMBER_STORAGE_KEY = 'team_worklog_selected_member_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('register');
  const [mode, setMode] = useState<'gas' | 'demo'>('demo');
  const [connection, setConnection] = useState<ConnectionConfig>(() =>
    loadConnectionConfig()
  );
  const [master, setMaster] = useState<MasterConfig>(DEFAULT_MASTER_CONFIG);
  const [records, setRecords] = useState<WorklogRecord[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    () => localStorage.getItem(MEMBER_STORAGE_KEY) || ''
  );
  const [workDate, setWorkDate] = useState<string>(() => getTodayIsoDate());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [syncWarning, setSyncWarning] = useState<string>('');

  const syncWithBackend = async (conn: ConnectionConfig) => {
    setIsLoading(true);
    setSyncWarning('');
    try {
      const data = await fetchBootstrapData(conn);
      setMode(data.mode);
      setMaster(data.master);
      setRecords(data.records);
    } catch (err) {
      setSyncWarning(
        err instanceof Error
          ? `${err.message}（一時的にデモモードで表示しています）`
          : '同期に失敗しました（一時的にデモモードで表示しています）'
      );
      const fallback = await fetchBootstrapData({ endpointUrl: '', accessKey: '' });
      setMode('demo');
      setMaster(fallback.master);
      setRecords(fallback.records);
    } finally {
      setIsLoading(false);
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
      activeMembers.find((m) => m.id === selectedMemberId) || activeMembers[0] || null
    );
  }, [activeMembers, selectedMemberId]);

  const handleSelectMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    localStorage.setItem(MEMBER_STORAGE_KEY, memberId);
  };

  const handleSubmit = async (payload: SubmitPayload) => {
    setIsSubmitting(true);
    try {
      const result = await submitWorklog(connection, payload);
      setRecords((prev) => [...result.addedRecords, ...prev]);
      return {
        requestId: result.requestId,
        slackPreview: result.slackPreview,
        slackNotified: result.slackNotified,
        mode: result.mode,
      };
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveConnection = async (nextConfig: ConnectionConfig) => {
    saveConnectionConfig(nextConfig);
    setConnection(nextConfig);
    const data = await fetchBootstrapData(nextConfig);
    setMode(data.mode);
    setMaster(data.master);
    setRecords(data.records);
    setSyncWarning('');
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
          <div className="flex items-center gap-6">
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
                  ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-200'
                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              {mode === 'gas' ? 'GAS連携中' : 'デモモード'}
            </span>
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
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
            {syncWarning}
          </div>
        )}

        {isLoading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            マスタ設定と稼働データを読み込んでいます...
          </div>
        ) : (
          <>
            {activeTab === 'register' && (
              <RegisterTab
                master={master}
                records={records}
                selectedMemberId={effectiveMember?.id || ''}
                onSelectMember={handleSelectMember}
                workDate={workDate}
                onChangeWorkDate={setWorkDate}
                onSubmit={handleSubmit}
                isSubmitting={isSubmitting}
              />
            )}
            {activeTab === 'history' && <HistoryTab records={records} />}
            {activeTab === 'summary' && <SummaryTab records={records} />}
            {activeTab === 'settings' && (
              <SettingsTab
                mode={mode}
                connection={connection}
                master={master}
                onSaveConnection={handleSaveConnection}
                onUpdateLocalMaster={handleUpdateLocalMaster}
                onResetDemo={handleResetDemo}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
