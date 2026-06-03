/**
 * 4-3 フロアマップパネル
 *   DB-20: フロアマップ上にロボット・AGV の現在位置をリアルタイム表示
 *   DB-21: 静的障害物（棚・壁）と動的障害物（AGV・人間）を色分け表示
 *   DB-22: レイアウト変更（棚の移動）をドラッグ操作で入力（簡易実装）
 */
import { useRef, useState } from "react";
import type { FloorEntity } from "../types";
import { FLOOR_SIZE } from "../mock/generators";

const COLORS: Record<FloorEntity["kind"], string> = {
  robot: "#38bdf8",
  agv: "#a78bfa",
  human: "#fbbf24",
  shelf: "#334155",
  wall: "#475569",
};

const SCALE = 18; // px / m

interface Props {
  entities: FloorEntity[];
  /** 棚をドラッグで移動した際のコールバック（DB-22） */
  onMoveShelf: (id: string, x: number, y: number) => void;
}

export function FloorMapPanel({ entities, onMoveShelf }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  function clientToMap(e: React.MouseEvent): { x: number; y: number } {
    const svg = svgRef.current!;
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * FLOOR_SIZE.w;
    const y = ((e.clientY - rect.top) / rect.height) * FLOOR_SIZE.h;
    return { x, y };
  }

  function onMouseMove(e: React.MouseEvent) {
    if (!dragId) return;
    const { x, y } = clientToMap(e);
    onMoveShelf(dragId, x, y);
  }

  return (
    <section className="panel">
      <header className="panel-header">
        <h2>フロアマップ</h2>
        <span className="panel-sub">棚をドラッグで移動 → レイアウト事前検証（DB-22）</span>
      </header>
      <div className="floor-wrap">
        <svg
          ref={svgRef}
          className="floor-svg"
          viewBox={`0 0 ${FLOOR_SIZE.w * SCALE} ${FLOOR_SIZE.h * SCALE}`}
          onMouseMove={onMouseMove}
          onMouseUp={() => setDragId(null)}
          onMouseLeave={() => setDragId(null)}
        >
          {/* 床グリッド */}
          {Array.from({ length: FLOOR_SIZE.w / 2 + 1 }).map((_, i) => (
            <line key={`gx${i}`} x1={i * 2 * SCALE} y1={0} x2={i * 2 * SCALE} y2={FLOOR_SIZE.h * SCALE} stroke="#0f172a" />
          ))}
          {Array.from({ length: FLOOR_SIZE.h / 2 + 1 }).map((_, i) => (
            <line key={`gy${i}`} x1={0} y1={i * 2 * SCALE} x2={FLOOR_SIZE.w * SCALE} y2={i * 2 * SCALE} stroke="#0f172a" />
          ))}

          {/* 静的障害物（棚・壁） */}
          {entities
            .filter((e) => e.kind === "shelf" || e.kind === "wall")
            .map((e) => (
              <g key={e.id}>
                <rect
                  x={e.x * SCALE}
                  y={e.y * SCALE}
                  width={e.w * SCALE}
                  height={e.h * SCALE}
                  fill={COLORS[e.kind]}
                  stroke={e.kind === "shelf" ? "#64748b" : "none"}
                  rx={e.kind === "shelf" ? 3 : 0}
                  style={{ cursor: e.kind === "shelf" ? "grab" : "default" }}
                  onMouseDown={() => e.kind === "shelf" && setDragId(e.id)}
                />
                {e.label && (
                  <text x={(e.x + e.w / 2) * SCALE} y={(e.y + e.h / 2) * SCALE + 4} fontSize={11} fill="#cbd5e1" textAnchor="middle">
                    {e.label}
                  </text>
                )}
              </g>
            ))}

          {/* 動的障害物（ロボット・AGV・人間） */}
          {entities
            .filter((e) => e.kind === "robot" || e.kind === "agv" || e.kind === "human")
            .map((e) => (
              <g key={e.id} style={{ transition: "transform 0.4s linear" }} transform={`translate(${e.x * SCALE}, ${e.y * SCALE})`}>
                {e.kind === "human" ? (
                  <circle cx={(e.w / 2) * SCALE} cy={(e.h / 2) * SCALE} r={(e.w / 2) * SCALE} fill={COLORS[e.kind]} />
                ) : (
                  <rect width={e.w * SCALE} height={e.h * SCALE} rx={4} fill={COLORS[e.kind]} opacity={0.9} />
                )}
                <text x={(e.w / 2) * SCALE} y={-4} fontSize={10} fill={COLORS[e.kind]} textAnchor="middle">
                  {e.label}
                </text>
              </g>
            ))}
        </svg>
        <div className="floor-legend">
          <span><i style={{ background: COLORS.robot }} />ロボット</span>
          <span><i style={{ background: COLORS.agv }} />AGV</span>
          <span><i style={{ background: COLORS.human }} />人間（動的）</span>
          <span><i style={{ background: COLORS.shelf }} />棚（静的）</span>
          <span><i style={{ background: COLORS.wall }} />壁</span>
        </div>
      </div>
    </section>
  );
}
