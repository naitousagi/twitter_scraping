/**
 * モックデータ生成・リアルタイムシミュレーション。
 *
 * 本番では FastAPI バックエンドが TimescaleDB / InfluxDB から取得した
 * テレメトリを WebSocket / Server-Sent Events で配信する想定（要件 NF-01, 5-2）。
 * 本サンプルではエッジハブを模した擬似データを生成し、setInterval で
 * リアルタイム更新を再現する。
 */
import type {
  AlertEvent,
  AssetStatus,
  FloorEntity,
  JointReading,
  Kpi,
  ReviewItem,
  SignalQuality,
  SimToRealMetric,
  TwinSyncStatus,
} from "../types";

const TENANT = "tenant-acme"; // テナント分離: asset_id にプレフィックスを付与（ER図の設計方針）

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function jitter(base: number, amp: number): number {
  return base + (Math.random() - 0.5) * 2 * amp;
}

function nowIso(offsetSec = 0): string {
  return new Date(Date.now() + offsetSec * 1000).toISOString();
}

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${(++seq).toString().padStart(5, "0")}`;

// ---------------------------------------------------------------------------
// 設備（ロボット / AGV）
// ---------------------------------------------------------------------------
const JOINT_LABELS = ["J1 基部", "J2 肩", "J3 肘", "J4 手首", "J5 旋回", "J6 把持"];

function makeJoints(seedHot = false): JointReading[] {
  return JOINT_LABELS.map((label, i) => ({
    joint_id: `joint-${i + 1}`,
    label,
    // 1 関節だけ高温・高振動の異常傾向を持たせて閾値超過の色分けを見せる
    temperature_c: jitter(seedHot && i === 2 ? 78 : 52, 3),
    vibration_rms: jitter(seedHot && i === 2 ? 4.6 : 1.8, 0.4),
    current_a: jitter(seedHot && i === 2 ? 9.2 : 5.5, 0.6),
  }));
}

export function makeAssets(): AssetStatus[] {
  return [
    {
      asset_id: `${TENANT}/robot-arm-01`,
      name: "溶接ロボット 01 (安川 YRC1000)",
      kind: "robot",
      online: true,
      utilization: 0.92,
      anomaly_score: 0.71,
      predicted_failure_days: 9,
      failure_component: "J3 減速機",
      recommended_part: "RV減速機 RV-40E",
      joints: makeJoints(true),
    },
    {
      asset_id: `${TENANT}/robot-arm-02`,
      name: "組立ロボット 02 (ファナック R-30iB)",
      kind: "robot",
      online: true,
      utilization: 0.88,
      anomaly_score: 0.18,
      predicted_failure_days: 142,
      failure_component: null,
      recommended_part: null,
      joints: makeJoints(false),
    },
    {
      asset_id: `${TENANT}/agv-07`,
      name: "AGV 07 (MiR250)",
      kind: "agv",
      online: true,
      utilization: 0.79,
      anomaly_score: 0.34,
      predicted_failure_days: 58,
      failure_component: "駆動輪ベアリング",
      recommended_part: "ベアリング 6204-2RS",
      joints: [],
    },
  ];
}

/** 関節値をリアルタイムに微小変動させる（異常関節はゆるやかに悪化） */
export function tickAsset(asset: AssetStatus): AssetStatus {
  const joints = asset.joints.map((j) => {
    const hot = j.joint_id === "joint-3" && asset.asset_id.endsWith("robot-arm-01");
    return {
      ...j,
      temperature_c: clamp(jitter(j.temperature_c, 0.6) + (hot ? 0.05 : 0), 35, 95),
      vibration_rms: clamp(jitter(j.vibration_rms, 0.12) + (hot ? 0.01 : 0), 0.5, 8),
      current_a: clamp(jitter(j.current_a, 0.2), 3, 14),
    };
  });
  return {
    ...asset,
    joints,
    anomaly_score: clamp(jitter(asset.anomaly_score, 0.02), 0, 1),
    utilization: clamp(jitter(asset.utilization, 0.01), 0, 1),
  };
}

// 閾値（設備モニタリングパネルの色分け基準, DB-10）
export const THRESHOLDS = {
  temperature_c: { warn: 65, crit: 75 },
  vibration_rms: { warn: 3.0, crit: 4.0 },
  current_a: { warn: 8.0, crit: 10.0 },
};

// ---------------------------------------------------------------------------
// KPI（4-1）
// ---------------------------------------------------------------------------
function seedTrend(base: number, amp: number, n = 24): number[] {
  let v = base;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    v = v + (Math.random() - 0.5) * amp;
    out.push(v);
  }
  return out;
}

export function makeKpis(): Kpi[] {
  return [
    {
      id: "utilization",
      label: "ロボット稼働率",
      value: 89.4,
      unit: "%",
      target: 85,
      higherIsBetter: true,
      trend: seedTrend(88, 3),
    },
    {
      id: "cycle_time",
      label: "平均サイクルタイム",
      value: 12.8,
      unit: "s",
      target: 13.5,
      higherIsBetter: false,
      trend: seedTrend(13, 0.6),
    },
    {
      id: "pick_success",
      label: "ピッキング成功率",
      value: 95.6,
      unit: "%",
      target: 95,
      higherIsBetter: true,
      trend: seedTrend(95, 1.2),
    },
    {
      id: "failure_days",
      label: "最短 故障予測日数",
      value: 9,
      unit: "日",
      target: 14,
      higherIsBetter: true,
      trend: seedTrend(12, 1.5),
    },
  ];
}

export function tickKpis(kpis: Kpi[]): Kpi[] {
  return kpis.map((k) => {
    const next = clamp(
      jitter(k.value, k.id === "failure_days" ? 0.3 : k.id === "cycle_time" ? 0.15 : 0.4),
      0,
      k.unit === "%" ? 100 : 9999,
    );
    return { ...k, value: Number(next.toFixed(1)), trend: [...k.trend.slice(1), next] };
  });
}

// ---------------------------------------------------------------------------
// データ収集・品質（4-4）
// ---------------------------------------------------------------------------
export function makeSignalQuality(): SignalQuality[] {
  return [
    { category: "センサー・観測", connection: "connected", loss_rate: 0.004, latency_ms: 18, collected_today: 482133 },
    { category: "行動・軌跡", connection: "connected", loss_rate: 0.011, latency_ms: 32, collected_today: 21044 },
    { category: "環境・空間", connection: "connected", loss_rate: 0.0, latency_ms: 120, collected_today: 96 },
    { category: "アノテーション", connection: "connected", loss_rate: 0.0, latency_ms: 8, collected_today: 3877 },
    { category: "人間・言語", connection: "degraded", loss_rate: 0.067, latency_ms: 210, collected_today: 412 },
    { category: "報酬・評価", connection: "connected", loss_rate: 0.002, latency_ms: 24, collected_today: 21044 },
    { category: "設備・テレメトリ", connection: "connected", loss_rate: 0.001, latency_ms: 11, collected_today: 1284902 },
    { category: "デジタルツイン", connection: "degraded", loss_rate: 0.021, latency_ms: 96, collected_today: 17280 },
  ];
}

export interface IngestionSummary {
  collected_today: number;
  annotated: number;
  review_pending: number;
  approved: number;
}

export function makeIngestionSummary(): IngestionSummary {
  return { collected_today: 1813620, annotated: 3877, review_pending: 142, approved: 3611 };
}

const DEFECTS = ["スパッタ過多", "溶け込み不足", "位置ズレ", "バリ", "キズ", null];
export function makeReviewQueue(): ReviewItem[] {
  return Array.from({ length: 8 }).map((_, i) => {
    const conf = Number((0.4 + Math.random() * 0.45).toFixed(2));
    return {
      annotation_id: nextId("anno"),
      target_record_id: nextId("rec"),
      label_type: i % 2 === 0 ? "defect_classification" : "grasp_result",
      defect_type: DEFECTS[i % DEFECTS.length],
      confidence: conf,
      review_status: "pending",
      annotator: "model:visual-inspect-v3",
      created_at: nowIso(-i * 137),
    };
  });
}

// ---------------------------------------------------------------------------
// イベント / アラート（4-5）
// ---------------------------------------------------------------------------
export function makeAlerts(): AlertEvent[] {
  return [
    {
      id: nextId("alert"),
      timestamp: nowIso(-45),
      severity: "critical",
      source: `${TENANT}/robot-arm-01`,
      title: "J3 減速機 異常スコア上昇",
      message: "anomaly_score=0.71 が閾値 0.65 を超過。故障予測日数 9 日。",
      status: "open",
      comment: "",
      notified: ["mail", "slack"],
    },
    {
      id: nextId("alert"),
      timestamp: nowIso(-320),
      severity: "warning",
      source: `${TENANT}/twin-arm-01`,
      title: "デジタルツイン同期遅延",
      message: "sync_lag_ms=128 が閾値 100ms を超過（DT-12）。",
      status: "ack",
      comment: "GPUサーバー負荷を確認中。",
      notified: ["slack"],
    },
    {
      id: nextId("alert"),
      timestamp: nowIso(-1180),
      severity: "warning",
      source: "ingest/human-language",
      title: "信号品質劣化（人間・言語）",
      message: "欠損率 6.7% / 遅延 210ms。マイク入力デバイスの接続を確認してください。",
      status: "open",
      comment: "",
      notified: ["mail"],
    },
    {
      id: nextId("alert"),
      timestamp: nowIso(-3600),
      severity: "info",
      source: "model-registry",
      title: "共用モデル更新",
      message: "visual-inspect モデルを v3 にロールアウト（A/B テスト精度 +2.1pt）。",
      status: "resolved",
      comment: "差分学習データ 1,000 件で fine-tuning 済み。",
      notified: ["slack"],
    },
  ];
}

const SEVERITIES = ["critical", "warning", "info"] as const;
const SOURCES = [`${TENANT}/robot-arm-02`, `${TENANT}/agv-07`, "ingest/sensor", `${TENANT}/twin-arm-01`];
/** ランダムに新規アラートを発報（リアルタイムシミュレーション用） */
export function maybeNewAlert(): AlertEvent | null {
  if (Math.random() > 0.35) return null;
  const severity = SEVERITIES[Math.floor(Math.random() * SEVERITIES.length)];
  const source = SOURCES[Math.floor(Math.random() * SOURCES.length)];
  return {
    id: nextId("alert"),
    timestamp: nowIso(),
    severity,
    source,
    title:
      severity === "critical"
        ? "閾値超過アラート"
        : severity === "warning"
          ? "トレンド異常検知"
          : "ステータス更新",
    message:
      severity === "critical"
        ? "振動 RMS が crit 閾値を超過しました。"
        : severity === "warning"
          ? "異常スコアが上昇傾向です。"
          : "サイクル完了イベントを記録しました。",
    status: "open",
    comment: "",
    notified: severity === "info" ? [] : severity === "critical" ? ["mail", "slack"] : ["slack"],
  };
}

// ---------------------------------------------------------------------------
// sim-to-real ギャップ（4-6）
// ---------------------------------------------------------------------------
export function makeSimToReal(): SimToRealMetric[] {
  return [
    { id: "grasp", label: "把持成功率", value: 0.93, threshold: 0.95, unit: "", higherIsBetter: true },
    { id: "traj", label: "軌跡誤差", value: 4.8, threshold: 3.0, unit: "mm", higherIsBetter: false },
    { id: "force", label: "force 誤差", value: 0.42, threshold: 0.5, unit: "N", higherIsBetter: false },
    { id: "friction", label: "摩擦係数精度", value: 0.88, threshold: 0.9, unit: "", higherIsBetter: true },
  ];
}

// ---------------------------------------------------------------------------
// フロアマップ（4-3）
// ---------------------------------------------------------------------------
export const FLOOR_SIZE = { w: 40, h: 24 }; // メートル

export function makeFloorEntities(): FloorEntity[] {
  const statics: FloorEntity[] = [
    // 壁
    { id: "wall-n", kind: "wall", x: 0, y: 0, w: 40, h: 0.4 },
    { id: "wall-s", kind: "wall", x: 0, y: 23.6, w: 40, h: 0.4 },
    { id: "wall-w", kind: "wall", x: 0, y: 0, w: 0.4, h: 24 },
    { id: "wall-e", kind: "wall", x: 39.6, y: 0, w: 0.4, h: 24 },
    // 棚（静的障害物）
    { id: "shelf-a", kind: "shelf", x: 6, y: 4, w: 8, h: 2, label: "棚A" },
    { id: "shelf-b", kind: "shelf", x: 6, y: 10, w: 8, h: 2, label: "棚B" },
    { id: "shelf-c", kind: "shelf", x: 6, y: 16, w: 8, h: 2, label: "棚C" },
    { id: "shelf-d", kind: "shelf", x: 24, y: 4, w: 8, h: 2, label: "棚D" },
    { id: "shelf-e", kind: "shelf", x: 24, y: 16, w: 8, h: 2, label: "棚E" },
  ];
  const movers: FloorEntity[] = [
    { id: "robot-arm-01", kind: "robot", x: 20, y: 8, w: 1.2, h: 1.2, vx: 0, vy: 0, label: "R01" },
    { id: "robot-arm-02", kind: "robot", x: 30, y: 11, w: 1.2, h: 1.2, vx: 0, vy: 0, label: "R02" },
    { id: "agv-07", kind: "agv", x: 18, y: 20, w: 1, h: 1.4, vx: 0.18, vy: -0.05, label: "AGV07" },
    { id: "agv-08", kind: "agv", x: 34, y: 6, w: 1, h: 1.4, vx: -0.12, vy: 0.12, label: "AGV08" },
    { id: "worker-1", kind: "human", x: 16, y: 12, w: 0.6, h: 0.6, vx: 0.05, vy: 0.08, label: "作業者" },
  ];
  return [...statics, ...movers];
}

/** 移動体をマップ内で動かす（壁で反射） */
export function tickFloor(entities: FloorEntity[]): FloorEntity[] {
  return entities.map((e) => {
    if (e.vx === undefined || e.vy === undefined) return e;
    let { x, y, vx, vy } = e;
    x += vx;
    y += vy;
    if (x < 1 || x > FLOOR_SIZE.w - 1 - e.w) vx = -vx;
    if (y < 1 || y > FLOOR_SIZE.h - 1 - e.h) vy = -vy;
    return { ...e, x: clamp(x, 1, FLOOR_SIZE.w - 1 - e.w), y: clamp(y, 1, FLOOR_SIZE.h - 1 - e.h), vx, vy };
  });
}

// ---------------------------------------------------------------------------
// デジタルツイン同期状態
// ---------------------------------------------------------------------------
export function makeTwinStatus(): TwinSyncStatus {
  return {
    twin_id: `${TENANT}/twin-arm-01`,
    sim_engine: "MuJoCo",
    sync_lag_ms: 128,
    last_calibration: "2026-06-01",
  };
}
