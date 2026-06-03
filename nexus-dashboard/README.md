# Nexus エッジハブ ダッシュボード（サンプル）

Nexus（製造業・物流業向け 設備間連携・制御統合プラットフォーム）の
**簡易デジタルツイン・リアルタイムダッシュボード**のサンプル実装です。

Notion 上の仕様書「**簡易デジタルツイン — 要件定義**」セクション4のダッシュボード要件、
および「**データ関連性・ER図**」の 8 種別データスキーマに準拠しています。

> 本サンプルは UI / UX とデータフローの検証用です。バックエンド（FastAPI + TimescaleDB）の
> 代わりに、ブラウザ内のモック生成器がエッジハブのデータストリームを擬似的に再現しています
> （`setInterval` による 1 秒間隔のリアルタイム更新）。

## スクリーンショット

産業監視向けのダークテーマ。6 パネル構成のシングルページダッシュボード。

## 実装している要件（セクション4）

| パネル | 要件 ID | 実装内容 |
|---|---|---|
| **4-1 KPI・概況** | DB-01 / DB-02 | ロボット稼働率・平均サイクルタイム・ピッキング成功率・故障予測日数を KPI カードで表示。目標値に対する達成/未達を色分け＋スパークライン |
| **4-2 設備モニタリング** | DB-10〜13 | 各関節の温度・振動RMS・電流をリアルタイム表示し閾値超過を色で警告。振動の直近トレンド（スパークライン）、異常スコア（0〜1）推移グラフ、故障予測日数＋推奨交換部品カード |
| **4-3 フロアマップ** | DB-20〜22 | ロボット・AGV の現在位置をリアルタイムアニメーション表示。静的障害物（棚・壁）と動的障害物（AGV・人間）を色分け。棚をドラッグでレイアウト変更 |
| **4-4 データ収集・品質** | DB-30〜32 | 8 種別の信号品質（欠損率・遅延・接続状態）を棒グラフ表示。本日の収集件数・アノテーション済み・レビュー待ち・approved 数。レビュー待ち一覧（クリックで遷移） |
| **4-5 イベントログ・アラート** | DB-40〜42 | 異常イベント・PLC警告・同期遅延をタイムライン表示。メール/Slack 通知済みアイコン。対処ステータス管理＋原因コメント入力 |
| **4-6 sim-to-real ギャップ** | DB-50 / DB-51 | 把持成功率・軌跡誤差・force誤差・摩擦係数精度のギャップを棒グラフ表示。基準値超過項目に改善提案ボタン。デジタルツイン同期遅延（DT-12）の監視 |

## データモデル

`src/types.ts` は ER 図の 8 テーブル（SENSOR_RECORD / ACTION_EPISODE / ANNOTATION /
SPACE_MAP / INSTRUCTION / EVALUATION / TELEMETRY / DIGITAL_TWIN）に対応します。
モックデータは ER 図のフィールド定義（`anomaly_score` / `predicted_failure_days` /
`failure_component` / `review_status` / `confidence` / `sync_lag_ms` など）に従って生成しています。
`asset_id` にはテナント分離方針に従い `tenant-acme/` プレフィックスを付与しています。

## 技術スタック

仕様書「技術スタック（候補）」のうち、ダッシュボード／フロントエンドに該当する構成を採用：

- **React 18 + TypeScript**（仕様: 「独自 React 実装」）
- **Vite**（開発サーバー / ビルド）
- チャートは依存ライブラリなしの軽量 **SVG** 自前実装（`src/components/charts/`）
- リアルタイム更新は本番では **WebSocket / SSE** を想定（本サンプルは `setInterval` で代替）

## セットアップ

```bash
cd nexus-dashboard
npm install
npm run dev      # 開発サーバー: http://localhost:5173
npm run build    # 型チェック + 本番ビルド（dist/）
npm run preview  # ビルド成果物のプレビュー
```

## ディレクトリ構成

```
src/
  types.ts                  # ER図 8テーブルに対応する型定義
  App.tsx                   # レイアウト + リアルタイムシミュレーションの統合
  index.css                 # 産業監視向けダークテーマ
  mock/
    generators.ts           # モックデータ生成・擬似ストリーム
  components/
    KpiPanel.tsx            # 4-1 KPI・概況
    EquipmentPanel.tsx      # 4-2 設備モニタリング
    FloorMapPanel.tsx       # 4-3 フロアマップ
    DataQualityPanel.tsx    # 4-4 データ収集・品質
    EventLogPanel.tsx       # 4-5 イベントログ・アラート
    SimToRealPanel.tsx      # 4-6 sim-to-real ギャップ
    charts/                 # Sparkline / LineChart / BarChart（SVG）
```

## 本番化に向けた差し替えポイント

- `src/mock/generators.ts` → FastAPI の REST / WebSocket クライアントに置換
- 認証は Keycloak（OIDC）+ RBAC で管理者 / オペレーター / 閲覧の 3 ロール制御（NF-12）
- アラート通知は実際のメール / Slack Webhook 連携（DB-41）
- フロアマップは点群 `.pcd` インポート＋ Isaac Sim / MuJoCo 連携（DT-02, DT-03）
