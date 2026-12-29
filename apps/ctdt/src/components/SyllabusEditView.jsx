import React, { useMemo, useState } from 'react';
import { Alert, Button, Input, InputNumber, Select, Table, message } from 'antd';
import { Plus, Save, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import FlatBadge from './FlatBadge';
import { THEME, getErrorDetail } from '../theme';

function withKey(list, prefix) {
  return (list || []).map((item, idx) => ({ ...item, _key: `${prefix}-${idx}-${Date.now()}` }));
}

function linesToList(text) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export default function SyllabusEditView({
  syllabus,
  activeEngine,
  onUnauthorized,
  onCancel,
  onSaved,
}) {
  // Section 1: Course Information
  const [courseCode, setCourseCode] = useState(syllabus.course_code || '');
  const [ten, setTen] = useState(syllabus.ten || '');
  const [englishName, setEnglishName] = useState(syllabus.english_name || '');
  const [knowledgeBlock, setKnowledgeBlock] = useState(syllabus.knowledge_block || '');
  const [courseType, setCourseType] = useState(syllabus.course_type || 'required');
  const [degreeLevel, setDegreeLevel] = useState(syllabus.degree_level || '');
  const [major, setMajor] = useState(syllabus.major || '');
  const [semester, setSemester] = useState(syllabus.semester || '');
  const [credits, setCredits] = useState(syllabus.credits ?? 3);
  const [hoursTheory, setHoursTheory] = useState(syllabus.hours_theory ?? 0);
  const [hoursPractice, setHoursPractice] = useState(syllabus.hours_practice ?? 0);
  const [hoursSelfStudy, setHoursSelfStudy] = useState(syllabus.hours_self_study ?? 0);
  const [roomEquipment, setRoomEquipment] = useState(syllabus.room_equipment || '');
  const [prerequisite, setPrerequisite] = useState(syllabus.prerequisite || '');
  const [subsequentCourse, setSubsequentCourse] = useState(syllabus.subsequent_course || '');
  const [corequisite, setCorequisite] = useState(syllabus.corequisite || '');

  // Section 2: Department & Lecturers
  const [compiledBy, setCompiledBy] = useState(syllabus.compiled_by || '');
  const [responsibleLecturer, setResponsibleLecturer] = useState(syllabus.responsible_lecturer || '');

  // Section 3: Summary
  const [summary, setSummary] = useState(syllabus.summary || syllabus.noi_dung || '');

  // Section 4: Objectives & CLOs
  const [objectives, setObjectives] = useState(syllabus.objectives || '');
  const [clos, setClos] = useState(() => withKey(syllabus.clos, 'clo'));

  // Section 5: CLO-PLO Matrix
  const [cloPloMatrix, setCloPloMatrix] = useState(() => withKey(syllabus.clo_plo_matrix, 'mat'));

  // Section 6: Textbooks & References (one per line)
  const [textbooksText, setTextbooksText] = useState((syllabus.textbooks || []).join('\n'));
  const [referencesText, setReferencesText] = useState((syllabus.references || []).join('\n'));

  // Section 7: Assessments
  const [assessments, setAssessments] = useState(() => withKey(syllabus.assessments, 'as'));

  // Section 8: Weekly Teaching Plan
  const [weeklyPlan, setWeeklyPlan] = useState(() => withKey(syllabus.weekly_plan, 'wk'));

  // Section 9: Compilation & Approval
  const [compiledDate, setCompiledDate] = useState(syllabus.compiled_date || '');
  const [approvedDate, setApprovedDate] = useState(syllabus.approved_date || '');
  const [approverName, setApproverName] = useState(syllabus.approver_name || '');

  const [saving, setSaving] = useState(false);

  const totalWeight = useMemo(
    () => assessments.reduce((sum, item) => sum + Number(item.weight || 0), 0),
    [assessments]
  );

  const buildPayload = () => ({
    course_code: courseCode.trim(),
    ten: ten.trim(),
    english_name: englishName.trim(),
    knowledge_block: knowledgeBlock.trim(),
    course_type: courseType,
    degree_level: degreeLevel.trim(),
    major: major.trim(),
    semester: semester.trim(),
    credits: Number(credits || 0),
    hours_theory: Number(hoursTheory || 0),
    hours_practice: Number(hoursPractice || 0),
    hours_self_study: Number(hoursSelfStudy || 0),
    room_equipment: roomEquipment.trim(),
    prerequisite: prerequisite.trim(),
    subsequent_course: subsequentCourse.trim(),
    corequisite: corequisite.trim(),
    compiled_by: compiledBy.trim(),
    responsible_lecturer: responsibleLecturer.trim(),
    summary: summary.trim(),
    noi_dung: summary.trim(),
    objectives: objectives.trim(),
    clos: clos.map(({ code, description }) => ({
      code: String(code || '').trim(),
      description: String(description || '').trim(),
    })),
    clo_plo_matrix: cloPloMatrix.map(({ clo, plo, level }) => ({
      clo: String(clo || '').trim(),
      plo: String(plo || '').trim(),
      level: level || 'I',
    })),
    textbooks: linesToList(textbooksText),
    references: linesToList(referencesText),
    assessments: assessments.map(({ name, weight, description }) => ({
      name: String(name || '').trim(),
      weight: Number(weight || 0),
      description: String(description || '').trim(),
    })),
    weekly_plan: weeklyPlan.map(({ week, topic, activities }) => ({
      week: Number(week || 1),
      topic: String(topic || '').trim(),
      activities: String(activities || '').trim(),
    })),
    compiled_date: compiledDate.trim(),
    approved_date: approvedDate.trim(),
    approver_name: approverName.trim(),
  });

  const handleSave = async () => {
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
      message.success('Syllabus saved.');
      if (onSaved) await onSaved(syllabus.id);
    } catch (err) {
      if (err.status !== 401) {
        message.error(getErrorDetail(err, 'Failed to save syllabus.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const cardStyle = {
    backgroundColor: THEME.surface,
    borderRadius: 10,
    padding: 24,
    border: `1px solid ${THEME.border}`,
    minWidth: 0,
  };

  const labelStyle = { fontSize: 13, fontWeight: 600, marginBottom: 6, color: THEME.textMain };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 72, minWidth: 0 }}>
      {/* Section 1: Course Information */}
      <div style={cardStyle}>
        <div style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain, marginBottom: 16 }}>
          1. Course Information
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 16 }}>
          <div>
            <div style={labelStyle}>Syllabus ID</div>
            <Input value={syllabus.id} disabled />
          </div>
          <div>
            <div style={labelStyle}>Course Code</div>
            <Input value={courseCode} onChange={(e) => setCourseCode(e.target.value)} placeholder="e.g., CNTT301" />
          </div>
          <div>
            <div style={labelStyle}>Course Title</div>
            <Input value={ten} onChange={(e) => setTen(e.target.value)} />
          </div>
          <div>
            <div style={labelStyle}>English Name</div>
            <Input value={englishName} onChange={(e) => setEnglishName(e.target.value)} />
          </div>
          <div>
            <div style={labelStyle}>Knowledge Block</div>
            <Input value={knowledgeBlock} onChange={(e) => setKnowledgeBlock(e.target.value)} />
          </div>
          <div>
            <div style={labelStyle}>Course Type</div>
            <Select
              style={{ width: '100%' }}
              value={courseType}
              onChange={setCourseType}
              options={[
                { value: 'required', label: 'Required' },
                { value: 'elective', label: 'Elective' },
              ]}
            />
          </div>
          <div>
            <div style={labelStyle}>Degree Level</div>
            <Input value={degreeLevel} onChange={(e) => setDegreeLevel(e.target.value)} />
          </div>
          <div>
            <div style={labelStyle}>Major</div>
            <Input value={major} onChange={(e) => setMajor(e.target.value)} />
          </div>
          <div>
            <div style={labelStyle}>Semester</div>
            <Input value={semester} onChange={(e) => setSemester(e.target.value)} placeholder="e.g., HK1 2026-2027" />
          </div>
          <div>
            <div style={labelStyle}>Credits</div>
            <InputNumber min={0} max={30} style={{ width: '100%' }} value={credits} onChange={(v) => setCredits(v ?? 0)} />
          </div>
          <div>
            <div style={labelStyle}>Theory Periods</div>
            <InputNumber min={0} max={300} style={{ width: '100%' }} value={hoursTheory} onChange={(v) => setHoursTheory(v ?? 0)} />
          </div>
          <div>
            <div style={labelStyle}>Practice Periods</div>
            <InputNumber min={0} max={300} style={{ width: '100%' }} value={hoursPractice} onChange={(v) => setHoursPractice(v ?? 0)} />
          </div>
          <div>
            <div style={labelStyle}>Self-study Periods</div>
            <InputNumber min={0} max={600} style={{ width: '100%' }} value={hoursSelfStudy} onChange={(v) => setHoursSelfStudy(v ?? 0)} />
          </div>
        </div>
        <div style={{ marginBottom: 16 }}>
          <div style={labelStyle}>Room &amp; Equipment</div>
          <Input value={roomEquipment} onChange={(e) => setRoomEquipment(e.target.value)} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
          <div>
            <div style={labelStyle}>Prerequisite</div>
            <Input value={prerequisite} onChange={(e) => setPrerequisite(e.target.value)} />
          </div>
          <div>
            <div style={labelStyle}>Corequisite</div>
            <Input value={corequisite} onChange={(e) => setCorequisite(e.target.value)} />
          </div>
          <div>
            <div style={labelStyle}>Subsequent Course</div>
            <Input value={subsequentCourse} onChange={(e) => setSubsequentCourse(e.target.value)} />
          </div>
        </div>
      </div>

      {/* Section 2: Department & Lecturers */}
      <div style={cardStyle}>
        <div style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain, marginBottom: 16 }}>
          2. Department &amp; Lecturers
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
          <div>
            <div style={labelStyle}>Managing Department</div>
            <Input value={syllabus.khoa_ten || syllabus.khoa || ''} disabled />
          </div>
          <div>
            <div style={labelStyle}>Authoring Lecturer</div>
            <Input value={compiledBy} onChange={(e) => setCompiledBy(e.target.value)} />
          </div>
          <div>
            <div style={labelStyle}>Responsible Lecturer</div>
            <Input value={responsibleLecturer} onChange={(e) => setResponsibleLecturer(e.target.value)} />
          </div>
        </div>
      </div>

      {/* Section 3: Course Summary */}
      <div style={cardStyle}>
        <div style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain, marginBottom: 12 }}>
          3. Course Summary
        </div>
        <Input.TextArea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />
      </div>

      {/* Section 4: Objectives & CLOs */}
      <div style={cardStyle}>
        <div style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain, marginBottom: 12 }}>
          4. Course Objectives &amp; Learning Outcomes (CLOs)
        </div>
        <div style={{ marginBottom: 16 }}>
          <div style={labelStyle}>Course Objectives</div>
          <Input.TextArea rows={3} value={objectives} onChange={(e) => setObjectives(e.target.value)} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: THEME.textMain }}>CLOs</span>
          <Button
            size="small"
            icon={<Plus size={15} />}
            onClick={() =>
              setClos([...clos, { _key: `clo-${Date.now()}`, code: `CLO${clos.length + 1}`, description: '' }])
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
              title: 'CLO Code',
              dataIndex: 'code',
              width: 120,
              render: (val, rec) => (
                <Input
                  value={val}
                  style={{ minWidth: 90 }}
                  onChange={(e) => setClos(clos.map((c) => (c._key === rec._key ? { ...c, code: e.target.value } : c)))}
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
                    setClos(clos.map((c) => (c._key === rec._key ? { ...c, description: e.target.value } : c)))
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

      {/* Section 5: CLO-PLO Matrix */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain }}>
            5. CLO–PLO Alignment Matrix
          </span>
          <Button
            size="small"
            icon={<Plus size={15} />}
            onClick={() =>
              setCloPloMatrix([
                ...cloPloMatrix,
                { _key: `mat-${Date.now()}`, clo: `CLO${cloPloMatrix.length + 1}`, plo: 'PLO1', level: 'I' },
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
          dataSource={cloPloMatrix}
          columns={[
            {
              title: 'CLO',
              dataIndex: 'clo',
              width: 150,
              render: (val, rec) => (
                <Input
                  value={val}
                  style={{ minWidth: 100 }}
                  onChange={(e) =>
                    setCloPloMatrix(cloPloMatrix.map((m) => (m._key === rec._key ? { ...m, clo: e.target.value } : m)))
                  }
                />
              ),
            },
            {
              title: 'PLO',
              dataIndex: 'plo',
              width: 150,
              render: (val, rec) => (
                <Input
                  value={val}
                  style={{ minWidth: 100 }}
                  onChange={(e) =>
                    setCloPloMatrix(cloPloMatrix.map((m) => (m._key === rec._key ? { ...m, plo: e.target.value } : m)))
                  }
                />
              ),
            },
            {
              title: 'Level',
              dataIndex: 'level',
              width: 190,
              render: (val, rec) => (
                <Select
                  style={{ width: '100%', minWidth: 150 }}
                  value={val}
                  onChange={(v) =>
                    setCloPloMatrix(cloPloMatrix.map((m) => (m._key === rec._key ? { ...m, level: v } : m)))
                  }
                  options={[
                    { value: 'I', label: 'I — Introduced' },
                    { value: 'R', label: 'R — Reinforced' },
                    { value: 'M', label: 'M — Mastered' },
                  ]}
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
                  onClick={() => setCloPloMatrix(cloPloMatrix.filter((m) => m._key !== rec._key))}
                />
              ),
            },
          ]}
        />
      </div>

      {/* Section 6: Textbooks & References */}
      <div style={cardStyle}>
        <div style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain, marginBottom: 14 }}>
          6. Textbooks &amp; References
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          <div>
            <div style={labelStyle}>Primary Textbooks (one per line)</div>
            <Input.TextArea rows={4} value={textbooksText} onChange={(e) => setTextbooksText(e.target.value)} />
          </div>
          <div>
            <div style={labelStyle}>Secondary References (one per line)</div>
            <Input.TextArea rows={4} value={referencesText} onChange={(e) => setReferencesText(e.target.value)} />
          </div>
        </div>
      </div>

      {/* Section 7: Assessments */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain }}>
              7. Assessment Methods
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
              setAssessments([...assessments, { _key: `as-${Date.now()}`, name: '', weight: 0, description: '' }])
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
                    setAssessments(assessments.map((a) => (a._key === rec._key ? { ...a, name: e.target.value } : a)))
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
                    setAssessments(assessments.map((a) => (a._key === rec._key ? { ...a, weight: v ?? 0 } : a)))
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
                      assessments.map((a) => (a._key === rec._key ? { ...a, description: e.target.value } : a))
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

      {/* Section 8: Weekly Teaching Plan */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain }}>
            8. Weekly Teaching Plan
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
                    setWeeklyPlan(weeklyPlan.map((w) => (w._key === rec._key ? { ...w, week: v || 1 } : w)))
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
                    setWeeklyPlan(weeklyPlan.map((w) => (w._key === rec._key ? { ...w, topic: e.target.value } : w)))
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
                      weeklyPlan.map((w) => (w._key === rec._key ? { ...w, activities: e.target.value } : w))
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

      {/* Section 9: Compilation & Approval */}
      <div style={cardStyle}>
        <div style={{ fontSize: 16, fontWeight: 700, color: THEME.textMain, marginBottom: 16 }}>
          9. Compilation &amp; Approval
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          <div>
            <div style={labelStyle}>Compiled Date</div>
            <Input value={compiledDate} onChange={(e) => setCompiledDate(e.target.value)} placeholder="YYYY-MM-DD" />
          </div>
          <div>
            <div style={labelStyle}>Approved Date</div>
            <Input value={approvedDate} onChange={(e) => setApprovedDate(e.target.value)} placeholder="YYYY-MM-DD" />
          </div>
          <div>
            <div style={labelStyle}>Approver</div>
            <Input value={approverName} onChange={(e) => setApproverName(e.target.value)} />
          </div>
        </div>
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
          type="primary"
          icon={<Save size={15} />}
          loading={saving}
          onClick={handleSave}
          style={{ backgroundColor: THEME.primaryDark, border: 'none', fontWeight: 600 }}
        >
          Save Changes
        </Button>
      </div>
    </div>
  );
}
