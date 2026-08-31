import { useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Button, message, theme } from 'antd';
import {
  DashboardOutlined,
  CalendarOutlined,
  CarOutlined,
  EnvironmentOutlined,
  GlobalOutlined,
  LinkOutlined,
  ImportOutlined,
  LogoutOutlined,
} from '@ant-design/icons';
import { getMe } from '../services/adminApi';

const { Header, Sider, Content } = Layout;

const menuItems = [
  { key: '/admin', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: '/admin/seasons', icon: <CalendarOutlined />, label: '赛季管理' },
  { key: '/admin/vehicles', icon: <CarOutlined />, label: '车辆管理' },
  { key: '/admin/regions', icon: <GlobalOutlined />, label: '地区管理' },
  { key: '/admin/maps', icon: <EnvironmentOutlined />, label: '地图管理' },
  { key: '/admin/bindings', icon: <LinkOutlined />, label: '绑定管理' },
  { key: '/admin/import-export', icon: <ImportOutlined />, label: '数据导入导出' },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [username, setUsername] = useState('');
  const { token: themeToken } = theme.useToken();

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (!token) {
      navigate('/admin/login');
      return;
    }
    getMe()
      .then((user) => setUsername(user.username))
      .catch(() => {
        localStorage.removeItem('admin_token');
        navigate('/admin/login');
      });
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    message.success('已退出登录');
    navigate('/admin/login');
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        theme="dark"
      >
        <div
          style={{
            height: 48,
            margin: 16,
            color: '#fff',
            fontSize: collapsed ? 14 : 18,
            fontWeight: 'bold',
            textAlign: 'center',
            lineHeight: '48px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
          }}
        >
          {collapsed ? 'R' : '赛车工具后台'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: themeToken.colorBgContainer,
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            padding: '0 24px',
            borderBottom: '1px solid #f0f0f0',
          }}
        >
          <span style={{ marginRight: 16 }}>欢迎, {username}</span>
          <Button icon={<LogoutOutlined />} onClick={handleLogout}>
            退出
          </Button>
        </Header>
        <Content style={{ margin: 16, padding: 24, background: themeToken.colorBgContainer, borderRadius: 8 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
