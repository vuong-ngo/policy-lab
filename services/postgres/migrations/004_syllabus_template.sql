-- Idempotent migration: add detailed university syllabus template fields and backfill empty sample rows.
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS course_code VARCHAR(32) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS english_name VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS knowledge_block VARCHAR(128) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS course_type VARCHAR(32) NOT NULL DEFAULT 'required';
ALTER TABLE syllabus DROP CONSTRAINT IF EXISTS syllabus_course_type_check;
ALTER TABLE syllabus
    ADD CONSTRAINT syllabus_course_type_check CHECK (course_type IN ('required', 'elective'));

ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS degree_level VARCHAR(64) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS major VARCHAR(128) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS hours_theory INTEGER NOT NULL DEFAULT 0;
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS hours_practice INTEGER NOT NULL DEFAULT 0;
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS hours_self_study INTEGER NOT NULL DEFAULT 0;
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS room_equipment TEXT NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS subsequent_course TEXT NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS corequisite TEXT NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS summary TEXT NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS clo_plo_matrix JSONB NOT NULL DEFAULT '[]';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS textbooks JSONB NOT NULL DEFAULT '[]';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS references_list JSONB NOT NULL DEFAULT '[]';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS compiled_by VARCHAR(128) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS responsible_lecturer VARCHAR(128) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS compiled_date VARCHAR(32) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS approved_date VARCHAR(32) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS approver_name VARCHAR(128) NOT NULL DEFAULT '';

UPDATE syllabus
SET
    course_code = CASE WHEN course_code = '' THEN 'CNTT301' ELSE course_code END,
    english_name = CASE WHEN english_name = '' THEN 'Information Security' ELSE english_name END,
    knowledge_block = CASE WHEN knowledge_block = '' THEN 'Kiến thức chuyên ngành' ELSE knowledge_block END,
    degree_level = CASE WHEN degree_level = '' THEN 'Đại học' ELSE degree_level END,
    major = CASE WHEN major = '' THEN 'Công nghệ thông tin' ELSE major END,
    hours_theory = CASE WHEN hours_theory = 0 THEN 30 ELSE hours_theory END,
    hours_practice = CASE WHEN hours_practice = 0 THEN 15 ELSE hours_practice END,
    hours_self_study = CASE WHEN hours_self_study = 0 THEN 90 ELSE hours_self_study END,
    room_equipment = CASE WHEN room_equipment = '' THEN 'Phòng máy tính, máy chiếu, hệ thống mạng lab nội bộ' ELSE room_equipment END,
    subsequent_course = CASE WHEN subsequent_course = '' THEN 'Thực hành Bảo mật Hệ thống' ELSE subsequent_course END,
    corequisite = CASE WHEN corequisite = '' THEN 'Thực hành An toàn thông tin' ELSE corequisite END,
    summary = CASE WHEN summary = '' THEN 'Học phần cung cấp kiến thức nền tảng và thực hành về mật mã học, bảo mật hệ thống, xác thực OIDC và kiểm soát truy cập (RBAC/ABAC/ReBAC).' ELSE summary END,
    clo_plo_matrix = CASE
        WHEN jsonb_array_length(clo_plo_matrix) = 0 THEN '[{"clo":"CLO1","plo":"PLO1","level":"I"},{"clo":"CLO2","plo":"PLO2","level":"R"},{"clo":"CLO3","plo":"PLO3","level":"M"}]'::jsonb
        ELSE clo_plo_matrix
    END,
    textbooks = CASE
        WHEN jsonb_array_length(textbooks) = 0 THEN '["Giáo trình An toàn thông tin cơ bản (Tài liệu lưu hành nội bộ Lab K6, 2026).","William Stallings, Cryptography and Network Security: Principles and Practice, Pearson."]'::jsonb
        ELSE textbooks
    END,
    references_list = CASE
        WHEN jsonb_array_length(references_list) = 0 THEN '["OWASP Application Security Verification Standard (ASVS).","NIST Special Publication 800-162: Guide to Attribute Based Access Control (ABAC)."]'::jsonb
        ELSE references_list
    END,
    compiled_by = CASE WHEN compiled_by = '' THEN 'Giảng viên CNTT 01' ELSE compiled_by END,
    responsible_lecturer = CASE WHEN responsible_lecturer = '' THEN 'Giảng viên CNTT 01' ELSE responsible_lecturer END,
    compiled_date = CASE WHEN compiled_date = '' THEN '2026-09-01' ELSE compiled_date END,
    approver_name = CASE WHEN approver_name = '' THEN 'Trưởng khoa CNTT' ELSE approver_name END
WHERE id = 'DC-CNTT-001';

UPDATE syllabus
SET
    course_code = CASE WHEN course_code = '' THEN 'TOAN101' ELSE course_code END,
    english_name = CASE WHEN english_name = '' THEN 'Calculus 1' ELSE english_name END,
    knowledge_block = CASE WHEN knowledge_block = '' THEN 'Kiến thức giáo dục đại cương' ELSE knowledge_block END,
    degree_level = CASE WHEN degree_level = '' THEN 'Đại học' ELSE degree_level END,
    major = CASE WHEN major = '' THEN 'Toán - Tin' ELSE major END,
    hours_theory = CASE WHEN hours_theory = 0 THEN 45 ELSE hours_theory END,
    hours_practice = CASE WHEN hours_practice = 0 THEN 15 ELSE hours_practice END,
    hours_self_study = CASE WHEN hours_self_study = 0 THEN 120 ELSE hours_self_study END,
    room_equipment = CASE WHEN room_equipment = '' THEN 'Phòng học lý thuyết, bảng viết, máy chiếu' ELSE room_equipment END,
    subsequent_course = CASE WHEN subsequent_course = '' THEN 'Giải tích 2; Phương trình vi phân' ELSE subsequent_course END,
    corequisite = CASE WHEN corequisite = '' THEN 'Không có' ELSE corequisite END,
    summary = CASE WHEN summary = '' THEN 'Học phần cung cấp kiến thức cơ bản về giới hạn, phép tính vi phân, tích phân hàm một biến và nhiều biến, chuỗi số và phương trình vi phân.' ELSE summary END,
    clo_plo_matrix = CASE
        WHEN jsonb_array_length(clo_plo_matrix) = 0 THEN '[{"clo":"CLO1","plo":"PLO1","level":"I"},{"clo":"CLO2","plo":"PLO2","level":"R"},{"clo":"CLO3","plo":"PLO2","level":"R"}]'::jsonb
        ELSE clo_plo_matrix
    END,
    textbooks = CASE
        WHEN jsonb_array_length(textbooks) = 0 THEN '["Giáo trình Giải tích 1 (Tài liệu lưu hành nội bộ Lab K6, 2026).","James Stewart, Calculus: Early Transcendentals, Cengage Learning."]'::jsonb
        ELSE textbooks
    END,
    references_list = CASE
        WHEN jsonb_array_length(references_list) = 0 THEN '["Bài tập Giải tích hàm một biến và nhiều biến (Tài liệu tham khảo Lab K6)."]'::jsonb
        ELSE references_list
    END,
    compiled_by = CASE WHEN compiled_by = '' THEN 'Giảng viên Toán 01' ELSE compiled_by END,
    responsible_lecturer = CASE WHEN responsible_lecturer = '' THEN 'Giảng viên Toán 01' ELSE responsible_lecturer END,
    compiled_date = CASE WHEN compiled_date = '' THEN '2026-09-01' ELSE compiled_date END,
    approver_name = CASE WHEN approver_name = '' THEN 'Trưởng khoa Toán - Tin' ELSE approver_name END
WHERE id = 'DC-TOAN-001';
