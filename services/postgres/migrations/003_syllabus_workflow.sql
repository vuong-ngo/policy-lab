-- Idempotent migration: add syllabus workflow status, versioning, history table and truong_khoa role/users.
ALTER TABLE app_user DROP CONSTRAINT IF EXISTS app_user_role_check;
ALTER TABLE app_user
    ADD CONSTRAINT app_user_role_check CHECK (role IN ('giang_vien', 'sinh_vien', 'truong_khoa'));

INSERT INTO app_user (username, ho_ten, role, khoa_ma) VALUES
    ('truong_khoa_cntt', 'Trưởng khoa CNTT', 'truong_khoa', 'CNTT'),
    ('truong_khoa_toan', 'Trưởng khoa Toán - Tin', 'truong_khoa', 'TOAN')
ON CONFLICT (username) DO NOTHING;

ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'draft';
ALTER TABLE syllabus DROP CONSTRAINT IF EXISTS syllabus_status_check;
ALTER TABLE syllabus
    ADD CONSTRAINT syllabus_status_check CHECK (status IN ('draft', 'pending', 'approved'));

ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS submitted_by VARCHAR(64);
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ;
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS approved_by VARCHAR(64);
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS rejected_by VARCHAR(64);
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ;
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS reject_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS revision_doc_no VARCHAR(128) NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS revision_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE syllabus ADD COLUMN IF NOT EXISTS revision_semester VARCHAR(64) NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS syllabus_version (
    id BIGSERIAL PRIMARY KEY,
    syllabus_id VARCHAR(64) NOT NULL REFERENCES syllabus(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    snapshot_json JSONB NOT NULL,
    revision_doc_no VARCHAR(128) NOT NULL,
    revision_reason TEXT NOT NULL,
    revision_semester VARCHAR(64) NOT NULL,
    revised_by VARCHAR(64) NOT NULL,
    revised_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_syllabus_version_syllabus
    ON syllabus_version (syllabus_id, version DESC);
