import React, { useMemo, useState } from 'react';
import { Button, Empty, Input, Modal, Table, message } from 'antd';
import { apiRequest } from '../api/client';
import FlatBadge from './FlatBadge';
import { THEME, formatDateTime, getErrorDetail } from '../theme';

export default function PendingApprovalView({
  syllabi,
  activeEngine,
  onUnauthorized,
  onOpenDetail,
  onMutated,
}) {
  const [submittingId, setSubmittingId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const pendingList = useMemo(
    () => (syllabi || []).filter((s) => s.status === 'pending'),
    [syllabi]
  );

  const handleApprove = (record) => {
    Modal.confirm({
      title: 'Approve syllabus?',
      content: `Approve ${record.id} (v${record.version ?? 1})?`,
      okText: 'Approve',
      cancelText: 'Cancel',
      okButtonProps: { style: { backgroundColor: THEME.primaryDark, border: 'none' } },
      onOk: async () => {
        setSubmittingId(record.id);
        try {
          await apiRequest(`/api/syllabi/${encodeURIComponent(record.id)}/approve`, {
            method: 'POST',
            engine: activeEngine,
            onUnauthorized,
          });
          message.success(`Approved ${record.id}.`);
          if (onMutated) await onMutated();
        } catch (err) {
          if (err.status !== 401) {
            message.error(getErrorDetail(err, 'Failed to approve syllabus.'));
          }
        } finally {
          setSubmittingId(null);
        }
      },
    });
  };

  const handleConfirmReject = async () => {
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      message.warning('Please enter a rejection reason.');
      return;
    }
    setSubmittingId(rejectTarget.id);
    try {
      await apiRequest(`/api/syllabi/${encodeURIComponent(rejectTarget.id)}/reject`, {
        method: 'POST',
        body: { reason: trimmed },
        engine: activeEngine,
        onUnauthorized,
      });
      message.success(`Returned ${rejectTarget.id} to draft.`);
      setRejectTarget(null);
      setRejectReason('');
      if (onMutated) await onMutated();
    } catch (err) {
      if (err.status !== 401) {
        message.error(getErrorDetail(err, 'Failed to reject syllabus.'));
      }
    } finally {
      setSubmittingId(null);
    }
  };

  const columns = [
    {
      title: 'Code',
      dataIndex: 'id',
      width: 140,
      render: (text) => <span style={{ fontWeight: 600, color: THEME.primaryDark }}>{text}</span>,
    },
    {
      title: 'Syllabus Title',
      dataIndex: 'ten',
      width: 240,
      render: (text, rec) => (
        <a
          onClick={() => onOpenDetail(rec.id)}
          style={{ display: 'inline-block', minWidth: 200, fontWeight: 500, color: THEME.textMain }}
        >
          {text}
        </a>
      ),
    },
    { title: 'Department', dataIndex: 'khoa', width: 110 },
    { title: 'Submitted By', dataIndex: 'submitted_by', width: 150, render: (v) => v || '—' },
    { title: 'Version', dataIndex: 'version', width: 90, align: 'center', render: (v) => `v${v ?? 1}` },
    { title: 'Submitted At', dataIndex: 'submitted_at', width: 165, render: (v) => formatDateTime(v) },
    {
      title: 'Actions',
      key: 'actions',
      width: 210,
      align: 'center',
      render: (_, rec) => {
        if (!rec.can_approve) {
          return <FlatBadge label="View Only" bg={THEME.roseSoft} color={THEME.textSub} minWidth={96} />;
        }
        return (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
            <Button
              size="small"
              loading={submittingId === rec.id}
              onClick={() => handleApprove(rec)}
              style={{ backgroundColor: THEME.mintBg, color: THEME.primaryDark, border: 'none', fontWeight: 600 }}
            >
              Approve
            </Button>
            <Button
              size="small"
              disabled={submittingId === rec.id}
              onClick={() => setRejectTarget(rec)}
              style={{ backgroundColor: THEME.dangerBg, color: THEME.dangerText, border: 'none', fontWeight: 600 }}
            >
              Reject
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div
      style={{
        backgroundColor: THEME.surface,
        borderRadius: 10,
        padding: 24,
        border: `1px solid ${THEME.border}`,
        minWidth: 0,
      }}
    >
      <Table
        bordered
        rowKey="id"
        scroll={{ x: 'max-content' }}
        dataSource={pendingList}
        columns={columns}
        pagination={false}
        locale={{ emptyText: <Empty description="No syllabi are pending approval" /> }}
      />

      <Modal
        title={rejectTarget ? `Reject ${rejectTarget.id}` : 'Reject Syllabus'}
        open={Boolean(rejectTarget)}
        width="min(520px, calc(100vw - 32px))"
        onOk={handleConfirmReject}
        confirmLoading={Boolean(submittingId)}
        onCancel={() => {
          setRejectTarget(null);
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
    </div>
  );
}
