/**
 * Nexus データハブの 8 種別データテーブルに対応する型定義。
 * 「データ関連性・ER図」のスキーマ定義に準拠する。
 *
 *   SENSOR_RECORD  センサー・観測
 *   ACTION_EPISODE 行動・軌跡
 *   ANNOTATION     アノテーション
 *   SPACE_MAP      環境・空間
 *   INSTRUCTION    人間・言語指示
 *   EVALUATION     報酬・評価
 *   TELEMETRY      設備・テレメトリ
 *   DIGITAL_TWIN   デジタルツイン
 *
 * 本サンプルはダッシュボード表示に必要なテーブルを中心に型を定義している。
 * 全テーブルの timestamp は NTP 同期された UTC（ISO-8601 文字列）で扱う。
 */

/** 設備・テレメトリ（TELEMETRY） */
export interface Telemetry {
  telemetry_id: string;
  asset_id: string;
  timestamp: string;
  /** 異常スコア 0〜1（1 に近いほど異常） */
  anomaly_score: number;
  cycle_count: number;
  /** 故障が予測される部品（例: "減速機", "サーボモーター"） */
  failure_component: string | null;
  /** 故障予測日数（残存使用日数） */
  predicted_failure_days: number;
}

/** ロボット関節のリアルタイム計測値（設備モニタリングパネル用） */
export interface JointReading {
  joint_id: string;
  label: string;
  /** ℃ */
  temperature_c: number;
  /** 振動 RMS [mm/s] */
  vibration_rms: number;
  /** 電流値 [A] */
  current_a: number;
}

/** 設備（ロボット/AGV）1 台分の集約状態 */
export interface AssetStatus {
  asset_id: string;
  name: string;
  kind: "robot" | "agv";
  online: boolean;
  /** OEE 等に使う稼働率 0〜1 */
  utilization: number;
  anomaly_score: number;
  predicted_failure_days: number;
  failure_component: string | null;
  /** 推奨交換部品 */
  recommended_part: string | null;
  joints: JointReading[];
}

/** KPI カード（4-1 KPI・概況パネル） */
export interface Kpi {
  id: string;
  label: string;
  value: number;
  unit: string;
  /** 目標値（DB-02: 達成/未達の色分けに使用） */
  target: number;
  /** 値が大きいほど良いか（稼働率/成功率）小さいほど良いか（サイクルタイム） */
  higherIsBetter: boolean;
  /** 直近トレンド（スパークライン用） */
  trend: number[];
}

/** データ収集・品質（4-4） — 種別ごとの信号品質 */
export interface SignalQuality {
  category: string;
  /** 接続状態 */
  connection: "connected" | "degraded" | "disconnected";
  /** 欠損率 0〜1 */
  loss_rate: number;
  /** 平均遅延 [ms] */
  latency_ms: number;
  /** 本日の収集件数 */
  collected_today: number;
}

/** アノテーション・レビューキュー（4-4 / ANNOTATION） */
export interface ReviewItem {
  annotation_id: string;
  target_record_id: string;
  label_type: string;
  defect_type: string | null;
  confidence: number;
  review_status: "pending" | "approved" | "rejected";
  annotator: string;
  created_at: string;
}

/** イベント/アラート（4-5 イベントログ・アラートパネル） */
export type AlertSeverity = "critical" | "warning" | "info";
export type AlertStatus = "open" | "ack" | "resolved";

export interface AlertEvent {
  id: string;
  timestamp: string;
  severity: AlertSeverity;
  /** 発生源（asset_id 等） */
  source: string;
  title: string;
  message: string;
  status: AlertStatus;
  /** 対処コメント（DB-42） */
  comment: string;
  /** 通知済みチャネル（DB-41） */
  notified: ("mail" | "slack")[];
}

/** sim-to-real ギャップ（4-6） */
export interface SimToRealMetric {
  id: string;
  label: string;
  /** 実測精度（0〜1, 1 が理想） もしくは誤差指標 */
  value: number;
  /** 基準値（これを下回る/上回ると要改善） */
  threshold: number;
  unit: string;
  /** 大きいほど良いか */
  higherIsBetter: boolean;
}

/** フロアマップ上のエンティティ（4-3） */
export type FloorEntityKind = "robot" | "agv" | "human" | "shelf" | "wall";

export interface FloorEntity {
  id: string;
  kind: FloorEntityKind;
  /** マップ座標（メートル） */
  x: number;
  y: number;
  /** 移動体の幅・奥行き（描画用, m） */
  w: number;
  h: number;
  /** 移動方向ベクトル（動的障害物のみ） */
  vx?: number;
  vy?: number;
  label?: string;
}

/** デジタルツイン同期状態（DIGITAL_TWIN） */
export interface TwinSyncStatus {
  twin_id: string;
  sim_engine: string;
  /** 同期遅延 [ms]（DT-12: 100ms 超過でアラート） */
  sync_lag_ms: number;
  last_calibration: string;
}
