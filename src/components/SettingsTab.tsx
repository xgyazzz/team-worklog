import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Database,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import type { ConnectionConfig, MasterConfig } from '../types';
import { buildShareableConnectUrl } from '../services/worklogApi';

interface SettingsTabProps {
  mode: 'gas' | 'demo';
  connection: ConnectionConfig;
  master: MasterConfig;
  onSaveConnection: (config: ConnectionConfig) => Promise<void>;
  onUpdateLocalMaster: (next: MasterConfig) => void;
  onResetDemo: () => void;
}

export function SettingsTab({
  mode,
  connection,
  master,
  onSaveConnection,
  onUpdateLocalMaster,
  onResetDemo,
}: SettingsTabProps) {
  const [endpointUrl, setEndpointUrl] = useState(connection.endpointUrl);
  const [accessKey, setAccessKey] = useState(connection.accessKey);
  const [savingConn, setSavingConn] = useState(false);
  const [connStatus, setConnStatus] = useState<string>('');
  const [connError, setConnError] = useState<string>('');
  const [copiedType, setCopiedType] = useState<'none' | 'safe' | 'full'>('none');

  const [newMemberName, setNewMemberName] = useState('');
  const [newProjectName, setNewProjectName] = useState('');
  const [selectedCatId, setSelectedCatId] = useState(master.categories[0]?.id || '');
  const [newSubName, setNewSubName] = useState('');

  const handleSaveConn = async () => {
    setSavingConn(true);
    setConnError('');
    setConnStatus('');
    try {
      await onSaveConnection({ endpointUrl: endpointUrl.trim(), accessKey: accessKey.trim() });
      setConnStatus(
        endpointUrl.trim()
          ? 'GASバックエンドへ接続し、マスタと稼働履歴を同期しました。'
          : 'デモモードへ切り替えました。'
      );
    } catch (err) {
      setConnError(err instanceof Error ? err.message : '接続に失敗しました。');
    } finally {
      setSavingConn(false);
    }
  };

  const toggleMember = (id: string) => {
    onUpdateLocalMaster({
      ...master,
      members: master.members.map((m) => (m.id === id ? { ...m, active: !m.active } : m)),
    });
  };

  const addMember = () => {
    const name = newMemberName.trim();
    if (!name) return;
    onUpdateLocalMaster({
      ...master,
      members: [...master.members, { id: `mem_${Date.now()}`, name, active: true }],
    });
    setNewMemberName('');
  };

  const toggleProject = (id: string) => {
    onUpdateLocalMaster({
      ...master,
      projects: master.projects.map((p) => (p.id === id ? { ...p, active: !p.active } : p)),
    });
  };

  const addProject = () => {
    const name = newProjectName.trim();
    if (!name) return;
    onUpdateLocalMaster({
      ...master,
      projects: [...master.projects, { id: `pj_${Date.now()}`, name, active: true }],
    });
    setNewProjectName('');
  };

  const toggleSubcategory = (catId: string, subId: string) => {
    onUpdateLocalMaster({
      ...master,
      categories: master.categories.map((c) =>
        c.id === catId
          ? {
              ...c,
              subcategories: c.subcategories.map((s) =>
                s.id === subId ? { ...s, active: !s.active } : s
              ),
            }
          : c
      ),
    });
  };

  const addSubcategory = () => {
    const name = newSubName.trim();
    if (!name || !selectedCatId) return;
    onUpdateLocalMaster({
      ...master,
      categories: master.categories.map((c) =>
        c.id === selectedCatId
          ? {
              ...c,
              subcategories: [
                ...c.subcategories,
                { id: `sub_${Date.now()}`, name, active: true },
              ],
            }
          : c
      ),
    });
    setNewSubName('');
  };

  const selectedCat =
    master.categories.find((c) => c.id === selectedCatId) || master.categories[0];

  return (
    <div className="space-y-6">
      {/* GAS連携設定 */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Database className="h-4 w-4 text-teal-700" />
          <h2 className="text-sm font-bold text-slate-800">
            Googleスプレッドシート / GAS 連携設定
          </h2>
        </div>
        <p className="mb-4 text-xs leading-relaxed text-slate-500">
          GAS WebアプリのURLを設定すると、スプレッドシートの「マスタ設定」シートからタグを自動読み込みし、登録内容をスプレッドシート記録＋Slack自動通知できます。空欄のままにするとデモモード（ブラウザ内保存）で動作します。
        </p>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-7">
            <label className="mb-1 block text-xs font-medium text-slate-500">
              GAS Webアプリ URL
            </label>
            <input
              type="url"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/XXXX/exec"
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-800"
            />
          </div>
          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-500">
              共有アクセスキー（任意）
            </label>
            <input
              type="password"
              value={accessKey}
              onChange={(e) => setAccessKey(e.target.value)}
              placeholder="GAS側で設定した場合のみ"
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-800"
            />
          </div>
          <div className="flex items-end md:col-span-2">
            <button
              type="button"
              disabled={savingConn}
              onClick={handleSaveConn}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${savingConn ? 'animate-spin' : ''}`} />
              保存・同期
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
            <span>
              接続URLとアクセスキーはお使いのブラウザ（localStorage）のみに保存され、GitHubや外部へ送信されません。
            </span>
          </div>
          {endpointUrl.trim() && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const shareUrl = buildShareableConnectUrl(
                    {
                      endpointUrl: endpointUrl.trim(),
                      accessKey: accessKey.trim(),
                    },
                    false
                  );
                  try {
                    await navigator.clipboard.writeText(shareUrl);
                    setCopiedType('safe');
                    setTimeout(() => setCopiedType('none'), 2500);
                  } catch {
                    setConnStatus(`安全共有用URL: ${shareUrl}`);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedType === 'safe' ? 'コピーしました' : '安全共有用URLをコピー（合言葉なし）'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const shareUrl = buildShareableConnectUrl(
                    {
                      endpointUrl: endpointUrl.trim(),
                      accessKey: accessKey.trim(),
                    },
                    true
                  );
                  try {
                    await navigator.clipboard.writeText(shareUrl);
                    setCopiedType('full');
                    setTimeout(() => setCopiedType('none'), 2500);
                  } catch {
                    setConnStatus(`ワンクリックURL: ${shareUrl}`);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedType === 'full' ? 'コピーしました' : 'ワンクリック接続URLをコピー'}
              </button>
            </div>
          )}
        </div>

        {connStatus && (
          <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{connStatus}</span>
          </div>
        )}
        {connError && (
          <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {connError}
          </div>
        )}
      </section>

      {/* タグ・マスタ管理 */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-800">
              タグ・マスタ編集（{mode === 'gas' ? 'スプレッドシート連動中' : 'デモ編集モード'}）
            </h2>
          </div>
          {mode === 'demo' && (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              デモデータを初期化
            </button>
          )}
        </div>
        <p className="mb-4 text-xs text-slate-500">
          {mode === 'gas'
            ? '本番運用では、Googleスプレッドシートの「マスタ設定」シートを直接編集すると、次回読み込み時に全メンバーの画面へ即反映されます（過去データの整合性を保つため、使わなくなったタグは「有効=FALSE」にする運用を推奨）。'
            : 'デモモードではこの画面からタグの追加や表示ON/OFFを即座に試せます。本番GAS連携時はスプレッドシートの「マスタ設定」シートを編集するだけで全員の画面に反映されます。'}
        </p>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* メンバー */}
          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="mb-2.5 text-xs font-bold text-slate-700">メンバー一覧</h3>
            <div className="mb-3 space-y-1.5">
              {master.members.map((m) => (
                <label
                  key={m.id}
                  className="flex cursor-pointer items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-sm"
                >
                  <span className={m.active ? 'text-slate-800' : 'text-slate-400 line-through'}>
                    {m.name}
                  </span>
                  <input
                    type="checkbox"
                    checked={m.active}
                    disabled={mode === 'gas'}
                    onChange={() => toggleMember(m.id)}
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>
              ))}
            </div>
            {mode === 'demo' && (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder="メンバーを追加"
                  className="h-8 flex-1 rounded-md border border-slate-300 px-2 text-xs"
                />
                <button
                  type="button"
                  onClick={addMember}
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  追加
                </button>
              </div>
            )}
          </div>

          {/* プロジェクト */}
          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="mb-2.5 text-xs font-bold text-slate-700">プロジェクト（PJ）</h3>
            <div className="mb-3 space-y-1.5">
              {master.projects.map((p) => (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-sm"
                >
                  <span className={p.active ? 'text-slate-800' : 'text-slate-400 line-through'}>
                    {p.name}
                  </span>
                  <input
                    type="checkbox"
                    checked={p.active}
                    disabled={mode === 'gas'}
                    onChange={() => toggleProject(p.id)}
                    className="h-4 w-4 accent-teal-700"
                  />
                </label>
              ))}
            </div>
            {mode === 'demo' && (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="PJを追加"
                  className="h-8 flex-1 rounded-md border border-slate-300 px-2 text-xs"
                />
                <button
                  type="button"
                  onClick={addProject}
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  追加
                </button>
              </div>
            )}
          </div>

          {/* 業務区分・作業詳細 */}
          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="mb-2.5 text-xs font-bold text-slate-700">
              業務区分 → 作業詳細（小区分）
            </h3>
            <select
              value={selectedCat?.id || ''}
              onChange={(e) => setSelectedCatId(e.target.value)}
              className="mb-2.5 h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800"
            >
              {master.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="mb-3 space-y-1.5">
              {(selectedCat?.subcategories || []).map((s) => (
                <label
                  key={s.id}
                  className="flex cursor-pointer items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-xs"
                >
                  <span className={s.active ? 'text-slate-800' : 'text-slate-400 line-through'}>
                    {s.name}
                  </span>
                  <input
                    type="checkbox"
                    checked={s.active}
                    disabled={mode === 'gas'}
                    onChange={() => selectedCat && toggleSubcategory(selectedCat.id, s.id)}
                    className="h-3.5 w-3.5 accent-teal-700"
                  />
                </label>
              ))}
            </div>
            {mode === 'demo' && (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="小区分を追加"
                  className="h-8 flex-1 rounded-md border border-slate-300 px-2 text-xs"
                />
                <button
                  type="button"
                  onClick={addSubcategory}
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  追加
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
