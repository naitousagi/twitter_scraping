/**
 * 4-4 データ収集・品質パネル
 *   DB-30: センサー信号品質（欠損率・遅延・接続状態）を種別ごとに棒グラフで表示
 *   DB-31: 本日の収集件数・アノテーション済み・レビュー待ち・approved データ数を表示
 *   DB-32: レビュー待ちアノテーション一覧をクリックでレビュー画面に遷移
 */
import type { ReviewItem, SignalQuality } from "../types";
import type { IngestionSummary } from "../mock/generators";
import { BarChart, type Bar } from "./charts/BarChart";

const CONN_COLOR = { connected: "#22c55e", degraded: "#f59e0b", disconnected: "#f43f5e" } as const;
const CONN_LABEL = { connected: "接続", degraded: "劣化", disconnected: "切断" } as const;

interface Props {
  signals: SignalQuality[];
  summary: IngestionSummary;
  reviewQueue: ReviewItem[];
}

function fmt(n: number): string {
  return n.toLocaleString("ja-JP");
}

export function DataQualityPanel({ signals, summary, reviewQueue }: Props) {
  // 欠損率を棒グラフ化（DB-30）。値が大きいほど赤に寄せる。
  const bars: Bar[] = signals.map((s) => {
    const color = s.loss_rate > 0.05 ? "#f43f5e" : s.loss_rate > 0.01 ? "#f59e0b" : "#22c55e";
    return {
      label: s.category,
      value: s.loss_rate,
      ratio: Math.min(1, s.loss_rate / 0.08),
      color,
      display: `欠損 ${(s.loss_rate * 100).toFixed(1)}% / ${s.latency_ms}ms`,
    };
  });

  return (
    <section className="panel">
      <header className="panel-header">
        <h2>データ収集・品質</h2>
        <span className="panel-sub">8 種別の収集状況とレビューキュー</span>
      </header>

      {/* 本日のサマリー（DB-31） */}
      <div className="ingest-summary">
        <div className="ingest-stat"><span className="big">{fmt(summary.collected_today)}</span>本日の収集件数</div>
        <div className="ingest-stat"><span className="big">{fmt(summary.annotated)}</span>アノテーション済み</div>
        <div className="ingest-stat alert"><span className="big">{fmt(summary.review_pending)}</span>レビュー待ち</div>
        <div className="ingest-stat ok"><span className="big">{fmt(summary.approved)}</span>approved</div>
      </div>

      <div className="dq-layout">
        {/* 信号品質バー（DB-30） */}
        <div className="dq-signals">
          <div className="subcard-title">種別別 信号品質（欠損率 / 遅延）</div>
          <BarChart bars={bars} />
          <div className="conn-list">
            {signals.map((s) => (
              <span key={s.category} className="conn-chip" style={{ borderColor: CONN_COLOR[s.connection] }}>
                <i style={{ background: CONN_COLOR[s.connection] }} />
                {s.category}：{CONN_LABEL[s.connection]}
              </span>
            ))}
          </div>
        </div>

        {/* レビューキュー（DB-32） */}
        <div className="dq-review">
          <div className="subcard-title">レビュー待ちアノテーション（confidence 昇順）</div>
          <ul className="review-list">
            {[...reviewQueue]
              .sort((a, b) => a.confidence - b.confidence)
              .map((r) => (
                <li
                  key={r.annotation_id}
                  className="review-item"
                  onClick={() => alert(`レビュー画面へ遷移（サンプル）\n${r.annotation_id} / ${r.target_record_id}`)}
                >
                  <div className="review-main">
                    <span className="review-type">{r.label_type}</span>
                    {r.defect_type && <span className="review-defect">{r.defect_type}</span>}
                  </div>
                  <div className="review-meta">
                    <span className={`conf ${r.confidence < 0.6 ? "low" : ""}`}>conf {r.confidence.toFixed(2)}</span>
                    <span className="review-id">{r.target_record_id}</span>
                  </div>
                </li>
              ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
