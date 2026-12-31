import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

const source = readFileSync(new URL('./Code.gs', import.meta.url), 'utf8');

function toTokyoParts(date) {
  const jst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    y: jst.getUTCFullYear(),
    m: pad(jst.getUTCMonth() + 1),
    d: pad(jst.getUTCDate()),
    h: pad(jst.getUTCHours()),
    min: pad(jst.getUTCMinutes()),
    s: pad(jst.getUTCSeconds()),
  };
}

function makeMockSheet(book, initialRows = [[]], initialMaxCols = 24) {
  const rows = initialRows.map((r) => [...r]);
  let maxCols = initialMaxCols;
  const ensureCol = (r, idx) => {
    while (r.length <= idx) r.push('');
  };
  const sheet = {
    rows,
    getParent: () => book,
    getLastRow: () => rows.length,
    getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0),
    getMaxRows: () => 1000,
    getMaxColumns: () => maxCols,
    insertColumnsAfter: (_col, count) => {
      maxCols += count;
    },
    insertRowsAfter: () => {},
    setFrozenRows: () => {},
    autoResizeColumns: () => {},
    getRangeList: (names) => ({
      setValue: (v) =>
        names.forEach((name) => {
          const row = rows[Number(name.slice(1)) - 1];
          ensureCol(row, 16);
          row[16] = v;
        }),
    }),
    getRange(i, j, n = 1, w = 1) {
      const cells = () =>
        Array.from({ length: n }, (_, ri) => {
          const row = rows[i - 1 + ri] || [];
          return Array.from({ length: w }, (_, ci) => {
            const val = row[j - 1 + ci];
            return val === undefined ? '' : val;
          });
        });
      const range = {
        getValue: () => cells()[0][0],
        getValues: cells,
        setFontWeight: () => range,
        setBackground: () => range,
        setValue(v) {
          while (rows.length < i) rows.push([]);
          ensureCol(rows[i - 1], j - 1);
          rows[i - 1][j - 1] = v;
          return range;
        },
        setValues(values) {
          values.forEach((vals, k) => {
            while (rows.length <= i - 1 + k) rows.push([]);
            const target = rows[i - 1 + k];
            ensureCol(target, j - 1 + vals.length - 1);
            vals.forEach((val, ci) => {
              target[j - 1 + ci] = val;
            });
          });
          return range;
        },
        createTextFinder: (id) => ({
          matchEntireCell() {
            return this;
          },
          matchCase() {
            return this;
          },
          findAll: () => cells().flatMap(([v], k) => (v === id ? [{ getRow: () => i + k }] : [])),
        }),
      };
      return range;
    },
  };
  return sheet;
}

function fixture(options = {}) {
  const sheets = new Map();
  const book = {
    getId: () => 'book-1',
    getSheetByName: (name) => sheets.get(name) || null,
    insertSheet: (name) => {
      const s = makeMockSheet(book, [], 26);
      sheets.set(name, s);
      return s;
    },
    getSpreadsheetTimeZone: () => 'Asia/Tokyo',
  };

  const props = {
    ACCESS_KEY: 'unit-test-placeholder',
    SLACK_WEBHOOK_URL: 'https://hooks.slack.com/services/T0/B0/X',
    SPREADSHEET_ID: 'book-1',
    ...options.props,
  };

  let logRows = options.logRows;
  if (!logRows) {
    const header = Array(24).fill('');
    header.splice(17, 7, 'PJ_ID', '大区分ID', '小区分ID', '端末照合値', '申請照合値', '登録通知', '取消通知');
    logRows = [header];
  }
  const sheet = makeMockSheet(book, logRows, options.maxCols ?? 24);
  sheets.set('稼働ログ', sheet);

  if (options.withMasters) {
    sheets.set(
      '基本設定',
      makeMockSheet(book, [
        ['キー', '値'],
        ['appTitle', 'Team Worklog Test'],
        ['slackChannelLabel', '#worklog'],
      ])
    );
    sheets.set(
      'マスタ_メンバー',
      makeMockSheet(book, [
        ['メンバーID', '表示名', '有効', '並び順'],
        ['a', 'Member A', true, 1],
      ])
    );
    sheets.set(
      'マスタ_プロジェクト',
      makeMockSheet(book, [
        ['PJ_ID', 'プロジェクト名', '有効', '並び順'],
        ['a', 'Project A', true, 1],
      ])
    );
    sheets.set(
      'マスタ_業務区分',
      makeMockSheet(book, [
        ['大区分ID', '業務区分', '小区分ID', '作業詳細', '有効', '並び順'],
        ['a', 'Category A', 'a', 'Sub A', true, 1],
      ])
    );
  }

  const state = { status: 200, calls: 0, locked: false, sentWhileLocked: false, lastSlackPayload: null };
  const cache = new Map();
  const ctx = {
    console,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) => props[key],
        setProperty: (key, val) => {
          props[key] = val;
        },
      }),
    },
    ContentService: { MimeType: {}, createTextOutput: (s) => ({ setMimeType: () => JSON.parse(s) }) },
    SpreadsheetApp: { openById: () => book, getActiveSpreadsheet: () => book, flush() {} },
    Utilities: {
      DigestAlgorithm: {},
      Charset: {},
      computeDigest: (_, s) => createHash('sha256').update(s).digest(),
      base64EncodeWebSafe: (b) => b.toString('base64url'),
      formatDate: (date, _tz, fmt) => {
        const p = toTokyoParts(date);
        if (fmt === 'HH:mm') return `${p.h}:${p.min}`;
        if (fmt === 'yyyy-MM-dd') return `${p.y}-${p.m}-${p.d}`;
        return `${p.y}-${p.m}-${p.d}T${p.h}:${p.min}:${p.s}+09:00`;
      },
    },
    LockService: { getScriptLock: () => ({ tryLock: () => (state.locked = true), releaseLock: () => (state.locked = false) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k), put: (k, v) => cache.set(k, v) }) },
    UrlFetchApp: {
      fetch(_url, req) {
        state.calls++;
        state.lastSlackPayload = JSON.parse(req.payload);
        if (state.locked) state.sentWhileLocked = true;
        if (!state.status) throw Error('timeout');
        return { getResponseCode: () => state.status };
      },
    },
  };
  runInNewContext(source, ctx);
  if (!options.withMasters) {
    const option = { id: 'a', name: 'A', active: true };
    ctx.readMasterConfig_ = () => ({ members: [option], projects: [option], categories: [{ ...option, subcategories: [option] }] });
  }
  const entry = {
    projectId: 'a',
    categoryId: 'a',
    subcategoryId: 'a',
    memo: 'test',
    artifactUrl: '',
    startTime: '25:30',
    endTime: '28:00',
    breakMinutes: 0,
    workMinutes: 7,
  };
  const payload = { memberId: 'a', workDate: '2026-12-31', entries: [entry], dailyNote: '' };
  const body = { action: 'submit', accessKey: 'unit-test-placeholder', device: randomUUID(), clientRequestId: randomUUID(), payload };
  const send = (changes = {}) => ctx.doPost({ postData: { contents: JSON.stringify({ ...body, ...changes }) } });
  return { send, props, state, rows: sheet.rows, sheet, cache, entry, payload, ctx };
}

it('enforces key length >=16, trims property whitespace, and rejects retired actions', () => {
  const { send, props, rows } = fixture();
  expect(send({ action: 'purge' }).ok).toBe(false);
  expect(send({ accessKey: 'wrong' }).ok).toBe(false);

  props.ACCESS_KEY = '  unit-test-placeholder  ';
  expect(send({ action: 'bootstrap' }).ok).toBe(true);

  props.ACCESS_KEY = 'too-short-15chr';
  expect(send({ action: 'bootstrap', accessKey: 'too-short-15chr' }).error).toContain('16文字以上');

  props.ACCESS_KEY = '';
  expect(send({ action: 'bootstrap', accessKey: '' }).ok).toBe(false);
  expect(send().ok).toBe(false);
  expect(rows).toHaveLength(1);
});

it('migrates 17-column live sheet via setupSheets, surfaces clear admin errors, and reads real master sheets', () => {
  const legacyHeaders = [
    '申請ID', '登録日時', '対象日', 'メンバーID', 'メンバー名', 'プロジェクト', '業務区分', '作業詳細',
    '開始', '終了', '休憩(分)', '実働(分)', '実働(時間)', '作業メモ', '成果物URL', '今日の一言', 'ステータス',
  ];
  const { send, props, rows, ctx } = fixture({
    props: { SPREADSHEET_ID: '' },
    logRows: [legacyHeaders, ['WL-old', new Date('2026-12-30T15:10:00Z'), new Date('2026-12-30T15:00:00Z'), 'a', 'Member A', 'Project A', 'Category A', 'Sub A', new Date('1899-12-31T10:00:00Z'), '25:30', 0, 60, 1, 'old row', '', '', '有効']],
    maxCols: 17,
    withMasters: true,
  });

  // Before setupSheets: book_() fails with public admin message instead of generic catch.
  expect(send({ action: 'bootstrap' }).error).toContain('setupSheets');

  // Even if SPREADSHEET_ID existed before migrating columns, <24 cols still reports setupSheets cleanly.
  props.SPREADSHEET_ID = 'book-1';
  expect(send({ action: 'bootstrap' }).error).toContain('setupSheets');

  ctx.setupSheets();
  expect(props.SPREADSHEET_ID).toBe('book-1');
  expect(rows[0].slice(17, 24)).toEqual(['PJ_ID', '大区分ID', '小区分ID', '端末照合値', '申請照合値', '登録通知', '取消通知']);

  const res = send({ action: 'bootstrap' });
  expect(res.ok).toBe(true);
  expect(res.master.appTitle).toBe('Team Worklog Test');
  expect(res.records[0].workDate).toBe('2026-12-31');
  expect(res.records[0].submittedAt).toMatch(/\+09:00$/);
  expect(res.records[0].endTime).toBe('25:30');
});

it('fails setupSheets if column R+ already contains non-header custom data', () => {
  const { ctx } = fixture({
    logRows: [Array(18).fill('col').map((v, idx) => (idx === 17 ? 'custom_col' : v))],
    maxCols: 18,
  });
  expect(() => ctx.setupSheets()).toThrow(/退避/);
});

it.each([[0, '結果不明'], [429, '失敗'], [200, '送信済']])('saves exactly once on Slack status %s', (status, label) => {
  const { send, state, rows, cache, entry } = fixture();
  state.status = status;
  const first = send();
  expect(first.ok).toBe(true);
  expect(first.notification).toBe(label);
  expect(rows[1][22]).toBe(label);
  expect(rows[1][1]).toMatch(/\+09:00$/);
  expect(first.addedRecords[0].workMinutes).toBe(150);
  cache.clear();
  expect(send().requestId).toBe(first.requestId);
  entry.memo = 'changed';
  expect(send().ok).toBe(false);
  expect(rows).toHaveLength(2);
  expect(state.calls).toBe(1);
  expect(state.sentWhileLocked).toBe(false);
});

it('escapes Slack mrkdwn characters, broadcast mentions, and spreadsheet formulas', () => {
  const { send, state, entry, rows } = fixture();
  entry.memo = '=HYPERLINK("http://evil") <!channel> & <@U123>';
  entry.artifactUrl = 'https://example.com/?a=1&b=2';
  const res = send();
  expect(res.ok).toBe(true);
  expect(rows[1][13].startsWith("'=HYPERLINK")).toBe(true);
  const text = JSON.stringify(state.lastSlackPayload);
  expect(text).toContain('[channel]');
  expect(text).toContain('&lt;@U123&gt;');
  expect(text).toContain('https://example.com/?a=1&amp;b=2');
});

it('restricts cancellation to the registering browser and notifies once per group', () => {
  const { send, payload, state, rows } = fixture();
  payload.entries.push({ ...payload.entries[0] });
  const { requestId } = send();
  const cancel = { action: 'cancel', requestId };
  expect(send({ ...cancel, device: randomUUID() }).ok).toBe(false);
  expect(send(cancel).ok).toBe(true);
  expect(send(cancel).ok).toBe(true);
  expect(rows.slice(1).every((r) => r[16] === '取消済')).toBe(true);
  expect(state.calls).toBe(2);
});

it('enforces per-minute write rate limit above 40 writes', () => {
  const { send } = fixture();
  for (let i = 0; i < 40; i++) {
    expect(send({ clientRequestId: randomUUID() }).ok).toBe(true);
  }
  const limited = send({ clientRequestId: randomUUID() });
  expect(limited.ok).toBe(false);
  expect(limited.error).toContain('混み合っています');
});

it('loads all 594 rows without disclosing cancellation credentials', () => {
  const { send, rows } = fixture();
  send();
  rows.push(...Array(593).fill(rows[1]));
  const result = send({ action: 'bootstrap', device: randomUUID() });
  expect(result.records).toHaveLength(594);
  expect(result.records[0].canCancel).toBe(false);
  expect(JSON.stringify(result)).not.toContain(rows[1][20]);
});

it('rejects invalid dates, times, breaks and master IDs before writing', () => {
  const { send, entry, payload, rows } = fixture();
  payload.workDate = '2026-02-30';
  expect(send().ok).toBe(false);
  payload.workDate = '2026-12-31';
  for (const change of [{ startTime: '28:00' }, { breakMinutes: -5 }, { projectId: 'missing' }, { endTime: '29:00' }]) {
    payload.entries = [{ ...entry, ...change }];
    expect(send().ok).toBe(false);
  }
  expect(rows).toHaveLength(1);
});
