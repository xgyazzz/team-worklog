# Team Worklog

少人数チーム向けに、**「誰が・どのテーマに・何時間取り組んだか」をスマホやPCから1分ほどで記録・共有できる** サーバーレス稼働登録＆集計Webアプリです。  
月額固定費0円・クレカ登録不要・非エンジニアでもスプレッドシートだけでマスタ編集や原本管理ができる設計にしています。

> **公開版について**：本リポジトリは、小規模チーム向けに構築・運用している稼働登録システムをもとに、先方の了承を得て固有名詞・業務固有の項目・実データ・認証情報（合言葉・Slack Webhook URL・接続先エンドポイント）をすべて取り除き、汎用化した公開版です。

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-0f766e?style=for-the-badge)](https://xgyazzz.github.io/team-worklog/)
![React](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)
![Google Apps Script](https://img.shields.io/badge/GAS-Google%20Sheets-34a853?style=flat-square&logo=google-sheets&logoColor=white)
![Vitest](https://img.shields.io/badge/Tests-43%20passed-16a34a?style=flat-square&logo=vitest&logoColor=white)

---

## 今すぐ試せるライブデモ（合言葉・ログイン不要）

👉 **[https://xgyazzz.github.io/team-worklog/](https://xgyazzz.github.io/team-worklog/)**

- **合言葉やログインなしでそのまま操作できます**（ダミーデータ入りのデモモードで起動します）。
- デモモードではブラウザ内（`localStorage`）のみで動作し、外部サーバーやSlackへの送信は一切行われません。
- 「稼働登録」「稼働一覧」「集計」「タグ・連携設定」の4タブすべてをその場でお試しいただけます。

---

## 背景・解決した課題（Why）

少人数のプロジェクトチームでは、「誰がどの領域にどれくらい時間をかけているか」が曖昧になりやすく、体制調整や工数見積もりの判断材料が不足しがちでした。

- **スプレッドシート直接入力** → スマホから入力しづらく、誤編集でシートが壊れやすい
- **Googleフォーム** → 1日の複数作業のまとめ入力・Slack通知の事前プレビュー・その場での集計確認がやりにくい
- **市販の勤怠ツール** → 月額費用やアカウント管理の負担が発生し、非エンジニア中心のチームへ引き継ぎにくい

そこで、**「普段の入力は1分で完結するWeb UI、裏側の原本とマスタ管理は使い慣れたGoogleスプレッドシート、チーム共有はSlack自動通知」** という構成で自作しました。

---

## 画面イメージ

### 1. 稼働登録（1件即送信 / まとめ送信・Slack通知プレビュー）
![稼働登録画面](docs/images/demo-register.png)

### 2. 集計（チーム全体 / 個人ごとのプロジェクト別・業務区分別・作業詳細別）
![集計画面](docs/images/demo-summary.png)

### 3. 稼働一覧（5軸絞り込み・有効合計・CSV出力・申請単位の取り消し）
![稼働一覧画面](docs/images/demo-history.png)

---

## アーキテクチャ

```mermaid
flowchart LR
  User["メンバー / 管理者<br/>(スマホ・PCブラウザ)"] -->|HTTPS| Pages["Cloudflare Pages<br/>(React + TypeScript + Vite)<br/>静的フロント / CSP・noindex"]
  Pages -->|"POST JSON<br/>(合言葉・端末UUID・申請UUID)"| GAS["Google Apps Script<br/>(API・排他ロック・検証)"]
  GAS <-->|"マスタ読込 / ログ書込"| Sheet["Googleスプレッドシート<br/>(マスタ4種 + 稼働ログ原本)"]
  GAS -->|"ロック解除後に通知"| Slack["Slack Incoming Webhook<br/>(登録・取消カード通知)"]
```

---

## 主な機能

- **ストレスの少ない稼働登録**：メンバー名・対象日（過去日遡り可）・プロジェクト・業務区分・作業詳細・時刻（翌 `28:00` まで5分刻み対応）・休憩・作業メモ・成果物URLを入力して1分ほどで登録できます。
- **1件即送信 ＆ 複数作業まとめ送信**：1件だけならそのまま送信でき、複数作業をリストに溜める場合は開始時刻が前回の終了時刻へ自動スライドします（1申請あたり最大20件）。
- **個人別・タグ別の3階層集計**：月別／全期間のチーム合計に加え、メンバーで絞り込むと **「プロジェクト別」「業務区分別」「作業詳細（小区分）別」** の内訳と割合バーを一画面で確認できます。
- **5軸絞り込み ＆ CSV出力**：稼働一覧で「対象月・メンバー・プロジェクト・業務区分・作業詳細・取消済表示」を組み合わせて絞り込み、Excelで文字化けしない UTF-8（BOM付き）CSVとしてダウンロードできます。
- **再デプロイ不要のマスタ運用**：メンバー・プロジェクト・業務区分はスプレッドシート側のマスタシートを編集するだけで全メンバーの画面に即反映されます。

---

## 設計・セキュリティ・品質上の工夫

1. **コスト0円・引き継ぎ優先の技術選定**
   - 本番フロントは個人アカウント依存を避けて Cloudflare Pages へ配置し、バックエンド＆DBはチーム用Googleアカウントのスプレッドシート＋GASで完結させています。
2. **同時送信・二重送信への耐性**
   - GAS側で `LockService` による排他ロックを行い、複数人の同時書き込みによる行崩れを防止しています。
   - 申請ごとにフロントで発行した UUID（`clientRequestId`）と申請内容の SHA-256 ハッシュを原本へ記録し、通信断や連打による再送でも二重登録にならない冪等な設計にしています。
   - Slack通知はスプレッドシート書き込み・ロック解除後に実行し、通知失敗時も稼働データを失わず専用列へ結果を記録します。
3. **データ整合性（ID基準の集計）**
   - 原本シートにプロジェクトID・大区分ID・小区分IDを保持し、途中でタグ名を変更しても過去分と自動で合算されるようにしています。使わなくなったタグは行削除せず `有効=FALSE` で非表示にする運用です。
4. **セキュリティ対策**
   - 合言葉（`ACCESS_KEY`・16文字以上必須）と Slack Webhook URL は GAS のスクリプトプロパティへ分離し、フロントコードやURLパラメータには一切載せない `POST` 送信に統一しています。
   - ブラウザごとに生成した端末UUIDの SHA-256 ハッシュを照合値として保存し、アプリ上からの取り消しは登録した端末のみに限定しています。
   - スプレッドシートの数式インジェクション対策（先頭 `= + - @` のエスケープ）、成果物URLの `http/https` 限定、Slackメンション（`@channel` 等）の無害化、`_headers` による `CSP` / `Referrer-Policy: no-referrer` / `X-Robots-Tag: noindex` を実装しています。
5. **自動テスト**
   - Vitest により、時刻計算・サニタイズ・重複判定・集計ロジック・履歴フィルタ・APIクライアント・GASモックの計 **43テスト** を整備し、ビルドおよびGitHub Actionsのデプロイ前に自動実行しています。

---

## 技術スタック

| 層 | 技術 |
| --- | --- |
| フロントエンド | React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, lucide-react |
| バックエンド / API | Google Apps Script (`gas/Code.gs`) |
| データストア / 管理UI | Google スプレッドシート |
| 通知連携 | Slack Incoming Webhook |
| ホスティング / CI | Cloudflare Pages（本番）, GitHub Pages & GitHub Actions（デモ公開） |
| テスト | Vitest |

---

## ローカルでの起動・テスト

Node.js 22 以降で以下を実行します。接続先未設定の開発時は自動的にデモモードで起動します。

```bash
npm ci
npm test
npm run dev
```

本番ビルド（接続先未設定の誤配信を防ぐため、デモ配信時のみ `VITE_DEMO=true` を指定します）：

```bash
npm run build
```

---

<details>
<summary><strong>本番セットアップ・日々の管理と引き継ぎ手順（管理者向け）</strong></summary>

### 初期設定と旧版からの移行

フロントとGASは一緒に更新してください。旧版のキー付きリンクと旧APIは使えません。まずシートのコピーとテスト用の通知先で確認します。

1. チームで継続管理できるGoogleアカウントでシートを用意します。更新時は入力を一時停止し、変更前のシートを複製してください。スプレッドシートとApps Scriptのタイムゾーンを東京に設定します。
2. 「拡張機能」→「Apps Script」で [gas/Code.gs](gas/Code.gs) の内容を貼り付け、保存して `setupSheets` を実行します。シートIDは自動でスクリプトプロパティに入ります。既存の稼働ログはA〜Q列をそのまま使い、R〜X列に見出しを追加します。
3. 「プロジェクトの設定」のスクリプトプロパティに `ACCESS_KEY`（16文字以上必須）と `SLACK_WEBHOOK_URL` を設定します。「基本設定」シートのチャンネル名は画面表示用で、実際の送信先はWebhookで決まります。
4. 「マスタ_メンバー」「マスタ_プロジェクト」「マスタ_業務区分」のサンプルをチーム用に置き換えます。IDは重複させず、改名時も変更しません。使わないタグは有効欄を `FALSE` にします。
5. GASをウェブアプリとして「自分として実行」「全員」でデプロイし、末尾が `/exec` のURLを控えます。更新時は「デプロイを管理」で既存デプロイを新バージョンに切り替えます。
6. Cloudflare Pages でビルドコマンドを `npm test && npm run build`、出力を `dist` にし、環境変数 `VITE_GAS_ENDPOINT_URL` に手順5のURLを設定します（`VITE_DEMO` と `VITE_BASE` は本番では空）。合言葉とWebhookはビルド環境やリポジトリに入れません。
7. チームに Pages のURLを案内し、合言葉は別経路で伝えます。

### 日々の管理と引き継ぎ

- シートの編集者は紐づくGASにもアクセスできます。編集権限は管理者に限定し、一般メンバーは必要に応じて閲覧のみにします。原本の列順は変えず、閲覧にはフィルタ表示を使います。
- 旧申請や別端末からの取消依頼は、管理者がA列の申請IDで全行を確認し、Q列を「取消済」に変更します（手動変更はSlackへ自動通知されません）。
- W〜X列は申請先頭行の登録・取消通知結果です。「失敗」「結果不明」「処理中」が残ったら、Slackで申請IDを検索し未着分だけ手動共有します。
- 退任時は合言葉を更新し、シート・GAS・Slackアプリ・Git・Cloudflareの管理権限を確認します。

### 設計上の制約

- 合言葉を知る人は全員の履歴を閲覧でき、任意の名前を選べます。個人認証や給与計算には対応していません。
- 履歴は初期表示・更新時に全件取得します。件数が大きく増えた場合は月別取得への移行を想定しています。

</details>
