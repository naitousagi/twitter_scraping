/**
 * 4-1 KPI・概況パネル
 *   DB-01: ロボット稼働率・平均サイクルタイム・ピッキング成功率・故障予測日数を KPI カードで表示
 *   DB-02: 目標値に対する達成/未達を色分け表示
 */
import type { Kpi } from "../types";
import { Sparkline } from "./charts/Sparkline";

function isAchieved(k: Kpi): boolean {
  return k.higherIsBetter ? k.value >= k.target : k.value <= k.target;
}

export function KpiPanel({ kpis }: { kpis: Kpi[] }) {
  return (
    <section className="panel">
      <header className="panel-header">
        <h2>KPI・概況</h2>
        <span className="panel-sub">目標達成状況をリアルタイム監視</span>
      </header>
      <div className="kpi-grid">
        {kpis.map((k) => {
          const ok = isAchieved(k);
          const color = ok ? "#22c55e" : "#f43f5e";
          return (
            <div className={`kpi-card ${ok ? "kpi-ok" : "kpi-ng"}`} key={k.id}>
              <div className="kpi-label">{k.label}</div>
              <div className="kpi-value">
                {k.value}
                <span className="kpi-unit">{k.unit}</span>
              </div>
              <div className="kpi-foot">
                <span className="kpi-target">
                  目標 {k.higherIsBetter ? "≥" : "≤"} {k.target}
                  {k.unit}
                </span>
                <span className="kpi-badge" style={{ color, borderColor: color }}>
                  {ok ? "達成" : "未達"}
                </span>
              </div>
              <Sparkline data={k.trend} color={color} width={160} height={28} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
