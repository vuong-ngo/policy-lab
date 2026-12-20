import { useCallback, useEffect, useState } from 'react';
import { getAppConfig, initKeycloak } from '../auth/keycloak';
import { apiRequest } from '../api/client';

export function usePolicyLab() {
  const { labMode, moodleUrl } = getAppConfig();
  const [authReady, setAuthReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authError, setAuthError] = useState('');
  const [engine, setEngine] = useState('opa');
  const [switchingEngine, setSwitchingEngine] = useState(false);

  const [profile, setProfile] = useState(null);
  const [syllabi, setSyllabi] = useState([]);
  const [courses, setCourses] = useState([]);
  const [catalog, setCatalog] = useState({ syllabi: [], courses: [] });
  const [logs, setLogs] = useState([]);
  const [benchmarks, setBenchmarks] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const handleUnauthorized = useCallback(() => {
    setAuthenticated(false);
    setAuthError('Phiên đăng nhập không hợp lệ hoặc đã hết hạn (401). Vui lòng đăng nhập lại.');
  }, []);

  const loadAllData = useCallback(
    async (selectedEngine) => {
      setRefreshing(true);
      try {
        const [meRes, sylRes, crsRes, logRes, benchRes] = await Promise.all([
          apiRequest('/api/me', { engine: selectedEngine, onUnauthorized: handleUnauthorized }),
          apiRequest('/api/syllabi', { engine: selectedEngine, onUnauthorized: handleUnauthorized }),
          apiRequest('/api/courses', { engine: selectedEngine, onUnauthorized: handleUnauthorized }),
          apiRequest('/api/logs?source=app&limit=100', {
            engine: selectedEngine,
            onUnauthorized: handleUnauthorized,
          }),
          apiRequest('/api/benchmark', { engine: selectedEngine, onUnauthorized: handleUnauthorized }),
        ]);

        setProfile(meRes);
        setSyllabi(sylRes.items || []);
        setCourses(crsRes.items || []);
        setLogs(logRes.items || []);
        setBenchmarks(benchRes.latest || []);

        if (labMode) {
          const [catRes, engRes] = await Promise.all([
            apiRequest('/api/lab/catalog', {
              engine: selectedEngine,
              onUnauthorized: handleUnauthorized,
            }),
            apiRequest('/api/lab/engine', {
              engine: selectedEngine,
              onUnauthorized: handleUnauthorized,
            }),
          ]);
          setCatalog(catRes);
          if (engRes?.engine && engRes.engine !== selectedEngine) {
            setEngine(engRes.engine);
          }
        }
      } catch (err) {
        if (err.status !== 401) {
          console.error('Error loading dashboard data:', err);
        }
      } finally {
        setRefreshing(false);
      }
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
          `Không thể kết nối Keycloak OIDC: ${err?.message || 'kiểm tra container keycloak'}`
        );
        setAuthReady(true);
      });
  }, []);

  useEffect(() => {
    if (authenticated) {
      loadAllData(engine);
    }
  }, [authenticated, engine, loadAllData]);

  const canSwitchEngine =
    profile?.role === 'giang_vien' || (profile?.jwt_roles || []).includes('giang_vien');

  const changeEngine = useCallback(
    async (nextEngine) => {
      if (!canSwitchEngine || nextEngine === engine) return;
      setSwitchingEngine(true);
      try {
        if (labMode) {
          await apiRequest('/api/lab/engine', {
            method: 'POST',
            body: { engine: nextEngine },
            onUnauthorized: handleUnauthorized,
          });
        }
        setEngine(nextEngine);
      } catch (err) {
        console.error('Error updating active engine:', err);
      } finally {
        setSwitchingEngine(false);
      }
    },
    [canSwitchEngine, engine, labMode, handleUnauthorized]
  );

  return {
    labMode,
    moodleUrl,
    authReady,
    authenticated,
    authError,
    engine,
    canSwitchEngine,
    switchingEngine,
    changeEngine,
    profile,
    syllabi,
    courses,
    catalog,
    logs,
    benchmarks,
    refreshing,
    handleUnauthorized,
    refreshAll: () => loadAllData(engine),
  };
}
