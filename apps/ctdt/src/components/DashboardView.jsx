import React, { useMemo } from 'react';
import { Button, Tooltip } from 'antd';
import { ArrowRight, GraduationCap } from 'lucide-react';
import { THEME, formatDateTime } from '../theme';

export default function DashboardView({
  syllabi,
  activeEngine,
  moodleUrl,
  onNavigate,
  onOpenDetail,
}) {
  const stats = useMemo(() => {
    const depts = new Set(syllabi.map((s) => s.khoa).filter(Boolean));
    return {
      total: syllabi.length,
      editable: syllabi.filter((s) => s.can_edit).length,
      departments: depts.size,
      totalCredits: syllabi.reduce((sum, s) => sum + Number(s.credits || 0), 0),
    };
  }, [syllabi]);

  const facultyChartData = useMemo(() => {
    const depts = Array.from(new Set(syllabi.map((s) => s.khoa).filter(Boolean))).sort();
    const listDepts = depts.length > 0 ? depts : ['CNTT', 'TOAN'];
    return listDepts.map((dept) => {
      const list = syllabi.filter((s) => s.khoa === dept);
      return {
        faculty: `Dept. ${dept}`,
        visible: list.length,
        editable: list.filter((s) => s.can_edit).length,
      };
    });
  }, [syllabi]);

  const recentEvents = useMemo(
    () =>
      syllabi
        .filter((s) => s.updated_at)
        .map((s) => ({
          key: `${s.id}-${s.updated_at}`,
          syllabusId: s.id,
          user: s.updated_by || 'System',
          action: `updated ${s.id} (${s.ten})`,
          time: s.updated_at,
        }))
        .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
        .slice(0, 6),
    [syllabi]
  );

  const kpis = [
    { label: 'Visible Syllabi', value: stats.total, bg: THEME.primaryDark, color: THEME.surface },
    { label: 'Editable Syllabi', value: stats.editable, bg: THEME.mintBg, color: THEME.primaryDark },
    { label: 'Departments', value: stats.departments, bg: THEME.peach, color: THEME.peachText },
    { label: 'Total Credits', value: stats.totalCredits, bg: THEME.primaryLight, color: THEME.approvedText },
  ];

  const maxVal = Math.max(1, ...facultyChartData.flatMap((g) => [g.visible, g.editable]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0 }}>
      <div className="ctdt-kpi-grid">
        {kpis.map((k) => (
          <div
            key={k.label}
            onClick={() => onNavigate('list')}
            style={{
              backgroundColor: k.bg,
              color: k.color,
              borderRadius: '40px 40px 10px 10px',
              padding: '28px 16px 20px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              minHeight: 136,
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: 40, fontWeight: 700, lineHeight: 1.05 }}>{k.value}</div>
            <div style={{ fontSize: 14, fontWeight: 600, marginTop: 8, opacity: 0.92 }}>
              {k.label}
            </div>
          </div>
        ))}
      </div>

      <div className="ctdt-dashboard-split">
        <div
          style={{
            border: `1px solid ${THEME.border}`,
            borderRadius: 10,
            padding: 24,
            backgroundColor: THEME.surface,
            boxShadow: THEME.cardShadow,
            minWidth: 0,
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 600, color: THEME.textMain, marginBottom: 16 }}>
            Accessible Syllabi by Department (Engine: {activeEngine.toUpperCase()})
          </div>
          <div style={{ display: 'flex', gap: 20, marginBottom: 24, flexWrap: 'wrap' }}>
            {[
              { label: 'Visible', color: THEME.primaryDark },
              { label: 'Editable', color: THEME.primaryMid },
            ].map((cfg) => (
              <div
                key={cfg.label}
                style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: THEME.textSub }}
              >
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 3,
                    backgroundColor: cfg.color,
                    display: 'inline-block',
                  }}
                />
                {cfg.label}
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-around',
              alignItems: 'flex-end',
              height: 210,
              borderBottom: `1px solid ${THEME.border}`,
              padding: '0 24px',
            }}
          >
            {facultyChartData.map((group) => (
              <div
                key={group.faculty}
                style={{ display: 'flex', alignItems: 'flex-end', gap: 18, height: 190 }}
              >
                {[
                  { key: 'visible', label: 'Visible', color: THEME.primaryDark },
                  { key: 'editable', label: 'Editable', color: THEME.primaryMid },
                ].map((bar) => {
                  const val = group[bar.key];
                  const h = Math.max(val > 0 ? 22 : 4, Math.round((val / maxVal) * 155));
                  return (
                    <Tooltip key={bar.key} title={`${group.faculty} — ${bar.label}: ${val}`}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: THEME.textMain }}>{val}</span>
                        <div
                          style={{
                            width: 34,
                            height: h,
                            backgroundColor: bar.color,
                            borderRadius: '6px 6px 0 0',
                            transition: 'height 0.25s ease',
                          }}
                        />
                      </div>
                    </Tooltip>
                  );
                })}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 12 }}>
            {facultyChartData.map((g) => (
              <span key={g.faculty} style={{ fontSize: 14, fontWeight: 600, color: THEME.textMain }}>
                {g.faculty}
              </span>
            ))}
          </div>
        </div>

        <div
          style={{
            border: `1px solid ${THEME.border}`,
            borderRadius: 10,
            padding: 24,
            backgroundColor: THEME.surface,
            boxShadow: THEME.cardShadow,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <div>
            <div style={{ fontSize: 16, fontWeight: 600, color: THEME.textMain, marginBottom: 18 }}>
              Recent Syllabus Updates
            </div>
            {recentEvents.length === 0 ? (
              <div style={{ fontSize: 14, color: THEME.textMuted }}>
                No visible syllabi for this account under the active policy.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {recentEvents.map((act, idx, arr) => {
                  const isLast = idx === arr.length - 1;
                  return (
                    <div
                      key={act.key}
                      onClick={() => onOpenDetail(act.syllabusId)}
                      style={{
                        display: 'flex',
                        gap: 14,
                        position: 'relative',
                        paddingBottom: isLast ? 0 : 16,
                        cursor: 'pointer',
                      }}
                    >
                      {!isLast && (
                        <div
                          style={{
                            position: 'absolute',
                            left: 5,
                            top: 14,
                            bottom: 0,
                            borderLeft: `2px dotted ${THEME.timelineLine}`,
                          }}
                        />
                      )}
                      <div
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: '50%',
                          border: `2.5px solid ${THEME.primaryDark}`,
                          backgroundColor: THEME.surface,
                          marginTop: 5,
                          flexShrink: 0,
                          zIndex: 1,
                        }}
                      />
                      <div style={{ fontSize: 14, lineHeight: 1.45 }}>
                        <div>
                          <span style={{ fontWeight: 600, color: THEME.textMain }}>{act.user}</span>{' '}
                          <span style={{ color: THEME.textSub }}>{act.action}</span>
                        </div>
                        <div style={{ fontSize: 12.5, color: THEME.textMuted, marginTop: 2 }}>
                          {formatDateTime(act.time)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 8,
              backgroundColor: THEME.mintSoft,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <GraduationCap size={20} color={THEME.primaryDark} />
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: THEME.textMain }}>
                  Courses (Moodle LMS)
                </div>
                <div style={{ fontSize: 12.5, color: THEME.textSub }}>
                  Open course access scenarios in Moodle
                </div>
              </div>
            </div>
            <Button
              size="small"
              href={moodleUrl}
              target="_blank"
              rel="noreferrer"
              icon={<ArrowRight size={14} />}
              style={{
                backgroundColor: THEME.primaryDark,
                color: THEME.surface,
                border: 'none',
                fontWeight: 600,
              }}
            >
              Open LMS
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
