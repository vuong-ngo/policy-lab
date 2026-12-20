import React from 'react';
import { LogOut, Menu } from 'lucide-react';
import { ENGINES, getInitials } from '../../config/constants';
import { keycloak } from '../../auth/keycloak';

export default function Topbar({
  title,
  subtitle,
  labMode,
  engine,
  canSwitchEngine,
  switchingEngine,
  onChangeEngine,
  profile,
  onOpenMobileMenu,
}) {
  const username = profile?.username || keycloak.tokenParsed?.preferred_username || 'user';
  const displayName = profile?.ho_ten || username;
  const roleLabel = profile?.role === 'giang_vien' ? 'Giảng viên' : 'Sinh viên';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="btn btn-outline btn-icon mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Mở menu điều hướng"
        >
          <Menu size={18} />
        </button>
        <div>
          <h2 className="topbar-title">{title}</h2>
          <p className="topbar-subtitle">{subtitle}</p>
        </div>
      </div>

      <div className="topbar-controls">
        {labMode && (
          <div
            className="engine-segmented"
            role="group"
            aria-label="Chọn bộ thực thi phân quyền"
            title={
              canSwitchEngine
                ? 'Chuyển đổi engine phân quyền trực tiếp'
                : 'Chỉ giảng viên mới có quyền đổi engine mặc định'
            }
          >
            {ENGINES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`engine-seg-btn ${engine === item.id ? 'active' : ''}`}
                disabled={!canSwitchEngine || switchingEngine}
                onClick={() => onChangeEngine(item.id)}
              >
                <span className={`engine-dot engine-dot-${item.id}`} />
                {item.label}
              </button>
            ))}
          </div>
        )}

        <div className="user-chip" title={`${displayName} (${username})`}>
          <div className="user-avatar">{getInitials(displayName)}</div>
          <div>
            <div className="user-chip-name">{username}</div>
            <div className="user-chip-meta">
              {roleLabel}
              {profile?.khoa ? ` · Khoa ${profile.khoa}` : ''}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => keycloak.logout({ redirectUri: window.location.origin })}
        >
          <LogOut size={14} />
          Đăng xuất
        </button>
      </div>
    </header>
  );
}
