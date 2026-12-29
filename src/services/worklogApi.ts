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

/**
 * チーム共有用ワンクリック接続URL（?endpoint=...&key=...）から接続設定を取り込み、
 * セキュリティのためブラウザのアドレスバーからパラメータを即座に消去する。
 */
export function absorbConnectionFromUrl(): ConnectionConfig | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const endpoint = (params.get('endpoint') || '').trim();
  const key = (params.get('key') || '').trim();
  if (!endpoint) return null;
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/i.test(endpoint)) {
    return null;
  }
  const config: ConnectionConfig = { endpointUrl: endpoint, accessKey: key };
  saveConnectionConfig(config);
  params.delete('endpoint');
  params.delete('key');
  const nextQuery = params.toString();
  const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
  window.history.replaceState({}, document.title, cleanUrl);
  return config;
}

export function buildShareableConnectUrl(config: ConnectionConfig): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://xgyazzz.github.io/team-worklog/';
  const url = new URL(base);
  if (config.endpointUrl.trim()) {
    url.searchParams.set('endpoint', config.endpointUrl.trim());
  }
  if (config.accessKey.trim()) {
    url.searchParams.set('key', config.accessKey.trim());
  }
  return url.toString();
}

export function loadConnectionConfig(): ConnectionConfig {
  const absorbed = absorbConnectionFromUrl();
  if (absorbed) return absorbed;
  const envUrl = (import.meta.env.VITE_GAS_ENDPOINT_URL || '').trim();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.connection);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ConnectionConfig>;
      return {
        endpointUrl: (parsed.endpointUrl ?? envUrl).trim(),
        accessKey: (parsed.accessKey ?? '').trim(),
      };
    }
  } catch {
    // ignore broken localStorage
  }
  return { endpointUrl: envUrl, accessKey: '' };
}

export function saveConnectionConfig(config: ConnectionConfig): void {
  localStorage.setItem(
    STORAGE_KEYS.connection,
    JSON.stringify({
      endpointUrl: config.endpointUrl.trim(),
      accessKey: config.accessKey.trim(),
    })
  );
}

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
  if (!connection.endpointUrl) {
    return {
      mode: 'demo',
      master: loadLocalMaster(),
      records: loadLocalRecords(),
    };
  }

  const url = new URL(connection.endpointUrl);
  url.searchParams.set('action', 'bootstrap');
  if (connection.accessKey) {
    url.searchParams.set('key', connection.accessKey);
  }

  const res = await fetch(url.toString(), {
    method: 'GET',
    redirect: 'follow',
  });
  if (!res.ok) {
    throw new Error(`GAS接続エラー (HTTP ${res.status})`);
  }
  const json = (await res.json()) as {
    ok: boolean;
    error?: string;
    master?: MasterConfig;
    records?: WorklogRecord[];
  };
  if (!json.ok) {
    throw new Error(json.error || 'GASからのデータ取得に失敗しました');
  }

  return {
    mode: 'gas',
    master: json.master || DEFAULT_MASTER_CONFIG,
    records: json.records || [],
  };
}

export interface SubmitResult {
  mode: 'gas' | 'demo';
  requestId: string;
  slackPreview: string;
  slackNotified: boolean;
  addedRecords: WorklogRecord[];
}

export async function submitWorklog(
  connection: ConnectionConfig,
  payload: SubmitPayload
): Promise<SubmitResult> {
  if (!connection.endpointUrl) {
    const now = new Date();
    const requestId = `WL-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(
      now.getMinutes()
    ).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const submittedAt = now.toISOString();

    const addedRecords: WorklogRecord[] = payload.entries.map((entry) => ({
      requestId,
      submittedAt,
      workDate: payload.workDate,
      memberId: payload.memberId,
      memberName: payload.memberName,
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

  // GAS Web App へ text/plain で送信（CORS preflight を回避する定番方式）
  const body = JSON.stringify({
    action: 'submit',
    accessKey: connection.accessKey || '',
    payload,
  });

  const res = await fetch(connection.endpointUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body,
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`送信エラー (HTTP ${res.status})`);
  }

  const json = (await res.json()) as {
    ok: boolean;
    error?: string;
    requestId?: string;
    slackNotified?: boolean;
    addedRecords?: WorklogRecord[];
  };

  if (!json.ok || !json.requestId) {
    throw new Error(json.error || 'スプレッドシートへの記録に失敗しました');
  }

  return {
    mode: 'gas',
    requestId: json.requestId,
    slackPreview: formatSlackMessage(payload, json.requestId),
    slackNotified: Boolean(json.slackNotified),
    addedRecords: json.addedRecords || [],
  };
}
