import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Table, Tag, Button, Typography, Spin, Space, Select, Input } from 'antd';
import { ArrowLeftOutlined, EnvironmentOutlined, TrophyOutlined, SearchOutlined } from '@ant-design/icons';
import { mapApi, scoreApi } from '../api';
import { matchKeyword } from '../utils/pinyin';

const { Title, Text } = Typography;

const formatLap = (seconds) => {
  if (seconds == null) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
};

export default function MapDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [map, setMap] = useState(null);
  const [scores, setScores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [groupFilter, setGroupFilter] = useState(null);
  const [carKeyword, setCarKeyword] = useState('');

  useEffect(() => {
    Promise.all([
      mapApi.get(id),
      scoreApi.findByMap(id),
    ]).then(([mapRes, scoreRes]) => {
      setMap(mapRes.data);
      setScores(scoreRes.data);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
  if (!map) return <div>地图不存在</div>;

  const groups = [...new Set(scores.map(s => s.groupName).filter(Boolean))];
  const filteredScores = scores.filter(s =>
    (!groupFilter || s.groupName === groupFilter) &&
    matchKeyword(s.carName, carKeyword));

  const columns = [
    { title: '车辆', dataIndex: 'carName', key: 'carName' },
    { title: '组别', dataIndex: 'groupName', key: 'groupName' },
    { title: '阶数', dataIndex: 'tier', key: 'tier', width: 70, align: 'center', render: v => `${v}阶` },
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
      render: (_, record) => record.bestScore != null
        ? <Text strong style={{ color: '#e30613' }}>{record.bestScore}</Text>
        : <Text type="secondary">未录入</Text>,
    },
    {
      title: '最佳圈速', key: 'lap', align: 'center',
      render: (_, record) => formatLap(record.bestLapTime) || <Text type="secondary">未录入</Text>,
    },
    { title: '备注', dataIndex: 'comment', key: 'comment' },
  ];

  return (
    <div>
      <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/')} style={{ marginBottom: 16 }}>
        返回首页
      </Button>
      <Card>
        <Title level={4}>
          <EnvironmentOutlined style={{ color: '#e30613', marginRight: 8 }} />
          {map.name}
        </Title>
        <Space wrap>
          {map.region && <Tag color="blue">区域:{map.region}</Tag>}
          {map.description && <Text type="secondary">{map.description}</Text>}
        </Space>
      </Card>
      <Card title={<span><TrophyOutlined /> 推荐车辆排名</span>} style={{ marginTop: 16 }}>
        <Space wrap style={{ marginBottom: 12 }}>
          <Select
            allowClear
            placeholder="全部组别"
            style={{ width: 150 }}
            value={groupFilter}
            onChange={setGroupFilter}
            options={groups.map(g => ({ label: g, value: g }))}
          />
          <Input
            allowClear
            placeholder="搜索车辆名称"
            prefix={<SearchOutlined />}
            style={{ width: 200 }}
            value={carKeyword}
            onChange={e => setCarKeyword(e.target.value)}
          />
          <Text type="secondary" style={{ fontSize: 12 }}>共 {filteredScores.length} 条</Text>
        </Space>
        <Table dataSource={filteredScores} columns={columns} rowKey="id" pagination={false} scroll={{ x: 'max-content' }} />
      </Card>
    </div>
  );
}
