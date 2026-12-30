/**
 * Team Worklog - Google Apps Script Backend
 *
 * 【セットアップ手順】
 * 1. 新規Googleスプレッドシートを作成し、「拡張機能 > Apps Script」を開く
 * 2. このファイルの内容を貼り付けて保存する
 * 3. 関数「setupSheets」を1回実行し、必要なシート（基本設定・マスタ・稼働ログ）を自動作成する
 * 4. 「プロジェクトの設定 > スクリプト プロパティ」に以下を追加（任意）：
 *    - SLACK_WEBHOOK_URL : Slack Incoming Webhook URL（設定すると登録時に自動通知）
 *    - ACCESS_KEY        : チーム内共有の簡易アクセスキー（設定すると不正アクセスを拒否）
 * 5. 「デプロイ > 新しいデプロイ > ウェブアプリ」で以下を選択してデプロイ：
 *    - 次のユーザーとして実行: 自分
 *    - アクセスできるユーザー: 全員
 * 6. 発行されたURLをフロントエンドの「タグ・連携設定」画面に入力する
 */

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
}

function doGet(e) {
  try {
    const key = (e && e.parameter && e.parameter.key) || '';
    if (!verifyAccessKey_(key)) {
      return jsonResponse_({ ok: false, error: 'アクセスキーが一致しません。' });
    }

    const master = readMasterConfig_();
    const records = readRecentRecords_(500);
    return jsonResponse_({ ok: true, master: master, records: records });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);

    if (!verifyAccessKey_(body.accessKey || '')) {
      return jsonResponse_({ ok: false, error: 'アクセスキーが一致しません。' });
    }

    if (!checkRateLimit_()) {
      return jsonResponse_({
        ok: false,
        error: '短時間にリクエストが集中しました。少し待ってから再度お試しください。',
      });
    }

    if (body.action === 'cancel') {
      return handleCancel_(body.requestId || '');
    }

    if (body.action === 'purge') {
      return handlePurge_(body.requestId || '');
    }

    if (body.action !== 'submit' || !body.payload) {
      return jsonResponse_({ ok: false, error: '不正なリクエスト形式です。' });
    }

    const clientToken = String(body.clientRequestId || '').trim();
    if (clientToken) {
      const cached = CacheService.getScriptCache().get('idem_' + clientToken);
      if (cached) {
        return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
      }
    }

    const payload = body.payload;
    if (!payload.memberName || !payload.workDate || !Array.isArray(payload.entries) || payload.entries.length === 0) {
      return jsonResponse_({ ok: false, error: '必須項目が不足しています。' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const logSheet = ss.getSheetByName(SHEET_NAMES.LOGS);
    if (!logSheet) {
      return jsonResponse_({ ok: false, error: '稼働ログシートが見つかりません。setupSheets() を実行してください。' });
    }

    const now = new Date();
    const tz = Session.getScriptTimeZone() || 'Asia/Tokyo';
    const submittedAt = Utilities.formatDate(now, tz, "yyyy-MM-dd'T'HH:mm:ssXXX");
    const requestId =
      'WL-' +
      Utilities.formatDate(now, tz, 'yyyyMMdd-HHmmss') +
      '-' +
      String(Math.floor(Math.random() * 900) + 100);

    const rowsToAppend = [];
    const addedRecords = [];

    for (let i = 0; i < payload.entries.length; i++) {
      const entry = payload.entries[i];
      const workMin = Number(entry.workMinutes) || 0;
      const breakMin = Number(entry.breakMinutes) || 0;
      if (workMin <= 0 || workMin > 24 * 60) {
        return jsonResponse_({ ok: false, error: '実働時間の値が不正です。' });
      }
      const safeUrl = sanitizeHttpUrl_(entry.artifactUrl || '');

      rowsToAppend.push([
        requestId,
        submittedAt,
        "'" + String(payload.workDate),
        sanitizeCell_(payload.memberId || ''),
        sanitizeCell_(payload.memberName),
        sanitizeCell_(entry.projectName || ''),
        sanitizeCell_(entry.categoryName || ''),
        sanitizeCell_(entry.subcategoryName || ''),
        "'" + String(entry.startTime || ''),
        "'" + String(entry.endTime || ''),
        breakMin,
        workMin,
        Math.round((workMin / 60) * 100) / 100,
        sanitizeCell_(entry.memo || ''),
        safeUrl,
        sanitizeCell_(payload.dailyNote || ''),
        '有効',
      ]);

      addedRecords.push({
        requestId: requestId,
        submittedAt: submittedAt,
        workDate: String(payload.workDate),
        memberId: String(payload.memberId || ''),
        memberName: String(payload.memberName),
        projectName: String(entry.projectName || ''),
        categoryName: String(entry.categoryName || ''),
        subcategoryName: String(entry.subcategoryName || ''),
        startTime: String(entry.startTime || ''),
        endTime: String(entry.endTime || ''),
        breakMinutes: breakMin,
        workMinutes: workMin,
        memo: String(entry.memo || ''),
        artifactUrl: safeUrl,
        dailyNote: String(payload.dailyNote || ''),
        status: 'active',
      });
    }

    ensureStatusColumnHeader_(logSheet);
    const startRow = logSheet.getLastRow() + 1;
    logSheet.getRange(startRow, 1, rowsToAppend.length, rowsToAppend[0].length).setValues(rowsToAppend);
    SpreadsheetApp.flush();

    const slackNotified = postToSlack_(payload, requestId);

    const responseObj = {
      ok: true,
      requestId: requestId,
      slackNotified: slackNotified,
      addedRecords: addedRecords,
    };
    if (clientToken) {
      try {
        CacheService.getScriptCache().put('idem_' + clientToken, JSON.stringify(responseObj), 600);
      } catch (cacheErr) {
        // ignore cache quota errors
      }
    }
    return jsonResponse_(responseObj);
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

function verifyAccessKey_(provided) {
  const expected = PropertiesService.getScriptProperties().getProperty('ACCESS_KEY');
  if (!expected) return true;
  return String(provided || '') === String(expected);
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
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function sanitizeHttpUrl_(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\/\S+$/i.test(s)) {
    return s;
  }
  return '';
}

function sanitizeSlackText_(text) {
  return String(text || '')
    .replace(/<!(channel|here|everyone)>/gi, '[$1]')
    .replace(/@(channel|here|everyone)\b/gi, '[@]$1')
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
  const webhookUrl = PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK_URL');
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
      detailLines.push(url);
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

function ensureStatusColumnHeader_(logSheet) {
  if (logSheet.getLastColumn() < 17 || String(logSheet.getRange(1, 17).getValue() || '').trim() === '') {
    logSheet.getRange(1, 17).setValue('ステータス');
  }
}

function handleCancel_(requestId) {
  const targetId = String(requestId || '').trim();
  if (!targetId) {
    return jsonResponse_({ ok: false, error: '申請IDが指定されていません。' });
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const logSheet = ss.getSheetByName(SHEET_NAMES.LOGS);
  if (!logSheet || logSheet.getLastRow() < 2) {
    return jsonResponse_({ ok: false, error: '対象の稼働ログが見つかりません。' });
  }
  ensureStatusColumnHeader_(logSheet);

  const lastRow = logSheet.getLastRow();
  const values = logSheet.getRange(2, 1, lastRow - 1, 17).getValues();
  const tz = Session.getScriptTimeZone() || 'Asia/Tokyo';
  let updatedCount = 0;
  let memberName = '';
  let workDate = '';
  let totalMinutes = 0;

  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === targetId) {
      logSheet.getRange(i + 2, 17).setValue('取消済');
      updatedCount++;
      if (!memberName) memberName = String(values[i][4] || '');
      if (!workDate) {
        const rawDate = values[i][2];
        workDate =
          rawDate instanceof Date ? Utilities.formatDate(rawDate, tz, 'yyyy-MM-dd') : String(rawDate || '');
      }
      totalMinutes += Number(values[i][11]) || 0;
    }
  }

  if (updatedCount === 0) {
    return jsonResponse_({ ok: false, error: '指定された申請IDが見つかりません。' });
  }

  SpreadsheetApp.flush();
  const slackNotified = postCancelToSlack_(memberName, workDate, totalMinutes, updatedCount, targetId);
  return jsonResponse_({ ok: true, updatedCount: updatedCount, slackNotified: slackNotified });
}

function handlePurge_(requestId) {
  const targetId = String(requestId || '').trim();
  if (!targetId) {
    return jsonResponse_({ ok: false, error: '申請IDが指定されていません。' });
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const logSheet = ss.getSheetByName(SHEET_NAMES.LOGS);
  if (!logSheet || logSheet.getLastRow() < 2) {
    return jsonResponse_({ ok: false, error: '対象の稼働ログが見つかりません。' });
  }
  ensureStatusColumnHeader_(logSheet);

  const lastRow = logSheet.getLastRow();
  const values = logSheet.getRange(2, 1, lastRow - 1, 17).getValues();
  const ssTz = ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone() || 'Asia/Tokyo';
  let deletedCount = 0;
  let memberName = '';
  let workDate = '';
  let totalMinutes = 0;

  for (let i = values.length - 1; i >= 0; i--) {
    const id = String(values[i][0] || '').trim();
    const status = String(values[i][16] || '').trim();
    if (id === targetId && status === '取消済') {
      if (!memberName) memberName = String(values[i][4] || '');
      if (!workDate) {
        const rawDate = values[i][2];
        workDate =
          rawDate instanceof Date ? Utilities.formatDate(rawDate, ssTz, 'yyyy-MM-dd') : String(rawDate || '');
      }
      totalMinutes += Number(values[i][11]) || 0;
      logSheet.deleteRow(i + 2);
      deletedCount++;
    }
  }

  if (deletedCount === 0) {
    return jsonResponse_({
      ok: false,
      error: '完全削除できる「取消済」の行が見つかりません（先に「取り消し」を実行してください）。',
    });
  }

  SpreadsheetApp.flush();
  postPurgeToSlack_(memberName, workDate, totalMinutes, deletedCount, targetId);
  return jsonResponse_({ ok: true, deletedCount: deletedCount });
}

function postPurgeToSlack_(memberName, workDate, totalMinutes, count, requestId) {
  const webhookUrl = PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK_URL');
  if (!webhookUrl) return false;

  const hoursStr = (Math.round((totalMinutes / 60) * 100) / 100).toFixed(2);
  const slackPayload = {
    attachments: [
      {
        fallback: '【完全削除】' + sanitizeSlackText_(memberName) + '（' + workDate + '）',
        color: '#64748b',
        fields: [
          { title: '氏名（完全削除）', value: sanitizeSlackText_(memberName), short: true },
          { title: '日付', value: workDate, short: true },
          {
            title: '削除した取消済データ',
            value: hoursStr + 'h（' + formatDurationJa_(totalMinutes) + ' / ' + count + '件）',
            short: false,
          },
        ],
        footer: '完全削除済み 申請ID: ' + requestId,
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
  const webhookUrl = PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK_URL');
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
  const ss = SpreadsheetApp.getActiveSpreadsheet();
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

  const catMap = {};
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

function readRecentRecords_(limit) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const logSheet = ss.getSheetByName(SHEET_NAMES.LOGS);
  if (!logSheet || logSheet.getLastRow() < 2) return [];

  const totalRows = logSheet.getLastRow() - 1;
  const count = Math.min(totalRows, limit);
  const startRow = logSheet.getLastRow() - count + 1;
  const colCount = Math.max(logSheet.getLastColumn(), 17);
  const values = logSheet.getRange(startRow, 1, count, colCount).getValues();
  const tz = Session.getScriptTimeZone() || 'Asia/Tokyo';
  const ssTz = ss.getSpreadsheetTimeZone() || tz;

  const formatCellTime_ = function (val) {
    if (val instanceof Date) {
      return Utilities.formatDate(val, ssTz, 'HH:mm');
    }
    return String(val || '').replace(/^'/, '');
  };

  const result = [];
  for (let i = values.length - 1; i >= 0; i--) {
    const r = values[i];
    const rawSubmitted = r[1];
    const submittedAt =
      rawSubmitted instanceof Date
        ? Utilities.formatDate(rawSubmitted, tz, "yyyy-MM-dd'T'HH:mm:ssXXX")
        : String(rawSubmitted || '');
    const rawDate = r[2];
    const workDate =
      rawDate instanceof Date ? Utilities.formatDate(rawDate, ssTz, 'yyyy-MM-dd') : String(rawDate || '');
    const statusRaw = String(r[16] || '').trim();
    result.push({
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
