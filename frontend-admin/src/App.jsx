import React, { useState } from 'react';
import { Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { Layout, Menu, Button, theme, Space, Typography, Dropdown } from 'antd';
import {
  CarOutlined, EnvironmentOutlined, TeamOutlined, SettingOutlined,
  MenuFoldOutlined, MenuUnfoldOutlined, StarOutlined, DashboardOutlined,
  FlagOutlined, CalendarOutlined, ImportOutlined, UserOutlined, LogoutOutlined,
  ScanOutlined, NotificationOutlined,
} from '@ant-design/icons';

import Login from './pages/Login';
import ProtectedRoute from './ProtectedRoute';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminGroups from './pages/admin/AdminGroups';
import AdminCars from './pages/admin/AdminCars';
import AdminMaps from './pages/admin/AdminMaps';
import AdminScoreTypes from './pages/admin/AdminScoreTypes';
import AdminScores from './pages/admin/AdminScores';
import AdminOcrImport from './pages/admin/AdminOcrImport';
import AdminSeasons from './pages/admin/AdminSeasons';
import AdminSeasonMaps from './pages/admin/AdminSeasonMaps';
import AdminSettings from './pages/admin/AdminSettings';
import AdminImport from './pages/admin/AdminImport';
import AdminContents from './pages/admin/AdminContents';
import { authApi } from './api';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const menuItems = [
  { key: '/', icon: <DashboardOutlined />, label: '管理首页' },
  { key: '/groups', icon: <FlagOutlined />, label: '组别管理' },
  { key: '/cars', icon: <CarOutlined />, label: '车辆管理' },
  { key: '/maps', icon: <EnvironmentOutlined />, label: '地图管理' },
  { key: '/score-types', icon: <StarOutlined />, label: '评分类型' },
  { key: '/scores', icon: <TeamOutlined />, label: '分数管理' },
  { key: '/ocr', icon: <ScanOutlined />, label: '图片识别' },
  { key: '/seasons', icon: <CalendarOutlined />, label: '赛季管理' },
  { key: '/season-maps', icon: <EnvironmentOutlined />, label: '赛季地图' },
  { key: '/import', icon: <ImportOutlined />, label: '数据导入' },
  { key: '/contents', icon: <NotificationOutlined />, label: '公告/更新记录' },
  { key: '/settings', icon: <SettingOutlined />, label: '系统参数' },
];

function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { token: { colorBgContainer, borderRadiusLG } } = theme.useToken();
  const username = localStorage.getItem('admin_username') || 'admin';

  const handleLogout = async () => {
    try { await authApi.logout(); } catch (e) { /* ignore */ }
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_username');
    navigate('/login', { replace: true });
  };

  const selectedKey = '/' + location.pathname.split('/').slice(1, 3).join('/');
  const menuKey = location.pathname === '/' ? '/' : selectedKey;

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        breakpoint="lg"
        style={{ background: colorBgContainer }}
      >
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 'bold',
          fontSize: collapsed ? 15 : 17,
          color: '#e30613',
          borderBottom: '1px solid #f0f0f0',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          cursor: 'pointer',
        }} onClick={() => navigate('/')}>
          {collapsed ? '⚙' : '巅峰极速 · 管理后台'}
        </div>
        <Menu
          mode="inline"
          selectedKeys={[menuKey]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderRight: 0 }}
        />
      </Sider>
      <Layout>
        <Header style={{
          padding: '0 24px',
          background: colorBgContainer,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #f0f0f0',
        }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              style={{ fontSize: 16, width: 48, height: 48 }}
            />
            <span style={{ marginLeft: 12, fontSize: 16, fontWeight: 500 }}>后台管理(仅管理员)</span>
          </div>
          <Dropdown menu={{
            items: [{ key: 'logout', icon: <LogoutOutlined />, label: '退出登录', onClick: handleLogout }],
          }}>
            <Space style={{ cursor: 'pointer' }}>
              <UserOutlined />
              <Text strong>{username}</Text>
            </Space>
          </Dropdown>
        </Header>
        <Content style={{ margin: 24 }}>
          <div style={{ padding: 24, minHeight: 360, background: colorBgContainer, borderRadius: borderRadiusLG }}>
            <Routes>
              <Route path="/" element={<AdminDashboard />} />
              <Route path="/groups" element={<AdminGroups />} />
              <Route path="/cars" element={<AdminCars />} />
              <Route path="/maps" element={<AdminMaps />} />
              <Route path="/score-types" element={<AdminScoreTypes />} />
              <Route path="/scores" element={<AdminScores />} />
              <Route path="/ocr" element={<AdminOcrImport />} />
              <Route path="/seasons" element={<AdminSeasons />} />
              <Route path="/season-maps" element={<AdminSeasonMaps />} />
              <Route path="/import" element={<AdminImport />} />
              <Route path="/contents" element={<AdminContents />} />
              <Route path="/settings" element={<AdminSettings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/*"
        element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}
      />
    </Routes>
  );
}
