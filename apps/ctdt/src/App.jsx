import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Spin, message } from 'antd';
import { FileText, GraduationCap, LayoutGrid } from 'lucide-react';
import { getAppConfig, initKeycloak, keycloak } from './auth/keycloak';
import { apiRequest } from './api/client';
import { AUTH_ENGINES, THEME, getErrorDetail } from './theme';
import AppShell from './components/AppShell';
import LoginView from './components/LoginView';
import DashboardView from './components/DashboardView';
import SyllabusListView from './components/SyllabusListView';
import SyllabusDetailView from './components/SyllabusDetailView';
import SyllabusEditView from './components/SyllabusEditView';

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
  const username = profile?.username || keycloak.tokenParsed?.preferred_username;
  const avatarLetter = displayName.trim().charAt(0).toUpperCase() || 'U';
  const isLecturer =
    profile?.role === 'giang_vien' || (profile?.jwt_roles || []).includes('giang_vien');

  const menuItems = [
    { key: 'dashboard', label: 'Overview', icon: LayoutGrid },
    { key: 'list', label: 'Syllabi', icon: FileText },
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
    <AppShell
      sidebarCollapsed={sidebarCollapsed}
      onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
      labMode={labMode}
      engine={engine}
      onEngineChange={handleEngineChange}
      displayName={displayName}
      username={username}
      avatarLetter={avatarLetter}
      profile={profile}
      menuItems={menuItems}
      activePage={activePage}
      onSelectPage={setActivePage}
      pageMeta={pageMeta[activePage]}
      onSignOut={() => keycloak.logout({ redirectUri: window.location.origin })}
    >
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
              onEdit={openEdit}
            />
          )}
          {activePage === 'detail' && (
            <SyllabusDetailView
              syllabusId={selectedSyllabusId}
              activeEngine={engine}
              onUnauthorized={handleUnauthorized}
              onBack={() => setActivePage('list')}
              onEdit={openEdit}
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
        </>
      )}
    </AppShell>
  );
}
