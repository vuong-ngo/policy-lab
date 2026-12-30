import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Descriptions, Empty, Spin, Table } from 'antd';
import { ArrowLeft, Edit3 } from 'lucide-react';
import { apiRequest } from '../api/client';
import FlatBadge from './FlatBadge';
import { THEME, formatDateTime, getErrorDetail } from '../theme';

const LEVEL_STYLES = {
  I: { label: 'I — Introduced', bg: THEME.mintSoft, color: THEME.primaryDark },
  R: { label: 'R — Reinforced', bg: THEME.cream, color: THEME.textMain },
  M: { label: 'M — Mastered', bg: THEME.mintBg, color: THEME.primaryDark },
};

export default function SyllabusDetailView({
  syllabusId,
  activeEngine,
  onEngineUpdate,
  onUnauthorized,
  onBack,
  onEdit,
}) {
  const [loading, setLoading] = useState(true);
  const [syllabus, setSyllabus] = useState(null);
  const [forbidden, setForbidden] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const engineRef = useRef(activeEngine);
  engineRef.current = activeEngine;

  const loadDetail = useCallback(async () => {
    if (!syllabusId) return;
    setLoading(true);
    setForbidden(null);
    setErrorMsg('');
    try {
      const detail = await apiRequest(`/api/syllabi/${encodeURIComponent(syllabusId)}`, {
        onUnauthorized,
      });
      setSyllabus(detail);
      if (detail?.authz?.engine && onEngineUpdate) {
        onEngineUpdate(detail.authz.engine);
      }
    } catch (err) {
      if (err.status === 403) {
        setSyllabus(null);
        if (err.data?.engine && onEngineUpdate) {
          onEngineUpdate(err.data.engine);
        }
        setForbidden({
          reason: getErrorDetail(err, 'Access denied by authorization engine.'),
          engine: err.data?.engine || engineRef.current,
          latencyMs: err.data?.latency_ms,
        });
      } else if (err.status !== 401) {
        setErrorMsg(getErrorDetail(err, 'Failed to load syllabus details.'));
      }
    } finally {
      setLoading(false);
    }
  }, [syllabusId, onEngineUpdate, onUnauthorized]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (forbidden) {
    return (
      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: '56px 24px',
          border: `1px solid ${THEME.border}`,
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 56, fontWeight: 800, color: THEME.dangerText, lineHeight: 1 }}>
          403
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, color: THEME.textMain, marginTop: 12 }}>
          Access Denied to {syllabusId}
        </div>
        <div style={{ fontSize: 14, color: THEME.textSub, marginTop: 8 }}>
          Server reason: <strong>{forbidden.reason}</strong>
        </div>
        <div style={{ fontSize: 13, color: THEME.textMuted, marginTop: 6 }}>
          Engine: <code>{String(forbidden.engine).toUpperCase()}</code>
          {forbidden.latencyMs !== undefined && ` · Engine latency: ${forbidden.latencyMs} ms`}
        </div>
        <Button
          icon={<ArrowLeft size={15} />}
          onClick={onBack}
          style={{
            marginTop: 24,
            backgroundColor: THEME.primaryDark,
            color: THEME.surface,
            border: 'none',
            fontWeight: 600,
          }}
        >
          Back to Syllabi
        </Button>
      </div>
    );
  }

  if (errorMsg || !syllabus) {
    return (
      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: 32,
          border: `1px solid ${THEME.border}`,
        }}
      >
        {errorMsg ? <Alert type="error" showIcon message={errorMsg} /> : <Empty description="Syllabus not found" />}
        <Button onClick={onBack} style={{ marginTop: 16 }}>
          Back to Syllabi
        </Button>
      </div>
    );
  }

  const totalHours =
    Number(syllabus.hours_theory || 0) +
    Number(syllabus.hours_practice || 0) +
    Number(syllabus.hours_self_study || 0);
  const totalWeight = (syllabus.assessments || []).reduce(
    (sum, item) => sum + Number(item.weight || 0),
    0
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: '20px 24px',
          border: `1px solid ${THEME.border}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Button
            icon={<ArrowLeft size={16} />}
            onClick={onBack}
            style={{ backgroundColor: THEME.softBtnBg, color: THEME.primaryDark, border: 'none' }}
          />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 18, fontWeight: 700, color: THEME.textMain }}>
                {syllabus.id} — {syllabus.ten}
              </span>
            </div>
            <div style={{ fontSize: 13.5, color: THEME.textSub, marginTop: 4 }}>
              {syllabus.course_code ? `${syllabus.course_code} • ` : ''}
              {syllabus.english_name ? `${syllabus.english_name} • ` : ''}
              Department: <strong>{syllabus.khoa}</strong> &bull; {syllabus.credits ?? 0} credits &bull; Updated:{' '}
              {formatDateTime(syllabus.updated_at)}
            </div>
          </div>
        </div>

        {syllabus.can_edit && (
          <Button
            type="primary"
            icon={<Edit3 size={15} />}
            onClick={() => onEdit(syllabus)}
            style={{ backgroundColor: THEME.primaryDark, border: 'none', fontWeight: 600 }}
          >
            Edit Syllabus
          </Button>
        )}
      </div>

      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: 24,
          border: `1px solid ${THEME.border}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          minWidth: 0,
        }}
      >
        {/* Section 1: Course Information */}
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 10 }}>
            1. Course Information
          </div>
          <Descriptions bordered size="small" column={{ xs: 1, sm: 2, md: 2 }}>
            <Descriptions.Item label="Course Code">{syllabus.course_code || '—'}</Descriptions.Item>
            <Descriptions.Item label="Syllabus ID">{syllabus.id}</Descriptions.Item>
            <Descriptions.Item label="Course Title">{syllabus.ten || '—'}</Descriptions.Item>
            <Descriptions.Item label="English Name">{syllabus.english_name || '—'}</Descriptions.Item>
            <Descriptions.Item label="Knowledge Block">{syllabus.knowledge_block || '—'}</Descriptions.Item>
            <Descriptions.Item label="Course Type">
              {syllabus.course_type === 'elective' ? 'Elective' : 'Required'}
            </Descriptions.Item>
            <Descriptions.Item label="Degree Level">{syllabus.degree_level || '—'}</Descriptions.Item>
            <Descriptions.Item label="Major">{syllabus.major || '—'}</Descriptions.Item>
            <Descriptions.Item label="Semester">{syllabus.semester || '—'}</Descriptions.Item>
            <Descriptions.Item label="Credits">{syllabus.credits ?? 0}</Descriptions.Item>
            <Descriptions.Item label="Hour Allocation" span={2}>
              Theory: <strong>{syllabus.hours_theory ?? 0}</strong> · Practice:{' '}
              <strong>{syllabus.hours_practice ?? 0}</strong> · Self-study:{' '}
              <strong>{syllabus.hours_self_study ?? 0}</strong> (Total: <strong>{totalHours}</strong> periods)
            </Descriptions.Item>
            <Descriptions.Item label="Room & Equipment" span={2}>
              {syllabus.room_equipment || '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Prerequisite">{syllabus.prerequisite || '—'}</Descriptions.Item>
            <Descriptions.Item label="Corequisite">{syllabus.corequisite || '—'}</Descriptions.Item>
            <Descriptions.Item label="Subsequent Course" span={2}>
              {syllabus.subsequent_course || '—'}
            </Descriptions.Item>
          </Descriptions>
        </div>

        {/* Section 2: Department & Lecturers */}
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 10 }}>
            2. Department &amp; Lecturers
          </div>
          <Descriptions bordered size="small" column={{ xs: 1, sm: 2, md: 3 }}>
            <Descriptions.Item label="Managing Department">
              {syllabus.khoa_ten || syllabus.khoa || '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Authoring Lecturer">
              {syllabus.compiled_by || '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Responsible Lecturer">
              {syllabus.responsible_lecturer || '—'}
            </Descriptions.Item>
          </Descriptions>
        </div>

        {/* Section 3: Course Summary */}
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 6 }}>
            3. Course Summary
          </div>
          <div style={{ fontSize: 14, color: THEME.textSub, lineHeight: 1.65 }}>
            {syllabus.summary || syllabus.noi_dung || '—'}
          </div>
        </div>

        {/* Section 4: Course Objectives & Learning Outcomes (CLOs) */}
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 6 }}>
            4. Course Objectives &amp; Learning Outcomes (CLOs)
          </div>
          <div style={{ fontSize: 14, color: THEME.textSub, lineHeight: 1.65, marginBottom: 12 }}>
            {syllabus.objectives || '—'}
          </div>
          <Table
            bordered
            pagination={false}
            scroll={{ x: 'max-content' }}
            rowKey={(rec, idx) => `${rec.code}-${idx}`}
            dataSource={syllabus.clos || []}
            locale={{ emptyText: <Empty description="No CLOs defined" /> }}
            columns={[
              { title: 'CLO Code', dataIndex: 'code', width: 110, render: (t) => <b>{t}</b> },
              { title: 'Description', dataIndex: 'description', render: (t) => <div style={{ minWidth: 220 }}>{t}</div> },
            ]}
          />
        </div>

        {/* Section 5: CLO-PLO Matrix */}
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 10 }}>
            5. CLO–PLO Alignment Matrix
          </div>
          <Table
            bordered
            pagination={false}
            scroll={{ x: 'max-content' }}
            rowKey={(rec, idx) => `${rec.clo}-${rec.plo}-${idx}`}
            dataSource={syllabus.clo_plo_matrix || []}
            locale={{ emptyText: <Empty description="No CLO–PLO mappings defined" /> }}
            columns={[
              { title: 'Course Outcome (CLO)', dataIndex: 'clo', width: 180, render: (t) => <b>{t}</b> },
              { title: 'Program Outcome (PLO)', dataIndex: 'plo', width: 180, render: (t) => <b>{t}</b> },
              {
                title: 'Contribution Level',
                dataIndex: 'level',
                width: 180,
                align: 'center',
                render: (lvl) => {
                  const st = LEVEL_STYLES[lvl] || LEVEL_STYLES.I;
                  return <FlatBadge label={st.label} bg={st.bg} color={st.color} />;
                },
              },
            ]}
          />
        </div>

        {/* Section 6: Textbooks & References */}
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 10 }}>
            6. Textbooks &amp; References
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            <div style={{ padding: 14, borderRadius: 8, border: `1px solid ${THEME.border}`, backgroundColor: THEME.mintSoft }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: THEME.primaryDark, marginBottom: 8 }}>
                Primary Textbooks
              </div>
              {(syllabus.textbooks || []).length === 0 ? (
                <div style={{ fontSize: 13.5, color: THEME.textMuted }}>None</div>
              ) : (
                <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: THEME.textSub, lineHeight: 1.65 }}>
                  {syllabus.textbooks.map((item, idx) => (
                    <li key={`tb-${idx}`}>{item}</li>
                  ))}
                </ol>
              )}
            </div>
            <div style={{ padding: 14, borderRadius: 8, border: `1px solid ${THEME.border}`, backgroundColor: THEME.surface }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: THEME.textMain, marginBottom: 8 }}>
                Secondary References
              </div>
              {(syllabus.references || []).length === 0 ? (
                <div style={{ fontSize: 13.5, color: THEME.textMuted }}>None</div>
              ) : (
                <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: THEME.textSub, lineHeight: 1.65 }}>
                  {syllabus.references.map((item, idx) => (
                    <li key={`ref-${idx}`}>{item}</li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>

        {/* Section 7: Assessments */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain }}>
              7. Assessment Methods
            </span>
            {(syllabus.assessments || []).length > 0 && (
              <FlatBadge
                label={`Total: ${totalWeight}%`}
                bg={THEME.mintBg}
                color={THEME.primaryDark}
              />
            )}
          </div>
          <Table
            bordered
            pagination={false}
            scroll={{ x: 'max-content' }}
            rowKey={(rec, idx) => `${rec.name}-${idx}`}
            dataSource={syllabus.assessments || []}
            locale={{ emptyText: <Empty description="No assessments defined" /> }}
            columns={[
              { title: 'Component', dataIndex: 'name', render: (t) => <b style={{ display: 'inline-block', minWidth: 160 }}>{t}</b> },
              { title: 'Weight (%)', dataIndex: 'weight', width: 120, align: 'center', render: (w) => `${w}%` },
              { title: 'Description', dataIndex: 'description', render: (t) => <div style={{ minWidth: 200 }}>{t}</div> },
            ]}
          />
        </div>

        {/* Section 8: Weekly Teaching Plan */}
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 10 }}>
            8. Weekly Teaching Plan
          </div>
          <Table
            bordered
            pagination={false}
            scroll={{ x: 'max-content' }}
            rowKey={(rec, idx) => `${rec.week}-${idx}`}
            dataSource={syllabus.weekly_plan || []}
            locale={{ emptyText: <Empty description="No weekly plan defined" /> }}
            columns={[
              { title: 'Week', dataIndex: 'week', width: 90, align: 'center', render: (w) => <b>Week {w}</b> },
              { title: 'Topic', dataIndex: 'topic', render: (t) => <div style={{ minWidth: 200 }}>{t}</div> },
              { title: 'Activities', dataIndex: 'activities', width: 260 },
            ]}
          />
        </div>

        {/* Section 9: Compilation & Approval */}
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 10 }}>
            9. Compilation &amp; Approval
          </div>
          <Descriptions bordered size="small" column={{ xs: 1, sm: 2, md: 3 }}>
            <Descriptions.Item label="Compiled Date">{syllabus.compiled_date || '—'}</Descriptions.Item>
            <Descriptions.Item label="Approved Date">{syllabus.approved_date || '—'}</Descriptions.Item>
            <Descriptions.Item label="Approver">{syllabus.approver_name || '—'}</Descriptions.Item>
            <Descriptions.Item label="Last Updated By">{syllabus.updated_by || '—'}</Descriptions.Item>
            <Descriptions.Item label="Last Updated At" span={2}>
              {formatDateTime(syllabus.updated_at)}
            </Descriptions.Item>
          </Descriptions>
        </div>
      </div>
    </div>
  );
}
