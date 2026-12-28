import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Empty, Input, Modal, Spin, Table, Tabs, Timeline, message } from 'antd';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import FlatBadge from './FlatBadge';
import { STATUS_CONFIG, THEME, formatDateTime, getErrorDetail } from '../theme';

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
  onMutated,
}) {
  const [loading, setLoading] = useState(true);
  const [syllabus, setSyllabus] = useState(null);
  const [versions, setVersions] = useState([]);
  const [versionsError, setVersionsError] = useState('');
  const [forbidden, setForbidden] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const [reviseOpen, setReviseOpen] = useState(false);
  const [reviseDocNo, setReviseDocNo] = useState('');
  const [reviseReason, setReviseReason] = useState('');
  const [reviseSemester, setReviseSemester] = useState('');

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
      setVersionsError('');
      try {
        const verRes = await apiRequest(
          `/api/syllabi/${encodeURIComponent(syllabusId)}/versions`,
          { engine: activeEngine, onUnauthorized }
        );
        setVersions(verRes.items || []);
      } catch (verErr) {
        setVersions([]);
        if (verErr.status !== 401) {
          setVersionsError(getErrorDetail(verErr, 'Failed to load version history.'));
        }
      }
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

  const runAction = async (endpoint, body, successText) => {
    setSubmitting(true);
    try {
      await apiRequest(`/api/syllabi/${encodeURIComponent(syllabusId)}/${endpoint}`, {
        method: 'POST',
        body,
        engine: activeEngine,
        onUnauthorized,
      });
      message.success(successText);
      await loadDetail();
      if (onMutated) await onMutated();
      return true;
    } catch (err) {
      if (err.status !== 401) {
        message.error(getErrorDetail(err, `Failed to execute ${endpoint}.`));
      }
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitForApproval = () => {
    Modal.confirm({
      title: 'Submit syllabus for approval?',
      content: `Submit ${syllabus.id} to the Department Head for review. Editing will be locked while pending.`,
      okText: 'Submit',
      cancelText: 'Cancel',
      okButtonProps: { style: { backgroundColor: THEME.primaryDark, border: 'none' } },
      onOk: () => runAction('submit', null, 'Syllabus submitted for approval.'),
    });
  };

  const handleApprove = () => {
    Modal.confirm({
      title: 'Approve syllabus?',
      content: `Approve ${syllabus.id} (v${syllabus.version})?`,
      okText: 'Approve',
      cancelText: 'Cancel',
      okButtonProps: { style: { backgroundColor: THEME.primaryDark, border: 'none' } },
      onOk: () => runAction('approve', null, 'Syllabus approved.'),
    });
  };

  const handleConfirmReject = async () => {
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      message.warning('Please enter a rejection reason.');
      return;
    }
    const ok = await runAction('reject', { reason: trimmed }, 'Syllabus returned to draft.');
    if (ok) {
      setRejectOpen(false);
      setRejectReason('');
    }
  };

  const handleConfirmRevise = async () => {
    const docNo = reviseDocNo.trim();
    const reason = reviseReason.trim();
    const semester = reviseSemester.trim();
    if (!docNo || !reason || !semester) {
      message.warning('Document number, reason, and effective semester are all required.');
      return;
    }
    const ok = await runAction(
      'revise',
      { doc_no: docNo, reason, semester },
      'Revision opened: previous version archived and syllabus returned to draft.'
    );
    if (ok) {
      setReviseOpen(false);
      setReviseDocNo('');
      setReviseReason('');
      setReviseSemester('');
    }
  };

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

  const cfg = STATUS_CONFIG[syllabus.status] || STATUS_CONFIG.draft;
  const steps = ['draft', 'pending', 'approved'];
  const currentStepIdx = Math.max(0, steps.indexOf(syllabus.status));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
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
              <FlatBadge label={cfg.label} bg={cfg.bg} color={cfg.color} />
              <span style={{ fontSize: 13, color: THEME.textMuted, fontWeight: 600 }}>
                v{syllabus.version ?? 1}
              </span>
            </div>
            <div style={{ fontSize: 13.5, color: THEME.textSub, marginTop: 4 }}>
              Department: <strong>{syllabus.khoa}</strong> &bull; {syllabus.credits ?? 0} credits
              {syllabus.semester ? ` • ${syllabus.semester}` : ''} &bull; Updated:{' '}
              {formatDateTime(syllabus.updated_at)}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {syllabus.can_edit && (
            <Button
              icon={<Edit3 size={15} />}
              disabled={submitting}
              onClick={() => onEdit(syllabus)}
              style={{
                backgroundColor: THEME.softBtnBg,
                color: THEME.primaryDark,
                border: 'none',
                fontWeight: 600,
              }}
            >
              Edit
            </Button>
          )}
          {syllabus.can_submit && (
            <Button
              type="primary"
              icon={<Send size={15} />}
              loading={submitting}
              onClick={handleSubmitForApproval}
              style={{ backgroundColor: THEME.primaryDark, border: 'none', fontWeight: 600 }}
            >
              Submit for Approval
            </Button>
          )}
          {syllabus.can_approve && (
            <>
              <Button
                icon={<XCircle size={15} />}
                disabled={submitting}
                onClick={() => setRejectOpen(true)}
                style={{
                  backgroundColor: THEME.dangerBg,
                  color: THEME.dangerText,
                  border: 'none',
                  fontWeight: 600,
                }}
              >
                Reject
              </Button>
              <Button
                type="primary"
                icon={<CheckCircle2 size={15} />}
                loading={submitting}
                onClick={handleApprove}
                style={{ backgroundColor: THEME.primaryDark, border: 'none', fontWeight: 600 }}
              >
                Approve
              </Button>
            </>
          )}
          {syllabus.can_revise && (
            <Button
              type="primary"
              icon={<RotateCcw size={15} />}
              disabled={submitting}
              onClick={() => {
                setReviseSemester(syllabus.semester || '');
                setReviseOpen(true);
              }}
              style={{ backgroundColor: THEME.primaryDark, border: 'none', fontWeight: 600 }}
            >
              Open Revision
            </Button>
          )}
        </div>
      </div>

      {syllabus.reject_reason && (
        <Alert
          type="warning"
          showIcon
          message={`Returned to Draft by ${syllabus.rejected_by || 'Department Head'}`}
          description={syllabus.reject_reason}
        />
      )}

      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: '16px 24px',
          border: `1px solid ${THEME.border}`,
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        {[
          { key: 'draft', label: 'Draft' },
          { key: 'pending', label: 'Pending Approval' },
          { key: 'approved', label: 'Approved' },
        ].map((st, idx) => {
          const active = idx <= currentStepIdx;
          return (
            <React.Fragment key={st.key}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    backgroundColor: active ? THEME.primaryDark : THEME.border,
                    color: active ? THEME.surface : THEME.textMuted,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  {idx + 1}
                </div>
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: active ? 600 : 500,
                    color: active ? THEME.textMain : THEME.textMuted,
                  }}
                >
                  {st.label}
                </span>
              </div>
              {idx < 2 && (
                <div
                  style={{
                    flex: 1,
                    height: 2,
                    backgroundColor: idx < currentStepIdx ? THEME.primaryDark : THEME.border,
                  }}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: '12px 24px 24px',
          border: `1px solid ${THEME.border}`,
        }}
      >
        <Tabs
          items={[
            {
              key: 'content',
              label: 'Content',
              children: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 8 }}>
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
                          label={`Total: ${(syllabus.assessments || []).reduce((s, a) => s + Number(a.weight || 0), 0)}%`}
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

                  {(syllabus.submitted_at || syllabus.approved_at || syllabus.revision_doc_no) && (
                    <div
                      className="ctdt-meta-grid-3"
                      style={{
                        padding: 14,
                        borderRadius: 8,
                        border: `1px solid ${THEME.border}`,
                        backgroundColor: THEME.subtlePanelBg,
                      }}
                    >
                      {syllabus.submitted_at && (
                        <div>
                          <div style={{ fontSize: 12, color: THEME.textMuted }}>Last Submitted</div>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: THEME.textMain }}>
                            {syllabus.submitted_by || '—'} · {formatDateTime(syllabus.submitted_at)}
                          </div>
                        </div>
                      )}
                      {syllabus.approved_at && (
                        <div>
                          <div style={{ fontSize: 12, color: THEME.textMuted }}>Last Approved</div>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: THEME.textMain }}>
                            {syllabus.approved_by || '—'} · {formatDateTime(syllabus.approved_at)}
                          </div>
                        </div>
                      )}
                      {syllabus.revision_doc_no && (
                        <div>
                          <div style={{ fontSize: 12, color: THEME.textMuted }}>Revision Reference</div>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: THEME.textMain }}>
                            {syllabus.revision_doc_no} ({syllabus.revision_semester || '—'})
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'history',
              label: `Version History (${versions.length})`,
              children: (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {versionsError && <Alert type="warning" showIcon message={versionsError} />}
                  {versions.length === 0 ? (
                    <Empty description="No archived versions yet. Opening a revision on an approved syllabus records the previous version here." />
                  ) : (
                    <Timeline
                      items={versions.map((v) => ({
                        color: THEME.primaryDark,
                        children: (
                          <div style={{ paddingBottom: 8 }}>
                            <div style={{ fontWeight: 700, color: THEME.textMain }}>
                              Version v{v.version} — Revised by {v.revised_by}
                            </div>
                            <div style={{ fontSize: 12.5, color: THEME.textMuted }}>
                              {formatDateTime(v.revised_at)} &bull; Doc No: <strong>{v.revision_doc_no}</strong> &bull;
                              Effective Semester: <strong>{v.revision_semester}</strong>
                            </div>
                            <div style={{ fontSize: 14, color: THEME.textSub, marginTop: 4 }}>
                              Reason: {v.revision_reason}
                            </div>
                          </div>
                        ),
                      }))}
                    />
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>

      <Modal
        title="Reject Syllabus"
        open={rejectOpen}
        width="min(520px, calc(100vw - 32px))"
        onOk={handleConfirmReject}
        confirmLoading={submitting}
        onCancel={() => {
          setRejectOpen(false);
          setRejectReason('');
        }}
        okText="Confirm Rejection"
        cancelText="Cancel"
        okButtonProps={{ style: { backgroundColor: THEME.dangerText, border: 'none' } }}
      >
        <div style={{ marginBottom: 8, fontSize: 14, color: THEME.textSub }}>
          Enter the reason for returning this syllabus to draft (required):
        </div>
        <Input.TextArea
          rows={4}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Specify required edits before resubmission..."
        />
      </Modal>

      <Modal
        title="Open Revision"
        open={reviseOpen}
        width="min(520px, calc(100vw - 32px))"
        onOk={handleConfirmRevise}
        confirmLoading={submitting}
        onCancel={() => setReviseOpen(false)}
        okText="Archive & Open Revision"
        cancelText="Cancel"
        okButtonProps={{ style: { backgroundColor: THEME.primaryDark, border: 'none' } }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: 13.5, color: THEME.textSub }}>
            Archives the current approved version into version history, increments the version number, and moves the syllabus back to <strong>Draft</strong>.
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Official Document Number *</div>
            <Input
              value={reviseDocNo}
              onChange={(e) => setReviseDocNo(e.target.value)}
              placeholder="e.g., CV-123/CNTT"
            />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Effective Semester *</div>
            <Input
              value={reviseSemester}
              onChange={(e) => setReviseSemester(e.target.value)}
              placeholder="e.g., HK2 2026-2027"
            />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Revision Reason *</div>
            <Input.TextArea
              rows={3}
              value={reviseReason}
              onChange={(e) => setReviseReason(e.target.value)}
              placeholder="Explain why this approved syllabus is being revised..."
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
