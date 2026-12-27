-- Idempotent migration: add structured syllabus fields and backfill empty sample rows.
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS credits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS semester VARCHAR(64) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS prerequisite TEXT NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS objectives TEXT NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS clos JSONB NOT NULL DEFAULT '[]';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS weekly_plan JSONB NOT NULL DEFAULT '[]';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS assessments JSONB NOT NULL DEFAULT '[]';

UPDATE syllabus
SET
    credits = CASE WHEN credits = 0 THEN 3 ELSE credits END,
    semester = CASE WHEN semester = '' THEN 'HK1 2026-2027' ELSE semester END,
    prerequisite = CASE WHEN prerequisite = '' THEN 'Mạng máy tính; Hệ điều hành' ELSE prerequisite END,
    objectives = CASE
        WHEN objectives = '' THEN 'Trang bị kiến thức nền tảng về mật mã học, bảo mật hệ thống, kiểm soát truy cập (RBAC/ABAC/ReBAC) và phòng chống tấn công mạng.'
        ELSE objectives
    END,
    clos = CASE
        WHEN jsonb_array_length(clos) = 0 THEN '[{"code":"CLO1","description":"Trình bày được các nguyên lý bảo mật CIA, mối đe dọa và mô hình tấn công cơ bản."},{"code":"CLO2","description":"Áp dụng được mật mã đối xứng, bất đối xứng và hàm băm trong bảo vệ dữ liệu."},{"code":"CLO3","description":"Thiết kế và đánh giá được chính sách kiểm soát truy cập RBAC/ABAC/ReBAC cho ứng dụng."}]'::jsonb
        ELSE clos
    END,
    weekly_plan = CASE
        WHEN jsonb_array_length(weekly_plan) = 0 THEN '[{"week":1,"topic":"Tổng quan An toàn thông tin và mô hình CIA","activities":"Bài giảng, thảo luận tình huống"},{"week":2,"topic":"Mật mã học cơ bản và quản lý khóa","activities":"Bài giảng, thực hành phòng lab"},{"week":3,"topic":"Xác thực, OIDC và kiểm soát truy cập RBAC/ABAC","activities":"Bài giảng, bài tập phân tích chính sách"}]'::jsonb
        ELSE weekly_plan
    END,
    assessments = CASE
        WHEN jsonb_array_length(assessments) = 0 THEN '[{"name":"Chuyên cần & Bài tập thực hành","weight":20,"description":"Điểm danh và bài lab hàng tuần"},{"name":"Kiểm tra giữa kỳ","weight":30,"description":"Bài thi viết và phân tích chính sách"},{"name":"Thi cuối kỳ","weight":50,"description":"Bài thi tổng hợp cuối học phần"}]'::jsonb
        ELSE assessments
    END
WHERE id = 'DC-CNTT-001';

UPDATE syllabus
SET
    credits = CASE WHEN credits = 0 THEN 4 ELSE credits END,
    semester = CASE WHEN semester = '' THEN 'HK1 2026-2027' ELSE semester END,
    prerequisite = CASE WHEN prerequisite = '' THEN 'Không có' ELSE prerequisite END,
    objectives = CASE
        WHEN objectives = '' THEN 'Cung cấp kiến thức về giới hạn, vi phân, tích phân hàm một biến và nhiều biến, chuỗi số và phương trình vi phân cơ bản.'
        ELSE objectives
    END,
    clos = CASE
        WHEN jsonb_array_length(clos) = 0 THEN '[{"code":"CLO1","description":"Tính được giới hạn, đạo hàm và khảo sát hàm số một biến và nhiều biến."},{"code":"CLO2","description":"Vận dụng được tích phân xác định, tích phân bội và chuỗi số vào bài toán kỹ thuật."},{"code":"CLO3","description":"Giải được các phương trình vi phân cấp 1 và cấp 2 cơ bản."}]'::jsonb
        ELSE clos
    END,
    weekly_plan = CASE
        WHEN jsonb_array_length(weekly_plan) = 0 THEN '[{"week":1,"topic":"Hàm số, dãy số và giới hạn","activities":"Bài giảng, bài tập trên lớp"},{"week":2,"topic":"Đạo hàm, vi phân và ứng dụng cực trị","activities":"Bài giảng, thảo luận nhóm"},{"week":3,"topic":"Tích phân xác định và chuỗi số","activities":"Bài giảng, bài tập về nhà"}]'::jsonb
        ELSE weekly_plan
    END,
    assessments = CASE
        WHEN jsonb_array_length(assessments) = 0 THEN '[{"name":"Chuyên cần & Bài tập","weight":10,"description":"Bài tập tuần và tham gia lớp học"},{"name":"Kiểm tra giữa kỳ","weight":30,"description":"Bài thi tự luận giữa kỳ"},{"name":"Thi cuối kỳ","weight":60,"description":"Bài thi tự luận cuối học phần"}]'::jsonb
        ELSE assessments
    END
WHERE id = 'DC-TOAN-001';
