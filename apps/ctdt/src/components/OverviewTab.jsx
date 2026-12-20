import React from 'react';
import {
  BookOpen,
  GraduationCap,
  Activity,
  Gauge,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { SRS_MATRIX } from '../config/constants';
import Badge from './ui/Badge';
import StatCard from './ui/StatCard';

export default function OverviewTab({
  profile,
  syllabiCount,
  coursesCount,
  logs,
  benchmarks,
  activeEngine,
  onNavigate,
}) {
  const allowCount = logs.filter((l) => l.decision === 'allow').length;
  const denyCount = logs.filter((l) => l.decision === 'deny').length;
  const sortedBench = [...benchmarks].sort((a, b) => (a.p95 || 0) - (b.p95 || 0));
  const fastestBench = sortedBench[0] || null;

  return (
    <div className="stack-lg">
      <section className="hero-banner">
        <div>
          <div className="hero-eyebrow">
            <ShieldCheck size={14} /> Phiên đã xác thực bằng Bearer JWT
          </div>
          <h1 className="hero-heading">Xin chào, {profile?.ho_ten || profile?.username}</h1>
          <div className="hero-meta">
            <span className="hero-pill mono">{profile?.username}</span>
            <span className="hero-pill">
              {profile?.role === 'giang_vien' ? 'Giảng viên' : 'Sinh viên'}
            </span>
            {profile?.khoa && <span className="hero-pill">Khoa chính: {profile.khoa}</span>}
            {profile?.khoa_phu?.length > 0 && (
              <span className="hero-pill">Khoa phụ: {profile.khoa_phu.join(', ')}</span>
            )}
          </div>
        </div>

        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('syllabi')}
          >
            <BookOpen size={15} /> Kiểm thử Đề cương
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => onNavigate('courses')}
          >
            <GraduationCap size={15} /> Kiểm thử Môn học
          </button>
        </div>
      </section>

      <section className="grid-4">
        <StatCard
          label="Đề cương được phép xem"
          value={syllabiCount}
          sub={`Lọc trực tiếp qua PEP (${activeEngine.toUpperCase()})`}
          icon={BookOpen}
          tone="brand"
          onClick={() => onNavigate('syllabi')}
        />
        <StatCard
          label="Môn học được truy cập"
          value={coursesCount}
          sub="Ghi danh active hoặc phụ trách"
          icon={GraduationCap}
          tone="info"
          onClick={() => onNavigate('courses')}
        />
        <StatCard
          label="Quyết định gần đây"
          value={
            <span className="row" style={{ gap: 14, fontSize: 22 }}>
              <span className="row" style={{ gap: 5, color: 'var(--allow)' }}>
                <CheckCircle2 size={18} /> {allowCount}
              </span>
              <span className="row" style={{ gap: 5, color: 'var(--deny)' }}>
                <XCircle size={18} /> {denyCount}
              </span>
            </span>
          }
          sub={`${logs.length} sự kiện từ ứng dụng (source = app)`}
          icon={Activity}
          tone="allow"
          onClick={() => onNavigate('logs')}
        />
        <StatCard
          label="Engine nhanh nhất (P95)"
          value={fastestBench ? `${fastestBench.p95.toFixed(2)} ms` : '—'}
          sub={
            fastestBench
              ? `${fastestBench.engine.toUpperCase()} · N=${fastestBench.n}`
              : 'Chưa có dữ liệu benchmark trong DB'
          }
          icon={Gauge}
          tone="warn"
          onClick={() => onNavigate('benchmark')}
        />
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Gauge size={18} /> Ma trận kiểm chứng nhanh các yêu cầu SRS
            </h3>
            <p className="card-subtitle">
              Chuyển engine ở thanh trên cùng để đối chiếu hành vi giống nhau giữa OPA, Cedar và Keycloak.
            </p>
          </div>
          <Badge variant={activeEngine}>Engine hiện tại: {activeEngine.toUpperCase()}</Badge>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã</th>
                <th>Yêu cầu chức năng</th>
                <th>Cách kiểm chứng trên giao diện</th>
                <th style={{ textAlign: 'right' }}>Mở nhanh</th>
              </tr>
            </thead>
            <tbody>
              {SRS_MATRIX.map((row) => (
                <tr key={row.fr}>
                  <td>
                    <Badge variant="info">{row.fr}</Badge>
                  </td>
                  <td style={{ fontWeight: 600 }}>{row.desc}</td>
                  <td className="text-secondary">{row.test}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => onNavigate(row.targetTab)}
                    >
                      Đi tới <ArrowRight size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
