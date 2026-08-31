import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Button, theme, Drawer, List, Empty, Spin, message } from 'antd';
import {
  HomeOutlined, MenuFoldOutlined, MenuUnfoldOutlined,
  NotificationOutlined, HistoryOutlined,
} from '@ant-design/icons';

import Home from './pages/Home';
import CarDetail from './pages/CarDetail';
import MapDetail from './pages/MapDetail';
import { contentApi, settingApi, statsApi } from './api';
import useIsMobile from './utils/useIsMobile';

const { Header, Sider, Content } = Layout;

export default function App() {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [footer, setFooter] = useState({ copyright: '', icp: '' });
  const [drawerType, setDrawerType] = useState(null);
  const [contents, setContents] = useState([]);
  const [contentsLoading, setContentsLoading] = useState(false);
  const [visitors, setVisitors] = useState({ pv: 0, uv: 0 });
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const { token: { colorBgContainer, borderRadiusLG } } = theme.useToken();

  useEffect(() => {
    if (!isMobile) setDrawerOpen(false);
  }, [isMobile]);

  useEffect(() => {
    settingApi.list().then(res => {
      const map = {};
      res.data.forEach(s => { map[s.settingKey] = s.settingValue; });
      setFooter({ copyright: map.site_copyright || '', icp: map.site_icp || '' });
    }).catch(() => {});
  }, []);

  // 访客统计:localStorage 生成固定访客 ID,路由变化时上报一次,页脚展示今日数据
  const visitRef = useRef(null);
  useEffect(() => {
    const now = Date.now();
    if (visitRef.current && now - visitRef.current < 3000) return; // 避免重复挂载重复计数
    visitRef.current = now;
    let visitorId = localStorage.getItem('racing_visitor_id');
    if (!visitorId) {
      visitorId = crypto.randomUUID
        ? crypto.randomUUID()
        : `v-${now}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem('racing_visitor_id', visitorId);
    }
    statsApi.visit(visitorId).then(res => {
      const today = res.data.today;
      if (today) setVisitors({ pv: today.pv || 0, uv: today.uv || 0 });
    }).catch(() => {});
  }, [location.pathname]);

  const openDrawer = async (type) => {
    setDrawerType(type);
    setContentsLoading(true);
    try {
      const res = await contentApi.list(type);
      setContents(res.data);
    } catch (e) {
      message.error('内容加载失败,请稍后重试');
    } finally {
      setContentsLoading(false);
    }
  };

  const drawerTitle = drawerType === 'announcement' ? '公告' : '更新记录';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {!isMobile && (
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
            fontSize: collapsed ? 16 : 18,
            color: '#e30613',
            borderBottom: '1px solid #f0f0f0',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            cursor: 'pointer',
          }} onClick={() => navigate('/')}>
            {collapsed ? '🏎' : '巅峰极速 · 大分图'}
          </div>
          <Menu
            mode="inline"
            selectedKeys={[location.pathname === '/' ? '/' : '']}
            items={[{ key: '/', icon: <HomeOutlined />, label: '查询中心' }]}
            onClick={({ key }) => navigate(key)}
            style={{ borderRight: 0 }}
          />
        </Sider>
      )}
      <Layout>
        <Header style={{
          padding: '0 24px',
          background: colorBgContainer,
          display: 'flex',
          alignItems: 'center',
          borderBottom: '1px solid #f0f0f0',
        }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Button
              type="text"
              icon={isMobile ? <MenuUnfoldOutlined /> : collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => isMobile ? setDrawerOpen(true) : setCollapsed(!collapsed)}
              style={{ fontSize: 16, width: 48, height: 48 }}
            />
            <span style={{ marginLeft: 12, fontSize: 16, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              巅峰极速排位赛 · 大分图查询
            </span>
          </div>
        </Header>
        <Content style={{ margin: isMobile ? 12 : 24 }}>
          <div style={{ padding: isMobile ? 12 : 24, minHeight: 360, background: colorBgContainer, borderRadius: borderRadiusLG }}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/car/:id" element={<CarDetail />} />
              <Route path="/map/:id" element={<MapDetail />} />
            </Routes>
          </div>
        </Content>
        <div style={{
          textAlign: 'center', padding: '12px 24px', fontSize: 12, color: '#999',
          borderTop: '1px solid #f0f0f0', background: colorBgContainer,
        }}>
          <div>今日访问 {visitors.pv} 次 · 今日访客 {visitors.uv} 人</div>
          {(footer.copyright || footer.icp) && (
            <div>
              {footer.copyright}
              {footer.copyright && footer.icp && <span> · </span>}
              {footer.icp && (
                <a href="https://beian.miit.gov.cn" target="_blank" rel="noreferrer" style={{ color: '#999' }}>
                  {footer.icp}
                </a>
              )}
            </div>
          )}
        </div>
      </Layout>

      {/* 悬浮按钮:公告 / 更新记录 */}
      <div style={{
        position: 'fixed', right: 20, bottom: 20, zIndex: 1000,
        display: 'flex', flexDirection: 'column', gap: 8,
      }}>
        <Button type="primary" shape="round" icon={<NotificationOutlined />} onClick={() => openDrawer('announcement')}>
          公告
        </Button>
        <Button shape="round" icon={<HistoryOutlined />} onClick={() => openDrawer('update')}>
          更新记录
        </Button>
      </div>
      <Drawer
        title={drawerTitle}
        open={drawerType != null}
        onClose={() => setDrawerType(null)}
        width={isMobile ? '100%' : 420}
      >
        {contentsLoading ? (
          <Spin style={{ display: 'block', margin: '40px auto' }} />
        ) : contents.length === 0 ? (
          <Empty description="暂无内容" />
        ) : (
          <List
            itemLayout="vertical"
            dataSource={contents}
            renderItem={item => (
              <List.Item key={item.id}>
                <List.Item.Meta
                  title={<span style={{ fontWeight: 600 }}>{item.title}</span>}
                  description={item.createdAt ? `发布于 ${String(item.createdAt).slice(0, 10)}` : ''}
                />
                <div style={{ whiteSpace: 'pre-wrap', color: '#333', fontSize: 13 }}>{item.content}</div>
              </List.Item>
            )}
          />
        )}
      </Drawer>

      {/* 手机端导航抽屉 */}
      <Drawer
        placement="left"
        width={220}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        styles={{ body: { padding: 0 } }}
      >
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 'bold',
          fontSize: 18,
          color: '#e30613',
          borderBottom: '1px solid #f0f0f0',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          cursor: 'pointer',
        }} onClick={() => { navigate('/'); setDrawerOpen(false); }}>
          巅峰极速 · 大分图
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname === '/' ? '/' : '']}
          items={[{ key: '/', icon: <HomeOutlined />, label: '查询中心' }]}
          onClick={({ key }) => { navigate(key); setDrawerOpen(false); }}
          style={{ borderRight: 0 }}
        />
      </Drawer>
    </Layout>
  );
}
