import { useEffect, useState, useCallback } from 'react';
import {
  Layout, Select, Button, Card, Row, Col, Space, Typography, message, Spin, Empty, Tag,
  Modal, Input, Radio, Tooltip, Badge, Divider,
} from 'antd';
import {
  UserOutlined, LogoutOutlined, SwapOutlined, SaveOutlined, FolderOpenOutlined,
  StarFilled, ThunderboltFilled, EditOutlined, CloseOutlined, SearchOutlined,
} from '@ant-design/icons';
import type { Season, Vehicle, IntersectionResponse, GroupType } from '../types';
import { GroupTypeLabels } from '../types';
import * as api from '../services/publicApi';

const { Header, Content } = Layout;
const { Title, Text } = Typography;

interface SlotData {
  vehicleId: number | null;
  alias: string;
}

interface TeamConfig {
  groupType: GroupType;
  seasonId: number | null;
  slots: SlotData[];
}

const EMPTY_SLOT: SlotData = { vehicleId: null, alias: '' };
const INIT_SLOTS: SlotData[] = [
  { vehicleId: null, alias: '车1' },
  { vehicleId: null, alias: '车2' },
  { vehicleId: null, alias: '车3' },
  { vehicleId: null, alias: '车4' },
];

function shortName(name: string, max = 6) {
  return name.length > max ? name.slice(0, max) + '…' : name;
}

export default function PlayerPage() {
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [groupType, setGroupType] = useState<GroupType>('EXTREME');
  const [slots, setSlots] = useState<SlotData[]>(() => {
    try {
      const saved = localStorage.getItem('team_config');
      if (saved) {
        const cfg: TeamConfig = JSON.parse(saved);
        if (cfg.slots && cfg.slots.length === 4) return cfg.slots;
      }
    } catch { /* ignore */ }
    return INIT_SLOTS.map((s) => ({ ...s }));
  });
  const [result, setResult] = useState<IntersectionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<{ username: string; nickname: string } | null>(null);
  const [pickerSlot, setPickerSlot] = useState<number | null>(null);
  const [editingAlias, setEditingAlias] = useState<number | null>(null);
  const [aliasDraft, setAliasDraft] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [registerForm, setRegisterForm] = useState({ username: '', password: '', nickname: '' });

  // Load data
  useEffect(() => {
    const token = localStorage.getItem('user_token');
    if (token) {
      api.getUserMe().then(setUser).catch(() => localStorage.removeItem('user_token'));
    }
    api.getPublicSeasons().then((data) => {
      setSeasons(data);
      const saved = localStorage.getItem('team_config');
      if (saved) {
        try {
          const cfg: TeamConfig = JSON.parse(saved);
          if (cfg.seasonId && data.some((s: Season) => s.id === cfg.seasonId)) {
            setSelectedSeason(cfg.seasonId);
            if (cfg.groupType) setGroupType(cfg.groupType);
            return;
          }
        } catch { /* ignore */ }
      }
      const cur = data.find((s: Season) => s.isCurrent) || data[0];
      if (cur) setSelectedSeason(cur.id);
    });
    api.getPublicVehicles().then(setVehicles);
  }, []);

  // Save config when slots/group/season change
  useEffect(() => {
    const cfg: TeamConfig = { groupType, seasonId: selectedSeason, slots };
    localStorage.setItem('team_config', JSON.stringify(cfg));
  }, [groupType, selectedSeason, slots]);

  const groupVehicles = useCallback(
    () => vehicles.filter((v) => v.groupType === groupType && v.status === 'ENABLED'),
    [vehicles, groupType],
  );

  const selectedVehicleIds = slots.map((s) => s.vehicleId).filter(Boolean) as number[];

  const getVehicle = (id: number | null) => vehicles.find((v) => v.id === id);

  const handleSelectVehicle = (vehicleId: number) => {
    if (pickerSlot === null) return;
    setSlots((prev) => {
      const next = [...prev];
      next[pickerSlot] = { ...next[pickerSlot], vehicleId };
      return next;
    });
    setPickerSlot(null);
    setResult(null);
  };

  const handleRemoveVehicle = (index: number) => {
    setSlots((prev) => {
      const next = [...prev];
      next[index] = { ...EMPTY_SLOT, alias: prev[index].alias || `车${index + 1}` };
      return next;
    });
    setResult(null);
  };

  const handleAliasSave = (index: number) => {
    setSlots((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], alias: aliasDraft.trim() || `车${index + 1}` };
      return next;
    });
    setEditingAlias(null);
  };

  const startEditAlias = (index: number) => {
    setAliasDraft(slots[index].alias || `车${index + 1}`);
    setEditingAlias(index);
  };

  const handleQuery = async () => {
    if (!selectedSeason) { message.warning('请选择赛季'); return; }
    if (selectedVehicleIds.length === 0) { message.warning('请至少选择一辆车'); return; }
    setLoading(true);
    try {
      const res = await api.queryIntersection({ seasonId: selectedSeason, vehicleIds: selectedVehicleIds });
      setResult(res);
      if (res.hasEmptyVehicle && res.warningMessage) {
        message.warning(res.warningMessage);
      }
    } catch {
      message.error('查询失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = () => {
    const cfg: TeamConfig = { groupType, seasonId: selectedSeason, slots };
    localStorage.setItem('team_config', JSON.stringify(cfg));
    message.success('配置已保存');
  };

  const handleLoadConfig = () => {
    const saved = localStorage.getItem('team_config');
    if (!saved) { message.info('没有已保存的配置'); return; }
    try {
      const cfg: TeamConfig = JSON.parse(saved);
      if (cfg.groupType) setGroupType(cfg.groupType);
      if (cfg.seasonId && seasons.some((s) => s.id === cfg.seasonId)) {
        setSelectedSeason(cfg.seasonId);
      }
      if (cfg.slots && cfg.slots.length === 4) setSlots(cfg.slots);
      setResult(null);
      message.success('配置已加载');
    } catch { message.error('配置加载失败'); }
  };

  const handleGroupChange = (g: GroupType) => {
    setGroupType(g);
    setSlots(INIT_SLOTS.map((s) => ({ ...s })));
    setResult(null);
  };

  const handleSeasonChange = (s: number) => {
    setSelectedSeason(s);
    setResult(null);
  };

  const handleLogin = async () => {
    if (!loginForm.username || !loginForm.password) { message.warning('请填写用户名和密码'); return; }
    try {
      const res = await api.userLogin(loginForm);
      localStorage.setItem('user_token', res.token);
      setUser({ username: res.username, nickname: res.nickname });
      setLoginOpen(false);
      setLoginForm({ username: '', password: '' });
      message.success('登录成功');
    } catch { message.error('用户名或密码错误'); }
  };

  const handleRegister = async () => {
    if (!registerForm.username || !registerForm.password) { message.warning('请填写用户名和密码'); return; }
    try {
      const res = await api.register(registerForm);
      localStorage.setItem('user_token', res.token);
      setUser({ username: res.username, nickname: res.nickname });
      setRegisterOpen(false);
      setRegisterForm({ username: '', password: '', nickname: '' });
      message.success('注册成功');
    } catch { message.error('注册失败，用户名可能已存在'); }
  };

  const slotLabel = (s: SlotData, i: number) => {
    if (s.alias && s.alias !== `车${i + 1}`) return s.alias;
    if (s.vehicleId) {
      const v = getVehicle(s.vehicleId);
      return v ? shortName(v.name) : `车${i + 1}`;
    }
    return `车${i + 1}`;
  };

  // --- RENDER ---
  return (
    <Layout style={{ minHeight: '100vh', background: '#f0f2f5' }}>
      {/* Header */}
      <Header style={{
        background: 'linear-gradient(135deg, #1a1a2e, #16213e, #0f3460)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', position: 'sticky', top: 0, zIndex: 100, height: 52,
      }}>
        <Title level={4} style={{ color: '#fff', margin: 0, letterSpacing: 2 }}>
          <ThunderboltFilled style={{ color: '#e94560', marginRight: 6 }} />
          赛车大分图查询工具
        </Title>
        <Space>
          {user ? (
            <>
              <Text style={{ color: 'rgba(255,255,255,0.85)' }}>{user.nickname || user.username}</Text>
              <Button ghost size="small" icon={<LogoutOutlined />} onClick={() => {
                localStorage.removeItem('user_token'); setUser(null); message.success('已退出');
              }}>退出</Button>
            </>
          ) : (
            <>
              <Button ghost size="small" icon={<UserOutlined />} onClick={() => setLoginOpen(true)}>登录</Button>
              <Button type="primary" size="small" ghost onClick={() => setRegisterOpen(true)}>注册</Button>
            </>
          )}
        </Space>
      </Header>

      <Content style={{ maxWidth: 1100, margin: '0 auto', padding: '20px 16px', width: '100%' }}>
        {/* Top bar: season + group + save/load */}
        <Card size="small" style={{ marginBottom: 16 }}>
          <Row gutter={[16, 8]} align="middle">
            <Col>
              <Space>
                <Text strong>赛季：</Text>
                <Select value={selectedSeason} onChange={handleSeasonChange} style={{ width: 200 }}>
                  {seasons.map((s) => (
                    <Select.Option key={s.id} value={s.id}>{s.name}{s.isCurrent ? ' (当前)' : ''}</Select.Option>
                  ))}
                </Select>
              </Space>
            </Col>
            <Col flex="auto">
              <Radio.Group
                value={groupType}
                onChange={(e) => handleGroupChange(e.target.value)}
                buttonStyle="solid"
                size="middle"
              >
                {(['EXTREME', 'PERFORMANCE', 'SPORT'] as GroupType[]).map((g) => (
                  <Radio.Button key={g} value={g}>{GroupTypeLabels[g]}</Radio.Button>
                ))}
              </Radio.Group>
            </Col>
            <Col>
              <Space>
                <Button icon={<SaveOutlined />} size="small" onClick={handleSaveConfig}>保存配置</Button>
                <Button icon={<FolderOpenOutlined />} size="small" onClick={handleLoadConfig}>加载配置</Button>
              </Space>
            </Col>
          </Row>
        </Card>

        {/* Team Slots */}
        <Card size="small" title={<Text strong style={{ fontSize: 15 }}>队伍车辆配置</Text>} style={{ marginBottom: 16 }}>
          <Row gutter={[12, 12]}>
            {slots.map((slot, i) => {
              const vehicle = getVehicle(slot.vehicleId);
              const isEditing = editingAlias === i;
              return (
                <Col xs={12} sm={12} md={6} key={i}>
                  <div style={{
                    border: '1px solid #d9d9d9', borderRadius: 8, padding: 12,
                    background: vehicle ? '#e6f4ff' : '#fafafa',
                    textAlign: 'center', minHeight: 120, display: 'flex',
                    flexDirection: 'column', justifyContent: 'center', gap: 6,
                    transition: 'all 0.2s',
                    position: 'relative',
                  }}>
                    {/* Badge */}
                    <Badge count={i + 1} style={{ position: 'absolute', top: -6, left: -6 }}
                      overflowCount={99}
                      color={vehicle ? '#1677ff' : '#bbb'}
                    />
                    {/* Remove button */}
                    {vehicle && (
                      <Button
                        size="small" type="text" danger
                        icon={<CloseOutlined />}
                        onClick={() => handleRemoveVehicle(i)}
                        style={{ position: 'absolute', top: 2, right: 2 }}
                      />
                    )}

                    {/* Alias */}
                    {isEditing ? (
                      <Space.Compact size="small" style={{ width: '100%' }}>
                        <Input
                          size="small"
                          value={aliasDraft}
                          onChange={(e) => setAliasDraft(e.target.value)}
                          onPressEnter={() => handleAliasSave(i)}
                          onBlur={() => handleAliasSave(i)}
                          autoFocus
                          maxLength={8}
                          style={{ fontSize: 12 }}
                        />
                      </Space.Compact>
                    ) : (
                      <Text
                        strong
                        style={{ fontSize: 13, cursor: 'pointer', color: vehicle ? '#1677ff' : '#999' }}
                        onClick={() => startEditAlias(i)}
                      >
                        {slotLabel(slot, i)} <EditOutlined style={{ fontSize: 10 }} />
                      </Text>
                    )}

                    {/* Vehicle name or select */}
                    {vehicle ? (
                      <>
                        <Text style={{ fontSize: 12, color: '#666' }}>{vehicle.name}</Text>
                        <Text style={{ fontSize: 11, color: '#999' }}>
                          {vehicle.ecuMin}-{vehicle.ecuMax}阶
                        </Text>
                        <Button
                          size="small" icon={<SwapOutlined />}
                          onClick={() => setPickerSlot(i)}
                        >换车</Button>
                      </>
                    ) : (
                      <Button
                        size="small" type="primary" ghost icon={<SearchOutlined />}
                        onClick={() => setPickerSlot(i)}
                        style={{ marginTop: 4 }}
                      >选择</Button>
                    )}
                  </div>
                </Col>
              );
            })}
          </Row>
        </Card>

        {/* Calculate button */}
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <Button
            type="primary"
            size="large"
            icon={<ThunderboltFilled />}
            onClick={handleQuery}
            loading={loading}
            disabled={selectedVehicleIds.length === 0}
            style={{ minWidth: 200, height: 44, fontSize: 16 }}
          >
            计算地图池
          </Button>
        </div>

        {/* Results */}
        <Card title={
          <Space>
            <Text strong style={{ fontSize: 15 }}>地图池结果</Text>
            {result && (
              <Tag color="blue">共 {result.unionCount} 个地图</Tag>
            )}
            {result && result.intersectionCount > 0 && (
              <Tag color="gold">交集 {result.intersectionCount} 个</Tag>
            )}
          </Space>
        }>
          <Spin spinning={loading}>
            {!result ? (
              <Empty description="选择车辆后点击「计算地图池」查看结果" />
            ) : result.maps.length === 0 ? (
              <Empty description="所选车辆均无大分图数据" />
            ) : (
              <>
                {/* Summary */}
                <div style={{
                  padding: '8px 16px', background: '#fafafa', marginBottom: 12, borderRadius: 6,
                  display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
                }}>
                  <Text>并集地图：<Text strong>{result.unionCount}</Text></Text>
                  <Text>全员共有：<Text strong style={{ color: '#faad14' }}>{result.intersectionCount}</Text></Text>
                  {result.hasEmptyVehicle && (
                    <Tag color="orange">有车辆无大分图，未计入并集</Tag>
                  )}
                </div>

                {/* Map list */}
                <div style={{ maxHeight: 500, overflowY: 'auto' }}>
                  {result.maps.map((m) => {
                    const isIntersection = m.intersection && m.vehicleCount === selectedVehicleIds.length;
                    const mapVehicles = m.vehicleIds
                      .map((vid) => {
                        const idx = slots.findIndex((s) => s.vehicleId === vid);
                        return idx >= 0 ? slotLabel(slots[idx], idx) : null;
                      })
                      .filter(Boolean);

                    return (
                      <div
                        key={m.mapId}
                        style={{
                          padding: '12px 16px',
                          borderBottom: '1px solid #f0f0f0',
                          background: isIntersection ? '#fffbe6' : undefined,
                          borderLeft: isIntersection ? '4px solid #faad14' : '4px solid transparent',
                          transition: 'all 0.2s',
                        }}
                      >
                        <Row justify="space-between" align="middle">
                          <Col>
                            <Space>
                              {isIntersection && <StarFilled style={{ color: '#faad14', fontSize: 16 }} />}
                              <Text strong style={{ fontSize: 15 }}>
                                {m.mapName}
                              </Text>
                              {isIntersection && (
                                <Tag color="gold" style={{ fontWeight: 'bold' }}>全员</Tag>
                              )}
                            </Space>
                          </Col>
                          <Col>
                            <Text type="secondary" style={{ fontSize: 13 }}>
                              车辆：{mapVehicles.length > 0 ? mapVehicles.join(', ') : '-'}
                            </Text>
                          </Col>
                        </Row>
                      </div>
                    );
                  })}
                </div>

                {/* Legend */}
                <Divider style={{ margin: '12px 0 0' }} />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  <StarFilled style={{ color: '#faad14' }} /> 高亮黄底的地图为所有车辆共有，可作为优先选择
                </Text>
              </>
            )}
          </Spin>
        </Card>
      </Content>

      {/* Login modal */}
      <Modal title="用户登录" open={loginOpen} onCancel={() => setLoginOpen(false)} onOk={handleLogin} okText="登录">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input placeholder="用户名" value={loginForm.username}
            onChange={(e) => setLoginForm((f) => ({ ...f, username: e.target.value }))} />
          <Input.Password placeholder="密码" value={loginForm.password}
            onChange={(e) => setLoginForm((f) => ({ ...f, password: e.target.value }))} />
          <Button type="link" style={{ padding: 0, textAlign: 'left' }} onClick={() => { setLoginOpen(false); setRegisterOpen(true); }}>
            还没有账号？立即注册
          </Button>
        </div>
      </Modal>

      {/* Register modal */}
      <Modal title="用户注册" open={registerOpen} onCancel={() => setRegisterOpen(false)} onOk={handleRegister} okText="注册">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input placeholder="用户名" value={registerForm.username}
            onChange={(e) => setRegisterForm((f) => ({ ...f, username: e.target.value }))} />
          <Input placeholder="昵称（可选）" value={registerForm.nickname}
            onChange={(e) => setRegisterForm((f) => ({ ...f, nickname: e.target.value }))} />
          <Input.Password placeholder="密码" value={registerForm.password}
            onChange={(e) => setRegisterForm((f) => ({ ...f, password: e.target.value }))} />
          <Button type="link" style={{ padding: 0, textAlign: 'left' }} onClick={() => { setRegisterOpen(false); setLoginOpen(true); }}>
            已有账号？立即登录
          </Button>
        </div>
      </Modal>

      {/* Vehicle picker modal */}
      <Modal
        title={`为 ${pickerSlot !== null ? slotLabel(slots[pickerSlot], pickerSlot) : ''} 选择车辆`}
        open={pickerSlot !== null}
        onCancel={() => setPickerSlot(null)}
        footer={null}
        width={640}
      >
        {pickerSlot !== null && (
          <div>
            <Text type="secondary" style={{ marginBottom: 8, display: 'block' }}>
              当前组别：{GroupTypeLabels[groupType]} — 共 {groupVehicles().length} 辆车
            </Text>
            <Row gutter={[8, 8]}>
              {groupVehicles().map((v) => {
                const alreadySelected = selectedVehicleIds.includes(v.id);
                const isCurrent = slots[pickerSlot].vehicleId === v.id;
                return (
                  <Col span={12} key={v.id}>
                    <div
                      onClick={() => {
                        if (!alreadySelected || isCurrent) handleSelectVehicle(v.id);
                      }}
                      style={{
                        padding: '10px 14px',
                        border: '1px solid #d9d9d9',
                        borderRadius: 6,
                        cursor: alreadySelected && !isCurrent ? 'not-allowed' : 'pointer',
                        background: isCurrent ? '#e6f4ff' : alreadySelected ? '#f5f5f5' : '#fff',
                        opacity: alreadySelected && !isCurrent ? 0.5 : 1,
                        transition: 'all 0.15s',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      }}
                    >
                      <span>
                        <Text strong={isCurrent}>{v.name}</Text>
                        <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                          {v.ecuMin}-{v.ecuMax}阶
                        </Text>
                      </span>
                      {isCurrent && <Tag color="blue" style={{ margin: 0 }}>当前</Tag>}
                      {alreadySelected && !isCurrent && <Tag style={{ margin: 0 }}>已选</Tag>}
                    </div>
                  </Col>
                );
              })}
            </Row>
            {groupVehicles().length === 0 && (
              <Empty description={`${GroupTypeLabels[groupType]}暂无车辆`} />
            )}
          </div>
        )}
      </Modal>
    </Layout>
  );
}
