/**
 * Nexus エッジハブ ダッシュボード — メインアプリ。
 *
 * 「簡易デジタルツイン — 要件定義」セクション4のダッシュボード要件を
 * 6 パネル構成で実装したサンプル。本番では FastAPI + WebSocket/SSE 経由で
 * TimescaleDB のリアルタイムデータを購読するが、本サンプルでは
 * setInterval による擬似ストリームでリアルタイム更新を再現している。
 */
import { useEffect, useRef, useState } from "react";
import type { AlertEvent, AssetStatus, FloorEntity, Kpi } from "./types";
import {
  makeAlerts,
  makeAssets,
  makeFloorEntities,
  makeIngestionSummary,
  makeKpis,
  makeReviewQueue,
  makeSignalQuality,
  makeSimToReal,
  makeTwinStatus,
  maybeNewAlert,
  tickAsset,
  tickFloor,
  tickKpis,
} from "./mock/generators";
import { KpiPanel } from "./components/KpiPanel";
import { EquipmentPanel } from "./components/EquipmentPanel";
import { FloorMapPanel } from "./components/FloorMapPanel";
import { DataQualityPanel } from "./components/DataQualityPanel";
import { EventLogPanel } from "./components/EventLogPanel";
import { SimToRealPanel } from "./components/SimToRealPanel";

const HISTORY_LEN = 40;

export default function App() {
  const [kpis, setKpis] = useState<Kpi[]>(makeKpis);
  const [assets, setAssets] = useState<AssetStatus[]>(makeAssets);
  const [selectedAsset, setSelectedAsset] = useState(0);
  const [floor, setFloor] = useState<FloorEntity[]>(makeFloorEntities);
  const [alerts, setAlerts] = useState<AlertEvent[]>(makeAlerts);

  // 静的データ（更新頻度が低いもの）
  const [signals] = useState(makeSignalQuality);
  const [summary] = useState(makeIngestionSummary);
  const [reviewQueue] = useState(makeReviewQueue);
  const [simToReal] = useState(makeSimToReal);
  const [twin] = useState(makeTwinStatus);

  // 振動・異常スコアの履歴（DB-11 / DB-12 用）
  const vibrationHistory = useRef<Record<string, Record<string, number[]>>>({});
  const anomalyHistory = useRef<Record<string, number[]>>({});
  const [, forceRender] = useState(0);

  const [live, setLive] = useState(true);
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => {
      setClock(new Date());

      setAssets((prev) =>
        prev.map((a) => {
          const next = tickAsset(a);
          // 履歴の蓄積
          const vh = vibrationHistory.current[a.asset_id] ?? {};
          next.joints.forEach((j) => {
            vh[j.joint_id] = [...(vh[j.joint_id] ?? []).slice(-(HISTORY_LEN - 1)), j.vibration_rms];
          });
          vibrationHistory.current[a.asset_id] = vh;
          anomalyHistory.current[a.asset_id] = [
            ...(anomalyHistory.current[a.asset_id] ?? []).slice(-(HISTORY_LEN - 1)),
            next.anomaly_score,
          ];
          return next;
        }),
      );

      setKpis((prev) => tickKpis(prev));
      setFloor((prev) => tickFloor(prev));

      const fresh = maybeNewAlert();
      if (fresh) setAlerts((prev) => [fresh, ...prev].slice(0, 12));

      forceRender((n) => n + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [live]);

  const asset = assets[selectedAsset];

  function updateAlert(id: string, patch: Partial<AlertEvent>) {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }

  function moveShelf(id: string, x: number, y: number) {
    setFloor((prev) => prev.map((e) => (e.id === id ? { ...e, x: x - e.w / 2, y: y - e.h / 2 } : e)));
  }

  return (
    <div className="app">
      {/* サイドバー */}
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">◆</span>
          <div>
            <div className="brand-name">Nexus</div>
            <div className="brand-sub">Edge Hub Dashboard</div>
          </div>
        </div>
        <nav className="nav">
          <a className="nav-item active">📊 概況</a>
          <a className="nav-item">🤖 設備モニタリング</a>
          <a className="nav-item">🗺️ フロアマップ</a>
          <a className="nav-item">🗄️ データ品質</a>
          <a className="nav-item">🔔 アラート</a>
          <a className="nav-item">🌐 デジタルツイン</a>
        </nav>
        <div className="asset-switch">
          <div className="asset-switch-title">監視対象設備</div>
          {assets.map((a, i) => (
            <button
              key={a.asset_id}
              className={`asset-btn ${i === selectedAsset ? "active" : ""}`}
              onClick={() => setSelectedAsset(i)}
            >
              <span className={`dot ${a.online ? "online" : "offline"}`} />
              {a.name.split(" (")[0]}
            </button>
          ))}
        </div>
        <div className="sidebar-foot">
          <div>tenant-acme</div>
          <div className="muted">エッジローカル / オフライン稼働</div>
        </div>
      </aside>

      {/* メイン */}
      <main className="main">
        <header className="topbar">
          <div>
            <h1>製造ライン 概況ダッシュボード</h1>
            <div className="topbar-sub">Nexus エッジハブ ・ 簡易デジタルツイン</div>
          </div>
          <div className="topbar-right">
            <div className="clock">{clock.toLocaleTimeString("ja-JP")}</div>
            <button className={`live-toggle ${live ? "on" : ""}`} onClick={() => setLive((v) => !v)}>
              <span className="live-dot" />
              {live ? "LIVE" : "一時停止"}
            </button>
          </div>
        </header>

        <div className="grid">
          <div className="col-full"><KpiPanel kpis={kpis} /></div>
          <div className="col-2">
            <EquipmentPanel
              asset={asset}
              vibrationHistory={vibrationHistory.current[asset.asset_id] ?? {}}
              anomalyHistory={anomalyHistory.current[asset.asset_id] ?? [asset.anomaly_score]}
            />
          </div>
          <div className="col-1"><EventLogPanel alerts={alerts} onUpdate={updateAlert} /></div>
          <div className="col-2"><FloorMapPanel entities={floor} onMoveShelf={moveShelf} /></div>
          <div className="col-1"><SimToRealPanel metrics={simToReal} twin={twin} /></div>
          <div className="col-full">
            <DataQualityPanel signals={signals} summary={summary} reviewQueue={reviewQueue} />
          </div>
        </div>
      </main>
    </div>
  );
}
