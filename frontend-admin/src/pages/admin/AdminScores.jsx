import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, Select, InputNumber, Space, Popconfirm, message, Typography, Tag } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, TagsOutlined, SyncOutlined } from '@ant-design/icons';
import { scoreApi, carApi, mapApi, scoreTypeApi, groupApi, seasonApi, seasonMapApi } from '../../api';
import { matchKeyword } from '../../utils/pinyin';

const { Title, Text } = Typography;

const TIERS = [0, 1, 2, 3, 4, 5];

const lapToSeconds = (v) => {
  if (v == null || String(v).trim() === '') return undefined;
  const s = String(v).trim();
  if (s.includes(':')) {
    const parts = s.split(':');
    if (parts.length === 2) return Number(parts[0]) * 60 + Number(parts[1]);
    if (parts.length === 3) return Number(parts[0]) * 60 + Number(parts[1]) + Number(parts[2]) / 1000;
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
};

const secondsToLap = (sec) => {
  if (sec == null) return undefined;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
};

export default function AdminScores() {
  const [scores, setScores] = useState([]);
  const [cars, setCars] = useState([]);
  const [groups, setGroups] = useState([]);
  const [maps, setMaps] = useState([]);
  const [scoreTypes, setScoreTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingScore, setEditingScore] = useState(null);
  const [filterCarId, setFilterCarId] = useState(null);
  const [filterGroupId, setFilterGroupId] = useState(null);
  const [filterTier, setFilterTier] = useState(null);
  const [filterMapName, setFilterMapName] = useState('');
  const [filterRegion, setFilterRegion] = useState(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [seasonNewMapIds, setSeasonNewMapIds] = useState(new Set());
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [batchTypeId, setBatchTypeId] = useState(null);
  const [typeSaving, setTypeSaving] = useState(false);
  const [form] = Form.useForm();

  const loadData = () => {
    setLoading(true);
    Promise.all([scoreApi.list(), carApi.list(), mapApi.list(), scoreTypeApi.list(), groupApi.list()])
      .then(([sRes, cRes, mRes, stRes, gRes]) => {
        setScores(sRes.data);
        setCars(cRes.data);
        setGroups(gRes.data);
        setMaps(mRes.data);
        setScoreTypes(stRes.data);
      }).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  // 加载当前赛季的「赛季新图」,用于判断评分类型是否合规
  useEffect(() => {
    seasonApi.active()
      .then(res => (res.data && res.data.id ? seasonMapApi.list(res.data.id) : null))
      .then(res => {
        if (res) {
          setSeasonNewMapIds(new Set(res.data.filter(sm => sm.isNewMap).map(sm => sm.mapId)));
        }
      })
      .catch(() => {});
  }, []);

  // 区域选项取自地图表(即使还没有评分记录也能筛选)
  const regions = [...new Set(maps.map(m => m.region).filter(Boolean))];
  // 车辆选项跟随组别筛选
  const groupCarOptions = cars
    .filter(c => !filterGroupId || c.groupId === filterGroupId)
    .map(c => ({ label: `${c.name} (${c.groupName})`, value: c.id }));

  const handleGroupChange = (groupId) => {
    setFilterGroupId(groupId);
    if (groupId && filterCarId) {
      const car = cars.find(c => c.id === filterCarId);
      if (car && car.groupId !== groupId) {
        setFilterCarId(null);
      }
    }
  };

  const watchedGroupId = Form.useWatch('groupId', form);
  const modalCarOptions = cars
    .filter(c => !watchedGroupId || c.groupId === watchedGroupId)
    .map(c => ({ label: `${c.name} (${c.groupName})`, value: c.id }));

  const watchedRegion = Form.useWatch('region', form);
  const watchedMapId = Form.useWatch('mapId', form);
  const seasonTypeId = scoreTypes.find(t => t.name === '赛季图')?.id;
  const modalMapOptions = maps
    .filter(m => !watchedRegion || m.region === watchedRegion)
    .map(m => ({ label: m.region ? `${m.name} (${m.region})` : m.name, value: m.id }));

  const handleSave = async () => {
    const values = await form.validateFields();
    const { groupId, region, ...payload } = values; // 组别/区域仅用于筛选,不提交给后端
    payload.bestLapTime = lapToSeconds(values.bestLapTime); // 分:秒.毫秒 → 秒
    if (editingScore) {
      await scoreApi.update(editingScore.id, payload);
      message.success('更新成功');
    } else {
      await scoreApi.create(payload);
      message.success('创建成功');
    }
    setModalOpen(false);
    setEditingScore(null);
    form.resetFields();
    loadData();
  };

  const handleDelete = async (id) => {
    await scoreApi.delete(id);
    message.success('删除成功');
    loadData();
  };

  const handleBatchDelete = async () => {
    if (!selectedRowKeys.length) return;
    try {
      await scoreApi.batchDelete(selectedRowKeys);
      message.success(`已删除 ${selectedRowKeys.length} 条评分`);
      setSelectedRowKeys([]);
      loadData();
    } catch (e) {
      message.error('批量删除失败');
    }
  };

  const handleBatchUpdateType = async () => {
    if (!batchTypeId) return message.warning('请选择评分类型');
    setTypeSaving(true);
    try {
      await scoreApi.batchUpdateScoreType(selectedRowKeys, batchTypeId);
      const type = scoreTypes.find(t => t.id === batchTypeId);
      message.success(`已将 ${selectedRowKeys.length} 条评分更新为「${type?.name || ''}」`);
      setTypeModalOpen(false);
      setBatchTypeId(null);
      setSelectedRowKeys([]);
      loadData();
    } catch (e) {
      message.error(e.response?.data?.message || '批量修改失败');
    } finally {
      setTypeSaving(false);
    }
  };

  const handleReconcileSeasonType = () => {
    Modal.confirm({
      title: '修正赛季图评分类型?',
      content: '将当前赛季「新图」上的分数统一为「赛季图」,并把非新图上的「赛季图」改为「一般」。',
      okText: '修正',
      cancelText: '取消',
      onOk: async () => {
        try {
          const res = await scoreApi.reconcileSeasonType();
          const d = res.data;
          message.success(
            `修正完成:新图设为赛季图 ${d.setSeasonType} 条,清除非新图赛季图 ${d.clearedFromNonNewMaps} 条`,
          );
          loadData();
        } catch (e) {
          message.error(e.response?.data?.message || '修正失败');
        }
      },
    });
  };

  const handleBackfillWeather = () => {
    Modal.confirm({
      title: '补齐天气变体分数?',
      content: '同赛道不同天气(雨/白昼/晴等)的分数应一致。将遍历现有评分,'
        + '自动补齐缺失的天气变体;已有且分数更高的保持不变。',
      okText: '开始补齐',
      cancelText: '取消',
      onOk: async () => {
        try {
          const res = await scoreApi.backfillWeather();
          const d = res.data;
          message.success(`补齐完成:新增/更新 ${d.synced} 条,涉及 ${d.affectedScoreRows} 条评分`);
          loadData();
        } catch (e) {
          message.error(e.response?.data?.message || '补齐失败');
        }
      },
    });
  };

  const handleReclassifyTypes = () => {
    Modal.confirm({
      title: '按分档规则重算评分类型?',
      content: '除赛季新图(赛季图)外,将按「最高分-5 分及以内为大分图、再往下 5 分及以内为优势图、'
        + '再往下 5 分及以内为一般、其余为劣势图」重算所有车辆每个阶数的评分类型。',
      okText: '开始重算',
      cancelText: '取消',
      onOk: async () => {
        try {
          const res = await scoreApi.reclassifyTypes();
          const d = res.data;
          message.success(`重算完成:更新 ${d.reclassified} 条,共 ${d.totalScores} 条评分`);
          loadData();
        } catch (e) {
          message.error(e.response?.data?.message || '重算失败');
        }
      },
    });
  };

  const filtered = scores.filter(s => {
    const car = cars.find(c => c.id === s.carId);
    if (filterGroupId && car?.groupId !== filterGroupId) return false;
    if (filterCarId && s.carId !== filterCarId) return false;
    if (filterTier != null && s.tier !== filterTier) return false;
    if (filterMapName && !(s.mapName || '').toLowerCase().includes(filterMapName.toLowerCase())) return false;
    if (filterRegion && s.mapRegion !== filterRegion) return false;
    return true;
  });

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    { title: '车辆', dataIndex: 'carName', key: 'carName' },
    { title: '组别', dataIndex: 'groupName', key: 'groupName', width: 90 },
    { title: '阶数', dataIndex: 'tier', key: 'tier', width: 70, align: 'center', render: v => `${v}阶` },
    { title: '地图', dataIndex: 'mapName', key: 'mapName' },
    {
      title: '评分', key: 'score', width: 200,
      render: (_, record) => {
        const isNew = seasonNewMapIds.has(record.mapId);
        const mismatch = isNew
          ? record.scoreTypeName !== '赛季图'
          : record.scoreTypeName === '赛季图';
        return (
          <Space size={4} wrap>
            <Tag color={record.scoreTypeColor || '#1890ff'}>
              {record.scoreTypeName} ({record.scoreValue}分)
            </Tag>
            {isNew && <Tag color="gold" style={{ fontSize: 10 }}>赛季新图</Tag>}
            {mismatch && (
              <Tag color="red" style={{ fontSize: 10 }}>
                {isNew ? '应为赛季图' : '赛季图仅限新图'}
              </Tag>
            )}
          </Space>
        );
      },
    },
    {
      title: '最高分', dataIndex: 'bestScore', key: 'bestScore', width: 90, align: 'center',
      sorter: (a, b) => (a.bestScore ?? -Infinity) - (b.bestScore ?? -Infinity),
      defaultSortOrder: 'descend',
      render: v => v != null ? <Text strong style={{ color: '#e30613' }}>{v}</Text> : '-',
    },
    {
      title: '最佳圈速', dataIndex: 'bestLapTime', key: 'bestLapTime', width: 120, align: 'center',
      render: v => v != null ? secondsToLap(v) : '-',
    },
    { title: '备注', dataIndex: 'comment', key: 'comment', ellipsis: true },
    {
      title: '操作', key: 'action', width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => {
            setEditingScore(record);
            form.setFieldsValue({
              ...record,
              groupId: cars.find(c => c.id === record.carId)?.groupId,
              region: maps.find(m => m.id === record.mapId)?.region,
              bestLapTime: secondsToLap(record.bestLapTime),
            });
            setModalOpen(true);
          }}>编辑</Button>
          <Popconfirm title="确定删除？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <Title level={4} style={{ margin: 0 }}>分数管理</Title>
        <Space wrap>
          <Select
            allowClear
            placeholder="按组别筛选"
            style={{ width: 130 }}
            value={filterGroupId}
            onChange={handleGroupChange}
            options={groups.map(g => ({ label: g.name, value: g.id }))}
          />
          <Select
            allowClear
            showSearch
            placeholder="按车辆筛选"
            style={{ width: 220 }}
            value={filterCarId}
            onChange={setFilterCarId}
            filterOption={(input, option) => matchKeyword(option?.label, input)}
            options={groupCarOptions}
          />
          <Select
            allowClear
            placeholder="按阶数筛选"
            style={{ width: 110 }}
            value={filterTier}
            onChange={setFilterTier}
            options={TIERS.map(t => ({ label: `${t}阶`, value: t }))}
          />
          <Input
            allowClear
            placeholder="搜索地图名称"
            style={{ width: 160 }}
            value={filterMapName}
            onChange={(e) => setFilterMapName(e.target.value)}
          />
          <Select
            allowClear
            placeholder="按区域筛选"
            style={{ width: 140 }}
            value={filterRegion}
            onChange={setFilterRegion}
            options={regions.map(r => ({ label: r, value: r }))}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => {
            setEditingScore(null);
            form.resetFields();
            setModalOpen(true);
          }}>新增评分</Button>
          <Button
            danger
            icon={<DeleteOutlined />}
            disabled={!selectedRowKeys.length}
            onClick={() => {
              Modal.confirm({
                title: `确定删除选中的 ${selectedRowKeys.length} 条评分?`,
                content: '删除后不可恢复',
                okText: '删除',
                okButtonProps: { danger: true },
                cancelText: '取消',
                onOk: handleBatchDelete,
              });
            }}
          >
            批量删除{selectedRowKeys.length ? `(${selectedRowKeys.length})` : ''}
          </Button>
          <Button
            icon={<TagsOutlined />}
            disabled={!selectedRowKeys.length}
            onClick={() => setTypeModalOpen(true)}
          >
            批量修改评分类型{selectedRowKeys.length ? `(${selectedRowKeys.length})` : ''}
          </Button>
          <Button
            icon={<SyncOutlined />}
            onClick={handleReconcileSeasonType}
          >
            修正赛季图类型
          </Button>
          <Button
            icon={<SyncOutlined />}
            onClick={handleBackfillWeather}
          >
            补齐天气变体
          </Button>
          <Button
            icon={<TagsOutlined />}
            onClick={handleReclassifyTypes}
          >
            按分档重算评分类型
          </Button>
        </Space>
      </div>
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        建议在「满阶(默认5阶)」录入各图分数;查询其他阶数时未录入的图会自动回退展示满阶数据
      </Text>
      <Table
        dataSource={filtered}
        columns={columns}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 20 }}
        rowSelection={{ selectedRowKeys, onChange: setSelectedRowKeys }}
      />

      <Modal
        title={`批量修改评分类型(${selectedRowKeys.length} 条)`}
        open={typeModalOpen}
        onOk={handleBatchUpdateType}
        confirmLoading={typeSaving}
        onCancel={() => { setTypeModalOpen(false); setBatchTypeId(null); }}
        width={380}
      >
        <Form layout="vertical">
          <Form.Item label="评分类型" required>
            <Select
              placeholder="选择评分类型"
              style={{ width: '100%' }}
              value={batchTypeId}
              onChange={setBatchTypeId}
              options={scoreTypes.map(st => ({
                label: <Tag color={st.color}>{st.name} ({st.scoreValue}分)</Tag>,
                value: st.id,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingScore ? '编辑评分' : '新增评分'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => { setModalOpen(false); setEditingScore(null); }}
        width={520}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="groupId" label="组别" tooltip="选择后车辆下拉只显示该组别车辆">
            <Select
              allowClear
              placeholder="按组别筛选车辆(可选)"
              options={groups.map(g => ({ label: g.name, value: g.id }))}
              onChange={(val) => {
                const carId = form.getFieldValue('carId');
                if (carId) {
                  const car = cars.find(c => c.id === carId);
                  if (car && car.groupId !== val) {
                    form.setFieldsValue({ carId: undefined });
                  }
                }
              }}
            />
          </Form.Item>
          <Form.Item name="carId" label="车辆" rules={[{ required: true, message: '请选择车辆' }]}>
            <Select
              showSearch
              placeholder="搜索并选择车辆"
              filterOption={(input, option) => matchKeyword(option?.label, input)}
              options={modalCarOptions}
            />
          </Form.Item>
          <Form.Item name="region" label="区域" tooltip="选择后地图下拉只显示该区域地图">
            <Select
              allowClear
              placeholder="按区域筛选地图(可选)"
              options={regions.map(r => ({ label: r, value: r }))}
              onChange={(val) => {
                const mapId = form.getFieldValue('mapId');
                if (mapId) {
                  const map = maps.find(m => m.id === mapId);
                  if (map && map.region !== val) {
                    form.setFieldsValue({ mapId: undefined });
                  }
                }
              }}
            />
          </Form.Item>
          <Form.Item name="mapId" label="地图" rules={[{ required: true, message: '请选择地图' }]}>
            <Select
              showSearch
              placeholder="搜索并选择地图"
              filterOption={(input, option) => matchKeyword(option?.label, input)}
              options={modalMapOptions}
              onChange={(mapId) => {
                if (mapId && seasonNewMapIds.has(mapId) && seasonTypeId) {
                  form.setFieldsValue({ scoreTypeId: seasonTypeId });
                }
              }}
            />
          </Form.Item>
          {watchedMapId && seasonNewMapIds.has(watchedMapId) && (
            <Text type="warning" style={{ display: 'block', marginBottom: 8 }}>
              该地图为赛季新图,评分类型已自动设为「赛季图」
            </Text>
          )}
          <Form.Item name="tier" label="阶数(0-5)" rules={[{ required: true, message: '请选择阶数' }]}>
            <Select options={TIERS.map(t => ({ label: `${t}阶`, value: t }))} />
          </Form.Item>
          <Form.Item name="scoreTypeId" label="评分类型" rules={[{ required: true, message: '请选择评分类型' }]}>
            <Select
              placeholder="选择评分类型"
              options={scoreTypes.map(st => ({
                label: <Tag color={st.color}>{st.name} ({st.scoreValue}分)</Tag>,
                value: st.id,
              }))}
            />
          </Form.Item>
          <Space style={{ width: '100%' }} align="start">
            <Form.Item name="bestScore" label="最高分" style={{ flex: 1 }}>
              <InputNumber min={0} style={{ width: '100%' }} placeholder="实际可跑最高分" />
            </Form.Item>
            <Form.Item name="bestLapTime" label="最佳圈速(分:秒.毫秒)" style={{ flex: 1 }}>
              <Input placeholder="如 1:23.456" />
            </Form.Item>
          </Space>
          <Form.Item name="comment" label="备注">
            <Input.TextArea rows={2} placeholder="如:大分图、弯道多优势大等" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
