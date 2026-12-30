-- Standalone PostgreSQL schema for CTDT (Syllabus Management System).
-- Completely independent from Policy Lab's authorization facts & audit database.

CREATE TABLE IF NOT EXISTS khoa (
    ma VARCHAR(32) PRIMARY KEY,
    ten VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS syllabus (
    id VARCHAR(64) PRIMARY KEY,
    khoa_ma VARCHAR(32) NOT NULL REFERENCES khoa(ma) ON UPDATE CASCADE,
    ten VARCHAR(255) NOT NULL,
    noi_dung TEXT NOT NULL DEFAULT '',
    credits INTEGER NOT NULL DEFAULT 0,
    semester VARCHAR(64) NOT NULL DEFAULT '',
    course_code VARCHAR(32) NOT NULL DEFAULT '',
    english_name VARCHAR(255) NOT NULL DEFAULT '',
    knowledge_block VARCHAR(128) NOT NULL DEFAULT '',
    course_type VARCHAR(32) NOT NULL DEFAULT 'required' CHECK (course_type IN ('required', 'elective')),
    degree_level VARCHAR(64) NOT NULL DEFAULT '',
    major VARCHAR(128) NOT NULL DEFAULT '',
    hours_theory INTEGER NOT NULL DEFAULT 0,
    hours_practice INTEGER NOT NULL DEFAULT 0,
    hours_self_study INTEGER NOT NULL DEFAULT 0,
    room_equipment TEXT NOT NULL DEFAULT '',
    prerequisite TEXT NOT NULL DEFAULT '',
    subsequent_course TEXT NOT NULL DEFAULT '',
    corequisite TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL DEFAULT '',
    objectives TEXT NOT NULL DEFAULT '',
    clos JSONB NOT NULL DEFAULT '[]',
    clo_plo_matrix JSONB NOT NULL DEFAULT '[]',
    textbooks JSONB NOT NULL DEFAULT '[]',
    references_list JSONB NOT NULL DEFAULT '[]',
    weekly_plan JSONB NOT NULL DEFAULT '[]',
    assessments JSONB NOT NULL DEFAULT '[]',
    compiled_by VARCHAR(128) NOT NULL DEFAULT '',
    responsible_lecturer VARCHAR(128) NOT NULL DEFAULT '',
    compiled_date VARCHAR(32) NOT NULL DEFAULT '',
    approved_date VARCHAR(32) NOT NULL DEFAULT '',
    approver_name VARCHAR(128) NOT NULL DEFAULT '',
    updated_by VARCHAR(64),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
