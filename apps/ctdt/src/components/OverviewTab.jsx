import React from 'react';
import { BookOpen, GraduationCap, Gauge } from 'lucide-react';

const SRS_MATRIX = [
  { fr: 'FR-01', desc: 'Giảng viên xem/sửa đề cương thuộc Khoa chính', test: 'Vào tab Đề cương, thử GET/PUT DC-CNTT-001 (gv_cntt_01) hoặc DC-TOAN-001 (gv_toan_01).' },
  { fr: 'FR-02', desc: 'Từ chối thao tác đề cương ngoài Khoa hoặc vai trò SV (CT06)', test: 'Thử mở hoặc sửa DC-TOAN-001 bằng gv_cntt_01, gv_kiem_2khoa hoặc sv_01 -> nhận 403.' },
  { fr: 'FR-03', desc: 'Sinh viên chỉ xem môn học đã ghi danh (active)', test: 'sv_01 vào LMS-ATTT01 -> 200 OK; sv_02 vào LMS-GT01 -> 200 OK.' },
  { fr: 'FR-04', desc: 'Từ chối SV chưa ghi danh, đã hủy môn, hoặc sửa môn', test: 'sv_02 hoặc sv_huy mở LMS-ATTT01 -> 403; sv_01 thử sửa LMS-ATTT01 -> 403.' },
  { fr: 'FR-05', desc: 'Giảng viên chỉ xem/sửa môn học được phân công', test: 'gv_cntt_01 mở/sửa LMS-ATTT01 -> 200 OK; mở LMS-GT01 -> 403.' },
  { fr: 'FR-07', desc: 'Nhật ký quyết định đủ 8 trường + 3 mốc độ trễ', test: 'Xem tại Grafana (http://localhost:3000) — dashboard Nhật ký quyết định (IF-05 / FR-07).' },
  { fr: 'FR-08', desc: 'Đo độ trễ p50/p90/p95 trên 3 engine (A & B)', test: 'Xem tại Grafana (http://localhost:3000) — dashboard Độ trễ p50 / p90 / p95 (FR-08).' },
];

export default function OverviewTab({ profile, syllabiCount, moodleUrl, activeEngine, onNavigate }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Người dùng hiện tại</div>
          <div className="stat-value" style={{ fontSize: 19 }}>{profile?.ho_ten || profile?.username}</div>
          <div className="stat-sub">
            <code>{profile?.username}</code> · {profile?.role === 'giang_vien' ? 'Giảng viên' : 'Sinh viên'} · Khoa {profile?.khoa}
            {profile?.khoa_phu?.length ? ` (Phụ: ${profile.khoa_phu.join(', ')})` : ''}
          </div>
        </div>

        <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('syllabi')}>
          <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <BookOpen size={14} /> Đề cương được xem
          </div>
          <div className="stat-value">{syllabiCount}</div>
          <div className="stat-sub">Lọc tự động qua PEP (engine: <strong>{activeEngine.toUpperCase()}</strong>)</div>
        </div>

        <a
          className="stat-card"
          href={moodleUrl}
          target="_blank"
          rel="noreferrer"
          style={{ cursor: 'pointer', textDecoration: 'none', color: 'inherit', display: 'block' }}
        >
          <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <GraduationCap size={14} /> Môn học (LMS)
          </div>
          <div className="stat-value" style={{ fontSize: 19 }}>Moodle LMS ↗</div>
          <div className="stat-sub">Mở trực tiếp cổng Moodle ({moodleUrl})</div>
        </a>
      </div>

      <div className="card">
        <div className="card-header">
          <h3><Gauge size={18} /> Hướng dẫn kiểm thử các yêu cầu SRS ngay trên giao diện</h3>
          <span className="badge badge-info">Engine đang chọn: {activeEngine.toUpperCase()}</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã</th>
                <th>Yêu cầu chức năng</th>
                <th>Cách kiểm chứng nhanh</th>
              </tr>
            </thead>
            <tbody>
              {SRS_MATRIX.map((row) => (
                <tr key={row.fr}>
                  <td><span className="badge badge-info">{row.fr}</span></td>
                  <td style={{ fontWeight: 600 }}>{row.desc}</td>
                  <td>{row.test}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
