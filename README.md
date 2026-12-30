# Team Worklog（チーム稼働登録・集計アプリ）

[![Deploy to GitHub Pages](https://github.com/xgyazzz/team-worklog/actions/workflows/deploy.yml/badge.svg)](https://github.com/xgyazzz/team-worklog/actions/workflows/deploy.yml)

**月額サーバー維持費ゼロ**で運用できる、チーム向けの稼働登録・Slack自動通知・Googleスプレッドシート自動集計Webアプリです。

🔗 **公開デモ（ログイン不要・3秒で試せます）**: https://xgyazzz.github.io/team-worklog/

> デモモードではブラウザ内（`localStorage`）にデータが保存されるため、アカウント登録や外部連携なしで全機能（稼働登録・Slack通知プレビュー・一覧・月間集計・タグ編集）を試せます。

---

## 解決する課題（Why）

- **実績データの散逸防止**：無料版Slackは90日で過去ログが閲覧できなくなるため、原本データをGoogleスプレッドシートに蓄積しつつ、Slackを日々の進捗共有に活用する構成にしています。
- **入力の手間を最小化**：開始・終了時刻（5分刻み・28:00の深夜作業対応）と休憩時間から実働時間を自動計算し、大区分→小区分の連動プルダウンで手入力を減らします。
- **運用しながらタグを柔軟に変更**：メンバー・プロジェクト・業務区分（大区分／小区分）はスプレッドシートのマスタシートから動的に読み込むため、**コードを触らずにタグの追加・名称変更・非表示が可能**です。

---

## 主な機能

- **稼働登録**
  - 1件ずつの即時送信・複数件をリストに追加してまとめて送信の両対応
  - 開始・終了時刻（〜28:00）・休憩時間（0〜180分）からの実働自動計算
  - 過去日を指定した遡り入力
  - プロジェクト選択時の使い分けルール補足表示
  - 大区分に連動した小区分プルダウン（例：「LLM検証・調整」→「回答採点・赤入れ・誤答分析」等）
  - 成果物URL添付・今日の一言・送信前Slack通知プレビュー
  - 選択中メンバーの今月累計稼働の自動表示
- **稼働一覧・CSV出力**
  - 対象月・メンバー・プロジェクト別の絞り込み表示とCSVダウンロード
- **月間集計**
  - メンバー別・プロジェクト別・業務区分別の稼働時間と構成比の可視化
- **タグ・連携設定**
  - GAS WebアプリURLと共有アクセスキー（任意）のブラウザ保存・同期
  - デモモード上でのタグ追加・ON/OFF切替の即時テスト

---

## セキュリティ・プライバシー設計

公開リポジトリとしての安全性を保つため、以下を徹底しています。

- **機密情報の完全分離**：メンバー実名、Slack Webhook URL、スプレッドシートID、アクセスキーは一切コードに含めず、GASのスクリプトプロパティおよびスプレッドシート側で管理します。
- **不正書き込み対策**：GASのスクリプトプロパティに `ACCESS_KEY` を設定することで、URLが漏れた場合でもキー不一致のリクエストを拒否できます。接続URL（`?endpoint=...`）と合言葉（`ACCESS_KEY`）を分けて共有するモード（初回のみ合言葉入力）にも対応しています。
- **二重送信・同時書き込み対策**：GAS側の `LockService.getScriptLock()` + `SpreadsheetApp.flush()` による排他制御に加え、クライアント発行の `clientRequestId`（`CacheService` で10分間保持）による冪等性チェックと簡易レート制限を組み込んでいます。
- **取消・削除の監査性**：「完全削除」を実行した場合も Slack へ通知を残し、選択中メンバー以外の申請を取消・削除しようとした場合は確認ダイアログで警告します。
- **Slackメンション暴発防止**：`@channel` / `@here` / `<!everyone>` 等の文字列を送信前に無害化します。
- **スプレッドシート数式インジェクション対策**：自由記述欄の先頭が `=`, `+`, `-`, `@` 等で始まる場合、安全な文字列としてエスケープして記録します。
- **URLスキーム検証**：成果物URLは `http://` および `https://` のみ許可します。
- **HTTPセキュリティヘッダー**：`public/_headers` で `Referrer-Policy: no-referrer` 等を指定し、Cloudflare Pages 配信時に接続クエリが外部へ漏れないようにしています。

---

## 技術選定の理由（GAS + Google Sheets vs AWS / RDB）

9名以下の小規模チームで「非エンジニアを含めてマスタ（タグ）や原本データをそのまま編集・閲覧でき、維持費ゼロかつクレカ紐付けなしでそのままチーム側へ引き継げること」を最優先したため、初期版ではサーバーレス構成（静的フロントエンド + GAS + Googleスプレッドシート）を採用しています。外部公開向けのマルチテナントSaaSへ発展させる場合は、Cloudflare Workers + D1 や Supabase + PostgreSQL への載せ替えを想定しています。

---

## 技術スタック

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React
- **Backend**: Google Apps Script (`gas/Code.gs`) + Google Sheets + Slack Incoming Webhook
- **Hosting**: Cloudflare Pages（チーム本番運用推奨：`wrangler.jsonc` / `public/_headers` 同梱） / GitHub Pages（デモ公開）
- **Testing / CI**: Vitest, GitHub Actions

---

## Cloudflare Pages への移行・本番公開手順（チーム運用向け）

個人GitHubアカウントへの依存をなくし、チーム所有の環境で無料運用するための手順です。

1. Cloudflare ダッシュボード（[Cloudflare Pages](https://dash.cloudflare.com/)）にチーム用アカウントでログインし、**Workers & Pages > Create > Pages > Connect to Git**（または **Direct Upload**）を選択します。
2. リポジトリ（またはフォーク先）を指定し、ビルド設定を以下にします：
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. 公開URL（例：`https://team-worklog.pages.dev/`）が発行されます。CLIから手動デプロイする場合は `npm run build && npx wrangler pages deploy dist` を実行します。

---

## ローカル起動・テスト手順

```bash
npm install
npm test
npm run dev
```

## Googleスプレッドシート / Slack連携セットアップ（本番運用）

1. Googleスプレッドシートを新規作成し、メニューの **拡張機能 > Apps Script** を開きます。
2. リポジトリ内の [`gas/Code.gs`](./gas/Code.gs) を貼り付けて保存します。
3. エディタ上で関数 `setupSheets` を1回実行し、`基本設定` / `マスタ_メンバー` / `マスタ_プロジェクト` / `マスタ_業務区分` / `稼働ログ` シートを自動作成します。
4. Apps Script の **プロジェクトの設定 > スクリプト プロパティ** に以下を設定します：
   - `SLACK_WEBHOOK_URL`：通知先チャンネルの Slack Incoming Webhook URL
   - `ACCESS_KEY`（推奨）：チーム内で共有する任意のパスコード
5. **デプロイ > 新しいデプロイ > ウェブアプリ** で「次のユーザーとして実行：自分」「アクセスできるユーザー：全員」を選択してデプロイします。
6. 発行されたURL（および設定した場合はアクセスキー）をアプリの「タグ・連携設定」タブに入力して「保存・同期」を押せば運用開始できます。
