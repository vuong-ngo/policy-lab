import React, { useState } from 'react';
import { KeyRound, RefreshCw, UserCheck, UserX } from 'lucide-react';
import { apiRequest } from '../api/client';
import Badge from './ui/Badge';
import AlertBanner from './ui/AlertBanner';
import EmptyState from './ui/EmptyState';

export default function LabAdminTab({ onUnauthorized, onActionCompleted }) {
  const [adminKey, setAdminKey] = useState('');
  const [data, setData] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  async function loadEnrollments(e) {
    if (e) e.preventDefault();
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await apiRequest('/api/lab/enrollments', {
        headers: { 'X-Lab-Admin-Key': adminKey },
        onUnauthorized,
      });
      setData(res);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  async function toggleStatus(courseId, username, newStatus) {
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await apiRequest('/api/lab/enrollments', {
        method: 'POST',
        headers: { 'X-Lab-Admin-Key': adminKey },
        body: { course_id: courseId, username, status: newStatus },
        onUnauthorized,
      });
      const warn = res.keycloak_sync_warning
        ? ` (Cảnh báo đồng bộ Keycloak: ${res.keycloak_sync_warning})`
        : ' — Đã đồng bộ ngay sang OPA, Cedar và Keycloak.';
      setStatusMsg({
        type: 'success',
        text: `Đã cập nhật ${username} tại ${courseId} → ${newStatus}${warn}`,
      });
      await loadEnrollments();
      if (onActionCompleted) onActionCompleted();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="stack-lg">
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <KeyRound size={18} /> Quản trị ghi danh &amp; Đồng bộ 3 Policy Engine
            </h3>
            <p className="card-subtitle">
              Bảo vệ bằng khóa quản trị <code>X-Lab-Admin-Key</code> (trong tệp <code>.env</code>).
              Thay đổi trạng thái ghi danh trong PostgreSQL và đồng bộ tức thì sang Keycloak.
            </p>
          </div>
          <Badge variant="warn">Chỉ dùng trong Lab Mode</Badge>
        </div>

        <form className="row-wrap" onSubmit={loadEnrollments}>
          <input
            className="input"
            style={{ maxWidth: 320 }}
            type="password"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            placeholder="Nhập LAB_ADMIN_KEY..."
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !adminKey.trim()}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Tải danh sách ghi danh
          </button>
        </form>
      </section>

      {statusMsg && <AlertBanner type={statusMsg.type} message={statusMsg.text} />}

      <section className="card">
        <div className="card-header">
          <h3 className="card-title">Bảng trạng thái ghi danh khóa học</h3>
          {data && <Badge variant="neutral">{data.enrollments.length} bản ghi</Badge>}
        </div>

        {!data ? (
          <EmptyState
            icon={KeyRound}
            title="Chưa mở khóa bảng quản trị"
            description="Nhập LAB_ADMIN_KEY phía trên để tải danh sách ghi danh sinh viên và thử nghiệm đổi quyền trực tiếp."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Môn học</th>
                  <th>Sinh viên</th>
                  <th>Trạng thái</th>
                  <th>Cập nhật lúc</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {data.enrollments.map((row) => (
                  <tr key={`${row.course_id}-${row.username}`}>
                    <td>
                      <code>{row.course_id}</code>{' '}
                      <span className="text-secondary">— {row.course_ten}</span>
                    </td>
                    <td>
                      <code>{row.username}</code>{' '}
                      <span className="text-muted">({row.ho_ten})</span>
                    </td>
                    <td>
                      <Badge variant={row.status === 'active' ? 'allow' : 'deny'}>
                        {row.status === 'active' ? 'Active' : 'Cancelled'}
                      </Badge>
                    </td>
                    <td className="text-xs text-muted tabular">
                      {row.updated_at ? new Date(row.updated_at).toLocaleString('vi-VN') : '—'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {row.status === 'active' ? (
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          disabled={loading}
                          onClick={() => toggleStatus(row.course_id, row.username, 'cancelled')}
                        >
                          <UserX size={14} /> Hủy ghi danh
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={loading}
                          onClick={() => toggleStatus(row.course_id, row.username, 'active')}
                        >
                          <UserCheck size={14} /> Kích hoạt lại
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
