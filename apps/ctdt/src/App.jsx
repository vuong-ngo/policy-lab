import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Spin } from 'antd';
import { FileText, GraduationCap, LayoutGrid } from 'lucide-react';
import { getAppConfig, initKeycloak, keycloak } from './auth/keycloak';
import { apiRequest } from './api/client';
import { THEME, getErrorDetail } from './theme';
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

  const loadAllData = useCallback(async () => {
    setLoading(true);
    const errors = [];
    const requests = [
      {
        label: 'User profile',
        promise: apiRequest('/api/me', {
          onUnauthorized: handleUnauthorized,
        }),
        onSuccess: (res) => {
          setProfile(res);
          if (res?.default_engine) {
            setEngine(res.default_engine);
          }
        },
      },
      {
        label: 'Syllabi',
        promise: apiRequest('/api/syllabi', {
          onUnauthorized: handleUnauthorized,
        }),
        onSuccess: (res) => {
          setSyllabi(res?.items || []);
          if (res?.engine) {
            setEngine(res.engine);
          }
        },
      },
    ];

    if (labMode) {
      requests.push({
        label: 'Syllabus directory',
        promise: apiRequest('/api/lab/catalog', {
          onUnauthorized: handleUnauthorized,
        }),
        onSuccess: (res) => setCatalog(res || { syllabi: [] }),
      });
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
  }, [handleUnauthorized, labMode]);

  useEffect(() => {
    keycloak.onAuthLogout = () => {
      setAuthenticated(false);
      setProfile(null);
      setSyllabi([]);
      setAuthError('Your Keycloak session changed or ended in another tab. Please sign in again.');
    };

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

    return () => {
      keycloak.onAuthLogout = undefined;
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1024px)');
    const sync = (e) => setSidebarCollapsed(e.matches);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (authenticated) {
      loadAllData();
    }
  }, [authenticated, loadAllData]);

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

  const handleSelectPage = (page) => {
    setActivePage(page);
    if (page === 'dashboard' || page === 'list') {
      loadAllData();
    }
  };

  return (
    <AppShell
      sidebarCollapsed={sidebarCollapsed}
      onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
      displayName={displayName}
      username={username}
      avatarLetter={avatarLetter}
      profile={profile}
      menuItems={menuItems}
      activePage={activePage}
      onSelectPage={handleSelectPage}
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
            <Button size="small" onClick={() => loadAllData()}>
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
              onEngineUpdate={setEngine}
              onUnauthorized={handleUnauthorized}
              onBack={() => handleSelectPage('list')}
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
                await loadAllData();
                openDetail(id);
              }}
            />
          )}
        </>
      )}
    </AppShell>
  );
}
