import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Table, Tag, Button, Typography, Spin, Space, Select } from 'antd';
import { ArrowLeftOutlined, CarOutlined, TrophyOutlined } from '@ant-design/icons';
import { carApi, scoreApi } from '../api';

const { Title, Text } = Typography;

const formatLap = (seconds) => {
  if (seconds == null) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
};

export default function CarDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [car, setCar] = useState(null);
  const [scores, setScores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tier, setTier] = useState(5);
  const [regionFilter, setRegionFilter] = useState(null);

  useEffect(() => {
    Promise.all([
      carApi.get(id),
      scoreApi.findByCar(id, tier),
    ]).then(([carRes, scoreRes]) => {
      setCar(carRes.data);
      setScores(scoreRes.data);
    }).finally(() => setLoading(false));
  }, [id, tier]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
  if (!car) return <div>车辆不存在</div>;

  const columns = [
    { title: '地图', dataIndex: 'mapName', key: 'mapName' },
    {
      title: '评分', key: 'score',
      render: (_, record) => (
        <Tag color={record.scoreTypeColor || '#1890ff'} style={{ fontSize: 13, padding: '2px 8px' }}>
          {record.scoreTypeName} ({record.scoreValue}分)
        </Tag>
      )
    },
    {
      title: '最高分', key: 'bestScore', align: 'center',
      render: (_, record) => {
        if (record.bestScore == null) return <Text type="secondary">未录入</Text>;
        return (
          <Space size={4}>
            <Text strong style={{ color: '#e30613', fontSize: 15 }}>{record.bestScore}</Text>
            {record.fromFullTier && <Tag color="orange" style={{ fontSize: 10 }}>满阶参考</Tag>}
          </Space>
        );
      }
    },
    {
      title: '最佳圈速', key: 'lap', align: 'center',
      render: (_, record) => formatLap(record.bestLapTime) || <Text type="secondary">未录入</Text>,
    },
    { title: '备注', dataIndex: 'comment', key: 'comment' },
  ];

  const regions = [...new Set(scores.map(s => s.mapRegion).filter(Boolean))];
  const highScores = scores.filter(s => s.isHighScore && (!regionFilter || s.mapRegion === regionFilter));
  const normalScores = scores.filter(s => !s.isHighScore && (!regionFilter || s.mapRegion === regionFilter));

  return (
    <div>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/')} style={{ marginBottom: 16 }}>
        返回首页
      </Button>
      <Card>
        <Title level={4}>
          <CarOutlined style={{ color: '#e30613', marginRight: 8 }} />
          {car.name}
          <Tag style={{ marginLeft: 12 }}>{car.groupName}</Tag>
          <Select
            value={tier}
            onChange={setTier}
            style={{ width: 100, marginLeft: 12 }}
            options={[0, 1, 2, 3, 4, 5].map(t => ({ label: `${t}阶`, value: t }))}
          />
          <Select
            allowClear
            placeholder="全部区域"
            style={{ width: 130, marginLeft: 12 }}
            value={regionFilter}
            onChange={setRegionFilter}
            options={regions.map(r => ({ label: r, value: r }))}
          />
        </Title>
        {car.brand && <Text type="secondary">品牌:{car.brand}</Text>}
        {car.description && <p style={{ color: '#666' }}>{car.description}</p>}
      </Card>

      {highScores.length > 0 && (
        <Card title={<span><TrophyOutlined style={{ color: '#e30613' }} /> {tier}阶大分图一览</span>} style={{ marginTop: 16 }}>
          <Table dataSource={highScores} columns={columns} rowKey="id" pagination={false} scroll={{ x: 'max-content' }} />
        </Card>
      )}

      {normalScores.length > 0 && (
        <Card title={`${tier}阶其他地图评分`} style={{ marginTop: 16 }}>
          <Table dataSource={normalScores} columns={columns} rowKey="id" pagination={false} scroll={{ x: 'max-content' }} />
        </Card>
      )}

      {scores.length === 0 && (
        <Card style={{ marginTop: 16 }}>该阶暂无评分数据</Card>
      )}
    </div>
  );
}
