import { describe, expect, it } from 'vitest';
import {
  formatSlackMessage,
  isSafeHttpUrl,
  sanitizeSlackText,
  sanitizeSpreadsheetCell,
} from './sanitize';

describe('security & formatting utilities', () => {
  it('allows only http and https URLs', () => {
    expect(isSafeHttpUrl('')).toBe(true);
    expect(isSafeHttpUrl('https://example.com/report')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:3000')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html;base64,abc')).toBe(false);
  });

  it('neutralizes accidental Slack broadcast mentions', () => {
    expect(sanitizeSlackText('<!channel> 完了しました')).toBe('[channel] 完了しました');
    expect(sanitizeSlackText('@here 確認お願いします')).toBe('[@]here 確認お願いします');
    expect(sanitizeSlackText('@everyone test')).toBe('[@]everyone test');
  });

  it('prevents spreadsheet formula injection', () => {
    expect(sanitizeSpreadsheetCell('=HYPERLINK("http://evil")')).toBe(
      '\'=HYPERLINK("http://evil")'
    );
    expect(sanitizeSpreadsheetCell('+1+1')).toBe("'+1+1");
    expect(sanitizeSpreadsheetCell('-cmd')).toBe("'-cmd");
    expect(sanitizeSpreadsheetCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(sanitizeSpreadsheetCell('通常の作業メモ')).toBe('通常の作業メモ');
  });

  it('formats Slack notification preview with entries and daily note', () => {
    const msg = formatSlackMessage(
      {
        memberId: 'mem_01',
        memberName: '山田 太郎',
        workDate: '2026-12-29',
        dailyNote: '順調に進みました',
        entries: [
          {
            projectId: 'pj_01', categoryId: 'cat_dev', subcategoryId: 'sub_dev_1',
            projectName: 'Webサービス改善',
            categoryName: '開発・実装',
            subcategoryName: 'フロントエンド実装',
            startTime: '19:00',
            endTime: '20:30',
            breakMinutes: 0,
            workMinutes: 90,
            memo: '集計画面の絞り込み機能を実装',
            artifactUrl: 'https://example.com/sheet',
          },
        ],
      },
      'WL-20261229-001'
    );

    expect(msg).toContain('【稼働報告】山田 太郎（2026-12-29）');
    expect(msg).toContain('合計実働：1時間30分（1件）');
    expect(msg).toContain('フロントエンド実装');
    expect(msg).toContain('URL：https://example.com/sheet');
    expect(msg).toContain('一言：順調に進みました');
    expect(msg).toContain('申請ID：WL-20261229-001');
  });
});
