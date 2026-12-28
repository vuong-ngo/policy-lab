import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Empty, Spin, Table } from 'antd';
import { ArrowLeft, Edit3 } from 'lucide-react';
import { apiRequest } from '../api/client';
import FlatBadge from './FlatBadge';
import { THEME, formatDateTime, getErrorDetail } from '../theme';

function normalizeObjectiveText(text) {
  return String(text || '')
    .trim()
    .replace(/^mục tiêu học phần\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function isDuplicateSummary(objectives, noiDung) {
  const a = normalizeObjectiveText(objectives);
  const b = normalizeObjectiveText(noiDung);
  if (!a || !b) return true;
  return a === b;
}

export default function SyllabusDetailView({
  syllabusId,
  activeEngine,
  onUnauthorized,
  onBack,
  onEdit,
}) {
  const [loading, setLoading] = useState(true);
  const [syllabus, setSyllabus] = useState(null);
  const [forbidden, setForbidden] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const loadDetail = useCallback(async () => {
    if (!syllabusId) return;
    setLoading(true);
    setForbidden(null);
    setErrorMsg('');
    try {
      const detail = await apiRequest(`/api/syllabi/${encodeURIComponent(syllabusId)}`, {
        engine: activeEngine,
        onUnauthorized,
      });
      setSyllabus(detail);
    } catch (err) {
      if (err.status === 403) {
        setSyllabus(null);
        setForbidden({
          reason: getErrorDetail(err, 'Access denied by authorization engine.'),
          engine: err.data?.engine || activeEngine,
          latencyMs: err.data?.latency_ms,
        });
      } else if (err.status !== 401) {
        setErrorMsg(getErrorDetail(err, 'Failed to load syllabus details.'));
      }
    } finally {
      setLoading(false);
    }
  }, [syllabusId, activeEngine, onUnauthorized]);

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

  const totalWeight = (syllabus.assessments || []).reduce(
    (sum, a) => sum + Number(a.weight || 0),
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
              Department: <strong>{syllabus.khoa}</strong> &bull; {syllabus.credits ?? 0} credits
              {syllabus.semester ? ` • ${syllabus.semester}` : ''} &bull; Updated:{' '}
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
          gap: 20,
          minWidth: 0,
        }}
      >
        <div
          className="ctdt-meta-grid-3"
          style={{
            padding: 14,
            borderRadius: 8,
            backgroundColor: THEME.mintSoft,
          }}
        >
          <div>
            <div style={{ fontSize: 12, color: THEME.textMuted }}>Prerequisite</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: THEME.textMain }}>
              {syllabus.prerequisite || '—'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: THEME.textMuted }}>Semester</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: THEME.textMain }}>
              {syllabus.semester || '—'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: THEME.textMuted }}>Last Updated By</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: THEME.textMain }}>
              {syllabus.updated_by || '—'}
            </div>
          </div>
        </div>

        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 6 }}>
            1. Course Objectives &amp; Summary
          </div>
          <div style={{ fontSize: 14, color: THEME.textSub, lineHeight: 1.6 }}>
            {syllabus.objectives || syllabus.noi_dung || '—'}
          </div>
          {!isDuplicateSummary(syllabus.objectives, syllabus.noi_dung) && (
            <div style={{ fontSize: 13.5, color: THEME.textMuted, marginTop: 8, lineHeight: 1.6 }}>
              {syllabus.noi_dung}
            </div>
          )}
        </div>

        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 10 }}>
            2. Course Learning Outcomes (CLOs)
          </div>
          <Table
            bordered
            pagination={false}
            scroll={{ x: 'max-content' }}
            rowKey={(rec, idx) => `${rec.code}-${idx}`}
            dataSource={syllabus.clos || []}
            locale={{ emptyText: <Empty description="No CLOs defined" /> }}
            columns={[
              { title: 'Code', dataIndex: 'code', width: 110, render: (t) => <b>{t}</b> },
              { title: 'Description', dataIndex: 'description', render: (t) => <div style={{ minWidth: 220 }}>{t}</div> },
            ]}
          />
        </div>

        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 10 }}>
            3. Weekly Teaching Plan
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

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain }}>
              4. Assessments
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
      </div>
    </div>
  );
}
