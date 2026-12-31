// 初回と更新時にシートから setupSheets を実行。ACCESS_KEY は必須。手順は README を参照。
const SHEET_NAMES = {
  CONFIG: '基本設定',
  MEMBERS: 'マスタ_メンバー',
  PROJECTS: 'マスタ_プロジェクト',
  CATEGORIES: 'マスタ_業務区分',
  LOGS: '稼働ログ',
};

/**
 * 初期シートとヘッダー・サンプルマスタを自動作成する（何度実行しても既存データは消しません）
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. 基本設定
  let configSheet = ss.getSheetByName(SHEET_NAMES.CONFIG);
  if (!configSheet) {
    configSheet = ss.insertSheet(SHEET_NAMES.CONFIG);
    configSheet.getRange(1, 1, 4, 2).setValues([
      ['キー', '値'],
      ['appTitle', 'Team Worklog 稼働管理'],
      ['slackChannelLabel', '#worklog'],
      [
        'projectGuideText',
        '※ 案件に紐づくテストや確認作業は該当プロジェクトを選び、共通の運用業務のみ「運用・サポート」を選択してください。',
      ],
    ]);
    configSheet.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#f0fdfa');
    configSheet.autoResizeColumns(1, 2);
  }

  // 2. マスタ_メンバー
  let memberSheet = ss.getSheetByName(SHEET_NAMES.MEMBERS);
  if (!memberSheet) {
    memberSheet = ss.insertSheet(SHEET_NAMES.MEMBERS);
    memberSheet.getRange(1, 1, 3, 4).setValues([
      ['メンバーID', '表示名', '有効', '並び順'],
      ['mem_01', 'サンプルメンバーA', true, 1],
      ['mem_02', 'サンプルメンバーB', true, 2],
    ]);
    memberSheet.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground('#f0fdfa');
    memberSheet.autoResizeColumns(1, 4);
  }

  // 3. マスタ_プロジェクト
  let projectSheet = ss.getSheetByName(SHEET_NAMES.PROJECTS);
  if (!projectSheet) {
    projectSheet = ss.insertSheet(SHEET_NAMES.PROJECTS);
    projectSheet.getRange(1, 1, 5, 4).setValues([
      ['PJ_ID', 'プロジェクト名', '有効', '並び順'],
      ['pj_01', 'Webサービス改善', true, 1],
      ['pj_02', '社内ツール開発', true, 2],
      ['pj_03', 'デザインシステム', true, 3],
      ['pj_04', '運用・サポート', true, 4],
    ]);
    projectSheet.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground('#f0fdfa');
    projectSheet.autoResizeColumns(1, 4);
  }

  // 4. マスタ_業務区分
  let catSheet = ss.getSheetByName(SHEET_NAMES.CATEGORIES);
  if (!catSheet) {
    catSheet = ss.insertSheet(SHEET_NAMES.CATEGORIES);
    const rows = [
      ['大区分ID', '業務区分（大区分）', '小区分ID', '作業詳細（小区分）', '有効', '並び順'],
      ['cat_plan', '企画・調査', 'sub_plan_1', '要件整理', true, 1],
      ['cat_plan', '企画・調査', 'sub_plan_2', '競合・事例調査', true, 2],
      ['cat_plan', '企画・調査', 'sub_plan_3', '仕様書作成', true, 3],
      ['cat_plan', '企画・調査', 'sub_plan_4', 'その他', true, 4],
      ['cat_dev', '開発・実装', 'sub_dev_1', 'フロントエンド実装', true, 10],
      ['cat_dev', '開発・実装', 'sub_dev_2', 'API・バックエンド実装', true, 11],
      ['cat_dev', '開発・実装', 'sub_dev_3', 'テスト・バグ修正', true, 12],
      ['cat_dev', '開発・実装', 'sub_dev_4', 'コードレビュー', true, 13],
      ['cat_dev', '開発・実装', 'sub_dev_5', 'その他', true, 14],
      ['cat_design', 'デザイン・資料', 'sub_des_1', 'UIデザイン', true, 20],
      ['cat_design', 'デザイン・資料', 'sub_des_2', '共有資料・マニュアル作成', true, 21],
      ['cat_design', 'デザイン・資料', 'sub_des_3', 'その他', true, 22],
      ['cat_ops', '運用・検証', 'sub_ops_1', '動作確認・QA', true, 30],
      ['cat_ops', '運用・検証', 'sub_ops_2', 'データ集計・分析', true, 31],
      ['cat_ops', '運用・検証', 'sub_ops_3', '環境構築・CI整備', true, 32],
      ['cat_ops', '運用・検証', 'sub_ops_4', 'その他', true, 33],
      ['cat_mtg', 'MTG・連絡調整', 'sub_mtg_1', '定例MTG', true, 40],
      ['cat_mtg', 'MTG・連絡調整', 'sub_mtg_2', '進捗すり合わせ', true, 41],
      ['cat_mtg', 'MTG・連絡調整', 'sub_mtg_3', '関係者ヒアリング', true, 42],
      ['cat_mtg', 'MTG・連絡調整', 'sub_mtg_4', 'その他', true, 43],
    ];
    catSheet.getRange(1, 1, rows.length, 6).setValues(rows);
    catSheet.getRange(1, 1, 1, 6).setFontWeight('bold').setBackground('#f0fdfa');
    catSheet.autoResizeColumns(1, 6);
  }

  // 5. 稼働ログ
  let logSheet = ss.getSheetByName(SHEET_NAMES.LOGS);
  if (!logSheet) {
    logSheet = ss.insertSheet(SHEET_NAMES.LOGS);
    const headers = [
      '申請ID',
      '登録日時',
      '対象日',
      'メンバーID',
      'メンバー名',
      'プロジェクト',
      '業務区分',
      '作業詳細',
      '開始',
      '終了',
      '休憩(分)',
      '実働(分)',
      '実働(時間)',
      '作業メモ',
      '成果物URL',
      '今日の一言',
      'ステータス',
    ];
    logSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    logSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#f0fdfa');
    logSheet.setFrozenRows(1);
    logSheet.autoResizeColumns(1, headers.length);
  }
  if (logSheet.getMaxColumns() < WIDTH) {
    logSheet.insertColumnsAfter(logSheet.getMaxColumns(), WIDTH - logSheet.getMaxColumns());
  }
    const extra = logSheet.getRange(1, 18, 1, EXTRA_HEADERS.length);
  if (extra.getValues()[0].join('|') !== EXTRA_HEADERS.join('|')) {
    if (logSheet.getLastColumn() > 17) throw Error('R列以降に既存データがあります。別シートへ退避してください。');
    extra.setValues([EXTRA_HEADERS]).setFontWeight('bold').setBackground('#f0fdfa');
  }
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());
}

// Run setupSheets from the bound editor before publishing a new version.
const EXTRA_HEADERS = ['PJ_ID', '大区分ID', '小区分ID', '端末照合値', '申請照合値', '登録通知', '取消通知'];
const WIDTH = 17 + EXTRA_HEADERS.length;

function book_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  require_(id, '管理者が setupSheets を実行してください。');
  return SpreadsheetApp.openById(id);
}

function doGet() {
  return jsonResponse_({ ok: false, error: '最新版のアプリから接続してください。' });
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents;
    if (!raw) return failure_('リクエストが空です。');
    if (raw.length > 100000) return failure_('一度に送る内容を減らしてください。');
    const body = JSON.parse(raw);
    const rawKey = PropertiesService.getScriptProperties().getProperty('ACCESS_KEY');
    const key = rawKey ? String(rawKey).trim() : '';
    if (key.length < 16) return failure_('管理者が16文字以上の合言葉を設定してください。');
    if (key !== String(body.accessKey || '').trim()) return failure_('アクセスキーが一致しません。');
    if (!uuid_(body.device)) return failure_('ブラウザを更新してください。');
    const owner = digest_(body.device);
    const sheet = book_().getSheetByName(SHEET_NAMES.LOGS);
    if (
      !sheet ||
      sheet.getMaxColumns() < WIDTH ||
      sheet.getRange(1, 18, 1, EXTRA_HEADERS.length).getValues()[0].join('|') !== EXTRA_HEADERS.join('|')
    ) {
      return failure_('稼働ログの見出しを確認し、setupSheets を実行してください。');
    }
    if (body.action === 'bootstrap') {
      return jsonResponse_({ ok: true, master: readMasterConfig_(), records: readRecords_(sheet, owner) });
    }
    if (body.action !== 'submit' && body.action !== 'cancel') return failure_('操作を確認してください。');

    const result = locked_(function () {
      require_(checkRateLimit_(), '混み合っています。1分後に同じ内容で再試行してください。');
      return body.action === 'submit' ? submit_(sheet, body, owner) : cancel_(sheet, body.requestId, owner);
    });
    // Saving is final. Neither Slack nor a failed status update may turn it into a failed registration.
    if (result.notify) {
      let state = '失敗';
      try {
        const webhookUrl = String(PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK_URL') || '').trim();
        if (!webhookUrl) state = '未設定';
        else if (result.notify()) state = '送信済';
      } catch (_) { state = '結果不明'; }
      result.notification = state;
      try {
        locked_(function () {
          const matches = findRows_(sheet, result.requestId);
          if (matches.length) sheet.getRange(matches[0], result.column).setValue(state);
        });
      } catch (_) { console.warn('通知結果を記録できませんでした ' + result.requestId); }
    }
    return jsonResponse_({ok: true, requestId: result.requestId, notification: result.notification,
      slackNotified: result.notification === '送信済', addedRecords: result.addedRecords});
  } catch (err) {
    return failure_(err.publicMessage || '処理結果を確認できません。一覧を更新し、必要なら同じ内容で再試行してください。');
  }
}

function failure_(message) {
  return jsonResponse_({ok: false, error: message});
}

function require_(valid, message) {
  if (!valid) {
    const error = Error(message);
    error.publicMessage = message;
    throw error;
  }
}

function locked_(fn) {
  const lock = LockService.getScriptLock();
  require_(lock.tryLock(15000), '混み合っています。少し待ってから再試行してください。');
  try {
    const result = fn();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function uuid_(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function digest_(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8));
}

function findRows_(sheet, id) {
  const n = sheet.getLastRow() - 1;
  if (n < 1) return [];
  return sheet.getRange(2, 1, n, 1).createTextFinder(id).matchEntireCell(true)
    .matchCase(true).findAll().map(cell => cell.getRow()).sort((a,b) => a-b);
}

function active_(list, id) {
  const rows = list.filter(item => item.id === id && item.active);
  require_(rows.length === 1, 'マスタが変更されたかIDが重複しています。更新して選び直してください。');
  return rows[0];
}

function minutes_(time) {
  require_(typeof time === 'string' && /^([01]\d|2[0-7]):[0-5][05]$|^28:00$/.test(time), '時刻を確認してください。');
  return Number(time.slice(0,2)) * 60 + Number(time.slice(3));
}

function validate_(p, master) {
  require_(p && typeof p.workDate === 'string' && /^\d{4}-\d\d-\d\d$/.test(p.workDate) &&
    !isNaN(Date.parse(p.workDate)) && new Date(p.workDate).toISOString().slice(0,10) === p.workDate, '対象日を確認してください。');
  require_(Array.isArray(p.entries) && p.entries.length > 0 && p.entries.length <= 20, '1回の登録は1〜20件です。');
  require_(typeof p.dailyNote === 'string' && p.dailyNote.length <= 500, '今日の一言は500文字以内です。');
  p.memberName = active_(master.members, p.memberId).name;
  p.entries.forEach(e => {
    const category = active_(master.categories, e.categoryId);
    e.projectName = active_(master.projects, e.projectId).name;
    e.categoryName = category.name;
    e.subcategoryName = active_(category.subcategories, e.subcategoryId).name;
    const rest = e.breakMinutes;
    require_(Number.isInteger(rest) && rest >= 0 && rest <= 180 && rest % 5 === 0, '休憩時間を確認してください。');
    e.workMinutes = minutes_(e.endTime) - minutes_(e.startTime) - rest;
    require_(e.workMinutes > 0 && e.workMinutes <= 1440, '実働時間を確認してください。');
    require_(typeof e.memo === 'string' && e.memo.trim() && e.memo.length <= 1000, '作業メモは1〜1000文字です。');
    require_(typeof e.artifactUrl === 'string' && e.artifactUrl.length <= 1500 &&
      e.artifactUrl === sanitizeHttpUrl_(e.artifactUrl), '成果物URLを確認してください。');
  });
}

function submit_(sheet, body, owner) {
  require_(uuid_(body.clientRequestId), '申請IDを確認してください。');
  const id = 'WL-' + body.clientRequestId;
  const p = body.payload;
  const signature = digest_(JSON.stringify(p));
  const matches = findRows_(sheet, id);
  if (matches.length) {
    const rows = matches.map(i => sheet.getRange(i, 1, 1, WIDTH).getValues()[0]);
    require_(rows.every(row => row[20] === owner && row[21] === signature), '申請IDが重複しています。一覧を確認してください。');
    return { requestId: id, notification: rows[0][22], addedRecords: recordsFromRows_(rows, owner, sheet) };
  }
  validate_(p, readMasterConfig_());
  const now = Utilities.formatDate(new Date(), 'Asia/Tokyo', "yyyy-MM-dd'T'HH:mm:ssXXX");
  const rows = p.entries.map((e, index) => [
    id, now, "'" + p.workDate, sanitizeCell_(p.memberId), sanitizeCell_(p.memberName),
    sanitizeCell_(e.projectName), sanitizeCell_(e.categoryName), sanitizeCell_(e.subcategoryName),
    "'" + e.startTime, "'" + e.endTime, e.breakMinutes, e.workMinutes,
    Math.round(e.workMinutes * 100 / 60) / 100, sanitizeCell_(e.memo), e.artifactUrl,
    sanitizeCell_(p.dailyNote), '有効', sanitizeCell_(e.projectId), sanitizeCell_(e.categoryId),
    sanitizeCell_(e.subcategoryId), owner, signature, index === 0 ? '処理中' : '', ''
  ]);
  const start = sheet.getLastRow() + 1;
  const capacity = sheet.getMaxRows();
  if (start + rows.length - 1 > capacity) sheet.insertRowsAfter(capacity, 500);
  const range = sheet.getRange(start, 1, rows.length, WIDTH);
  range.setValues(rows);
  return {requestId: id, column: 23, notify: () => postToSlack_(p, id),
    addedRecords: recordsFromRows_(range.getValues(), owner, sheet)};
}

function cancel_(sheet, id, owner) {
  require_(typeof id === 'string' && id.startsWith('WL-') && uuid_(id.slice(3)), '旧申請の取消は管理者に依頼してください。');
  const matches = findRows_(sheet, id);
  const rows = matches.map(i => sheet.getRange(i, 1, 1, WIDTH).getValues()[0]);
  require_(rows.length && rows.every(row => row[20] === owner), '登録したブラウザから取り消してください。');
  if (rows.every(row => row[16] === '取消済')) return {requestId: id, notification: rows[0][23]};
  const activePairs = matches
    .map((rowNum, idx) => ({ rowNum, row: rows[idx] }))
    .filter(item => item.row[16] !== '取消済');
  const activeRecords = recordsFromRows_(activePairs.map(item => item.row), owner, sheet);
  sheet.getRange(matches[0], 24).setValue('処理中');
  sheet.getRangeList(activePairs.map(item => 'Q' + item.rowNum)).setValue('取消済');
  return {requestId: id, column: 24, notify: () => postCancelToSlack_(activeRecords[0].memberName,
    activeRecords[0].workDate, activeRecords.reduce((sum,r) => sum + r.workMinutes, 0), activePairs.length, id)};
}

function checkRateLimit_() {
  try {
    const cache = CacheService.getScriptCache();
    const bucket = Math.floor(Date.now() / 60000);
    const key = 'rl_' + bucket;
    const count = Number(cache.get(key) || '0') + 1;
    cache.put(key, String(count), 90);
    return count <= 40;
  } catch (err) {
    return true;
  }
}

function sanitizeCell_(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (/^[＝＋－＠=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function sanitizeHttpUrl_(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\/[^/\s<>]+[^\s<>]*$/i.test(s)) {
    return s;
  }
  return '';
}

function sanitizeSlackText_(text) {
  return String(text || '')
    .replace(/<!(channel|here|everyone)>/gi, '[$1]')
    .replace(/@(channel|here|everyone)\b/gi, '[@]$1')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .trim();
}

function formatDurationJa_(minutes) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return rem + '分';
  return h + '時間' + ('0' + rem).slice(-2) + '分';
}

function postToSlack_(payload, requestId) {
  const webhookUrl = String(PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK_URL') || '').trim();
  if (!webhookUrl) return false;

  const memberName = sanitizeSlackText_(payload.memberName);
  const workDate = String(payload.workDate || '');
  const fields = [
    {
      title: '氏名',
      value: memberName,
      short: true,
    },
    {
      title: '日付',
      value: workDate,
      short: true,
    },
  ];

  let totalMinutes = 0;
  for (let i = 0; i < payload.entries.length; i++) {
    const e = payload.entries[i];
    const workMin = Number(e.workMinutes) || 0;
    totalMinutes += workMin;
    const hoursStr = (Math.round((workMin / 60) * 100) / 100).toFixed(2);
    const brk = Number(e.breakMinutes) > 0 ? ' / 休憩' + e.breakMinutes + '分' : '';
    const timeDetail =
      hoursStr + 'h（' + formatDurationJa_(workMin) + '）\n' + e.startTime + '〜' + e.endTime + brk;

    const categoryTitle =
      '業務内容 ' +
      sanitizeSlackText_(e.projectName) +
      '：' +
      sanitizeSlackText_(e.categoryName);
    const detailLines = [
      '[' + sanitizeSlackText_(e.subcategoryName) + '] ' + sanitizeSlackText_(e.memo),
    ];
    const url = sanitizeHttpUrl_(e.artifactUrl);
    if (url) {
      detailLines.push(sanitizeSlackText_(url));
    }

    fields.push({
      title: payload.entries.length > 1 ? '作業時間 (' + (i + 1) + ')' : '作業時間',
      value: timeDetail,
      short: true,
    });
    fields.push({
      title: categoryTitle,
      value: detailLines.join('\n'),
      short: true,
    });
  }

  if (payload.entries.length > 1) {
    const totalHours = (Math.round((totalMinutes / 60) * 100) / 100).toFixed(2);
    fields.push({
      title: '合計作業時間',
      value: totalHours + 'h（' + formatDurationJa_(totalMinutes) + ' / ' + payload.entries.length + '件）',
      short: false,
    });
  }

  if (payload.dailyNote && String(payload.dailyNote).trim()) {
    fields.push({
      title: '今日の一言',
      value: sanitizeSlackText_(payload.dailyNote),
      short: false,
    });
  }

  const fallbackText =
    '稼働報告：' + memberName + '（' + workDate + ' / ' + formatDurationJa_(totalMinutes) + '）';

  const slackPayload = {
    attachments: [
      {
        fallback: fallbackText,
        color: '#2eb886',
        fields: fields,
        footer: '申請ID: ' + requestId,
      },
    ],
  };

  const res = UrlFetchApp.fetch(webhookUrl, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(slackPayload),
    muteHttpExceptions: true,
  });
  return res.getResponseCode() >= 200 && res.getResponseCode() < 300;
}

function postCancelToSlack_(memberName, workDate, totalMinutes, count, requestId) {
  const webhookUrl = String(PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK_URL') || '').trim();
  if (!webhookUrl) return false;

  const hoursStr = (Math.round((totalMinutes / 60) * 100) / 100).toFixed(2);
  const slackPayload = {
    attachments: [
      {
        fallback: '【申請取消】' + sanitizeSlackText_(memberName) + '（' + workDate + '）',
        color: '#94a3b8',
        fields: [
          { title: '氏名（取消）', value: sanitizeSlackText_(memberName), short: true },
          { title: '日付', value: workDate, short: true },
          {
            title: '取り消した作業時間',
            value: hoursStr + 'h（' + formatDurationJa_(totalMinutes) + ' / ' + count + '件）',
            short: false,
          },
        ],
        footer: '取消済み 申請ID: ' + requestId,
      },
    ],
  };

  const res = UrlFetchApp.fetch(webhookUrl, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(slackPayload),
    muteHttpExceptions: true,
  });
  return res.getResponseCode() >= 200 && res.getResponseCode() < 300;
}

function readMasterConfig_() {
  const ss = book_();
  const cfg = {
    appTitle: 'Team Worklog 稼働管理',
    slackChannelLabel: '#worklog',
    projectGuideText: '',
  };

  const configSheet = ss.getSheetByName(SHEET_NAMES.CONFIG);
  if (configSheet && configSheet.getLastRow() >= 2) {
    const values = configSheet.getRange(2, 1, configSheet.getLastRow() - 1, 2).getValues();
    values.forEach(function (row) {
      const k = String(row[0] || '').trim();
      const v = String(row[1] || '').trim();
      if (k && Object.prototype.hasOwnProperty.call(cfg, k)) {
        cfg[k] = v;
      }
    });
  }

  const members = [];
  const memberSheet = ss.getSheetByName(SHEET_NAMES.MEMBERS);
  if (memberSheet && memberSheet.getLastRow() >= 2) {
    const values = memberSheet.getRange(2, 1, memberSheet.getLastRow() - 1, 4).getValues();
    values
      .filter(function (r) {
        return String(r[1] || '').trim() !== '';
      })
      .sort(function (a, b) {
        return (Number(a[3]) || 999) - (Number(b[3]) || 999);
      })
      .forEach(function (r) {
        members.push({
          id: String(r[0] || r[1]).trim(),
          name: String(r[1]).trim(),
          active: r[2] !== false && String(r[2]).toUpperCase() !== 'FALSE',
        });
      });
  }

  const projects = [];
  const projectSheet = ss.getSheetByName(SHEET_NAMES.PROJECTS);
  if (projectSheet && projectSheet.getLastRow() >= 2) {
    const values = projectSheet.getRange(2, 1, projectSheet.getLastRow() - 1, 4).getValues();
    values
      .filter(function (r) {
        return String(r[1] || '').trim() !== '';
      })
      .sort(function (a, b) {
        return (Number(a[3]) || 999) - (Number(b[3]) || 999);
      })
      .forEach(function (r) {
        projects.push({
          id: String(r[0] || r[1]).trim(),
          name: String(r[1]).trim(),
          active: r[2] !== false && String(r[2]).toUpperCase() !== 'FALSE',
        });
      });
  }

  const catMap = Object.create(null);
  const catOrder = [];
  const catSheet = ss.getSheetByName(SHEET_NAMES.CATEGORIES);
  if (catSheet && catSheet.getLastRow() >= 2) {
    const values = catSheet.getRange(2, 1, catSheet.getLastRow() - 1, 6).getValues();
    values
      .filter(function (r) {
        return String(r[1] || '').trim() !== '' && String(r[3] || '').trim() !== '';
      })
      .sort(function (a, b) {
        return (Number(a[5]) || 999) - (Number(b[5]) || 999);
      })
      .forEach(function (r) {
        const catId = String(r[0] || r[1]).trim();
        const catName = String(r[1]).trim();
        const subId = String(r[2] || r[3]).trim();
        const subName = String(r[3]).trim();
        const active = r[4] !== false && String(r[4]).toUpperCase() !== 'FALSE';
        if (!catMap[catId]) {
          catMap[catId] = {
            id: catId,
            name: catName,
            active: true,
            subcategories: [],
          };
          catOrder.push(catId);
        }
        catMap[catId].subcategories.push({
          id: subId,
          name: subName,
          active: active,
        });
      });
  }

  const categories = catOrder.map(function (id) {
    return catMap[id];
  });

  return {
    appTitle: cfg.appTitle,
    slackChannelLabel: cfg.slackChannelLabel,
    projectGuideText: cfg.projectGuideText,
    members: members,
    projects: projects,
    categories: categories,
  };
}

function readRecords_(sheet, owner) {
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  return recordsFromRows_(sheet.getRange(2, 1, count, WIDTH).getValues(), owner, sheet);
}

function recordsFromRows_(values, owner, sheet) {
  const ssTz = sheet.getParent().getSpreadsheetTimeZone();
  const tz = 'Asia/Tokyo';
  const isDate_ = function (val) {
    return val instanceof Date || Object.prototype.toString.call(val) === '[object Date]';
  };
  const formatCellTime_ = function (val) {
    if (isDate_(val)) {
      return Utilities.formatDate(val, ssTz, 'HH:mm');
    }
    return String(val || '').replace(/^'/, '');
  };

  const result = [];
  for (let i = values.length - 1; i >= 0; i--) {
    const r = values[i];
    if (!r[0]) continue;
    const rawSubmitted = r[1];
    const submittedAt =
      isDate_(rawSubmitted)
        ? Utilities.formatDate(rawSubmitted, tz, "yyyy-MM-dd'T'HH:mm:ssXXX")
        : String(rawSubmitted || '');
    const rawDate = r[2];
    const workDate =
      isDate_(rawDate) ? Utilities.formatDate(rawDate, ssTz, 'yyyy-MM-dd') : String(rawDate || '').replace(/^'/, '');
    const statusRaw = String(r[16] || '').trim();
    result.push({
      canCancel: r[20] === owner,
      projectId: String(r[17] || ''),
      categoryId: String(r[18] || ''),
      subcategoryId: String(r[19] || ''),
      requestId: String(r[0] || ''),
      submittedAt: submittedAt,
      workDate: workDate,
      memberId: String(r[3] || ''),
      memberName: String(r[4] || ''),
      projectName: String(r[5] || ''),
      categoryName: String(r[6] || ''),
      subcategoryName: String(r[7] || ''),
      startTime: formatCellTime_(r[8]),
      endTime: formatCellTime_(r[9]),
      breakMinutes: Number(r[10]) || 0,
      workMinutes: Number(r[11]) || 0,
      memo: String(r[13] || ''),
      artifactUrl: String(r[14] || ''),
      dailyNote: String(r[15] || ''),
      status: statusRaw === '取消済' ? 'cancelled' : 'active',
    });
  }
  return result;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
