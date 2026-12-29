import type { MasterConfig, WorklogRecord } from '../types';

export const DEFAULT_MASTER_CONFIG: MasterConfig = {
  appTitle: import.meta.env.VITE_APP_TITLE || 'Team Worklog 稼働管理',
  slackChannelLabel: '#worklog',
  projectGuideText:
    '※ 案件に紐づくテストや確認作業は該当プロジェクトを選び、共通の運用業務のみ「運用・サポート」を選択してください。',
  members: [
    { id: 'mem_01', name: '山田 太郎', active: true },
    { id: 'mem_02', name: '鈴木 花子', active: true },
    { id: 'mem_03', name: '田中 健太', active: true },
    { id: 'mem_04', name: '高橋 美咲', active: true },
  ],
  projects: [
    { id: 'pj_01', name: 'Webサービス改善', active: true },
    { id: 'pj_02', name: '社内ツール開発', active: true },
    { id: 'pj_03', name: 'デザインシステム', active: true },
    { id: 'pj_04', name: '運用・サポート', active: true },
  ],
  categories: [
    {
      id: 'cat_plan',
      name: '企画・調査',
      active: true,
      subcategories: [
        { id: 'sub_plan_1', name: '要件整理', active: true },
        { id: 'sub_plan_2', name: '競合・事例調査', active: true },
        { id: 'sub_plan_3', name: '仕様書作成', active: true },
        { id: 'sub_plan_4', name: 'その他', active: true },
      ],
    },
    {
      id: 'cat_dev',
      name: '開発・実装',
      active: true,
      subcategories: [
        { id: 'sub_dev_1', name: 'フロントエンド実装', active: true },
        { id: 'sub_dev_2', name: 'API・バックエンド実装', active: true },
        { id: 'sub_dev_3', name: 'テスト・バグ修正', active: true },
        { id: 'sub_dev_4', name: 'コードレビュー', active: true },
        { id: 'sub_dev_5', name: 'その他', active: true },
      ],
    },
    {
      id: 'cat_design',
      name: 'デザイン・資料',
      active: true,
      subcategories: [
        { id: 'sub_des_1', name: 'UIデザイン', active: true },
        { id: 'sub_des_2', name: '共有資料・マニュアル作成', active: true },
        { id: 'sub_des_3', name: 'その他', active: true },
      ],
    },
    {
      id: 'cat_ops',
      name: '運用・検証',
      active: true,
      subcategories: [
        { id: 'sub_ops_1', name: '動作確認・QA', active: true },
        { id: 'sub_ops_2', name: 'データ集計・分析', active: true },
        { id: 'sub_ops_3', name: '環境構築・CI整備', active: true },
        { id: 'sub_ops_4', name: 'その他', active: true },
      ],
    },
    {
      id: 'cat_mtg',
      name: 'MTG・連絡調整',
      active: true,
      subcategories: [
        { id: 'sub_mtg_1', name: '定例MTG', active: true },
        { id: 'sub_mtg_2', name: '進捗すり合わせ', active: true },
        { id: 'sub_mtg_3', name: '関係者ヒアリング', active: true },
        { id: 'sub_mtg_4', name: 'その他', active: true },
      ],
    },
  ],
};

export function createInitialDemoRecords(todayIso: string): WorklogRecord[] {
  const ym = todayIso.slice(0, 7);
  return [
    {
      requestId: 'WL-DEMO-001',
      submittedAt: `${ym}-05T21:10:00+09:00`,
      workDate: `${ym}-05`,
      memberId: 'mem_01',
      memberName: '山田 太郎',
      projectName: '社内ツール開発',
      categoryName: '企画・調査',
      subcategoryName: '競合・事例調査',
      startTime: '19:00',
      endTime: '20:30',
      breakMinutes: 0,
      workMinutes: 90,
      memo: '競合サービスの比較調査と要件整理',
      artifactUrl: '',
      dailyNote: '主要テーマの論点洗い出しまで完了しました',
    },
    {
      requestId: 'WL-DEMO-002',
      submittedAt: `${ym}-08T22:45:00+09:00`,
      workDate: `${ym}-08`,
      memberId: 'mem_01',
      memberName: '山田 太郎',
      projectName: 'デザインシステム',
      categoryName: '開発・実装',
      subcategoryName: 'テスト・テスト・バグ修正',
      startTime: '21:00',
      endTime: '22:30',
      breakMinutes: 15,
      workMinutes: 75,
      memo: '稼働登録WebアプリとSlack通知連携のプロトタイプ作成',
      artifactUrl: '',
      dailyNote: '',
    },
    {
      requestId: 'WL-DEMO-003',
      submittedAt: `${ym}-12T20:15:00+09:00`,
      workDate: `${ym}-12`,
      memberId: 'mem_02',
      memberName: '鈴木 花子',
      projectName: 'Webサービス改善',
      categoryName: '開発・実装',
      subcategoryName: 'フロントエンド実装',
      startTime: '18:00',
      endTime: '20:00',
      breakMinutes: 0,
      workMinutes: 120,
      memo: 'テストケース30問の回答採点と誤答パターンの分類',
      artifactUrl: '',
      dailyNote: '数値引用の誤りパターンをスプレッドシートにまとめました',
    },
  ];
}
