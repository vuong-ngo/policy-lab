-- Dữ liệu giả lập khởi tạo ban đầu (seed idempotent) từ data.json đã chuẩn hóa.
-- Không chứa dữ liệu người thật hay tài khoản Moodle thật.

INSERT INTO khoa (ma, ten) VALUES
    ('CNTT', 'Khoa Công nghệ Thông tin'),
    ('TOAN', 'Khoa Toán - Tin')
ON CONFLICT (ma) DO NOTHING;

INSERT INTO app_user (username, ho_ten, role, khoa_ma) VALUES
    ('gv_cntt_01', 'Giảng viên CNTT 01', 'giang_vien', 'CNTT'),
    ('gv_toan_01', 'Giảng viên Toán 01', 'giang_vien', 'TOAN'),
    ('gv_kiem_2khoa', 'Giảng viên kiêm nhiệm 2 Khoa', 'giang_vien', 'CNTT'),
    ('truong_khoa_cntt', 'Trưởng khoa CNTT', 'truong_khoa', 'CNTT'),
    ('truong_khoa_toan', 'Trưởng khoa Toán - Tin', 'truong_khoa', 'TOAN'),
    ('sv_01', 'Sinh viên 01', 'sinh_vien', 'CNTT'),
    ('sv_02', 'Sinh viên 02', 'sinh_vien', 'CNTT'),
    ('sv_huy', 'Sinh viên Đã Hủy Môn', 'sinh_vien', 'CNTT')
ON CONFLICT (username) DO NOTHING;

INSERT INTO user_khoa_phu (username, khoa_ma) VALUES
    ('gv_kiem_2khoa', 'TOAN')
ON CONFLICT (username, khoa_ma) DO NOTHING;

INSERT INTO syllabus (
    id, khoa_ma, ten, noi_dung,
    credits, semester, prerequisite, objectives,
    clos, weekly_plan, assessments, updated_by
) VALUES
    (
        'DC-CNTT-001',
        'CNTT',
        'Đề cương An toàn thông tin',
        'Mục tiêu học phần: Trang bị kiến thức nền tảng về mật mã học, bảo mật hệ thống, kiểm soát truy cập (RBAC/ABAC/ReBAC) và phòng chống tấn công mạng.',
        3,
        'HK1 2026-2027',
        'Mạng máy tính; Hệ điều hành',
        'Trang bị kiến thức nền tảng về mật mã học, bảo mật hệ thống, kiểm soát truy cập (RBAC/ABAC/ReBAC) và phòng chống tấn công mạng.',
        '[{"code":"CLO1","description":"Trình bày được các nguyên lý bảo mật CIA, mối đe dọa và mô hình tấn công cơ bản."},{"code":"CLO2","description":"Áp dụng được mật mã đối xứng, bất đối xứng và hàm băm trong bảo vệ dữ liệu."},{"code":"CLO3","description":"Thiết kế và đánh giá được chính sách kiểm soát truy cập RBAC/ABAC/ReBAC cho ứng dụng."}]',
        '[{"week":1,"topic":"Tổng quan An toàn thông tin và mô hình CIA","activities":"Bài giảng, thảo luận tình huống"},{"week":2,"topic":"Mật mã học cơ bản và quản lý khóa","activities":"Bài giảng, thực hành phòng lab"},{"week":3,"topic":"Xác thực, OIDC và kiểm soát truy cập RBAC/ABAC","activities":"Bài giảng, bài tập phân tích chính sách"}]',
        '[{"name":"Chuyên cần & Bài tập thực hành","weight":20,"description":"Điểm danh và bài lab hàng tuần"},{"name":"Kiểm tra giữa kỳ","weight":30,"description":"Bài thi viết và phân tích chính sách"},{"name":"Thi cuối kỳ","weight":50,"description":"Bài thi tổng hợp cuối học phần"}]',
        'gv_cntt_01'
    ),
    (
        'DC-TOAN-001',
        'TOAN',
        'Đề cương Giải tích',
        'Mục tiêu học phần: Cung cấp kiến thức về giới hạn, vi phân, tích phân hàm một biến và nhiều biến, chuỗi số và phương trình vi phân cơ bản.',
        4,
        'HK1 2026-2027',
        'Không có',
        'Cung cấp kiến thức về giới hạn, vi phân, tích phân hàm một biến và nhiều biến, chuỗi số và phương trình vi phân cơ bản.',
        '[{"code":"CLO1","description":"Tính được giới hạn, đạo hàm và khảo sát hàm số một biến và nhiều biến."},{"code":"CLO2","description":"Vận dụng được tích phân xác định, tích phân bội và chuỗi số vào bài toán kỹ thuật."},{"code":"CLO3","description":"Giải được các phương trình vi phân cấp 1 và cấp 2 cơ bản."}]',
        '[{"week":1,"topic":"Hàm số, dãy số và giới hạn","activities":"Bài giảng, bài tập trên lớp"},{"week":2,"topic":"Đạo hàm, vi phân và ứng dụng cực trị","activities":"Bài giảng, thảo luận nhóm"},{"week":3,"topic":"Tích phân xác định và chuỗi số","activities":"Bài giảng, bài tập về nhà"}]',
        '[{"name":"Chuyên cần & Bài tập","weight":10,"description":"Bài tập tuần và tham gia lớp học"},{"name":"Kiểm tra giữa kỳ","weight":30,"description":"Bài thi tự luận giữa kỳ"},{"name":"Thi cuối kỳ","weight":60,"description":"Bài thi tự luận cuối học phần"}]',
        'gv_toan_01'
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO course (id, ten, noi_dung, updated_by) VALUES
    (
        'LMS-ATTT01',
        'An toàn thông tin (K6 Lab)',
        'Tuần 1: Tổng quan An toàn thông tin. Tuần 2: Mô hình phân quyền RBAC, ABAC và chính sách OPA/Cedar/Keycloak.',
        'gv_cntt_01'
    ),
    (
        'LMS-GT01',
        'Giải tích 1 (K6 Lab)',
        'Chương 1: Hàm số và giới hạn. Chương 2: Đạo hàm, vi phân và ứng dụng trong bài toán tối ưu.',
        'gv_toan_01'
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO course_instructor (course_id, username) VALUES
    ('LMS-ATTT01', 'gv_cntt_01'),
    ('LMS-GT01', 'gv_toan_01')
ON CONFLICT (course_id, username) DO NOTHING;

INSERT INTO enrollment (course_id, username, status) VALUES
    ('LMS-ATTT01', 'sv_01', 'active'),
    ('LMS-ATTT01', 'sv_huy', 'cancelled'),
    ('LMS-GT01', 'sv_02', 'active')
ON CONFLICT (course_id, username) DO NOTHING;
