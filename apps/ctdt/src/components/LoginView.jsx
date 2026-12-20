import React, { useState } from 'react';
import {
  BookOpen,
  LogIn,
  ExternalLink,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  ArrowRight,
} from 'lucide-react';
import { keycloak } from '../auth/keycloak';
import { ENGINES, LAB_ACCOUNTS } from '../config/constants';
import Badge from './ui/Badge';
import AlertBanner from './ui/AlertBanner';

export default function LoginView({ authError, moodleUrl }) {
  const [showAccounts, setShowAccounts] = useState(false);
  const [copiedUser, setCopiedUser] = useState('');

  function handleCopy(username) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(username).catch(() => {});
    }
    setCopiedUser(username);
    window.setTimeout(() => setCopiedUser((cur) => (cur === username ? '' : cur)), 1500);
  }

  return (
    <div className="login-page">
      <div className="login-shell animate-in">
        <aside className="login-aside">
          <div>
            <div className="row">
              <div className="brand-mark">
                <BookOpen size={21} />
              </div>
              <span className="login-aside-tag">CỔNG CTĐT</span>
            </div>

            <h1>Hệ thống Quản lý Chương trình Đào tạo</h1>
            <p>
              Nền tảng học vụ tra cứu, biên tập đề cương học phần theo Khoa quản lý và đối chiếu
              phân quyền chi tiết giữa 3 bộ thực thi chính sách.
            </p>

            <div className="login-engine-list">
              {ENGINES.map((eng) => (
                <div className="login-engine-item" key={eng.id}>
                  <span className={`engine-dot engine-dot-${eng.id}`} />
                  <div>
                    <strong>{eng.fullName}</strong>
                    <span>{eng.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="login-aside-status">
            <span className="login-live-dot" aria-hidden="true" />
            <span>Sẵn sàng xác thực học vụ (SSO)</span>
          </div>
        </aside>

        <section className="login-main">
          <div className="row-between">
            <Badge variant="info">
              <ShieldCheck size={12} /> Cổng Học vụ Tập trung
            </Badge>
            {moodleUrl && (
              <a
                className="login-text-link"
                href={moodleUrl}
                target="_blank"
                rel="noreferrer"
              >
                Moodle LMS <ExternalLink size={13} />
              </a>
            )}
          </div>

          <div className="login-main-head">
            <h2>Chào mừng trở lại</h2>
            <p className="text-sm text-muted">
              Đăng nhập bằng tài khoản giảng viên hoặc sinh viên được cấp để truy cập đề cương học
              phần và kiểm chứng quyền truy cập.
            </p>
          </div>

          {authError && <AlertBanner type="error" message={authError} />}

          <div className="stack-sm">
            <button
              type="button"
              className="btn btn-primary btn-login-cta"
              onClick={() => keycloak.login()}
            >
              <LogIn size={18} />
              <span>Đăng nhập bằng Tài khoản Học vụ</span>
              <ArrowRight size={16} style={{ marginLeft: 'auto' }} />
            </button>

            {moodleUrl && (
              <a
                className="btn btn-outline btn-login-secondary"
                href={moodleUrl}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={16} />
                Chuyển sang Hệ thống Học tập Trực tuyến (Moodle LMS)
              </a>
            )}
          </div>

          <div className="login-divider" />

          <div className="stack-sm">
            <button
              type="button"
              className="login-accounts-toggle"
              onClick={() => setShowAccounts((prev) => !prev)}
              aria-expanded={showAccounts}
            >
              <span>Tài khoản mẫu phục vụ kiểm thử lab ({LAB_ACCOUNTS.length})</span>
              {showAccounts ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showAccounts && (
              <div className="login-accounts-grid animate-in">
                {LAB_ACCOUNTS.map((acc) => {
                  const isCopied = copiedUser === acc.username;
                  return (
                    <div className="login-account-card" key={acc.username}>
                      <div className="row-between">
                        <code>{acc.username}</code>
                        <button
                          type="button"
                          className="login-copy-btn"
                          onClick={() => handleCopy(acc.username)}
                          title="Sao chép tên đăng nhập"
                        >
                          {isCopied ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                      </div>
                      <div className="row" style={{ gap: 6 }}>
                        <Badge variant={acc.roleKey === 'giang_vien' ? 'info' : 'neutral'}>
                          {acc.role}
                        </Badge>
                        <span className="text-xs text-muted">Khoa {acc.khoa}</span>
                      </div>
                      <p className="text-xs text-secondary">{acc.note}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <footer className="login-main-footer">
            Dữ liệu tài khoản giả lập phục vụ môi trường thực nghiệm cô lập (NFR-01).
          </footer>
        </section>
      </div>
    </div>
  );
}
