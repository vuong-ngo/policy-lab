import React, { useMemo, useState } from 'react';
import { Button, Empty, Input, Select, Table } from 'antd';
import { Eye, Lock, Search } from 'lucide-react';
import FlatBadge from './FlatBadge';
import { STATUS_CONFIG, THEME, formatDateTime } from '../theme';

export default function SyllabusListView({
  syllabi,
  catalogSyllabi,
  onOpenDetail,
}) {
  const [searchText, setSearchText] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterSemester, setFilterSemester] = useState('all');

  const semesterOptions = useMemo(() => {
    const unique = Array.from(new Set(syllabi.map((s) => s.semester).filter(Boolean))).sort();
    return [
      { value: 'all', label: 'All semesters' },
      ...unique.map((sem) => ({ value: sem, label: sem })),
    ];
  }, [syllabi]);

  const filteredSyllabi = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return syllabi.filter((item) => {
      const matchSearch =
        !q ||
        item.id.toLowerCase().includes(q) ||
        (item.ten || '').toLowerCase().includes(q);
      const matchStatus = filterStatus === 'all' || item.status === filterStatus;
      const matchSemester = filterSemester === 'all' || item.semester === filterSemester;
      return matchSearch && matchStatus && matchSemester;
    });
  }, [syllabi, searchText, filterStatus, filterSemester]);

  const visibleIds = useMemo(() => new Set(syllabi.map((s) => s.id)), [syllabi]);

  const otherDeptSyllabi = useMemo(
    () => (catalogSyllabi || []).filter((item) => !visibleIds.has(item.id)),
    [catalogSyllabi, visibleIds]
  );

  const columns = [
    {
      title: 'Code',
      dataIndex: 'id',
      key: 'id',
      width: 145,
      render: (text) => <span style={{ fontWeight: 600, color: THEME.primaryDark }}>{text}</span>,
    },
    {
      title: 'Syllabus Title',
      dataIndex: 'ten',
      key: 'ten',
      render: (text) => <span style={{ fontWeight: 500, color: THEME.textMain }}>{text}</span>,
    },
    {
      title: 'Credits',
      dataIndex: 'credits',
      key: 'credits',
      width: 85,
      align: 'center',
    },
    {
      title: 'Department',
      dataIndex: 'khoa',
      key: 'khoa',
      width: 110,
    },
    {
      title: 'Version',
      dataIndex: 'version',
      key: 'version',
      width: 90,
      align: 'center',
      render: (v) => `v${v ?? 1}`,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      align: 'center',
      render: (st) => {
        const cfg = STATUS_CONFIG[st] || STATUS_CONFIG.draft;
        return <FlatBadge label={cfg.label} bg={cfg.bg} color={cfg.color} minWidth={112} />;
      },
    },
    {
      title: 'Last Updated',
      dataIndex: 'updated_at',
      key: 'updated_at',
      width: 165,
      render: (val) => formatDateTime(val),
    },
    {
      title: 'Action',
      key: 'actions',
      width: 110,
      align: 'center',
      render: (_, record) => (
        <Button
          size="small"
          icon={<Eye size={14} />}
          onClick={() => onOpenDetail(record.id)}
          style={{
            backgroundColor: '#EDF3EA',
            color: THEME.primaryDark,
            border: 'none',
            fontWeight: 600,
          }}
        >
          View
        </Button>
      ),
    },
  ];

  const otherColumns = [
    {
      title: 'Code',
      dataIndex: 'id',
      key: 'id',
      width: 145,
      render: (text) => <span style={{ fontWeight: 600, color: THEME.textSub }}>{text}</span>,
    },
    {
      title: 'Syllabus Title',
      dataIndex: 'ten',
      key: 'ten',
    },
    {
      title: 'Department',
      dataIndex: 'khoa',
      key: 'khoa',
      width: 120,
    },
    {
      title: 'Access Check',
      key: 'actions',
      width: 170,
      align: 'center',
      render: (_, record) => (
        <Button
          size="small"
          icon={<Lock size={14} />}
          onClick={() => onOpenDetail(record.id)}
          style={{
            backgroundColor: THEME.peach,
            color: THEME.peachText,
            border: 'none',
            fontWeight: 600,
          }}
        >
          Open (Test 403)
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div
        style={{
          backgroundColor: THEME.surface,
          borderRadius: 10,
          padding: 24,
          border: `1px solid ${THEME.border}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <Input
              prefix={<Search size={16} color={THEME.textMuted} />}
              placeholder="Search by syllabus code or title..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              style={{ width: 280 }}
              allowClear
            />
            <Select
              value={filterStatus}
              onChange={setFilterStatus}
              style={{ width: 175 }}
              options={[
                { value: 'all', label: 'All statuses' },
                { value: 'draft', label: 'Draft' },
                { value: 'pending', label: 'Pending Approval' },
                { value: 'approved', label: 'Approved' },
              ]}
            />
            <Select
              value={filterSemester}
              onChange={setFilterSemester}
              style={{ width: 175 }}
              options={semesterOptions}
            />
          </div>
        </div>

        <Table
          dataSource={filteredSyllabi}
          columns={columns}
          rowKey="id"
          bordered
          pagination={{ pageSize: 8 }}
          locale={{ emptyText: <Empty description="No accessible syllabi found" /> }}
        />
      </div>

      {otherDeptSyllabi.length > 0 && (
        <div
          style={{
            backgroundColor: THEME.surface,
            borderRadius: 10,
            padding: 24,
            border: `1px solid ${THEME.border}`,
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 700, color: THEME.textMain, marginBottom: 4 }}>
            Other Department Syllabi (Lab Catalog)
          </div>
          <div style={{ fontSize: 13.5, color: THEME.textSub, marginBottom: 16 }}>
            Loaded from <code>/api/lab/catalog</code>. Opening any item sends a real{' '}
            <code>GET /api/syllabi/{'{id}'}</code> request so you can verify the HTTP 403 response and server reason.
          </div>
          <Table
            dataSource={otherDeptSyllabi}
            columns={otherColumns}
            rowKey="id"
            bordered
            size="small"
            pagination={false}
          />
        </div>
      )}
    </div>
  );
}
