import React, { useState, useEffect } from 'react';
import { Table, Button, Select, InputNumber, Switch, Space, message, Typography, Tag, Spin, Alert } from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import { seasonApi, seasonMapApi, mapApi } from '../../api';

const { Title, Text } = Typography;

export default function AdminSeasonMaps() {
  const [seasons, setSeasons] = useState([]);
  const [maps, setMaps] = useState([]);
  const [rows, setRows] = useState([]);
  const [selectedSeasonId, setSelectedSeasonId] = useState(null);
  const [filterRegion, setFilterRegion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([seasonApi.list(), mapApi.list()]).then(([sRes, mRes]) => {
      setSeasons(sRes.data);
      setMaps(mRes.data);
      const active = sRes.data.find(s => s.isActive);
      if (active) setSelectedSeasonId(active.id);
    });
  }, []);

  const loadRows = (seasonId) => {
    if (!seasonId) { setRows([]); return; }
    setLoading(true);
    seasonMapApi.list(seasonId).then(res => {
      const byMap = {};
      res.data.forEach(sm => { byMap[sm.mapId] = sm; });
      const merged = maps.map(m => ({
        id: byMap[m.id]?.id,
        seasonId,
        mapId: m.id,
        mapName: m.name,
        region: m.region || '',
        isNewMap: byMap[m.id]?.isNewMap ?? false,
        newMapBonus: byMap[m.id]?.newMapBonus ?? 0,
      }));
      setRows(merged);
    }).finally(() => setLoading(false));
  };

  useEffect(() => {
    if (maps.length > 0) loadRows(selectedSeasonId);
  }, [selectedSeasonId, maps]);

  const updateRow = (mapId, field, value) => {
    setRows(rows.map(r => r.mapId === mapId ? { ...r, [field]: value } : r));
  };

  const regions = [...new Set(rows.map(r => r.region).filter(Boolean))];
  const filteredRows = rows.filter(r => !filterRegion || r.region === filterRegion);

  const handleSave = async () => {
    if (!selectedSeasonId) return;
    setSaving(true);
    try {
      await seasonMapApi.batchUpsert(rows.map(r => ({
        seasonId: r.seasonId,
        mapId: r.mapId,
        isNewMap: r.isNewMap,
        newMapBonus: r.newMapBonus,
      })));
      message.success(`已保存 ${rows.length} 张地图的赛季配置`);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { title: '地图名称', dataIndex: 'mapName', key: 'mapName', width: 220 },
    {
      title: '区域', dataIndex: 'region', key: 'region', width: 130,
      render: v => v || '-',
    },
    {
      title: '赛季新图', key: 'isNewMap', width: 110, align: 'center',
      render: (_, r) => (
        <Switch
          checked={r.isNewMap}
          onChange={v => updateRow(r.mapId, 'isNewMap', v)}
          checkedChildren="是"
          unCheckedChildren="否"
        />
      ),
    },
    {
      title: '新图加分', key: 'bonus', width: 130,
      render: (_, r) => (
        <InputNumber
          value={r.newMapBonus}
          disabled={!r.isNewMap}
          onChange={v => updateRow(r.mapId, 'newMapBonus', v || 0)}
          style={{ width: '100%' }}
          placeholder="加分"
        />
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <Title level={4} style={{ margin: 0 }}>赛季地图维护</Title>
        <Space wrap>
          <Select
            placeholder="选择赛季"
            style={{ width: 200 }}
            value={selectedSeasonId}
            onChange={setSelectedSeasonId}
            options={seasons.map(s => ({
              label: `${s.name}${s.isActive ? ' (当前)' : ''}`,
              value: s.id,
            }))}
          />
          <Select
            allowClear
            placeholder="按区域筛选"
            style={{ width: 160 }}
            value={filterRegion}
            onChange={setFilterRegion}
            options={regions.map(r => ({ label: r, value: r }))}
          />
          <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
            保存全部
          </Button>
        </Space>
      </div>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="赛季官方会调整各图基础分,并可能加入新图加分。这里维护的调整值/新图加分会作为赛季标签展示在查询页。"
      />
      {loading ? <Spin style={{ display: 'block', margin: 40 }} /> : (
        <Table dataSource={filteredRows} columns={columns} rowKey="mapId" pagination={false} size="small" />
      )}
    </div>
  );
}
