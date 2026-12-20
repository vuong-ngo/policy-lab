import React, { useEffect, useState } from 'react';
import {
  Eye,
  Save,
  FlaskConical,
  RefreshCw,
  FileText,
  Lock,
  Pencil,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import Badge from './ui/Badge';
import AlertBanner from './ui/AlertBanner';
import EmptyState from './ui/EmptyState';

export default function ResourcesTab({
  kind,
  title,
  items,
  catalog,
  activeEngine,
  onUnauthorized,
  onActionCompleted,
}) {
  const basePath = kind === 'syllabus' ? '/api/syllabi' : '/api/courses';
  const [selectedId, setSelectedId] = useState(items[0]?.id || '');
  const [detail, setDetail] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const [probeId, setProbeId] = useState(
    catalog[0]?.id || (kind === 'syllabus' ? 'DC-CNTT-001' : 'LMS-ATTT01')
  );

  useEffect(() => {
    setDetail(null);
    setFeedback(null);
    setSelectedId(items[0]?.id || '');
    setProbeId(catalog[0]?.id || (kind === 'syllabus' ? 'DC-CNTT-001' : 'LMS-ATTT01'));
  }, [kind]);

  useEffect(() => {
    if (items.length > 0 && !items.find((x) => x.id === selectedId)) {
      setSelectedId(items[0].id);
    }
  }, [items, selectedId]);

  function resolveFallbackTitle(id) {
    const found = catalog.find((c) => c.id === id);
    return found ? found.ten : id;
  }

  async function handleInspect(id, mode = 'view') {
    if (!id) return;
    setLoading(true);
    setFeedback(null);
    try {
      const isView = mode === 'view';
      const res = await apiRequest(`${basePath}/${encodeURIComponent(id)}`, {
        method: isView ? 'GET' : 'PUT',
        body: isView
          ? null
          : {
              ten: editTitle || resolveFallbackTitle(id),
              noi_dung:
                editContent || `Cập nhật kiểm thử lúc ${new Date().toLocaleTimeString('vi-VN')}`,
            },
        engine: activeEngine,
        onUnauthorized,
      });

      setSelectedId(id);
      setDetail(res);
      setEditTitle(res.ten || '');
      setEditContent(res.noi_dung || '');
      setFeedback({
        type: 'success',
        title: isView
          ? `200 OK — Cho phép xem ${id}`
          : `200 OK — Đã lưu thay đổi cho ${id}`,
        message: res.authz?.reason || 'Hợp lệ',
        meta: res.authz,
      });
      if (onActionCompleted) onActionCompleted();
    } catch (err) {
      setFeedback({
        type: 'error',
        title: `HTTP ${err.status || 500} — Bị từ chối (${mode === 'view' ? 'Xem' : 'Sửa'} ${id})`,
        message: err.message,
        meta: err.data,
      });
      if (onActionCompleted) onActionCompleted();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="stack-lg">
      {feedback && (
        <AlertBanner
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          meta={feedback.meta}
        />
      )}

      <div className="workspace-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                {title} được phép truy cập
                <Badge variant="neutral">{items.length}</Badge>
              </h3>
              <p className="card-subtitle">
                Danh sách đã lọc tự động qua engine <strong>{activeEngine.toUpperCase()}</strong>
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onActionCompleted}
              disabled={loading}
            >
              <RefreshCw size={14} /> Làm mới
            </button>
          </div>

          {items.length === 0 ? (
            <EmptyState
              icon={Lock}
              title={`Không có ${kind === 'syllabus' ? 'đề cương' : 'môn học'} nào được cấp quyền`}
              description="Sử dụng khung Kiểm thử PEP bên phải để gửi yêu cầu trực tiếp và quan sát phản hồi 403 kèm lý do NFR-04 từ Backend."
            />
          ) : (
            <div className="stack-sm">
              {items.map((item) => (
                <article
                  key={item.id}
                  className={`resource-card ${selectedId === item.id ? 'selected' : ''}`}
                >
                  <div className="row-between">
                    <div className="row" style={{ gap: 8 }}>
                      <code>{item.id}</code>
                      {item.khoa && <Badge variant="info">Khoa {item.khoa}</Badge>}
                    </div>
                    <Badge variant={item.can_edit ? 'allow' : 'warn'}>
                      {item.can_edit ? (
                        <>
                          <Pencil size={11} /> Xem &amp; Sửa
                        </>
                      ) : (
                        <>
                          <Eye size={11} /> Chỉ xem
                        </>
                      )}
                    </Badge>
                  </div>

                  <div className="resource-title">{item.ten}</div>
                  <p className="resource-excerpt">{item.noi_dung}</p>

                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleInspect(item.id, 'view')}
                      disabled={loading}
                    >
                      <Eye size={14} /> Mở chi tiết (GET)
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="stack-lg">
          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <FileText size={17} /> Chi tiết &amp; Chỉnh sửa
                </h3>
                <p className="card-subtitle">
                  Nút Lưu luôn gửi PUT tới Backend để chứng minh PEP kiểm tra quyền ở máy chủ.
                </p>
              </div>
              {detail && <Badge variant="info">{detail.id}</Badge>}
            </div>

            {!detail ? (
              <EmptyState
                icon={FileText}
                title="Chưa chọn tài nguyên"
                description='Nhấn "Mở chi tiết (GET)" ở cột bên trái hoặc chọn mã tài nguyên ở hộp Kiểm thử PEP bên dưới.'
              />
            ) : (
              <div className="stack-md">
                <div className="field">
                  <label className="field-label" htmlFor="res-title-input">
                    Tiêu đề
                  </label>
                  <input
                    id="res-title-input"
                    className="input"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="res-content-input">
                    Nội dung học thuật
                  </label>
                  <textarea
                    id="res-content-input"
                    className="textarea"
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                  />
                </div>

                <div className="row-between">
                  <span className="text-xs text-muted">
                    Cập nhật gần nhất bởi <code>{detail.updated_by || 'seed'}</code>
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleInspect(detail.id, 'edit')}
                    disabled={loading}
                  >
                    <Save size={14} /> Lưu thay đổi (PUT)
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="card sandbox-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <FlaskConical size={17} /> Hộp kiểm thử PEP trực tiếp (403 / 404)
                </h3>
                <p className="card-subtitle">
                  Gửi request thật chỉ kèm Bearer JWT để kiểm chứng từ chối truy cập trái phép.
                </p>
              </div>
              <Badge variant={activeEngine}>{activeEngine.toUpperCase()}</Badge>
            </div>

            <div className="stack-md">
              <div className="row-wrap">
                {catalog.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`chip-btn ${probeId === c.id ? 'active' : ''}`}
                    onClick={() => setProbeId(c.id)}
                  >
                    {c.id}
                    {c.khoa ? ` · ${c.khoa}` : ''}
                  </button>
                ))}
                <button
                  type="button"
                  className={`chip-btn ${probeId === 'KHONG-TON-TAI' ? 'active' : ''}`}
                  onClick={() => setProbeId('KHONG-TON-TAI')}
                >
                  KHONG-TON-TAI (404)
                </button>
              </div>

              <div className="row-wrap">
                <input
                  className="input"
                  style={{ flex: '1 1 200px' }}
                  value={probeId}
                  onChange={(e) => setProbeId(e.target.value)}
                  placeholder="Nhập mã tài nguyên bất kỳ..."
                />
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => handleInspect(probeId, 'view')}
                  disabled={loading || !probeId}
                >
                  <Eye size={14} /> Thử GET
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  onClick={() => handleInspect(probeId, 'edit')}
                  disabled={loading || !probeId}
                >
                  <Save size={14} /> Thử PUT
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
