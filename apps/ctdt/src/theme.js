export const THEME = {
  primaryDark: '#457A4C',
  primaryMid: '#64B37C',
  primaryLight: '#93D486',
  approvedText: '#143A1C',
  draftText: '#1E293B',
  mintBg: '#DCEFC4',
  mintSoft: '#EEF5E6',
  softBtnBg: '#EDF3EA',
  tableHeaderBg: '#F8FAF8',
  subtlePanelBg: '#FAFBF9',
  neutralBtnBg: '#F1F5F9',
  cream: '#F0EFE0',
  peach: '#FFBB91',
  peachText: '#4A250B',
  roseSoft: '#EECAC1',
  dangerSoft: '#FEF2F2',
  dangerBg: '#FECACA',
  dangerText: '#991B1B',
  trashAccent: '#D97B43',
  bgApp: '#F5F7F5',
  surface: '#FFFFFF',
  border: '#E2E8F0',
  timelineLine: '#CBD5E1',
  textMain: '#0F172A',
  textSub: '#475569',
  textMuted: '#64748B',
  sidebarDivider: 'rgba(220, 239, 196, 0.22)',
  sidebarLmsBg: 'rgba(220, 239, 196, 0.14)',
  sidebarMuted: 'rgba(220, 239, 196, 0.75)',
  sidebarSub: 'rgba(220, 239, 196, 0.85)',
  cardShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
  loginShadow: '0 4px 16px rgba(15, 23, 42, 0.06)',
  stickyShadow: '0 -2px 8px rgba(15, 23, 42, 0.05)',
};

export const ANTD_THEME = {
  token: {
    colorPrimary: THEME.primaryDark,
    colorInfo: THEME.primaryDark,
    colorInfoBg: THEME.mintSoft,
    colorInfoBorder: THEME.mintBg,
    colorLink: THEME.primaryDark,
    colorLinkHover: THEME.primaryMid,
    colorLinkActive: THEME.primaryDark,
    colorSuccess: THEME.primaryDark,
    colorSuccessBg: THEME.mintSoft,
    colorSuccessBorder: THEME.mintBg,
    colorWarning: THEME.trashAccent,
    colorWarningBg: THEME.cream,
    colorWarningBorder: THEME.peach,
    colorError: THEME.dangerText,
    colorErrorBg: THEME.dangerSoft,
    colorErrorBorder: THEME.dangerBg,
    colorTextBase: THEME.textMain,
    colorBorder: THEME.border,
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    fontSize: 14,
    borderRadius: 8,
  },
  components: {
    Alert: {
      colorInfoBg: THEME.mintSoft,
      colorInfoBorder: THEME.mintBg,
      colorSuccessBg: THEME.mintSoft,
      colorSuccessBorder: THEME.mintBg,
      colorWarningBg: THEME.cream,
      colorWarningBorder: THEME.peach,
      colorErrorBg: THEME.dangerSoft,
      colorErrorBorder: THEME.dangerBg,
    },
    Button: {
      defaultBorderColor: 'transparent',
      primaryShadow: 'none',
      defaultShadow: 'none',
    },
    Table: {
      headerBg: THEME.tableHeaderBg,
      headerColor: THEME.textMain,
    },
    Tabs: {
      inkBarColor: THEME.primaryDark,
      itemSelectedColor: THEME.primaryDark,
      itemHoverColor: THEME.primaryMid,
    },
  },
};

export const AUTH_ENGINES = [
  { value: 'opa', label: 'OPA (Rego / HTTP)' },
  { value: 'cedar', label: 'Cedar (Rust / HTTP)' },
  { value: 'keycloak', label: 'Keycloak AuthZ (UMA / RPT)' },
];

export const ROLE_LABELS = {
  giang_vien: 'Lecturer',
  sinh_vien: 'Student',
};

export function getRoleLabel(role) {
  return ROLE_LABELS[role] || role || 'Unknown';
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getErrorDetail(err, fallback = 'Request failed.') {
  if (!err) return fallback;
  const data = err.data;
  if (data && typeof data === 'object') {
    if (typeof data.reason === 'string' && data.reason.trim()) return data.reason;
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail;
    if (data.detail && typeof data.detail === 'object' && !Array.isArray(data.detail)) {
      if (typeof data.detail.detail === 'string' && data.detail.detail.trim()) {
        return data.detail.detail;
      }
      if (typeof data.detail.reason === 'string' && data.detail.reason.trim()) {
        return data.detail.reason;
      }
      if (typeof data.detail.reason_code === 'string' && data.detail.reason_code.trim()) {
        return data.detail.reason_code;
      }
    }
    if (Array.isArray(data.detail) && data.detail.length > 0) {
      return data.detail
        .map((item) => item?.msg || JSON.stringify(item))
        .join('; ');
    }
  }
  return typeof err.message === 'string' && err.message.trim() ? err.message : fallback;
}
