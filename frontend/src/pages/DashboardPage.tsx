import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic } from 'antd';
import {
  CalendarOutlined,
  CarOutlined,
  EnvironmentOutlined,
  GlobalOutlined,
} from '@ant-design/icons';
import * as api from '../services/adminApi';

export default function DashboardPage() {
  const [stats, setStats] = useState({ seasons: 0, vehicles: 0, maps: 0, regions: 0, currentSeason: '' });

  useEffect(() => {
    Promise.all([
      api.getAdminSeasons(),
      api.getAdminVehicles(),
      api.getAdminMaps(),
      api.getRegions(),
    ]).then(([seasons, vehicles, maps, regions]) => {
      const cur = seasons.find((s) => s.isCurrent);
      setStats({
        seasons: seasons.length,
        vehicles: vehicles.length,
        maps: maps.length,
        regions: regions.length,
        currentSeason: cur?.name || '无',
      });
    });
  }, []);

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="赛季总数" value={stats.seasons} prefix={<CalendarOutlined />} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="车辆总数" value={stats.vehicles} prefix={<CarOutlined />} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="地图总数" value={stats.maps} prefix={<EnvironmentOutlined />} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="地区总数" value={stats.regions} prefix={<GlobalOutlined />} /></Card>
        </Col>
        <Col xs={24}>
          <Card><Statistic title="当前赛季" value={stats.currentSeason} /></Card>
        </Col>
      </Row>
    </div>
  );
}
