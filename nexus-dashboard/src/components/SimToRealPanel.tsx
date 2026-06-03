/**
 * 4-6 sim-to-real ギャップパネル
 *   DB-50: 把持成功率・軌跡誤差・force誤差・摩擦係数精度のギャップを棒グラフで表示
 *   DB-51: ギャップが基準値を超えた項目に改善提案をワンクリックで呼び出し
 */
import type { SimToRealMetric, TwinSyncStatus } from "../types";

interface Props {
  metrics: SimToRealMetric[];
  twin: TwinSyncStatus;
}

function isGap(m: SimToRealMetric): boolean {
  return m.higherIsBetter ? m.value < m.threshold : m.value > m.threshold;
}

const SUGGESTIONS: Record<string, string> = {
  grasp: "把持モデルの差分学習（失敗エピソードを Label Studio から追加投入）を推奨します。",
  traj: "関節摩擦係数の逆同定（DT-13）を再実行し、ツインのダイナミクスを再キャリブレーションしてください。",
  force: "force センサーのバイアス補正とツインの接触剛性パラメータの見直しを推奨します。",
  friction: "テレメトリからの摩擦係数逆同定の頻度を週次→日次に引き上げてください。",
};

export function SimToRealPanel({ metrics, twin }: Props) {
  const lagAlert = twin.sync_lag_ms > 100; // DT-12

  return (
    <section className="panel">
      <header className="panel-header">
        <h2>sim-to-real ギャップ</h2>
        <span className="panel-sub">
          {twin.sim_engine} ・ 同期遅延{" "}
          <b style={{ color: lagAlert ? "#f43f5e" : "#22c55e" }}>{twin.sync_lag_ms}ms</b>
          {lagAlert && "（閾値 100ms 超過）"}
        </span>
      </header>

      <div className="s2r-grid">
        {metrics.map((m) => {
          const gap = isGap(m);
          const color = gap ? "#f43f5e" : "#22c55e";
          // バー長は閾値を 100% としたときの相対値
          const ratio = Math.min(1, m.value / (m.threshold * 1.5 || 1));
          return (
            <div className={`s2r-item ${gap ? "s2r-gap" : ""}`} key={m.id}>
              <div className="s2r-head">
                <span>{m.label}</span>
                <span style={{ color }}>
                  {m.value}
                  {m.unit} <small>/ 基準 {m.threshold}{m.unit}</small>
                </span>
              </div>
              <div className="s2r-track">
                <div className="s2r-fill" style={{ width: `${ratio * 100}%`, background: color }} />
                <div className="s2r-threshold" style={{ left: `${Math.min(100, (m.threshold / (m.threshold * 1.5 || 1)) * 100)}%` }} />
              </div>
              {gap && (
                <button
                  className="btn-suggest"
                  onClick={() => alert(`改善提案（${m.label}）\n\n${SUGGESTIONS[m.id] ?? "改善案を生成します。"}`)}
                >
                  ⚡ 改善提案を表示
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
