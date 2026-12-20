import React from 'react';
import { CheckCircle2, ShieldAlert, Info } from 'lucide-react';

const ICON_MAP = {
  success: CheckCircle2,
  error: ShieldAlert,
  info: Info,
};

export default function AlertBanner({ type = 'info', title, message, meta, children }) {
  const Icon = ICON_MAP[type] || Info;

  return (
    <div className={`alert alert-${type} animate-in`} role="status">
      <Icon size={19} className="alert-icon" />
      <div className="stack-sm" style={{ flex: 1, gap: 4 }}>
        {title && <div className="alert-title">{title}</div>}
        {message && <div>{message}</div>}
        {children}
        {meta?.engine && (
          <div className="alert-metrics">
            <span className="metric-pill">Engine: {meta.engine.toUpperCase()}</span>
            {meta.latency_ms !== undefined && (
              <span className="metric-pill tabular">Engine (A): {meta.latency_ms} ms</span>
            )}
            {meta.end_to_end_ms !== undefined && (
              <span className="metric-pill tabular">Core (B): {meta.end_to_end_ms} ms</span>
            )}
            {meta.request_total_ms !== undefined && (
              <span className="metric-pill tabular">Request (C): {meta.request_total_ms} ms</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
