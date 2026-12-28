export const THEME = {
  primaryDark: '#457A4C',
  primaryMid: '#64B37C',
  primaryLight: '#93D486',
  mintBg: '#DCEFC4',
  mintSoft: '#EEF5E6',
  cream: '#F0EFE0',
  peach: '#FFBB91',
  peachText: '#4A250B',
  roseSoft: '#EECAC1',
  dangerBg: '#FECACA',
  dangerText: '#991B1B',
  trashAccent: '#D97B43',
  bgApp: '#F5F7F5',
  surface: '#FFFFFF',
  border: '#E2E8F0',
  textMain: '#0F172A',
  textSub: '#475569',
  textMuted: '#64748B',
};

export const STATUS_CONFIG = {
  draft: {
    label: 'Draft',
    bg: THEME.roseSoft,
    color: '#1E293B',
    barColor: THEME.cream,
  },
  pending: {
    label: 'Pending Approval',
    bg: THEME.peach,
    color: THEME.peachText,
    barColor: THEME.peach,
  },
  approved: {
    label: 'Approved',
    bg: THEME.mintBg,
    color: THEME.primaryDark,
    barColor: THEME.primaryDark,
  },
};

export const AUTH_ENGINES = [
  { value: 'opa', label: 'OPA (Rego / HTTP)' },
  { value: 'cedar', label: 'Cedar (Rust / HTTP)' },
  { value: 'keycloak', label: 'Keycloak AuthZ (UMA / RPT)' },
];

export const ROLE_LABELS = {
  giang_vien: 'Lecturer',
  truong_khoa: 'Department Head',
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
    if (Array.isArray(data.detail) && data.detail.length > 0) {
      return data.detail
        .map((item) => item?.msg || JSON.stringify(item))
        .join('; ');
    }
  }
  return err.message || fallback;
}
