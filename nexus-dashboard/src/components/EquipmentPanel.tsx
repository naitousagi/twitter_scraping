/**
 * 4-2 設備モニタリングパネル
 *   DB-10: 各関節の温度・振動RMS・電流値をリアルタイム表示、閾値超過を色で警告
 *   DB-11: 振動値の直近トレンド（スパークライン）で異常上昇を視覚化
 *   DB-12: 異常スコア（0〜1）の推移をグラフで表示
 *   DB-13: 故障予測日数と交換推奨部品をカード表示
 */
import type { AssetStatus } from "../types";
import { THRESHOLDS } from "../mock/generators";
import { LineChart } from "./charts/LineChart";
import { Sparkline } from "./charts/Sparkline";

function level(value: number, warn: number, crit: number): "ok" | "warn" | "crit" {
  if (value >= crit) return "crit";
  if (value >= warn) return "warn";
  return "ok";
}
const LEVEL_COLOR = { ok: "#22c55e", warn: "#f59e0b", crit: "#f43f5e" } as const;

interface Props {
  asset: AssetStatus;
  vibrationHistory: Record<string, number[]>;
  anomalyHistory: number[];
}

export function EquipmentPanel({ asset, vibrationHistory, anomalyHistory }: Props) {
  return (
    <section className="panel">
      <header className="panel-header">
        <h2>設備モニタリング</h2>
        <span className="panel-sub">{asset.name}</span>
      </header>

      <div className="equip-layout">
        {/* 関節テーブル（DB-10 / DB-11） */}
        <div className="equip-joints">
          <table className="joint-table">
            <thead>
              <tr>
                <th>関節</th>
                <th>温度 ℃</th>
                <th>振動 RMS</th>
                <th>電流 A</th>
                <th>振動トレンド (30分)</th>
              </tr>
            </thead>
            <tbody>
              {asset.joints.map((j) => {
                const tl = level(j.temperature_c, THRESHOLDS.temperature_c.warn, THRESHOLDS.temperature_c.crit);
                const vl = level(j.vibration_rms, THRESHOLDS.vibration_rms.warn, THRESHOLDS.vibration_rms.crit);
                const cl = level(j.current_a, THRESHOLDS.current_a.warn, THRESHOLDS.current_a.crit);
                const hist = vibrationHistory[j.joint_id] ?? [];
                return (
                  <tr key={j.joint_id}>
                    <td>{j.label}</td>
                    <td><span className="cell-chip" style={{ color: LEVEL_COLOR[tl] }}>{j.temperature_c.toFixed(1)}</span></td>
                    <td><span className="cell-chip" style={{ color: LEVEL_COLOR[vl] }}>{j.vibration_rms.toFixed(2)}</span></td>
                    <td><span className="cell-chip" style={{ color: LEVEL_COLOR[cl] }}>{j.current_a.toFixed(1)}</span></td>
                    <td><Sparkline data={hist} color={LEVEL_COLOR[vl]} width={120} height={26} fill={false} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="threshold-legend">
            <span><i style={{ background: LEVEL_COLOR.ok }} />正常</span>
            <span><i style={{ background: LEVEL_COLOR.warn }} />警告</span>
            <span><i style={{ background: LEVEL_COLOR.crit }} />危険（閾値超過）</span>
          </div>
        </div>

        {/* 異常スコア推移（DB-12）＋ 故障予測カード（DB-13） */}
        <div className="equip-side">
          <div className="subcard">
            <div className="subcard-title">異常スコア推移（0〜1）</div>
            <LineChart
              series={[{ label: "anomaly", data: anomalyHistory, color: "#38bdf8" }]}
              height={120}
              yMin={0}
              yMax={1}
              thresholds={[{ value: 0.65, color: "#f43f5e", label: "閾値" }]}
            />
            <div className="anomaly-now" style={{ color: asset.anomaly_score >= 0.65 ? "#f43f5e" : "#38bdf8" }}>
              現在値 {asset.anomaly_score.toFixed(2)}
            </div>
          </div>

          <div className={`subcard predict ${asset.predicted_failure_days <= 14 ? "predict-alert" : ""}`}>
            <div className="subcard-title">故障予測 / 保全</div>
            {asset.failure_component ? (
              <>
                <div className="predict-days">
                  <span className="big">{asset.predicted_failure_days}</span> 日後に故障予測
                </div>
                <div className="predict-row">対象部品：{asset.failure_component}</div>
                <div className="predict-row">推奨交換部品：{asset.recommended_part}</div>
                <button className="btn-primary" onClick={() => alert("CMMS の保全スケジュールを呼び出します（サンプル）")}>
                  保全スケジュールを開く
                </button>
              </>
            ) : (
              <div className="predict-row">異常予兆なし（{asset.predicted_failure_days} 日以上）</div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
