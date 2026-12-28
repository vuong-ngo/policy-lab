import React, { useMemo, useState } from 'react';
import { Alert, Button, Input, InputNumber, Table, message } from 'antd';
import { Plus, Save, Send, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import FlatBadge from './FlatBadge';
import { THEME, getErrorDetail } from '../theme';

function withKey(list, prefix) {
  return (list || []).map((item, idx) => ({ ...item, _key: `${prefix}-${idx}-${Date.now()}` }));
}

export default function SyllabusEditView({
  syllabus,
  activeEngine,
  onUnauthorized,
  onCancel,
  onSaved,
}) {
  const [ten, setTen] = useState(syllabus.ten || '');
  const [noiDung, setNoiDung] = useState(syllabus.noi_dung || '');
  const [credits, setCredits] = useState(syllabus.credits ?? 3);
  const [semester, setSemester] = useState(syllabus.semester || '');
  const [prerequisite, setPrerequisite] = useState(syllabus.prerequisite || '');
  const [objectives, setObjectives] = useState(syllabus.objectives || '');
  const [clos, setClos] = useState(() => withKey(syllabus.clos, 'clo'));
  const [weeklyPlan, setWeeklyPlan] = useState(() => withKey(syllabus.weekly_plan, 'wk'));
  const [assessments, setAssessments] = useState(() => withKey(syllabus.assessments, 'as'));
  const [saving, setSaving] = useState(false);

  const totalWeight = useMemo(
    () => assessments.reduce((sum, item) => sum + Number(item.weight || 0), 0),
    [assessments]
  );

  const buildPayload = () => ({
    ten: ten.trim(),
    noi_dung: noiDung,
    credits: Number(credits || 0),
    semester: semester.trim(),
    prerequisite: prerequisite.trim(),
    objectives,
    clos: clos.map(({ code, description }) => ({
      code: String(code || '').trim(),
      description: String(description || '').trim(),
    })),
    weekly_plan: weeklyPlan.map(({ week, topic, activities }) => ({
      week: Number(week || 1),
      topic: String(topic || '').trim(),
      activities: String(activities || '').trim(),
    })),
    assessments: assessments.map(({ name, weight, description }) => ({
      name: String(name || '').trim(),
      weight: Number(weight || 0),
      description: String(description || '').trim(),
    })),
  });

  const handleSave = async (submitAfter) => {
    if (assessments.length > 0 && Math.abs(totalWeight - 100) > 1e-6) {
      message.warning(`Assessment weights must sum to 100% (currently ${totalWeight}%).`);
      return;
    }

    setSaving(true);
    try {
      await apiRequest(`/api/syllabi/${encodeURIComponent(syllabus.id)}`, {
        method: 'PUT',
        body: buildPayload(),
        engine: activeEngine,
        onUnauthorized,
      });
      if (submitAfter) {
        await apiRequest(`/api/syllabi/${encodeURIComponent(syllabus.id)}/submit`, {
          method: 'POST',
          engine: activeEngine,
          onUnauthorized,
        });
        message.success('Syllabus saved and submitted for approval.');
      } else {
        message.success('Draft saved.');
      }
      if (onSaved) await onSaved(syllabus.id);
    } catch (err) {
      if (err.status !== 401) {
        message.error(getErrorDetail(err, 'Failed to save syllabus.'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 72 }}>
      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: 24,
          border: `1px solid ${THEME.border}`,
        }}
      >
        <div style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain, marginBottom: 16 }}>
          1. General Information &amp; Objectives
        </div>
        <div className="ctdt-form-grid-4" style={{ marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Code</div>
            <Input value={syllabus.id} disabled />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Syllabus Title</div>
            <Input value={ten} onChange={(e) => setTen(e.target.value)} />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Credits</div>
            <InputNumber
              min={0}
              max={30}
              style={{ width: '100%' }}
              value={credits}
              onChange={(v) => setCredits(v ?? 0)}
            />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Semester</div>
            <Input value={semester} onChange={(e) => setSemester(e.target.value)} placeholder="e.g., HK1 2026-2027" />
          </div>
        </div>
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Prerequisite</div>
          <Input value={prerequisite} onChange={(e) => setPrerequisite(e.target.value)} />
        </div>
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Objectives</div>
          <Input.TextArea rows={3} value={objectives} onChange={(e) => setObjectives(e.target.value)} />
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Summary Content</div>
          <Input.TextArea rows={3} value={noiDung} onChange={(e) => setNoiDung(e.target.value)} />
        </div>
      </div>

      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: 24,
          border: `1px solid ${THEME.border}`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain }}>
            2. Course Learning Outcomes (CLOs)
          </span>
          <Button
            size="small"
            icon={<Plus size={15} />}
            onClick={() =>
              setClos([
                ...clos,
                { _key: `clo-${Date.now()}`, code: `CLO${clos.length + 1}`, description: '' },
              ])
            }
            style={{ backgroundColor: THEME.softBtnBg, color: THEME.primaryDark, border: 'none', fontWeight: 600 }}
          >
            Add Row
          </Button>
        </div>
        <Table
          bordered
          pagination={false}
          scroll={{ x: 'max-content' }}
          rowKey="_key"
          dataSource={clos}
          columns={[
            {
              title: 'Code',
              dataIndex: 'code',
              width: 120,
              render: (val, rec) => (
                <Input
                  value={val}
                  style={{ minWidth: 90 }}
                  onChange={(e) =>
                    setClos(clos.map((c) => (c._key === rec._key ? { ...c, code: e.target.value } : c)))
                  }
                />
              ),
            },
            {
              title: 'Description',
              dataIndex: 'description',
              render: (val, rec) => (
                <Input
                  value={val}
                  style={{ minWidth: 240 }}
                  onChange={(e) =>
                    setClos(
                      clos.map((c) => (c._key === rec._key ? { ...c, description: e.target.value } : c))
                    )
                  }
                />
              ),
            },
            {
              title: '',
              width: 56,
              align: 'center',
              render: (_, rec) => (
                <Button
                  type="text"
                  icon={<Trash2 size={16} color={THEME.trashAccent} />}
                  onClick={() => setClos(clos.filter((c) => c._key !== rec._key))}
                />
              ),
            },
          ]}
        />
      </div>

      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: 24,
          border: `1px solid ${THEME.border}`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain }}>
            3. Weekly Teaching Plan
          </span>
          <Button
            size="small"
            icon={<Plus size={15} />}
            onClick={() =>
              setWeeklyPlan([
                ...weeklyPlan,
                { _key: `wk-${Date.now()}`, week: weeklyPlan.length + 1, topic: '', activities: '' },
              ])
            }
            style={{ backgroundColor: THEME.softBtnBg, color: THEME.primaryDark, border: 'none', fontWeight: 600 }}
          >
            Add Row
          </Button>
        </div>
        <Table
          bordered
          pagination={false}
          scroll={{ x: 'max-content' }}
          rowKey="_key"
          dataSource={weeklyPlan}
          columns={[
            {
              title: 'Week',
              dataIndex: 'week',
              width: 100,
              render: (val, rec) => (
                <InputNumber
                  min={1}
                  style={{ width: '100%', minWidth: 70 }}
                  value={val}
                  onChange={(v) =>
                    setWeeklyPlan(
                      weeklyPlan.map((w) => (w._key === rec._key ? { ...w, week: v || 1 } : w))
                    )
                  }
                />
              ),
            },
            {
              title: 'Topic',
              dataIndex: 'topic',
              render: (val, rec) => (
                <Input
                  value={val}
                  style={{ minWidth: 200 }}
                  onChange={(e) =>
                    setWeeklyPlan(
                      weeklyPlan.map((w) => (w._key === rec._key ? { ...w, topic: e.target.value } : w))
                    )
                  }
                />
              ),
            },
            {
              title: 'Activities',
              dataIndex: 'activities',
              render: (val, rec) => (
                <Input
                  value={val}
                  style={{ minWidth: 200 }}
                  onChange={(e) =>
                    setWeeklyPlan(
                      weeklyPlan.map((w) =>
                        w._key === rec._key ? { ...w, activities: e.target.value } : w
                      )
                    )
                  }
                />
              ),
            },
            {
              title: '',
              width: 56,
              align: 'center',
              render: (_, rec) => (
                <Button
                  type="text"
                  icon={<Trash2 size={16} color={THEME.trashAccent} />}
                  onClick={() => setWeeklyPlan(weeklyPlan.filter((w) => w._key !== rec._key))}
                />
              ),
            },
          ]}
        />
      </div>

      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: 24,
          border: `1px solid ${THEME.border}`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain }}>
              4. Assessments
            </span>
            <FlatBadge
              label={`Total: ${totalWeight}%`}
              bg={assessments.length === 0 || totalWeight === 100 ? THEME.mintBg : THEME.peach}
              color={assessments.length === 0 || totalWeight === 100 ? THEME.primaryDark : THEME.peachText}
            />
          </div>
          <Button
            size="small"
            icon={<Plus size={15} />}
            onClick={() =>
              setAssessments([
                ...assessments,
                { _key: `as-${Date.now()}`, name: '', weight: 0, description: '' },
              ])
            }
            style={{ backgroundColor: THEME.softBtnBg, color: THEME.primaryDark, border: 'none', fontWeight: 600 }}
          >
            Add Row
          </Button>
        </div>

        {assessments.length > 0 && totalWeight !== 100 && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={`Assessment weights currently sum to ${totalWeight}%. Adjust them to equal 100% before saving.`}
          />
        )}

        <Table
          bordered
          pagination={false}
          scroll={{ x: 'max-content' }}
          rowKey="_key"
          dataSource={assessments}
          columns={[
            {
              title: 'Component',
              dataIndex: 'name',
              render: (val, rec) => (
                <Input
                  value={val}
                  style={{ minWidth: 180 }}
                  onChange={(e) =>
                    setAssessments(
                      assessments.map((a) => (a._key === rec._key ? { ...a, name: e.target.value } : a))
                    )
                  }
                />
              ),
            },
            {
              title: 'Weight (%)',
              dataIndex: 'weight',
              width: 120,
              render: (val, rec) => (
                <InputNumber
                  min={0}
                  max={100}
                  style={{ width: '100%', minWidth: 80 }}
                  value={val}
                  onChange={(v) =>
                    setAssessments(
                      assessments.map((a) => (a._key === rec._key ? { ...a, weight: v ?? 0 } : a))
                    )
                  }
                />
              ),
            },
            {
              title: 'Description',
              dataIndex: 'description',
              render: (val, rec) => (
                <Input
                  value={val}
                  style={{ minWidth: 200 }}
                  onChange={(e) =>
                    setAssessments(
                      assessments.map((a) =>
                        a._key === rec._key ? { ...a, description: e.target.value } : a
                      )
                    )
                  }
                />
              ),
            },
            {
              title: '',
              width: 56,
              align: 'center',
              render: (_, rec) => (
                <Button
                  type="text"
                  icon={<Trash2 size={16} color={THEME.trashAccent} />}
                  onClick={() => setAssessments(assessments.filter((a) => a._key !== rec._key))}
                />
              ),
            },
          ]}
        />
      </div>

      <div
        style={{
          position: 'sticky',
          bottom: 0,
          backgroundColor: THEME.surface,
          border: `1px solid ${THEME.border}`,
          borderRadius: 10,
          padding: '14px 24px',
          display: 'flex',
          justifyContent: 'flex-end',
          flexWrap: 'wrap',
          gap: 12,
          boxShadow: THEME.stickyShadow,
        }}
      >
        <Button
          disabled={saving}
          onClick={onCancel}
          style={{ backgroundColor: THEME.neutralBtnBg, color: THEME.textSub, border: 'none', fontWeight: 600 }}
        >
          Cancel
        </Button>
        <Button
          icon={<Save size={15} />}
          loading={saving}
          onClick={() => handleSave(false)}
          style={{ backgroundColor: THEME.softBtnBg, color: THEME.primaryDark, border: 'none', fontWeight: 600 }}
        >
          Save Draft
        </Button>
        {syllabus.can_submit && (
          <Button
            type="primary"
            icon={<Send size={15} />}
            loading={saving}
            onClick={() => handleSave(true)}
            style={{ backgroundColor: THEME.primaryDark, border: 'none', fontWeight: 600 }}
          >
            Save &amp; Submit
          </Button>
        )}
      </div>
    </div>
  );
}
