import React from 'react';
import { Alert, Button, ConfigProvider, Table } from 'antd';
import { LogIn, ShieldCheck } from 'lucide-react';
import { keycloak } from '../auth/keycloak';
import { THEME } from '../theme';

const LAB_ACCOUNTS = [
  { username: 'gv_cntt_01', role: 'Lecturer', dept: 'CNTT', scenario: 'Edit & submit DC-CNTT-001 (draft); manage LMS-ATTT01' },
  { username: 'gv_toan_01', role: 'Lecturer', dept: 'TOAN', scenario: 'Edit & submit DC-TOAN-001 (draft); manage LMS-GT01' },
  { username: 'gv_kiem_2khoa', role: 'Lecturer', dept: 'CNTT (secondary: TOAN)', scenario: 'Boundary case CT06 (primary department only)' },
  { username: 'truong_khoa_cntt', role: 'Department Head', dept: 'CNTT', scenario: 'Approve, reject & revise DC-CNTT-001' },
  { username: 'truong_khoa_toan', role: 'Department Head', dept: 'TOAN', scenario: 'Approve, reject & revise DC-TOAN-001' },
  { username: 'sv_01', role: 'Student', dept: 'CNTT', scenario: 'Denied on syllabi (FR-02); enrolled in LMS-ATTT01' },
  { username: 'sv_02', role: 'Student', dept: 'CNTT', scenario: 'Denied on syllabi; enrolled in LMS-GT01' },
  { username: 'sv_huy', role: 'Student', dept: 'CNTT', scenario: 'Boundary case LM03 (cancelled enrollment)' },
];

export default function LoginView({ authError }) {
  const columns = [
    { title: 'Username', dataIndex: 'username', key: 'username', render: (t) => <code>{t}</code> },
    { title: 'Role', dataIndex: 'role', key: 'role', width: 150 },
    { title: 'Department', dataIndex: 'dept', key: 'dept', width: 170 },
    { title: 'Representative Scenario', dataIndex: 'scenario', key: 'scenario' },
  ];

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: THEME.primaryDark,
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          borderRadius: 8,
        },
      }}
    >
      <div
        style={{
          minHeight: '100vh',
          backgroundColor: THEME.bgApp,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 820,
            backgroundColor: THEME.surface,
            borderRadius: 12,
            border: `1px solid ${THEME.border}`,
            padding: 32,
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.06)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 10,
                backgroundColor: THEME.primaryDark,
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={26} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 22, color: THEME.textMain }}>
                K6 AuthZ Lab — Syllabus Management
              </h1>
              <p style={{ margin: '4px 0 0', color: THEME.textSub, fontSize: 14 }}>
                Comparing three authorization engines: <strong>Keycloak AuthZ</strong> · <strong>OPA</strong> · <strong>Cedar</strong>
              </p>
            </div>
          </div>

          {authError && <Alert type="error" showIcon message={authError} />}

          <Alert
            type="info"
            showIcon
            message="Keycloak OIDC Authentication (Authorization Code + PKCE)"
            description="Sign in via the lab realm k6-lab. Every allow/deny decision is enforced by the Decision API using the signed Bearer JWT and PostgreSQL facts."
          />

          <div>
            <Button
              type="primary"
              size="large"
              icon={<LogIn size={18} />}
              onClick={() => keycloak.login()}
              style={{
                backgroundColor: THEME.primaryDark,
                border: 'none',
                fontWeight: 600,
                height: 44,
                padding: '0 22px',
              }}
            >
              Sign in with Keycloak (OIDC + PKCE)
            </Button>
          </div>

          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: THEME.textMain, marginBottom: 10 }}>
              Synthetic Lab Accounts
            </div>
            <Table
              size="small"
              bordered
              pagination={false}
              rowKey="username"
              dataSource={LAB_ACCOUNTS}
              columns={columns}
            />
            <p style={{ fontSize: 12, color: THEME.textMuted, marginTop: 8, marginBottom: 0 }}>
              All accounts are synthetic lab identities isolated from real institutional systems (NFR-01).
            </p>
          </div>
        </div>
      </div>
    </ConfigProvider>
  );
}
