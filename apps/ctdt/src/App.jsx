import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Modal, Select, Spin, Tooltip, message } from 'antd';
import {
  BookOpen,
  Building2,
  Clock,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutGrid,
  Lock,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { getAppConfig, initKeycloak, keycloak } from './auth/keycloak';
import { apiRequest } from './api/client';
import { AUTH_ENGINES, THEME, getErrorDetail, getRoleLabel } from './theme';
import LoginView from './components/LoginView';
import DashboardView from './components/DashboardView';
import SyllabusListView from './components/SyllabusListView';
import SyllabusDetailView from './components/SyllabusDetailView';
import SyllabusEditView from './components/SyllabusEditView';
import PendingApprovalView from './components/PendingApprovalView';

export default function App() {
  const { labMode } = getAppConfig();
  const [authReady, setAuthReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activePage, setActivePage] = useState('dashboard');
  const [selectedSyllabusId, setSelectedSyllabusId] = useState(null);
  const [editingSyllabus, setEditingSyllabus] = useState(null);
  const [engine, setEngine] = useState('opa');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 1024
  );

  const [loading, setLoading] = useState(false);
  const [apiErrors, setApiErrors] = useState([]);
  const [profile, setProfile] = useState(null);
  const [syllabi, setSyllabi] = useState([]);
  const [catalog, setCatalog] = useState({ syllabi: [] });

  const handleUnauthorized = useCallback(() => {
    setAuthenticated(false);
    setAuthError('Session expired or invalid (401). Please sign in again.');
  }, []);

  const loadAllData = useCallback(
    async (selectedEngine) => {
      setLoading(true);
      const errors = [];
      const requests = [
        {
          label: 'User profile',
          promise: apiRequest('/api/me', {
            engine: selectedEngine,
            onUnauthorized: handleUnauthorized,
          }),
          onSuccess: (res) => setProfile(res),
        },
        {
          label: 'Syllabi',
          promise: apiRequest('/api/syllabi', {
            engine: selectedEngine,
            onUnauthorized: handleUnauthorized,
          }),
          onSuccess: (res) => setSyllabi(res?.items || []),
        },
      ];

      if (labMode) {
        requests.push(
          {
            label: 'Syllabus directory',
            promise: apiRequest('/api/lab/catalog', {
              engine: selectedEngine,
              onUnauthorized: handleUnauthorized,
            }),
            onSuccess: (res) => setCatalog(res || { syllabi: [] }),
          },
          {
            label: 'Active engine',
            promise: apiRequest('/api/lab/engine', {
              engine: selectedEngine,
              onUnauthorized: handleUnauthorized,
            }),
            onSuccess: (res) => {
              if (res?.engine && !selectedEngine) {
                setEngine(res.engine);
              }
            },
          }
        );
      }

      const results = await Promise.allSettled(requests.map((r) => r.promise));
      results.forEach((result, idx) => {
        if (result.status === 'fulfilled') {
          requests[idx].onSuccess(result.value);
        } else if (result.reason?.status !== 401) {
          errors.push(
            `${requests[idx].label}: ${getErrorDetail(result.reason, 'Unable to load data.')}`
          );
        }
      });

      setApiErrors(errors);
      setLoading(false);
    },
    [handleUnauthorized, labMode]
  );

  useEffect(() => {
    initKeycloak()
      .then((auth) => {
        setAuthenticated(Boolean(auth));
        setAuthReady(true);
      })
      .catch((err) => {
        setAuthError(
          `Unable to connect to Keycloak OIDC: ${err?.message || 'verify Keycloak container'}`
        );
        setAuthReady(true);
      });
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1024px)');
    const sync = (e) => setSidebarCollapsed(e.matches);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (authenticated) {
      loadAllData(engine);
    }
  }, [authenticated, engine, loadAllData]);

  const pendingCount = useMemo(
    () => syllabi.filter((s) => s.status === 'pending').length,
    [syllabi]
  );

  if (!authReady) {
    return (
      <div
        style={{
          minHeight: '100vh',
          backgroundColor: THEME.bgApp,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Spin size="large" tip="Initializing Keycloak OIDC session..." />
      </div>
    );
  }

  if (!authenticated) {
    return <LoginView authError={authError} />;
  }

  const moodleUrl =
    window.__APP_CONFIG__?.MOODLE_URL || import.meta.env.VITE_MOODLE_URL || 'http://localhost:8081';

  const displayName =
    profile?.ho_ten || profile?.username || keycloak.tokenParsed?.preferred_username || 'User';
  const avatarLetter = displayName.trim().charAt(0).toUpperCase() || 'U';
  const isLecturer =
    profile?.role === 'giang_vien' || (profile?.jwt_roles || []).includes('giang_vien');

  const menuItems = [
    { key: 'dashboard', label: 'Overview', icon: LayoutGrid },
    { key: 'list', label: 'Syllabi', icon: FileText },
    { key: 'pending', label: 'Pending Approval', icon: Clock, badge: pendingCount },
    { key: 'lms', label: 'Courses (LMS)', icon: GraduationCap, href: moodleUrl },
  ];

  const pageMeta = {
    dashboard: { title: 'System Overview', crumb: 'Home / Overview' },
    list: { title: 'Syllabus Directory', crumb: 'Home / Syllabi' },
    detail: {
      title: selectedSyllabusId ? `Syllabus Detail: ${selectedSyllabusId}` : 'Syllabus Detail',
      crumb: 'Home / Syllabi / Detail',
    },
    edit: {
      title: editingSyllabus ? `Edit Syllabus: ${editingSyllabus.id}` : 'Edit Syllabus',
      crumb: 'Home / Syllabi / Edit',
    },
    pending: { title: 'Pending Approval Queue', crumb: 'Home / Pending Approval' },
  };

  const handleEngineChange = async (next) => {
    setEngine(next);
    if (labMode && isLecturer) {
      try {
        await apiRequest('/api/lab/engine', {
          method: 'POST',
          body: { engine: next },
          onUnauthorized: handleUnauthorized,
        });
      } catch (err) {
        if (err.status !== 401) {
          message.warning(getErrorDetail(err, 'Unable to update default engine on server.'));
        }
      }
    }
    const found = AUTH_ENGINES.find((e) => e.value === next);
    message.info(`Active engine: ${found?.label || next}`);
  };

  const openDetail = (syllabusId) => {
    setSelectedSyllabusId(syllabusId);
    setEditingSyllabus(null);
    setActivePage('detail');
  };

  const openEdit = (syl) => {
    setEditingSyllabus(syl);
    setSelectedSyllabusId(syl.id);
    setActivePage('edit');
  };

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
            onClick={() => setSidebarCollapsed((prev) => !prev)}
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
              onChange={handleEngineChange}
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
                    {profile?.username || keycloak.tokenParsed?.preferred_username}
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
                      onClick={() => setActivePage(item.key)}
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
                      onOk: () => keycloak.logout({ redirectUri: window.location.origin }),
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
              <Tooltip title="Workflow Help" placement="right">
                <button
                  aria-label="Workflow Help"
                  onClick={() => {
                    Modal.info({
                      title: 'Syllabus Workflow Guide',
                      okText: 'Close',
                      okButtonProps: { style: { backgroundColor: THEME.primaryDark, border: 'none' } },
                      content: (
                        <div style={{ fontSize: 13.5, lineHeight: 1.6, marginTop: 8 }}>
                          <p style={{ marginTop: 0 }}>
                            <strong>Draft:</strong> Lecturers in the primary department can edit and submit for approval.
                          </p>
                          <p>
                            <strong>Pending Approval:</strong> Department Heads in the same department can approve or reject (with a reason).
                          </p>
                          <p style={{ marginBottom: 0 }}>
                            <strong>Approved:</strong> Department Heads can open a new revision (archives the current version and returns to Draft).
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
            <div style={{ fontSize: 12.5, color: THEME.mintBg }}>{pageMeta[activePage]?.crumb}</div>
            <div style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>{pageMeta[activePage]?.title}</div>
          </div>

          <div className="ctdt-content-pad">
              {apiErrors.length > 0 && (
                <Alert
                  type="error"
                  showIcon
                  closable
                  onClose={() => setApiErrors([])}
                  style={{ marginBottom: 18 }}
                  message="Some data could not be loaded"
                  description={apiErrors.join(' · ')}
                  action={
                    <Button size="small" onClick={() => loadAllData(engine)}>
                      Retry
                    </Button>
                  }
                />
              )}
              {loading && activePage !== 'detail' && activePage !== 'edit' ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}>
                  <Spin size="large" />
                </div>
              ) : (
                <>
                  {activePage === 'dashboard' && (
                    <DashboardView
                      syllabi={syllabi}
                      activeEngine={engine}
                      moodleUrl={moodleUrl}
                      onNavigate={setActivePage}
                      onOpenDetail={openDetail}
                    />
                  )}
                  {activePage === 'list' && (
                    <SyllabusListView
                      syllabi={syllabi}
                      catalogSyllabi={catalog.syllabi || []}
                      onOpenDetail={openDetail}
                    />
                  )}
                  {activePage === 'detail' && (
                    <SyllabusDetailView
                      syllabusId={selectedSyllabusId}
                      activeEngine={engine}
                      onUnauthorized={handleUnauthorized}
                      onBack={() => setActivePage('list')}
                      onEdit={openEdit}
                      onMutated={() => loadAllData(engine)}
                    />
                  )}
                  {activePage === 'edit' && editingSyllabus && (
                    <SyllabusEditView
                      syllabus={editingSyllabus}
                      activeEngine={engine}
                      onUnauthorized={handleUnauthorized}
                      onCancel={() => openDetail(editingSyllabus.id)}
                      onSaved={async (id) => {
                        await loadAllData(engine);
                        openDetail(id);
                      }}
                    />
                  )}
                  {activePage === 'pending' && (
                    <PendingApprovalView
                      syllabi={syllabi}
                      activeEngine={engine}
                      onUnauthorized={handleUnauthorized}
                      onOpenDetail={openDetail}
                      onMutated={() => loadAllData(engine)}
                    />
                  )}
                </>
              )}
            </div>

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
