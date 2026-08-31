import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Row, Col, Statistic, Typography } from 'antd';
import {
  CarOutlined, EnvironmentOutlined, TeamOutlined, StarOutlined, SettingOutlined,
  CalendarOutlined, ImportOutlined,
} from '@ant-design/icons';
import { carApi, mapApi, groupApi, scoreApi, seasonApi, statsApi } from '../../api';

const { Title } = Typography;

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ groups: 0, cars: 0, maps: 0, scores: 0, seasons: 0 });
  const [visitors, setVisitors] = useState({ pv: 0, uv: 0 });

  useEffect(() => {
    Promise.all([
      groupApi.list(), carApi.list(), mapApi.list(), scoreApi.list(), seasonApi.list(),
    ]).then(([g, c, m, s, se]) => {
      setStats({
        groups: g.data.length,
        cars: c.data.length,
        maps: m.data.length,
        scores: s.data.length,
        seasons: se.data.length,
      });
    });
    statsApi.get().then(res => {
      const today = res.data.today;
      if (today) setVisitors({ pv: today.pv || 0, uv: today.uv || 0 });
    }).catch(() => {});
  }, []);

  const quickLinks = [
    { key: '/groups', icon: <TeamOutlined />, label: '管理组别' },
    { key: '/cars', icon: <CarOutlined />, label: '管理车辆' },
    { key: '/maps', icon: <EnvironmentOutlined />, label: '管理地图' },
    { key: '/scores', icon: <StarOutlined />, label: '管理分数' },
    { key: '/seasons', icon: <CalendarOutlined />, label: '赛季管理' },
    { key: '/season-maps', icon: <EnvironmentOutlined />, label: '赛季地图' },
    { key: '/import', icon: <ImportOutlined />, label: '数据导入' },
    { key: '/settings', icon: <SettingOutlined />, label: '系统参数' },
  ];

  return (
    <div>
      <Title level={4}>
        <SettingOutlined style={{ color: '#e30613', marginRight: 8 }} />
        后台管理
      </Title>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={8} md={4}>
          <Card hoverable onClick={() => navigate('/groups')}>
            <Statistic title="组别" value={stats.groups} prefix={<TeamOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card hoverable onClick={() => navigate('/cars')}>
            <Statistic title="车辆" value={stats.cars} prefix={<CarOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card hoverable onClick={() => navigate('/maps')}>
            <Statistic title="地图" value={stats.maps} prefix={<EnvironmentOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card hoverable onClick={() => navigate('/scores')}>
            <Statistic title="评分记录" value={stats.scores} prefix={<StarOutlined />} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card hoverable onClick={() => navigate('/seasons')}>
            <Statistic title="赛季" value={stats.seasons} prefix={<CalendarOutlined />} />
          </Card>
        </Col>
      </Row>
      <Card title="访客统计" style={{ marginBottom: 24 }}>
        <Row gutter={[16, 16]}>
          <Col xs={12} sm={8} md={4}>
            <Statistic title="今日访问量" value={visitors.pv} />
          </Col>
          <Col xs={12} sm={8} md={4}>
            <Statistic title="今日访客数" value={visitors.uv} />
          </Col>
        </Row>
      </Card>
      <Card title="快捷入口">
        <Row gutter={[16, 16]}>
          {quickLinks.map(q => (
            <Col xs={24} sm={12} md={6} key={q.key}>
              <Card hoverable size="small" onClick={() => navigate(q.key)}>
                {q.icon} {q.label}
              </Card>
            </Col>
          ))}
        </Row>
      </Card>
    </div>
  );
}
