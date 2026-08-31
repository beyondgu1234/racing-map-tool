import { useEffect, useState, useMemo } from 'react';
import { Card, Select, Checkbox, Button, Input, Row, Col, Space, Spin, message, Empty, Typography } from 'antd';
import { SaveOutlined, SearchOutlined } from '@ant-design/icons';
import type { Season, Vehicle, MapInfo, VehicleMapBinding, Region, GroupType } from '../types';
import { GroupTypeLabels } from '../types';
import * as api from '../services/adminApi';

const { Title, Text } = Typography;
const GROUP_OPTIONS: GroupType[] = ['EXTREME', 'PERFORMANCE', 'SPORT'];

export default function BindingManagementPage() {
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [maps, setMaps] = useState<MapInfo[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [bindings, setBindings] = useState<VehicleMapBinding[]>([]);
  const [localSelections, setLocalSelections] = useState<Record<number, number[]>>({});
  const [loading, setLoading] = useState(false);
  const [filterGroupTypes, setFilterGroupTypes] = useState<GroupType[]>([]);
  const [filterRegionIds, setFilterRegionIds] = useState<number[]>([]);
  const [vehicleSearch, setVehicleSearch] = useState('');

  useEffect(() => {
    api.getAdminSeasons().then((data) => {
      setSeasons(data);
      const cur = data.find((s) => s.isCurrent);
      if (cur) setSelectedSeason(cur.id);
      else if (data.length > 0) setSelectedSeason(data[0].id);
    });
  }, []);

  useEffect(() => {
    if (selectedSeason !== null) {
      setLoading(true);
      Promise.all([
        api.getAdminVehicles(),
        api.getAdminMaps(selectedSeason),
        api.getBindings(selectedSeason),
        api.getRegions(),
      ]).then(([v, m, b, r]) => {
        setVehicles(v); setMaps(m); setBindings(b); setRegions(r);
        const sel: Record<number, number[]> = {};
        b.forEach((binding) => { sel[binding.vehicleId] = binding.mapIds; });
        v.forEach((veh) => { if (!sel[veh.id]) sel[veh.id] = []; });
        setLocalSelections(sel);
      }).finally(() => setLoading(false));
    }
  }, [selectedSeason]);

  const filteredVehicles = useMemo(() => {
    let result = vehicles;
    if (filterGroupTypes.length > 0) result = result.filter((v) => filterGroupTypes.includes(v.groupType as GroupType));
    if (vehicleSearch.trim()) {
      const kw = vehicleSearch.trim().toLowerCase();
      result = result.filter((v) => v.name.toLowerCase().includes(kw));
    }
    return result;
  }, [vehicles, filterGroupTypes, vehicleSearch]);

  const filteredMaps = useMemo(() => {
    if (filterRegionIds.length === 0) return maps;
    return maps.filter((m) => filterRegionIds.includes(m.regionId));
  }, [maps, filterRegionIds]);

  const filteredRegions = useMemo(() => {
    const ids = new Set(filteredMaps.map((m) => m.regionId));
    return regions.filter((r) => ids.has(r.id));
  }, [regions, filteredMaps]);

  const toggleMap = (vehicleId: number, mapId: number) => {
    setLocalSelections((prev) => {
      const cur = prev[vehicleId] || [];
      return { ...prev, [vehicleId]: cur.includes(mapId) ? cur.filter((id) => id !== mapId) : [...cur, mapId] };
    });
  };

  const selectAll = (vehicleId: number) => {
    setLocalSelections((prev) => ({ ...prev, [vehicleId]: filteredMaps.map((m) => m.id) }));
  };

  const clearAll = (vehicleId: number) => {
    setLocalSelections((prev) => ({ ...prev, [vehicleId]: [] }));
  };

  const handleSave = async () => {
    if (selectedSeason === null) { message.warning('请选择赛季'); return; }
    setLoading(true);
    try {
      const payload: VehicleMapBinding[] = vehicles.map((v) => ({
        vehicleId: v.id, vehicleName: v.name,
        mapIds: localSelections[v.id] || [],
      }));
      await api.saveBindings(selectedSeason, payload);
      message.success('保存成功');
      setBindings(payload);
    } catch { message.error('保存失败'); }
    finally { setLoading(false); }
  };

  return (
    <div>
      <Title level={4}>车辆-大分图绑定管理</Title>
      <Space style={{ marginBottom: 16 }} wrap>
        <Text strong>选择赛季：</Text>
        <Select value={selectedSeason} onChange={setSelectedSeason} style={{ width: 220 }}>
          {seasons.map((s) => (
            <Select.Option key={s.id} value={s.id}>{s.name} {s.isCurrent ? '(当前)' : ''}</Select.Option>
          ))}
        </Select>
        <Input placeholder="搜索车辆名称" prefix={<SearchOutlined />} value={vehicleSearch}
          onChange={(e) => setVehicleSearch(e.target.value)} allowClear style={{ width: 200 }} />
        <Text strong>车辆组别：</Text>
        <Select mode="multiple" placeholder="全部组别" value={filterGroupTypes}
          onChange={setFilterGroupTypes} style={{ width: 220 }} allowClear maxTagCount={2}>
          {GROUP_OPTIONS.map((g) => <Select.Option key={g} value={g}>{GroupTypeLabels[g]}</Select.Option>)}
        </Select>
        <Text strong>地区筛选：</Text>
        <Select mode="multiple" placeholder="全部地区" value={filterRegionIds}
          onChange={setFilterRegionIds} style={{ width: 240 }} allowClear maxTagCount={2}>
          {regions.map((r) => <Select.Option key={r.id} value={r.id}>{r.name}</Select.Option>)}
        </Select>
        <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={loading}>保存所有绑定</Button>
      </Space>

      <Spin spinning={loading}>
        {maps.length === 0 ? (
          <Empty description="该赛季暂无地图，请先添加地图" />
        ) : (
          <Row gutter={[16, 16]}>
            {filteredVehicles.map((v) => (
              <Col xs={24} md={12} key={v.id}>
                <Card title={v.name} size="small" extra={
                  <Space>
                    <Button size="small" onClick={() => selectAll(v.id)}>全选</Button>
                    <Button size="small" onClick={() => clearAll(v.id)}>清空</Button>
                  </Space>
                }>
                  <Checkbox.Group value={localSelections[v.id] || []} style={{ width: '100%' }}>
                    {filteredRegions.map((region) => {
                      const rmaps = filteredMaps.filter((m) => m.regionId === region.id);
                      if (rmaps.length === 0) return null;
                      return (
                        <div key={region.id} style={{ marginBottom: 8 }}>
                          <Text strong style={{ fontSize: 12, color: '#888' }}>{region.name}</Text>
                          <Row>
                            {rmaps.map((m) => (
                              <Col span={12} key={m.id} style={{ marginBottom: 4 }}>
                                <Checkbox value={m.id} onChange={() => toggleMap(v.id, m.id)}>{m.name}</Checkbox>
                              </Col>
                            ))}
                          </Row>
                        </div>
                      );
                    })}
                  </Checkbox.Group>
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </Spin>
    </div>
  );
}
