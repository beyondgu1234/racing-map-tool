import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card, Row, Col, Input, Select, Table, Tag, Spin, Button, Space, Typography,
  Empty, Alert, Divider, Collapse, Tooltip, Upload, message,
} from 'antd';
import {
  SearchOutlined, CarOutlined, EnvironmentOutlined, TrophyOutlined,
  PlusOutlined, DeleteOutlined, TeamOutlined, ThunderboltOutlined,
  UserOutlined, FireOutlined, CalendarOutlined, StopOutlined, CheckCircleOutlined,
  InboxOutlined, FileImageOutlined,
} from '@ant-design/icons';
import { carApi, mapApi, scoreApi, groupApi, scoreTypeApi, seasonApi, seasonMapApi, settingApi, banApi } from '../api';
import { matchKeyword } from '../utils/pinyin';
import useIsMobile from '../utils/useIsMobile';

const { Text } = Typography;
const { Dragger } = Upload;

const TIERS = [0, 1, 2, 3, 4, 5];

// 上传前压缩:长边超过 maxSide 的大图在浏览器端等比缩放到 JPEG,
// 减少上传体积与后端解码/OCR 推理耗时;小图保持原样,避免二次压缩损失精度
// 长边阈值 2560:普通 1080p/2K 截图保持原样,仅对超大截图压缩,尽量不损失 OCR 精度
const compressImage = (file, maxSide = 2560, quality = 0.92) => new Promise((resolve) => {
  if (!file || !file.type || !file.type.startsWith('image/')) return resolve(file);
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    if (scale >= 1) {
      URL.revokeObjectURL(url);
      return resolve(file);
    }
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    canvas.toBlob((blob) => {
      if (!blob) return resolve(file);
      const name = file.name.replace(/\.[^.]+$/, '.jpg');
      resolve(new File([blob], name, { type: 'image/jpeg' }));
    }, 'image/jpeg', quality);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    resolve(file);
  };
  img.src = url;
});

const formatLap = (seconds) => {
  if (seconds == null) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
};

export default function Home() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [groups, setGroups] = useState([]);
  const [cars, setCars] = useState([]);
  const [maps, setMaps] = useState([]);
  const [scoreTypes, setScoreTypes] = useState([]);
  const [seasons, setSeasons] = useState([]);
  const [seasonMaps, setSeasonMaps] = useState([]);
  const [fullTier, setFullTier] = useState(5);
  const [banOcrEnabled, setBanOcrEnabled] = useState(true);
  // 供粘贴监听随时拿到最新的识别函数(避免闭包里的旧状态)
  const banQueryRef = useRef(null);

  // 个人大分图合集
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [selectedCarId, setSelectedCarId] = useState(null);
  const [selectedTier, setSelectedTier] = useState(5);
  const [carScores, setCarScores] = useState(null);
  const [carScoresLoading, setCarScoresLoading] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [collectionRegion, setCollectionRegion] = useState(null);
  const [mapKeyword, setMapKeyword] = useState('');

  // 组队查询
  const [teamMembers, setTeamMembers] = useState([
    { carId: null, tier: 5 },
    { carId: null, tier: 5 },
  ]);
  const [teamResult, setTeamResult] = useState(null);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamRegion, setTeamRegion] = useState(null);
  const [teamMapKeyword, setTeamMapKeyword] = useState('');
  const [teamGroup, setTeamGroup] = useState(null);

  // 排位禁图识别
  const [banFileList, setBanFileList] = useState([]);
  const [banResult, setBanResult] = useState(null);
  const [banLoading, setBanLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      groupApi.list(), carApi.list({ onlyWithHighScore: 1 }), mapApi.list(), scoreTypeApi.list(),
      seasonApi.list(), settingApi.list(),
    ]).then(([groupRes, carRes, mapRes, stRes, seasonRes, settingRes]) => {
      setGroups(groupRes.data);
      setCars(carRes.data);
      setMaps(mapRes.data);
      setScoreTypes(stRes.data);
      setSeasons(seasonRes.data);
      const ft = settingRes.data.find(s => s.settingKey === 'full_tier');
      if (ft) setFullTier(Number(ft.settingValue) || 5);
      const bo = settingRes.data.find(s => s.settingKey === 'ban_ocr_enabled');
      setBanOcrEnabled(!bo || bo.settingValue !== '0');
    });
  }, []);

  useEffect(() => {
    const active = seasons.find(s => s.isActive);
    if (!active) { setSeasonMaps([]); return; }
    seasonMapApi.list(active.id).then(res => setSeasonMaps(res.data)).catch(() => setSeasonMaps([]));
  }, [seasons]);

  const activeSeason = useMemo(() => seasons.find(s => s.isActive), [seasons]);
  const newMapIds = useMemo(() => new Set(seasonMaps.filter(sm => sm.isNewMap).map(sm => sm.mapId)), [seasonMaps]);
  const seasonMapById = useMemo(() => {
    const m = {};
    seasonMaps.forEach(sm => { m[sm.mapId] = sm; });
    return m;
  }, [seasonMaps]);

  const allRegions = useMemo(() => [...new Set(maps.map(m => m.region).filter(Boolean))], [maps]);

  useEffect(() => {
    setSelectedCarId(null);
    setCarScores(null);
  }, [selectedGroup]);

  useEffect(() => {
    setTeamMembers(prev => prev.map(m => m.carId == null ? { ...m, tier: fullTier } : m));
  }, [fullTier]);

  // 支持 Ctrl+V 直接粘贴排位禁图截图
  useEffect(() => {
    const handlePaste = (e) => {
      if (!banOcrEnabled) return;
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      const files = [];
      for (const item of items) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
      if (!files.length) return;
      e.preventDefault();
      // 只保留最新一张截图(倒计时场景,旧图自动替换)
      const latest = files[files.length - 1];
      setBanFileList([{
        uid: `paste-${Date.now()}`,
        name: latest.name || '剪贴板截图.png',
        status: 'done',
        originFileObj: latest,
      }]);
      setBanResult(null);
      message.success('已更新为最新截图');
      // 开启状态时,粘贴图片即自动识别(未选成员时由 handleBanQuery 提示)
      banQueryRef.current?.(latest);
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [banOcrEnabled]);

  const filteredCars = cars.filter(c => {
    const matchGroup = !selectedGroup || c.groupId === selectedGroup;
    const matches = matchKeyword(c.name, searchKeyword) || matchKeyword(c.brand, searchKeyword);
    return matchGroup && matches;
  });

  const handleCarSelect = async (carId, tier) => {
    setSelectedCarId(carId);
    if (!carId) { setCarScores(null); return; }
    const t = tier == null ? selectedTier : tier;
    setCarScoresLoading(true);
    try {
      const res = await scoreApi.findByCar(carId, t);
      setCarScores(res.data);
    } finally {
      setCarScoresLoading(false);
    }
  };

  const handleTierChange = async (tier) => {
    setSelectedTier(tier);
    if (selectedCarId) {
      setCarScoresLoading(true);
      try {
        const res = await scoreApi.findByCar(selectedCarId, tier);
        setCarScores(res.data);
      } finally {
        setCarScoresLoading(false);
      }
    }
  };

  const addMember = () => {
    if (teamMembers.length < 4) {
      setTeamMembers([...teamMembers, { carId: null, tier: fullTier }]);
      setTeamResult(null);
    }
  };

  const removeMember = (index) => {
    if (teamMembers.length <= 1) return;
    setTeamMembers(teamMembers.filter((_, i) => i !== index));
    setTeamResult(null);
  };

  const setMember = (index, field, value) => {
    const next = [...teamMembers];
    next[index] = { ...next[index], [field]: value };
    setTeamMembers(next);
    setTeamResult(null);
  };

  // 组别与车辆联动:组队统一选择组别后,所有成员的车辆下拉只显示该组别的车
  const memberCarOptions = () => {
    if (teamGroup) {
      return cars.filter(c => c.groupId === teamGroup)
        .map(c => ({ label: `${c.name} (${c.groupName})`, value: c.id }));
    }
    return groupedCarOptions;
  };

  const handleTeamGroupChange = (groupId) => {
    setTeamGroup(groupId);
    // 已选车辆不属于新组别的自动清空
    setTeamMembers(prev => prev.map(m => {
      if (groupId && m.carId) {
        const car = cars.find(c => c.id === m.carId);
        if (car && car.groupId !== groupId) {
          return { ...m, carId: null };
        }
      }
      return m;
    }));
    setTeamResult(null);
  };

  const handleTeamQuery = async () => {
    const valid = teamMembers.filter(m => m.carId);
    if (valid.length < 1) return;
    setTeamRegion(null);
    setTeamMapKeyword('');
    setTeamLoading(true);
    try {
      const res = await scoreApi.teamQuery(valid.map(m => ({ carId: m.carId, tier: m.tier == null ? fullTier : m.tier })));
      setTeamResult(res.data);
    } finally {
      setTeamLoading(false);
    }
  };

  const handleBanQuery = async (pastedFile) => {
    if (!banOcrEnabled || banLoading) return; // 禁用时不调用识别
    const valid = teamMembers.filter(m => m.carId);
    if (valid.length < 1) return message.warning('请先选择至少 1 位成员');
    const target = pastedFile || (banFileList.length ? banFileList.slice(-1)[0].originFileObj : null);
    if (!target) return message.warning('请先上传或粘贴排位禁图界面截图');
    setBanLoading(true);
    try {
      const file = await compressImage(target);
      const res = await banApi.parseBan(
        [file],
        valid.map(m => ({ carId: m.carId, tier: m.tier == null ? fullTier : m.tier })),
      );
      setBanResult(res.data);
    } catch (e) {
      message.error(e.response?.data?.message || '识别失败');
    } finally {
      setBanLoading(false);
    }
  };

  // 每轮渲染更新引用,使粘贴监听使用最新的成员/开关/加载状态
  useEffect(() => {
    banQueryRef.current = handleBanQuery;
  });

  const validCount = teamMembers.filter(m => m.carId).length;

  // 组别与车辆联动:选择组别后,车辆下拉只显示该组别的车
  const groupedCarOptions = groups
    .filter(g => !selectedGroup || g.id === selectedGroup)
    .map(g => ({
      label: g.name,
      options: filteredCars.filter(c => c.groupId === g.id).map(c => ({ label: `${c.name} (${c.groupName})`, value: c.id })),
    }));

  const myHighCount = carScores ? carScores.filter(s => s.isHighScore).length : 0;
  const myAdvantageCount = carScores ? carScores.filter(s => s.isHighScore && s.scoreValue === 4).length : 0;

  const selectedCar = cars.find(c => c.id === selectedCarId);

  const summaryText = () => {
    if (!selectedCar) return null;
    return (
      <>
        {selectedCar.name} · {selectedTier}阶
        {myHighCount > 0 && <span style={{ marginLeft: 8 }}>大分图 <b style={{ color: '#e30613' }}>{myHighCount}</b> 张</span>}
        {myAdvantageCount > 0 && <span style={{ marginLeft: 8 }}>其中优势图 <b style={{ color: '#fa8c16' }}>{myAdvantageCount}</b> 张</span>}
      </>
    );
  };

  const groupedIntersection = teamResult?.intersection
    ? teamResult.intersection.reduce((acc, s) => {
        if (!acc[s.mapId]) acc[s.mapId] = [];
        acc[s.mapId].push(s);
        return acc;
      }, {})
    : {};

  const teamRegions = useMemo(() => {
    const set = new Set();
    (teamResult?.intersection || []).forEach(s => s.mapRegion && set.add(s.mapRegion));
    (teamResult?.banSuggestions || []).forEach(sg => sg.entries.forEach(s => s.mapRegion && set.add(s.mapRegion)));
    return [...set];
  }, [teamResult]);

  const filteredCarScores = carScores
    ? carScores.filter(s =>
        (!collectionRegion || s.mapRegion === collectionRegion) &&
        matchKeyword(s.mapName, mapKeyword))
    : null;

  const filteredIntersection = Object.values(groupedIntersection)
    .filter(g =>
      (!teamRegion || g[0].mapRegion === teamRegion) &&
      matchKeyword(g[0].mapName, teamMapKeyword));

  const filteredBan = teamResult?.banSuggestions
    ? teamResult.banSuggestions.filter(sg =>
        (!teamRegion || sg.entries[0]?.mapRegion === teamRegion) &&
        matchKeyword(sg.mapName, teamMapKeyword))
    : [];

  // 优先按类型 id 精确匹配(赛季图/大分图同为 5 分,不能按分数值猜)
  const scoreTypeOf = (record) =>
    scoreTypes.find(st => st.id === record.scoreTypeId)
    || scoreTypes.find(st => st.name === record.scoreTypeName)
    || scoreTypes.find(st => st.scoreValue === record.scoreValue);

  const scoreTypeTag = (st) => (
    <Tag color={st?.color || '#999'} style={{ fontSize: 11 }}>
      {st?.name || '未知'}
    </Tag>
  );

  const seasonTag = (mapId) => {
    const sm = seasonMapById[mapId];
    if (!sm) return null;
    const parts = [];
    if (sm.isNewMap && sm.newMapBonus) parts.push(`新图 +${sm.newMapBonus}`);
    if (parts.length === 0) return null;
    return <Tag color="gold" style={{ fontSize: 10 }}>{parts.join(' · ')}</Tag>;
  };

  const scoreCell = (record) => {
    if (record.bestScore != null) {
      return (
        <Space size={4}>
          <Text strong style={{ color: record.fromFullTier ? '#fa8c16' : '#e30613', fontSize: 15 }}>
            {record.bestScore}
          </Text>
          {record.fromFullTier && <Tag color="orange" style={{ fontSize: 10 }}>满阶参考</Tag>}
        </Space>
      );
    }
    return <Text type="secondary" style={{ fontSize: 12 }}>未录入</Text>;
  };

  const myColumns = [
    {
      title: '地图', dataIndex: 'mapName', key: 'mapName',
      render: (name, r) => (
        <Space direction="vertical" size={2}>
          <span>
            {name}
            {r.mapRegion && <Tag color="blue" style={{ fontSize: 10, marginLeft: 6 }}>{r.mapRegion}</Tag>}
          </span>
          {seasonTag(r.mapId)}
        </Space>
      ),
    },
    {
      title: '评分类型', key: 'type', width: 110,
      render: (_, r) => scoreTypeTag(scoreTypeOf(r)),
    },
    {
      title: '最高分', key: 'bestScore', width: 130, align: 'center',
      render: (_, r) => scoreCell(r),
    },
    {
      title: '最佳圈速', key: 'lap', width: 110, align: 'center',
      render: (_, r) => formatLap(r.bestLapTime) || <Text type="secondary" style={{ fontSize: 12 }}>未录入</Text>,
    },
    { title: '备注', dataIndex: 'comment', key: 'comment', ellipsis: true },
  ];

  return (
    <div>
      {/* ===== 赛季横幅 ===== */}
      {activeSeason && (
        <div style={{
          marginBottom: 16, borderRadius: 12, padding: '14px 20px',
          background: 'linear-gradient(105deg, #3a0d12 0%, #7a0f1a 45%, #e30613 100%)',
          color: '#fff', display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center',
        }}>
          <CalendarOutlined style={{ fontSize: 22 }} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontWeight: 700, fontSize: 16 }}>当前赛季:{activeSeason.name}</div>
            <div style={{ fontSize: 12, opacity: 0.85 }}>
              {seasonMaps.filter(sm => sm.isNewMap).length > 0
                ? `本赛季新图:${seasonMaps.filter(sm => sm.isNewMap).map(sm => sm.mapName).join('、')}`
                : '本赛季暂无新图加成'}
            </div>
          </div>
          {seasonMaps.filter(sm => sm.isNewMap).slice(0, 4).map(sm => (
            <Tag key={sm.id} color="#fff" style={{ color: '#e30613', fontSize: 12, fontWeight: 600, border: 'none' }}>
              <FireOutlined /> {sm.mapName} +{sm.newMapBonus || 0}
            </Tag>
          ))}
        </div>
      )}

      {/* ===== 我的大分图合集 ===== */}
      <Card
        title={<Space><TrophyOutlined style={{ color: '#e30613' }} /><span>我的大分图合集</span></Space>}
        style={{ marginBottom: 16 }}
        extra={isMobile ? null : selectedCar ? (
          <Text type="secondary" style={{ fontSize: 12 }}>{summaryText()}</Text>
        ) : null}
      >
        <Space wrap style={{ marginBottom: 16 }}>
          <Select
            placeholder="选择组别筛选"
            allowClear
            style={{ width: isMobile ? '100%' : 150 }}
            value={selectedGroup}
            onChange={setSelectedGroup}
            options={groups.map(g => ({ label: g.name, value: g.id }))}
          />
          <Select
            showSearch
            placeholder="搜索并选择车辆"
            style={{ width: isMobile ? '100%' : 280 }}
            value={selectedCarId}
            onChange={handleCarSelect}
            filterOption={(input, option) => matchKeyword(option?.label, input)}
            options={groupedCarOptions}
            notFoundContent="未找到车辆"
          />
          <Select
            value={selectedTier}
            onChange={handleTierChange}
            style={{ width: isMobile ? '100%' : 100 }}
            options={TIERS.map(t => ({ label: `${t}阶`, value: t }))}
          />
          <Select
            allowClear
            placeholder="按区域筛选"
            style={{ width: isMobile ? '100%' : 140 }}
            value={collectionRegion}
            onChange={setCollectionRegion}
            options={allRegions.map(r => ({ label: r, value: r }))}
          />
          <Input
            allowClear
            placeholder="搜索地图名称"
            prefix={<SearchOutlined />}
            style={{ width: isMobile ? '100%' : 170 }}
            value={mapKeyword}
            onChange={e => setMapKeyword(e.target.value)}
          />
          <Input
            placeholder="搜索车辆名称/品牌"
            prefix={<SearchOutlined />}
            style={{ width: isMobile ? '100%' : 200 }}
            value={searchKeyword}
            onChange={e => setSearchKeyword(e.target.value)}
            allowClear
          />
        </Space>
        {isMobile && selectedCar && (
          <Text type="secondary" style={{ display: 'block', marginBottom: 12, fontSize: 12 }}>
            {summaryText()}
          </Text>
        )}
        <Text type="secondary" style={{ display: 'block', marginBottom: 12, fontSize: 12 }}>
          共 {filteredCars.length} 辆车;查询阶数无数据时自动展示满阶({fullTier}阶)情况
        </Text>

        <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
          {filteredCars.slice(0, 24).map(car => (
            <Col xs={12} sm={8} md={6} lg={4} key={car.id}>
              <Card
                size="small"
                hoverable
                onClick={() => { handleCarSelect(car.id, fullTier); setSelectedTier(fullTier); }}
                style={{
                  cursor: 'pointer',
                  borderColor: selectedCarId === car.id ? '#e30613' : undefined,
                  boxShadow: selectedCarId === car.id ? '0 0 0 2px rgba(227,6,19,0.15)' : undefined,
                }}
                styles={{ body: { padding: 10 } }}
              >
                <div style={{ fontWeight: 500, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <CarOutlined style={{ marginRight: 4 }} />
                  {car.name}
                </div>
                <Tag style={{ fontSize: 11, marginTop: 4 }}>{car.groupName}</Tag>
              </Card>
            </Col>
          ))}
          {filteredCars.length === 0 && <Col span={24}><Empty description="没有找到匹配的车辆" /></Col>}
        </Row>

        <Divider style={{ margin: '8px 0 16px' }} />

        {carScoresLoading && <Spin style={{ display: 'block', margin: 24 }} />}

        {!selectedCarId && !carScoresLoading && (
          <Empty description="选择车辆后查看该车各图的大分情况、最高分与圈速" />
        )}

        {selectedCarId && !carScoresLoading && carScores && (
          <Table
            dataSource={filteredCarScores}
            columns={myColumns}
            rowKey="id"
            size="small"
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: (collectionRegion || mapKeyword) ? '没有匹配的地图' : '该车暂无评分数据,请先在后台录入' }}
          />
        )}
      </Card>

      {/* ===== 组队大分图交集 ===== */}
      <Card
        title={<Space><TeamOutlined style={{ color: '#e30613' }} /><span>组队大分图交集</span></Space>}
        extra={
          <Space>
            <Text type="secondary" style={{ fontSize: 12 }}>已选 {validCount} 人</Text>
            <Button
              type="dashed"
              size="small"
              icon={<PlusOutlined />}
              onClick={addMember}
              disabled={teamMembers.length >= 4}
            >
              添加成员
            </Button>
          </Space>
        }
      >
        <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
          选择 1-4 位玩家的<Text strong>车辆 + 阶数</Text>,列出所有人的共同大分图(赛季图/大分图/优势图/一般)、各人最高分(圈速)与建议禁用地图,辅助排位赛 ban 图
        </Text>

        <Space style={{ marginBottom: 12 }} wrap>
          <Text type="secondary" style={{ fontSize: 13 }}>组队组别:</Text>
          <Select
            allowClear
            placeholder="全部组别"
            style={{ width: isMobile ? '100%' : 150 }}
            value={teamGroup}
            onChange={handleTeamGroupChange}
            options={groups.map(g => ({ label: g.name, value: g.id }))}
          />
          <Text type="secondary" style={{ fontSize: 12 }}>
            选择组别后,所有成员的车辆下拉只显示该组别车辆
          </Text>
        </Space>

        <Space direction="vertical" style={{ width: '100%' }} size={10}>
          {teamMembers.map((member, index) => (
            <Space key={index} style={{ width: '100%' }} wrap>
              <Tag color={index === 0 ? '#e30613' : '#1890ff'} style={{ width: 64, textAlign: 'center', marginRight: 0 }}>
                {index === 0 ? '自己' : `队友${index}`}
              </Tag>
              <Select
                showSearch
                allowClear
                placeholder="选择车辆"
                style={{ width: isMobile ? '100%' : 260 }}
                value={member.carId}
                onChange={(val) => setMember(index, 'carId', val)}
              filterOption={(input, option) => matchKeyword(option?.label, input)}
                options={memberCarOptions()}
                notFoundContent="未找到车辆"
              />
              <Select
                value={member.tier}
                onChange={(val) => setMember(index, 'tier', val)}
                style={{ width: 90 }}
                options={TIERS.map(t => ({ label: `${t}阶`, value: t }))}
              />
              {teamMembers.length > 1 && (
                <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => removeMember(index)} />
              )}
            </Space>
          ))}
        </Space>

        <Divider />

        <Button
          type="primary"
          size="large"
          icon={<ThunderboltOutlined />}
          onClick={handleTeamQuery}
          loading={teamLoading}
          disabled={validCount < 1}
          block
        >
          {validCount < 1 ? '请至少选择 1 辆车' : `查询 ${validCount} 位玩家的共同大分图`}
        </Button>

        {teamResult && !teamLoading && teamRegions.length > 0 && (
          <Space style={{ marginTop: 16 }} wrap>
            <Text type="secondary" style={{ fontSize: 13 }}>按区域筛选结果:</Text>
            <Select
              allowClear
              placeholder="全部区域"
              style={{ width: isMobile ? '100%' : 160 }}
              value={teamRegion}
              onChange={setTeamRegion}
              options={teamRegions.map(r => ({ label: r, value: r }))}
            />
            <Input
              allowClear
              placeholder="搜索地图名称"
              prefix={<SearchOutlined />}
              style={{ width: isMobile ? '100%' : 170 }}
              value={teamMapKeyword}
              onChange={e => setTeamMapKeyword(e.target.value)}
            />
          </Space>
        )}

        {teamLoading && <Spin style={{ display: 'block', margin: 24 }} />}

        {teamResult && !teamLoading && teamResult.intersection.length === 0 && (
          <Alert
            type="warning"
            message="没有共同大分图"
            description="这些玩家之间没有所有人共同标为「赛季图/大分图/优势图/一般」的地图,建议调整车辆或查看下方建议禁用列表"
            showIcon
            style={{ marginTop: 16 }}
          />
        )}

        {teamResult && !teamLoading && teamResult.intersection.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <Text strong style={{ fontSize: 16 }}>
              <CheckCircleOutlined style={{ color: '#e30613', marginRight: 8 }} />
              共同大分图(赛季图/大分图/优势图/一般,共 {filteredIntersection.length} 张)
            </Text>
            <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
              {filteredIntersection.map(group => (
                <Col xs={24} sm={12} lg={8} key={group[0].mapId}>
                  <Card
                    size="small"
                    title={
                      <Space>
                        <EnvironmentOutlined />
                        <Text strong>{group[0].mapName}</Text>
                        {group[0].mapRegion && <Tag color="blue" style={{ fontSize: 10 }}>{group[0].mapRegion}</Tag>}
                        {newMapIds.has(group[0].mapId) && <Tag color="gold" style={{ fontSize: 10 }}>新图</Tag>}
                      </Space>
                    }
                    hoverable
                    onClick={() => navigate(`/map/${group[0].mapId}`)}
                  >
                    {group.map(s => (
                      <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8 }}>
                        <Space size={4} style={{ minWidth: 0 }}>
                          <UserOutlined style={{ fontSize: 12 }} />
                          <Text style={{ fontSize: 13 }}>{s.carName}</Text>
                          <Tag style={{ fontSize: 10 }}>{s.queryTier ?? s.tier}阶</Tag>
                          {s.fromFullTier && <Tag color="orange" style={{ fontSize: 10 }}>满阶参考</Tag>}
                        </Space>
                        <Space size={6} style={{ flexShrink: 0 }}>
                          {s.bestScore != null && <Text strong style={{ color: '#e30613', fontSize: 13 }}>{s.bestScore}</Text>}
                          {s.bestLapTime != null && (
                            <Tooltip title={`最佳圈速 ${formatLap(s.bestLapTime)}`}>
                              <Text type="secondary" style={{ fontSize: 11 }}>{formatLap(s.bestLapTime)}</Text>
                            </Tooltip>
                          )}
                          {scoreTypeTag(scoreTypeOf(s))}
                        </Space>
                      </div>
                    ))}
                  </Card>
                </Col>
              ))}
            </Row>
            {filteredIntersection.length === 0 && (
              <Text type="secondary" style={{ display: 'block', marginTop: 12 }}>该区域下暂无共同大分图</Text>
            )}
          </div>
        )}

        {teamResult && !teamLoading && teamResult.banSuggestions.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <Text strong style={{ fontSize: 16 }}>
              <StopOutlined style={{ color: '#722ed1', marginRight: 8 }} />
              建议禁用(全员低分图,共 {filteredBan.length} 张)
            </Text>
            <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
              {filteredBan.map(sg => (
                <Col xs={24} sm={12} lg={8} key={sg.mapId}>
                  <Card
                    size="small"
                    title={<Space><StopOutlined style={{ color: '#722ed1' }} /><Text strong>{sg.mapName}</Text></Space>}
                    extra={<Tag color="#722ed1">全队平均 {sg.avgScoreValue} 分</Tag>}
                  >
                    {sg.entries.map(s => (
                      <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={{ fontSize: 12 }}>{s.carName} ({s.queryTier ?? s.tier}阶)</Text>
                        <Tag color={s.scoreTypeColor || '#999'} style={{ fontSize: 10 }}>{s.scoreTypeName}</Tag>
                      </div>
                    ))}
                  </Card>
                </Col>
              ))}
            </Row>
            {filteredBan.length === 0 && (
              <Text type="secondary" style={{ display: 'block', marginTop: 12 }}>该区域下暂无建议禁用地图</Text>
            )}
          </div>
        )}

        {teamResult && !teamLoading && teamResult.members.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <Text strong style={{ fontSize: 16 }}>
              <TrophyOutlined style={{ color: '#fa8c16', marginRight: 8 }} />
              各成员大分图合集
            </Text>
            <Collapse
              style={{ marginTop: 12 }}
              items={teamResult.members.map(m => ({
                key: m.index,
                label: (
                  <Space>
                    <Tag color={m.index === 0 ? '#e30613' : '#1890ff'}>
                      {m.index === 0 ? '自己' : `队友${m.index}`}
                    </Tag>
                    <Text strong>{m.carName}</Text>
                    <Tag>{m.tier}阶</Tag>
                    <Text type="secondary" style={{ fontSize: 12 }}>大分图 {m.highScoreMapCount} 张</Text>
                  </Space>
                ),
                children: m.highScores.length > 0 ? (
                  <Row gutter={[8, 8]}>
                    {m.highScores.map(s => (
                      <Col span={24} key={s.id}>
                        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
                          <Space>
                            <EnvironmentOutlined style={{ color: '#e30613' }} />
                            <span>{s.mapName}</span>
                            {s.mapRegion && <Tag color="blue" style={{ fontSize: 10 }}>{s.mapRegion}</Tag>}
                            {s.fromFullTier && <Tag color="orange" style={{ fontSize: 10 }}>满阶参考</Tag>}
                            {scoreTypeTag(scoreTypeOf(s))}
                          </Space>
                          <Space size={8}>
                            {s.bestScore != null && <Text strong style={{ color: '#e30613' }}>{s.bestScore}分</Text>}
                            {s.bestLapTime != null && <Text type="secondary" style={{ fontSize: 12 }}>{formatLap(s.bestLapTime)}</Text>}
                          </Space>
                        </Space>
                      </Col>
                    ))}
                  </Row>
                ) : <Text type="secondary">暂无大分图数据</Text>,
              }))}
            />
          </div>
        )}

      </Card>
      {/* ===== 排位禁图识别(后台可开关,关闭时不在查询页展示) ===== */}
      {banOcrEnabled && (
      <Card
        title={<Space><StopOutlined style={{ color: '#722ed1' }} /><span>排位禁图识别</span></Space>}
        style={{ marginTop: 16 }}
      >
        <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
          上传「排位禁图界面」截图(支持 Ctrl+V 直接粘贴),自动识别截图中的地图,并结合上方
          已选的队员车辆+阶数判断:该图对<Text strong>全体队员</Text>都是「劣势图」时,
          标红建议禁用
        </Text>
        <Space wrap style={{ marginBottom: 12 }}>
          <Button
            type="primary"
            icon={<FileImageOutlined />}
            loading={banLoading}
            disabled={banFileList.length === 0}
            onClick={handleBanQuery}
          >
            识别需要禁用的地图
          </Button>
          {banFileList.length > 0 && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              已添加 {banFileList.length} 张截图
            </Text>
          )}
        </Space>
        <Dragger
          multiple
          accept="image/*"
          maxCount={1}
          fileList={banFileList}
          beforeUpload={() => false}
          onChange={({ fileList: fl }) => setBanFileList(fl)}
          style={{ marginBottom: 12 }}
        >
          <p className="ant-upload-drag-icon"><InboxOutlined /></p>
          <p className="ant-upload-text">点击、拖拽或 Ctrl+V 粘贴排位禁图界面截图</p>
          <p className="ant-upload-hint">只识别最新的一张截图,新截图会自动替换旧图</p>
        </Dragger>

        {banLoading && <Spin style={{ display: 'block', margin: 24 }} />}

        {banResult && !banLoading && (
          <div>
            <Text strong style={{ fontSize: 15 }}>
              识别到 {banResult.maps.filter(m => !m.emptySlot).length} 张地图
              {banResult.maps.some(m => m.emptySlot) && (
                <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                  (其中 1 格为「放弃禁用」空位)
                </Text>
              )}
              {banResult.bannedCount > 0 && (
                <span style={{ marginLeft: 8 }}>
                  建议禁用 <Text strong style={{ color: '#e30613' }}>{banResult.bannedCount}</Text> 张
                </span>
              )}
            </Text>
            <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
              {banResult.maps.map((m, idx) => {
                const statusStyle = m.ban
                  ? { borderColor: '#e30613', background: '#fff1f0', boxShadow: '0 0 0 1px rgba(227,6,19,0.30)' }
                  : m.uncertain
                    ? { borderColor: '#fa8c16', background: '#fff7e6', boxShadow: '0 0 0 1px rgba(250,140,22,0.25)' }
                    : { borderColor: '#52c41a', background: '#f6ffed', boxShadow: '0 0 0 1px rgba(82,196,26,0.20)' };
                const statusTag = m.ban
                  ? <Tag color="#e30613">建议禁用</Tag>
                  : m.uncertain
                    ? <Tag color="#fa8c16">待确认</Tag>
                    : <Tag color="#52c41a">可保留</Tag>;
                if (m.emptySlot) {
                  return (
                    <Col xs={24} sm={12} md={6} key={`empty-${idx}`}>
                      <Card
                        size="small"
                        style={{
                          borderStyle: 'dashed',
                          borderColor: '#d9d9d9',
                          background: '#fafafa',
                          textAlign: 'center',
                          height: '100%',
                        }}
                      >
                        <Text type="secondary" style={{ fontSize: 12 }}>空位 · 放弃禁用</Text>
                      </Card>
                    </Col>
                  );
                }
                return (
                <Col xs={24} sm={12} md={6} key={m.mapId != null ? m.mapId : `ban-${idx}`}>
                  <Card
                    size="small"
                    style={{ ...statusStyle, height: '100%' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                      <Space wrap style={{ minWidth: 0 }}>
                        <EnvironmentOutlined style={{ color: m.ban ? '#e30613' : '#1890ff' }} />
                        <Text strong style={{ color: m.ban ? '#e30613' : m.uncertain ? '#d46b08' : '#389e0d' }}>
                          {m.mapName || m.rawText || '未识别'}
                        </Text>
                        {m.mapRegion && <Tag color="blue" style={{ fontSize: 10 }}>{m.mapRegion}</Tag>}
                      </Space>
                      {statusTag}
                    </div>
                    {m.members.map(mem => {
                      const st = scoreTypes.find(t => t.name === mem.scoreTypeName)
                        || scoreTypes.find(t => t.scoreValue === mem.scoreValue);
                      return (
                        <div key={mem.index} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, gap: 8 }}>
                          <Text style={{ fontSize: 12 }}>
                            {mem.index === 0 ? '自己' : `队友${mem.index}`} {mem.carName}
                            <Tag style={{ fontSize: 10, marginLeft: 4 }}>{mem.tier}阶</Tag>
                            {mem.fromFullTier && <Tag color="orange" style={{ fontSize: 10 }}>满阶参考</Tag>}
                          </Text>
                          {mem.noData
                            ? <Tag style={{ fontSize: 10 }}>无数据</Tag>
                            : (
                              <Space size={4}>
                                {mem.bestScore != null && (
                                  <Text strong style={{ fontSize: 12, color: '#e30613' }}>{mem.bestScore}</Text>
                                )}
                                <Tag color={st?.color || '#999'} style={{ fontSize: 10 }}>{mem.scoreTypeName}</Tag>
                              </Space>
                            )}
                        </div>
                      );
                    })}
                  </Card>
                </Col>
                );
              })}
            </Row>
          </div>
        )}
      </Card>
      )}
    </div>
  );
}
