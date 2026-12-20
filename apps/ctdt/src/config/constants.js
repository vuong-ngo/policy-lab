export const ENGINES = [
  {
    id: 'opa',
    label: 'OPA',
    fullName: 'OPA (Rego)',
    desc: 'Policy-as-code declarative Rego đánh giá dữ kiện trực tiếp từ PostgreSQL.',
  },
  {
    id: 'cedar',
    label: 'Cedar',
    fullName: 'Cedar (Rust)',
    desc: 'Policy engine định kiểu mạnh biên dịch Rust với kiểm tra schema nghiêm ngặt.',
  },
  {
    id: 'keycloak',
    label: 'Keycloak',
    fullName: 'Keycloak (UMA)',
    desc: 'Authorization Services chuẩn OAuth2/UMA tích hợp trực tiếp máy chủ danh tính.',
  },
];

export const LAB_ACCOUNTS = [
  {
    username: 'gv_cntt_01',
    role: 'Giảng viên',
    roleKey: 'giang_vien',
    khoa: 'CNTT',
    note: 'Phụ trách LMS-ATTT01, xem/sửa DC-CNTT-001',
  },
  {
    username: 'gv_toan_01',
    role: 'Giảng viên',
    roleKey: 'giang_vien',
    khoa: 'TOAN',
    note: 'Phụ trách LMS-GT01, xem/sửa DC-TOAN-001',
  },
  {
    username: 'gv_kiem_2khoa',
    role: 'Giảng viên',
    roleKey: 'giang_vien',
    khoa: 'CNTT (phụ: TOAN)',
    note: 'Ca biên CT06 — chỉ Khoa chính được sửa',
  },
  {
    username: 'sv_01',
    role: 'Sinh viên',
    roleKey: 'sinh_vien',
    khoa: 'CNTT',
    note: 'Ghi danh active LMS-ATTT01 (chỉ xem)',
  },
  {
    username: 'sv_02',
    role: 'Sinh viên',
    roleKey: 'sinh_vien',
    khoa: 'CNTT',
    note: 'Ghi danh active LMS-GT01 (chưa vào ATTT01)',
  },
  {
    username: 'sv_huy',
    role: 'Sinh viên',
    roleKey: 'sinh_vien',
    khoa: 'CNTT',
    note: 'Ca biên LM03 — đã hủy ghi danh LMS-ATTT01',
  },
];

export const SRS_MATRIX = [
  {
    fr: 'FR-01',
    desc: 'Giảng viên xem/sửa đề cương thuộc Khoa chính',
    test: 'Vào Đề cương, thử GET/PUT DC-CNTT-001 (gv_cntt_01) hoặc DC-TOAN-001 (gv_toan_01).',
    targetTab: 'syllabi',
  },
  {
    fr: 'FR-02',
    desc: 'Từ chối thao tác đề cương ngoài Khoa hoặc vai trò SV (CT06)',
    test: 'Mở/sửa DC-TOAN-001 bằng gv_cntt_01, gv_kiem_2khoa hoặc sv_01 → nhận HTTP 403.',
    targetTab: 'syllabi',
  },
  {
    fr: 'FR-03',
    desc: 'Sinh viên chỉ xem môn học đã ghi danh (active)',
    test: 'sv_01 vào LMS-ATTT01 → 200 OK; sv_02 vào LMS-GT01 → 200 OK.',
    targetTab: 'courses',
  },
  {
    fr: 'FR-04',
    desc: 'Từ chối SV chưa ghi danh, đã hủy môn, hoặc sửa môn',
    test: 'sv_02 hoặc sv_huy mở LMS-ATTT01 → 403; sv_01 thử PUT LMS-ATTT01 → 403.',
    targetTab: 'courses',
  },
  {
    fr: 'FR-05',
    desc: 'Giảng viên chỉ xem/sửa môn học được phân công',
    test: 'gv_cntt_01 mở/sửa LMS-ATTT01 → 200 OK; mở LMS-GT01 → 403.',
    targetTab: 'courses',
  },
  {
    fr: 'FR-07',
    desc: 'Nhật ký quyết định đủ 8 trường + 3 mốc độ trễ (A / B / C)',
    test: 'Theo dõi trực tiếp tại mục Nhật ký quyết định (IF-05).',
    targetTab: 'logs',
  },
  {
    fr: 'FR-08',
    desc: 'So sánh độ trễ p50 / p90 / p95 giữa 3 engine',
    test: 'Xem biểu đồ và bảng số liệu tại mục Hiệu năng P95.',
    targetTab: 'benchmark',
  },
];

export function getInitials(nameOrUsername) {
  if (!nameOrUsername) return 'U';
  const parts = String(nameOrUsername).trim().split(/[\s_]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}
