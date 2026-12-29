import React from 'react';
import { Modal, Select, Tooltip } from 'antd';
import {
  BookOpen,
  Building2,
  HelpCircle,
  Lock,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { AUTH_ENGINES, THEME, getRoleLabel } from '../theme';

export default function AppShell({
  sidebarCollapsed,
  onToggleSidebar,
  labMode,
  engine,
  onEngineChange,
  displayName,
  username,
  avatarLetter,
  profile,
  menuItems,
  activePage,
  onSelectPage,
  pageMeta,
  onSignOut,
  children,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', width: '100%', backgroundColor: THEME.bgApp }}>
      <header
        className="ctdt-topbar"
        style={{
          backgroundColor: THEME.surface,
          borderBottom: `1px solid ${THEME.border}`,
          position: 'sticky',
          top: 0,
          zIndex: 40,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <button
            type="button"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={onToggleSidebar}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 34,
              borderRadius: 8,
              border: `1px solid ${THEME.border}`,
              backgroundColor: THEME.surface,
              color: THEME.primaryDark,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              backgroundColor: THEME.primaryDark,
              color: THEME.surface,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <BookOpen size={18} />
          </div>
          <span style={{ fontSize: 16, fontWeight: 700, color: THEME.primaryDark }}>
            Syllabus Management (CTDT)
          </span>
        </div>

        {labMode && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13.5, color: THEME.textSub, fontWeight: 500 }}>
              Authorization Engine:
            </span>
            <Select
              value={engine}
              onChange={onEngineChange}
              style={{ width: 220, maxWidth: '100%' }}
              options={AUTH_ENGINES}
            />
          </div>
        )}
      </header>

      <div style={{ display: 'flex', flex: 1, minWidth: 0, width: '100%' }}>
        <aside
          style={{
            width: sidebarCollapsed ? 72 : 248,
            backgroundColor: THEME.primaryDark,
            color: THEME.surface,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: sidebarCollapsed ? '18px 0 16px' : '24px 0 20px',
            flexShrink: 0,
            transition: 'width 0.2s ease',
          }}
        >
          <div>
            <div
              style={{
                textAlign: 'center',
                padding: sidebarCollapsed ? '0 8px 18px' : '0 16px 24px',
                borderBottom: `1px solid ${THEME.sidebarDivider}`,
              }}
            >
              <Tooltip title={sidebarCollapsed ? `${displayName} (${getRoleLabel(profile?.role)})` : ''} placement="right">
                <div
                  style={{
                    width: sidebarCollapsed ? 42 : 60,
                    height: sidebarCollapsed ? 42 : 60,
                    borderRadius: '50%',
                    backgroundColor: THEME.peach,
                    color: THEME.peachText,
                    fontSize: sidebarCollapsed ? 18 : 24,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: sidebarCollapsed ? '0 auto' : '0 auto 12px',
                  }}
                >
                  {avatarLetter}
                </div>
              </Tooltip>
              {!sidebarCollapsed && (
                <>
                  <div style={{ fontSize: 15, fontWeight: 600, color: THEME.surface, lineHeight: 1.3 }}>
                    {displayName}
                  </div>
                  <div style={{ fontSize: 12.5, color: THEME.mintBg, marginTop: 4 }}>
                    {username}
                  </div>
                </>
              )}
            </div>

            <nav style={{ padding: sidebarCollapsed ? '16px 8px' : '16px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {menuItems.map((item) => {
                const Icon = item.icon;
                if (item.href) {
                  return (
                    <Tooltip key={item.key} title={sidebarCollapsed ? item.label : ''} placement="right">
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                          gap: 10,
                          width: '100%',
                          padding: sidebarCollapsed ? '10px 0' : '10px 14px',
                          borderRadius: 8,
                          backgroundColor: THEME.sidebarLmsBg,
                          color: THEME.mintBg,
                          fontSize: 14,
                          fontWeight: 600,
                          textDecoration: 'none',
                          marginTop: 8,
                          boxSizing: 'border-box',
                        }}
                      >
                        <Icon size={18} />
                        {!sidebarCollapsed && item.label}
                      </a>
                    </Tooltip>
                  );
                }
                const active =
                  activePage === item.key ||
                  (item.key === 'list' && (activePage === 'detail' || activePage === 'edit'));
                return (
                  <Tooltip key={item.key} title={sidebarCollapsed ? item.label : ''} placement="right">
                    <button
                      onClick={() => onSelectPage(item.key)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: sidebarCollapsed ? 'center' : 'space-between',
                        width: '100%',
                        padding: sidebarCollapsed ? '10px 0' : '10px 14px',
                        borderRadius: 8,
                        border: 'none',
                        cursor: 'pointer',
                        backgroundColor: active ? THEME.primaryMid : 'transparent',
                        color: THEME.surface,
                        fontSize: 14,
                        fontWeight: active ? 600 : 500,
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Icon size={18} />
                        {!sidebarCollapsed && item.label}
                      </span>
                      {!sidebarCollapsed && item.badge > 0 && (
                        <span
                          style={{
                            backgroundColor: THEME.peach,
                            color: THEME.peachText,
                            fontSize: 12,
                            fontWeight: 700,
                            padding: '1px 8px',
                            borderRadius: 12,
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </Tooltip>
                );
              })}
            </nav>
          </div>

          <div
            style={{
              padding: sidebarCollapsed ? '16px 8px 0' : '16px 20px 0',
              borderTop: `1px solid ${THEME.sidebarDivider}`,
            }}
          >
            {!sidebarCollapsed && (
              <>
                <div style={{ fontSize: 12, color: THEME.sidebarMuted, marginBottom: 12 }}>
                  Account Scope
                </div>
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: THEME.sidebarSub }}>
                    <Building2 size={14} />
                    <span>Department</span>
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: THEME.surface, paddingLeft: 20, marginTop: 2 }}>
                    {profile?.khoa ? `Dept. ${profile.khoa}` : '—'}
                  </div>
                </div>
                <div style={{ marginBottom: 18 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: THEME.sidebarSub }}>
                    <Lock size={14} />
                    <span>Role</span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: THEME.surface, paddingLeft: 20, marginTop: 2 }}>
                    {getRoleLabel(profile?.role)}
                  </div>
                </div>
              </>
            )}
            <div
              style={{
                display: 'flex',
                flexDirection: sidebarCollapsed ? 'column' : 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <Tooltip title={sidebarCollapsed ? 'Sign out' : ''} placement="right">
                <button
                  aria-label="Sign out"
                  onClick={() => {
                    Modal.confirm({
                      title: 'Sign out?',
                      content: `Sign out of ${displayName} (${profile?.username || ''})?`,
                      okText: 'Sign out',
                      cancelText: 'Cancel',
                      okButtonProps: { style: { backgroundColor: THEME.primaryDark, border: 'none' } },
                      onOk: onSignOut,
                    });
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    backgroundColor: THEME.peach,
                    color: THEME.peachText,
                    border: 'none',
                    borderRadius: 20,
                    padding: sidebarCollapsed ? '8px' : '6px 14px',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <LogOut size={15} />
                  {!sidebarCollapsed && 'Sign out'}
                </button>
              </Tooltip>
              <Tooltip title="Access Policy Help" placement="right">
                <button
                  aria-label="Access Policy Help"
                  onClick={() => {
                    Modal.info({
                      title: 'Syllabus Access Rules (FR-01 / FR-02)',
                      okText: 'Close',
                      okButtonProps: { style: { backgroundColor: THEME.primaryDark, border: 'none' } },
                      content: (
                        <div style={{ fontSize: 13.5, lineHeight: 1.6, marginTop: 8 }}>
                          <p style={{ marginTop: 0 }}>
                            <strong>View &amp; Edit:</strong> Lecturers can view and edit syllabi belonging to their primary department.
                          </p>
                          <p style={{ marginBottom: 0 }}>
                            <strong>Cross-department &amp; Students:</strong> Requests for another department&apos;s syllabus or by students are denied with HTTP 403 across OPA, Cedar, and Keycloak.
                          </p>
                        </div>
                      ),
                    });
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 32,
                    height: 32,
                    backgroundColor: THEME.mintBg,
                    color: THEME.primaryDark,
                    border: 'none',
                    borderRadius: '50%',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <HelpCircle size={16} />
                </button>
              </Tooltip>
            </div>
          </div>
        </aside>

        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div className="ctdt-banner-pad" style={{ backgroundColor: THEME.primaryDark, color: THEME.surface }}>
            <div style={{ fontSize: 12.5, color: THEME.mintBg }}>{pageMeta?.crumb}</div>
            <div style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>{pageMeta?.title}</div>
          </div>

          <div className="ctdt-content-pad">{children}</div>

          <footer
            style={{
              backgroundColor: THEME.surface,
              borderTop: `1px solid ${THEME.border}`,
              padding: '14px 28px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              fontSize: 13,
              color: THEME.textSub,
            }}
          >
            <span>K6 AuthZ Lab &bull; Syllabus Management (Keycloak · OPA · Cedar)</span>
            <span style={{ color: THEME.textMuted }}>Realm: k6-lab</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
