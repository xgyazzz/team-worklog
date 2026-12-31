import type { SubmitPayload } from '../types';
import { formatDurationJapanese } from './time';

/**
 * http / https のみ安全な外部URLとして許可する
 */
export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (!/^https?:\/\/[^/\s<>]+[^\s<>]*$/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Slackの意図しない全体メンション(@channel, @here, @everyone 等)を無害化する
 */
export function sanitizeSlackText(text: string): string {
  return text
    .replace(/<!(channel|here|everyone)>/gi, '[$1]')
    .replace(/@(channel|here|everyone)\b/gi, '[@]$1')
    .trim();
}

/**
 * スプレッドシートの数式インジェクション対策
 * 先頭が =, +, -, @, タブ, 改行 で始まる文字列にアポストロフィを付与する
 */
export function sanitizeSpreadsheetCell(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^[＝＋－＠=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

/**
 * Slack通知メッセージ（プレビュー・本番共通フォーマット）を生成する
 */
export function formatSlackMessage(payload: SubmitPayload, requestId?: string): string {
  const totalMinutes = payload.entries.reduce((sum, item) => sum + item.workMinutes, 0);
  const lines: string[] = [
    `【稼働報告】${sanitizeSlackText(payload.memberName)}（${payload.workDate}）`,
    `合計実働：${formatDurationJapanese(totalMinutes)}（${payload.entries.length}件）`,
    '',
  ];

  payload.entries.forEach((entry, idx) => {
    const breakLabel = entry.breakMinutes > 0 ? ` / 休憩${entry.breakMinutes}分` : '';
    lines.push(
      `${idx + 1}. [${sanitizeSlackText(entry.projectName)}] ${sanitizeSlackText(entry.categoryName)} > ${sanitizeSlackText(entry.subcategoryName)}`
    );
    lines.push(
      `   時間：${entry.startTime}〜${entry.endTime}${breakLabel}（実働 ${formatDurationJapanese(entry.workMinutes)}）`
    );
    lines.push(`   内容：${sanitizeSlackText(entry.memo)}`);
    if (entry.artifactUrl.trim() && isSafeHttpUrl(entry.artifactUrl)) {
      lines.push(`   URL：${entry.artifactUrl.trim()}`);
    }
  });

  if (payload.dailyNote.trim()) {
    lines.push('');
    lines.push(`一言：${sanitizeSlackText(payload.dailyNote)}`);
  }

  if (requestId) {
    lines.push(`申請ID：${requestId}`);
  }

  return lines.join('\n');
}
