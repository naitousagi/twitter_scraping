/** 横棒グラフ（SVG）。信号品質（DB-30）・sim-to-real ギャップ（DB-50）に使用。 */
export interface Bar {
  label: string;
  value: number;
  /** 0〜1 に正規化された割合（バー長） */
  ratio: number;
  color: string;
  /** 値の表示文字列 */
  display: string;
}

interface Props {
  bars: Bar[];
}

export function BarChart({ bars }: Props) {
  return (
    <div className="barchart">
      {bars.map((b) => (
        <div className="barchart-row" key={b.label}>
          <div className="barchart-label">{b.label}</div>
          <div className="barchart-track">
            <div
              className="barchart-fill"
              style={{ width: `${Math.min(100, b.ratio * 100)}%`, background: b.color }}
            />
          </div>
          <div className="barchart-value">{b.display}</div>
        </div>
      ))}
    </div>
  );
}
