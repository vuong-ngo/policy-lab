import React, { useMemo, useState } from 'react';
import { Button, Empty, Input, Select, Table, Tooltip } from 'antd';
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

  const combinedRows = useMemo(() => {
    const visibleIds = new Set(syllabi.map((s) => s.id));
    const accessible = syllabi.map((item) => ({ ...item, _restricted: false }));
    const restricted = (catalogSyllabi || [])
      .filter((item) => !visibleIds.has(item.id))
      .map((item) => ({
        id: item.id,
        ten: item.ten,
        khoa: item.khoa,
        credits: null,
        semester: null,
        version: null,
        status: null,
        updated_at: null,
        _restricted: true,
      }));
    return [...accessible, ...restricted].sort((a, b) => a.id.localeCompare(b.id));
  }, [syllabi, catalogSyllabi]);

  const filteredRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return combinedRows.filter((item) => {
      const matchSearch =
        !q ||
        item.id.toLowerCase().includes(q) ||
        (item.ten || '').toLowerCase().includes(q);
      if (item._restricted) {
        return matchSearch && filterStatus === 'all' && filterSemester === 'all';
      }
      const matchStatus = filterStatus === 'all' || item.status === filterStatus;
      const matchSemester = filterSemester === 'all' || item.semester === filterSemester;
      return matchSearch && matchStatus && matchSemester;
    });
  }, [combinedRows, searchText, filterStatus, filterSemester]);

  const columns = [
    {
      title: 'Code',
      dataIndex: 'id',
      key: 'id',
      width: 155,
      render: (text, record) => (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontWeight: 600,
            color: record._restricted ? THEME.textSub : THEME.primaryDark,
          }}
        >
          {record._restricted && (
            <Tooltip title="Belongs to another department">
              <Lock size={14} color={THEME.peachText} />
            </Tooltip>
          )}
          {text}
        </span>
      ),
    },
    {
      title: 'Syllabus Title',
      dataIndex: 'ten',
      key: 'ten',
      width: 240,
      render: (text, record) => (
        <a
          onClick={() => onOpenDetail(record.id)}
          style={{
            display: 'inline-block',
            minWidth: 200,
            fontWeight: 500,
            color: record._restricted ? THEME.textSub : THEME.textMain,
          }}
        >
          {text}
        </a>
      ),
    },
    {
      title: 'Credits',
      dataIndex: 'credits',
      key: 'credits',
      width: 85,
      align: 'center',
      render: (v, record) => (record._restricted ? '—' : v ?? 0),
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
      render: (v, record) => (record._restricted ? '—' : `v${v ?? 1}`),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      align: 'center',
      render: (st, record) => {
        if (record._restricted) {
          return (
            <FlatBadge
              label="Restricted"
              bg={THEME.cream}
              color={THEME.textSub}
              minWidth={112}
            />
          );
        }
        const cfg = STATUS_CONFIG[st] || STATUS_CONFIG.draft;
        return <FlatBadge label={cfg.label} bg={cfg.bg} color={cfg.color} minWidth={112} />;
      },
    },
    {
      title: 'Last Updated',
      dataIndex: 'updated_at',
      key: 'updated_at',
      width: 165,
      render: (val, record) => (record._restricted ? '—' : formatDateTime(val)),
    },
    {
      title: 'Action',
      key: 'actions',
      width: 115,
      align: 'center',
      render: (_, record) => (
        <Button
          size="small"
          icon={record._restricted ? <Lock size={14} /> : <Eye size={14} />}
          onClick={() => onOpenDetail(record.id)}
          style={{
            backgroundColor: record._restricted ? THEME.peach : THEME.softBtnBg,
            color: record._restricted ? THEME.peachText : THEME.primaryDark,
            border: 'none',
            fontWeight: 600,
          }}
        >
          View
        </Button>
      ),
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
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', width: '100%' }}>
          <Input
            prefix={<Search size={16} color={THEME.textMuted} />}
            placeholder="Search by syllabus code or title..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 280, maxWidth: '100%' }}
            allowClear
          />
          <Select
            value={filterStatus}
            onChange={setFilterStatus}
            style={{ width: 175, maxWidth: '100%' }}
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
            style={{ width: 175, maxWidth: '100%' }}
            options={semesterOptions}
          />
        </div>
      </div>

      <Table
        dataSource={filteredRows}
        columns={columns}
        rowKey="id"
        bordered
        scroll={{ x: 'max-content' }}
        pagination={{ pageSize: 8 }}
        locale={{ emptyText: <Empty description="No matching syllabi found" /> }}
      />
    </div>
  );
}
