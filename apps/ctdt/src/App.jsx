import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  ScrollText,
  Gauge,
  KeyRound,
  Loader2,
} from 'lucide-react';
import { usePolicyLab } from './hooks/usePolicyLab';
import AppShell from './components/layout/AppShell';
import LoginView from './components/LoginView';
import OverviewTab from './components/OverviewTab';
import ResourcesTab from './components/ResourcesTab';
import LogsTab from './components/LogsTab';
import BenchmarkTab from './components/BenchmarkTab';
import LabAdminTab from './components/LabAdminTab';

export default function App() {
  const lab = usePolicyLab();
  const [activeTab, setActiveTab] = useState('overview');

  const navGroups = useMemo(() => {
    const groups = [
      {
        label: 'Không gian học thuật',
        items: [
          {
            id: 'overview',
            label: 'Tổng quan',
            subtitle: 'Bảng điều khiển quyền truy cập và hướng dẫn kiểm chứng SRS',
            icon: LayoutDashboard,
          },
          {
            id: 'syllabi',
            label: 'Đề cương (CTĐT)',
            subtitle: 'Quản lý đề cương học phần theo Khoa quản lý và kiểm thử PEP',
            icon: BookOpen,
            count: lab.syllabi.length,
          },
          {
            id: 'courses',
            label: 'Môn học (LMS)',
            subtitle: 'Danh mục khóa học được ghi danh active hoặc phân công giảng dạy',
            icon: GraduationCap,
            count: lab.courses.length,
          },
        ],
      },
      {
        label: 'Giám sát & Đo lường',
        items: [
          {
            id: 'logs',
            label: 'Nhật ký quyết định',
            subtitle: 'Theo dõi sự kiện thẩm định quyền (IF-05 / FR-07) với 3 mốc độ trễ',
            icon: ScrollText,
            count: lab.logs.length,
          },
          {
            id: 'benchmark',
            label: 'Hiệu năng P95',
            subtitle: 'So sánh độ trễ P50 / P90 / P95 giữa OPA, Cedar và Keycloak (FR-08)',
            icon: Gauge,
          },
        ],
      },
    ];

    if (lab.labMode) {
      groups.push({
        label: 'Điều phối Lab',
        items: [
          {
            id: 'lab',
            label: 'Quản trị ghi danh',
            subtitle: 'Cập nhật ghi danh PostgreSQL và đồng bộ tức thì sang 3 Policy Engine',
            icon: KeyRound,
          },
        ],
      });
    }

    return groups;
  }, [lab.syllabi.length, lab.courses.length, lab.logs.length, lab.labMode]);

  if (!lab.authReady) {
    return (
      <div className="login-page">
        <div className="login-loading">
          <Loader2 size={28} className="spin" style={{ color: 'var(--brand)' }} />
          <strong>Đang kiểm tra phiên đăng nhập...</strong>
          <span className="text-sm text-muted">Đang kết nối cổng xác thực học vụ</span>
        </div>
      </div>
    );
  }

  if (!lab.authenticated) {
    return <LoginView authError={lab.authError} moodleUrl={lab.moodleUrl} />;
  }

  const allNavItems = navGroups.flatMap((g) => g.items);
  const currentNav = allNavItems.find((item) => item.id === activeTab) || allNavItems[0];

  return (
    <AppShell
      navGroups={navGroups}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      currentTitle={currentNav.label}
      currentSubtitle={currentNav.subtitle}
      labMode={lab.labMode}
      moodleUrl={lab.moodleUrl}
      engine={lab.engine}
      canSwitchEngine={lab.canSwitchEngine}
      switchingEngine={lab.switchingEngine}
      onChangeEngine={lab.changeEngine}
      profile={lab.profile}
    >
      {activeTab === 'overview' && (
        <OverviewTab
          profile={lab.profile}
          syllabiCount={lab.syllabi.length}
          coursesCount={lab.courses.length}
          logs={lab.logs}
          benchmarks={lab.benchmarks}
          activeEngine={lab.engine}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'syllabi' && (
        <ResourcesTab
          kind="syllabus"
          title="Đề cương học phần"
          items={lab.syllabi}
          catalog={lab.catalog.syllabi || []}
          activeEngine={lab.engine}
          onUnauthorized={lab.handleUnauthorized}
          onActionCompleted={lab.refreshAll}
        />
      )}

      {activeTab === 'courses' && (
        <ResourcesTab
          kind="course"
          title="Môn học LMS"
          items={lab.courses}
          catalog={lab.catalog.courses || []}
          activeEngine={lab.engine}
          onUnauthorized={lab.handleUnauthorized}
          onActionCompleted={lab.refreshAll}
        />
      )}

      {activeTab === 'logs' && (
        <LogsTab logs={lab.logs} refreshing={lab.refreshing} onRefresh={lab.refreshAll} />
      )}

      {activeTab === 'benchmark' && (
        <BenchmarkTab
          benchmarks={lab.benchmarks}
          refreshing={lab.refreshing}
          onRefresh={lab.refreshAll}
        />
      )}

      {activeTab === 'lab' && lab.labMode && (
        <LabAdminTab
          onUnauthorized={lab.handleUnauthorized}
          onActionCompleted={lab.refreshAll}
        />
      )}
    </AppShell>
  );
}
