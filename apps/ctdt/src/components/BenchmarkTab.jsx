import React from 'react';
import { Gauge, RefreshCw, Zap } from 'lucide-react';
import Badge from './ui/Badge';
import AlertBanner from './ui/AlertBanner';
import StatCard from './ui/StatCard';

export default function BenchmarkTab({ benchmarks, refreshing, onRefresh }) {
  const sorted = [...benchmarks].sort((a, b) => (a.p95 || 0) - (b.p95 || 0));
  const maxP95 = sorted.reduce((acc, b) => Math.max(acc, b.p95 || 0), 1);

  return (
    <div className="stack-lg">
      {sorted.length > 0 && (
        <section className="grid-3">
          {sorted.map((b, idx) => (
            <StatCard
              key={b.id}
              label={`${b.engine.toUpperCase()} · P95 Mốc (A)`}
              value={`${b.p95.toFixed(3)} ms`}
              sub={`P50: ${b.p50.toFixed(3)} ms · Core P95 (B): ${
                b.p95_e2e != null ? `${b.p95_e2e.toFixed(3)} ms` : '—'
              } · N=${b.n}`}
              icon={idx === 0 ? Zap : Gauge}
              tone={idx === 0 ? 'allow' : 'info'}
            />
          ))}
        </section>
      )}

      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Gauge size={18} /> Biểu đồ &amp; Bảng so sánh độ trễ P50 / P90 / P95 (FR-08)
            </h3>
            <p className="card-subtitle">
              Đo tách biệt Mốc (A) thời gian gọi Engine và Mốc (B) thời gian xử lý trong Decision Core.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} /> Làm mới
          </button>
        </div>

        {sorted.length === 0 ? (
          <AlertBanner type="info" title="Chưa có dữ liệu benchmark trong PostgreSQL">
            <p className="text-sm">
              Chạy lệnh sau từ thư mục gốc của dự án để đo chuẩn N = 1000 (warm-up 100):
            </p>
            <pre className="code-block">make bench</pre>
          </AlertBanner>
        ) : (
          <div className="stack-lg">
            <div className="stack-sm">
              {sorted.map((b) => {
                const pct = Math.max(6, Math.min(100, Math.round(((b.p95 || 0) / maxP95) * 100)));
                return (
                  <div className="bench-row" key={b.id}>
                    <div className="row-between">
                      <div className="row">
                        <Badge variant={b.engine}>{b.engine.toUpperCase()}</Badge>
                        <span className="text-xs text-muted tabular">
                          N={b.n} (warm-up {b.warmup})
                        </span>
                      </div>
                      <span className="text-sm tabular">
                        Mốc (A) P95: <strong>{b.p95.toFixed(3)} ms</strong>
                        {b.p95_e2e != null && (
                          <span className="text-muted"> · Mốc (B) P95: {b.p95_e2e.toFixed(3)} ms</span>
                        )}
                      </span>
                    </div>
                    <div className="bar-track">
                      <div
                        className={`bar-fill bar-fill-${b.engine}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Engine</th>
                    <th>N (Warm-up)</th>
                    <th>P50 (A)</th>
                    <th>P90 (A)</th>
                    <th>P95 (A)</th>
                    <th>P50 (B)</th>
                    <th>P90 (B)</th>
                    <th>P95 (B)</th>
                    <th>Môi trường đo</th>
                    <th>Thời điểm</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <Badge variant={b.engine}>{b.engine.toUpperCase()}</Badge>
                      </td>
                      <td className="tabular">
                        {b.n} ({b.warmup})
                      </td>
                      <td className="tabular">{b.p50.toFixed(3)} ms</td>
                      <td className="tabular">{b.p90.toFixed(3)} ms</td>
                      <td className="tabular">
                        <strong>{b.p95.toFixed(3)} ms</strong>
                      </td>
                      <td className="tabular text-muted">
                        {b.p50_e2e != null ? `${b.p50_e2e.toFixed(3)} ms` : '—'}
                      </td>
                      <td className="tabular text-muted">
                        {b.p90_e2e != null ? `${b.p90_e2e.toFixed(3)} ms` : '—'}
                      </td>
                      <td className="tabular text-muted">
                        {b.p95_e2e != null ? `${b.p95_e2e.toFixed(3)} ms` : '—'}
                      </td>
                      <td className="text-xs text-muted">
                        {b.config_json?.cpu || 'Host'} ({b.config_json?.ram || 'RAM'})
                      </td>
                      <td className="text-xs text-muted tabular" style={{ whiteSpace: 'nowrap' }}>
                        {b.started_at ? new Date(b.started_at).toLocaleString('vi-VN') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
