import React, { useMemo, useState } from 'react';
import { RefreshCw, ScrollText, Search } from 'lucide-react';
import Badge from './ui/Badge';
import EmptyState from './ui/EmptyState';

export default function LogsTab({ logs, refreshing, onRefresh }) {
  const [filterEngine, setFilterEngine] = useState('all');
  const [filterDecision, setFilterDecision] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((item) => {
      if (filterEngine !== 'all' && item.engine !== filterEngine) return false;
      if (filterDecision !== 'all' && item.decision !== filterDecision) return false;
      if (q) {
        const hay = `${item.subject} ${item.resource_id} ${item.action} ${item.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, filterEngine, filterDecision, query]);

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">
            <ScrollText size={18} /> Nhật ký quyết định phân quyền
            <Badge variant="neutral">{filtered.length}</Badge>
          </h3>
          <p className="card-subtitle">
            Bản ghi thao tác từ ứng dụng (<code>source = app</code>) trong <code>decision_log</code>,
            tách riêng <code>list_filter</code> và <code>runner</code>.
          </p>
        </div>

        <div className="row-wrap">
          <div className="search-wrap">
            <Search size={15} />
            <input
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm chủ thể, tài nguyên, lý do..."
            />
          </div>

          <select
            className="select-ctrl select-ctrl-auto"
            value={filterEngine}
            onChange={(e) => setFilterEngine(e.target.value)}
            aria-label="Lọc theo engine"
          >
            <option value="all">Tất cả engine</option>
            <option value="opa">OPA</option>
            <option value="cedar">Cedar</option>
            <option value="keycloak">Keycloak</option>
          </select>

          <select
            className="select-ctrl select-ctrl-auto"
            value={filterDecision}
            onChange={(e) => setFilterDecision(e.target.value)}
            aria-label="Lọc theo kết quả"
          >
            <option value="all">Mọi kết quả</option>
            <option value="allow">Allow</option>
            <option value="deny">Deny</option>
          </select>

          <button
            type="button"
            className="btn btn-outline"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} /> Làm mới
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="Không tìm thấy bản ghi phù hợp"
          description="Thử xóa từ khóa lọc hoặc thực hiện một thao tác xem/sửa ở tab Đề cương / Môn học."
        />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Thời điểm</th>
                <th>Chủ thể</th>
                <th>Thao tác</th>
                <th>Tài nguyên</th>
                <th>Kết quả</th>
                <th>Lý do (NFR-04)</th>
                <th>Engine</th>
                <th>Engine (A)</th>
                <th>Core (B)</th>
                <th>Request (C)</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td className="text-xs text-muted tabular" style={{ whiteSpace: 'nowrap' }}>
                    {row.ts ? new Date(row.ts).toLocaleString('vi-VN') : '—'}
                  </td>
                  <td>
                    <code>{row.subject}</code>
                  </td>
                  <td>
                    <code>{row.action}</code>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <code>
                      {row.resource_type}:{row.resource_id}
                    </code>
                  </td>
                  <td>
                    <Badge variant={row.decision === 'allow' ? 'allow' : 'deny'}>
                      {row.decision.toUpperCase()}
                    </Badge>
                  </td>
                  <td className="text-secondary">{row.reason}</td>
                  <td>
                    <Badge variant={row.engine}>{row.engine.toUpperCase()}</Badge>
                  </td>
                  <td className="tabular text-xs" style={{ whiteSpace: 'nowrap' }}>
                    {row.latency_ms?.toFixed(3)} ms
                  </td>
                  <td className="tabular text-xs text-muted" style={{ whiteSpace: 'nowrap' }}>
                    {row.end_to_end_ms != null ? `${row.end_to_end_ms.toFixed(3)} ms` : '—'}
                  </td>
                  <td className="tabular text-xs text-muted" style={{ whiteSpace: 'nowrap' }}>
                    {row.request_total_ms != null ? `${row.request_total_ms.toFixed(3)} ms` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
