/**
 * 4-5 イベントログ・アラートパネル
 *   DB-40: 異常イベント・PLC警告・デジタルツイン同期遅延などをタイムラインで表示
 *   DB-41: アラート発生時にメール・Slack 通知を送信（通知済みチャネルをアイコン表示）
 *   DB-42: アラートに原因コメントを入力し、対処ステータスを管理
 */
import { useState } from "react";
import type { AlertEvent, AlertStatus } from "../types";

const SEV_COLOR = { critical: "#f43f5e", warning: "#f59e0b", info: "#38bdf8" } as const;
const SEV_LABEL = { critical: "重大", warning: "警告", info: "情報" } as const;
const STATUS_LABEL: Record<AlertStatus, string> = { open: "未対応", ack: "対応中", resolved: "解決済" };

function timeAgo(iso: string): string {
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 60) return `${sec}秒前`;
  if (sec < 3600) return `${Math.floor(sec / 60)}分前`;
  return `${Math.floor(sec / 3600)}時間前`;
}

interface Props {
  alerts: AlertEvent[];
  onUpdate: (id: string, patch: Partial<AlertEvent>) => void;
}

export function EventLogPanel({ alerts, onUpdate }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const openCount = alerts.filter((a) => a.status === "open").length;

  return (
    <section className="panel">
      <header className="panel-header">
        <h2>イベントログ・アラート</h2>
        <span className="panel-sub">未対応 {openCount} 件</span>
      </header>

      <ul className="timeline">
        {alerts.map((a) => (
          <li key={a.id} className="timeline-item">
            <span className="timeline-dot" style={{ background: SEV_COLOR[a.severity] }} />
            <div className="timeline-body">
              <div className="timeline-head">
                <span className="sev-badge" style={{ color: SEV_COLOR[a.severity], borderColor: SEV_COLOR[a.severity] }}>
                  {SEV_LABEL[a.severity]}
                </span>
                <span className="timeline-title">{a.title}</span>
                <span className="timeline-time">{timeAgo(a.timestamp)}</span>
              </div>
              <div className="timeline-msg">{a.message}</div>
              <div className="timeline-foot">
                <span className="timeline-source">{a.source}</span>
                <span className="notify-icons">
                  {a.notified.includes("mail") && <span title="メール通知済み">✉️</span>}
                  {a.notified.includes("slack") && <span title="Slack通知済み">💬</span>}
                </span>
                {/* 対処ステータス（DB-42） */}
                <select
                  className="status-select"
                  value={a.status}
                  onChange={(e) => onUpdate(a.id, { status: e.target.value as AlertStatus })}
                >
                  <option value="open">{STATUS_LABEL.open}</option>
                  <option value="ack">{STATUS_LABEL.ack}</option>
                  <option value="resolved">{STATUS_LABEL.resolved}</option>
                </select>
              </div>
              {/* 原因コメント（DB-42） */}
              {editing === a.id ? (
                <div className="comment-edit">
                  <input
                    autoFocus
                    value={draft}
                    placeholder="原因・対処コメントを入力"
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        onUpdate(a.id, { comment: draft });
                        setEditing(null);
                      }
                    }}
                  />
                  <button className="btn-small" onClick={() => { onUpdate(a.id, { comment: draft }); setEditing(null); }}>
                    保存
                  </button>
                </div>
              ) : (
                <div
                  className="timeline-comment"
                  onClick={() => { setEditing(a.id); setDraft(a.comment); }}
                >
                  {a.comment ? `💬 ${a.comment}` : <span className="muted">＋ コメントを追加</span>}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
