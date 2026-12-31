import type {
  ConnectionConfig,
  MasterConfig,
  SubmitPayload,
  WorklogRecord,
} from '../types';
import { createInitialDemoRecords, DEFAULT_MASTER_CONFIG } from '../data/defaultMaster';
import { formatSlackMessage } from '../utils/sanitize';
import { getTodayIsoDate } from '../utils/time';

const STORAGE_KEYS = {
  master: 'team_worklog_master_v1',
  records: 'team_worklog_records_v1',
  connection: 'team_worklog_connection_v1',
} as const;

const endpoint = (import.meta.env.VITE_GAS_ENDPOINT_URL || '').trim();
const demo = import.meta.env.VITE_DEMO === 'true' || (import.meta.env.DEV && !endpoint);
const prefix = 'worklog:v2:' + (demo ? 'demo' : endpoint) + ':';
const memory = new Map<string,string>();

// Blocked browser storage should not prevent use in the current tab.
export function remember(key: string, value: string) {
  try {
    if (value) localStorage.setItem(prefix + key, value);
    else localStorage.removeItem(prefix + key);
    memory.delete(key);
    return true;
  } catch { memory.set(key, value); return false; }
}

export function recall(key: string) {
  if (memory.has(key)) return memory.get(key)!;
  try { return localStorage.getItem(prefix + key) || ''; }
  catch { return ''; }
}

export function loadConnectionConfig(): ConnectionConfig {
  return { endpointUrl: demo ? '' : endpoint, accessKey: demo ? '' : recall('key') };
}

export function forgetConnection() {
  remember('key', '');
  remember('member', '');
  try { localStorage.removeItem(STORAGE_KEYS.connection); } catch { /* unavailable */ }
}

export function validEndpoint(url: string) {
  return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url);
}

async function post<T>(connection: ConnectionConfig, data: object): Promise<T> {
  if (!validEndpoint(connection.endpointUrl) || connection.endpointUrl !== endpoint || demo) {
    throw Error('接続先が未設定です。管理者に連絡してください。');
  }
  let device = recall('device');
  if (!device) {
    device = crypto.randomUUID();
    remember('device', device);
  }
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...data, accessKey: connection.accessKey, device }),
    redirect: 'follow', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(45000),
  }).catch(() => { throw Error('通信できません。送信後は一覧を更新し、必要なら同じ内容で再試行してください。'); });
  if (!response.ok) throw Error('接続エラー HTTP ' + response.status + '。一覧を確認してください。');
  const result = await response.json().catch(() => { throw Error('応答を確認できません。管理者に連絡してください。'); });
  if (!result.ok) throw Error(result.error || '処理に失敗しました。');
  return result;
}

export function initialDemo() { return demo; }

export function loadLocalMaster(): MasterConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.master);
    if (raw) {
      return JSON.parse(raw) as MasterConfig;
    }
  } catch {
    // fallback
  }
  return DEFAULT_MASTER_CONFIG;
}

export function saveLocalMaster(master: MasterConfig): void {
  localStorage.setItem(STORAGE_KEYS.master, JSON.stringify(master));
}

export function loadLocalRecords(): WorklogRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.records);
    if (raw) {
      return JSON.parse(raw) as WorklogRecord[];
    }
  } catch {
    // fallback
  }
  const initial = createInitialDemoRecords(getTodayIsoDate());
  saveLocalRecords(initial);
  return initial;
}

export function saveLocalRecords(records: WorklogRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(records));
}

export function resetDemoData(): { master: MasterConfig; records: WorklogRecord[] } {
  const records = createInitialDemoRecords(getTodayIsoDate());
  saveLocalMaster(DEFAULT_MASTER_CONFIG);
  saveLocalRecords(records);
  return { master: DEFAULT_MASTER_CONFIG, records };
}

export interface BootstrapResponse {
  mode: 'gas' | 'demo';
  master: MasterConfig;
  records: WorklogRecord[];
  message?: string;
}

export async function fetchBootstrapData(
  connection: ConnectionConfig
): Promise<BootstrapResponse> {
  if (demo) return { mode: 'demo', master: loadLocalMaster(), records: loadLocalRecords() };
  const data = await post<BootstrapResponse>(connection, { action: 'bootstrap' });
  if (!data.master || !Array.isArray(data.records)) throw Error('接続先のバージョンを確認してください。');
  return { mode: 'gas', master: data.master, records: data.records };
}

export interface SubmitResult {
  mode: 'gas' | 'demo';
  requestId: string;
  slackPreview: string;
  slackNotified: boolean;
  notification?: string;
  alreadyCancelled?: boolean;
  addedRecords: WorklogRecord[];
}

export async function submitWorklog(
  connection: ConnectionConfig,
  payload: SubmitPayload
): Promise<SubmitResult> {
  if (demo) {
    const now = new Date();
    const requestId = 'WL-' + crypto.randomUUID();
    const submittedAt = now.toISOString();

    const addedRecords: WorklogRecord[] = payload.entries.map((entry) => ({
      requestId,
      submittedAt,
      workDate: payload.workDate,
      memberId: payload.memberId,
      memberName: payload.memberName,
      projectId: entry.projectId,
      categoryId: entry.categoryId,
      subcategoryId: entry.subcategoryId,
      canCancel: true,
      projectName: entry.projectName,
      categoryName: entry.categoryName,
      subcategoryName: entry.subcategoryName,
      startTime: entry.startTime,
      endTime: entry.endTime,
      breakMinutes: entry.breakMinutes,
      workMinutes: entry.workMinutes,
      memo: entry.memo,
      artifactUrl: entry.artifactUrl,
      dailyNote: payload.dailyNote,
      status: 'active',
    }));

    const existing = loadLocalRecords();
    const updated = [...addedRecords, ...existing];
    saveLocalRecords(updated);

    return {
      mode: 'demo',
      requestId,
      slackPreview: formatSlackMessage(payload, requestId),
      slackNotified: false,
      addedRecords,
    };
  }

  // Keep only a fingerprint and request ID, not the memo or URL.
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const key = 'pending:' + Array.from(hash).join('-');
  const clientRequestId = recall(key) || crypto.randomUUID();
  remember(key, clientRequestId);
  const result = await post<SubmitResult>(connection, {action: 'submit', clientRequestId, payload});
  if (result.requestId !== 'WL-' + clientRequestId || !result.addedRecords?.length) {
    throw Error('保存結果を確認できません。一覧を確認してください。');
  }
  const alreadyCancelled = result.addedRecords.every((r) => r.status === 'cancelled');
  remember(key, '');
  return {
    ...result,
    mode: 'gas',
    alreadyCancelled,
    slackPreview: formatSlackMessage(payload, result.requestId),
  };
}

export async function cancelWorklog(connection: ConnectionConfig, requestId: string) {
  if (demo) {
    saveLocalRecords(loadLocalRecords().map(r => r.requestId === requestId ? {...r, status:'cancelled'} : r));
    return 'デモ';
  }
  const result = await post<{notification:string}>(connection, {action:'cancel', requestId});
  return result.notification;
}
