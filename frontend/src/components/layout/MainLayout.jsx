import { useState } from 'react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
  Layout, Menu, Button, Typography, Avatar, Dropdown, Space, Drawer, Grid
} from 'antd';
import {
  HomeOutlined,
  ClusterOutlined,
  TagsOutlined,
  TeamOutlined,
  DatabaseOutlined,
  AuditOutlined,
  LogoutOutlined,
  UserOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MenuOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.lg;
  const { user, logout, isAdmin } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Menu users
  const userMenuItems = [
    {
      key: '/',
      icon: <HomeOutlined />,
      label: 'Карточки',
    },
    {
      key: '/subnets',
      icon: <ClusterOutlined />,
      label: 'Подсети',
    },
  ];

  // admins points
  const adminMenuItems = [
    { type: 'divider' },
    {
      key: '/admin/tags',
      icon: <TagsOutlined />,
      label: 'Теги',
    },
    {
      key: '/admin/users',
      icon: <TeamOutlined />,
      label: 'Пользователи',
    },
    {
      key: '/admin/backups',
      icon: <DatabaseOutlined />,
      label: 'Бэкапы',
    },
    {
      key: '/admin/audit',
      icon: <AuditOutlined />,
      label: 'Аудит',
    },
  ];

  const menuItems = isAdmin
    ? [...userMenuItems, ...adminMenuItems]
    : userMenuItems;

  // Для страниц карточек подсвечиваем пункт «Карточки».
  const selectedKey = location.pathname.startsWith('/cards') ? '/' : location.pathname;

  const handleNavigate = ({ key }) => {
    navigate(key);
    setDrawerOpen(false);
  };

  const menu = (
    <Menu
      mode="inline"
      selectedKeys={[selectedKey]}
      items={menuItems}
      onClick={handleNavigate}
      style={{ borderRight: 0 }}
    />
  );

  const userMenuDropdown = {
    items: [
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        label: 'Выйти',
        onClick: handleLogout,
      },
    ],
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {!isMobile && (
        <Sider
          collapsible
          collapsed={collapsed}
          trigger={null}
          theme="light"
          style={{ borderRight: '1px solid #f0f0f0' }}
        >
          <div
            style={{
              height: 64,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderBottom: '1px solid #f0f0f0',
            }}
          >
            <Text strong style={{ fontSize: collapsed ? 16 : 20, color: '#1677ff' }}>
              {collapsed ? 'IP' : 'IPcards'}
            </Text>
          </div>
          {menu}
        </Sider>
      )}

      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: isMobile ? '0 12px' : '0 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #f0f0f0',
          }}
        >
          <Button
            type="text"
            aria-label="Меню"
            icon={
              isMobile
                ? <MenuOutlined />
                : (collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />)
            }
            onClick={() => {
              if (isMobile) setDrawerOpen(true);
              else setCollapsed((prev) => !prev);
            }}
          />

          <Dropdown menu={userMenuDropdown} placement="bottomRight">
            <Space style={{ cursor: 'pointer' }}>
              <Avatar icon={<UserOutlined />} style={{ backgroundColor: '#1677ff' }} />
              <Text>
                {user?.username}
                {isAdmin && (
                  <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                    (admin)
                  </Text>
                )}
              </Text>
            </Space>
          </Dropdown>
        </Header>

        <Content className="app-content">
          <Outlet />
        </Content>
      </Layout>

      <Drawer
        title="Меню"
        placement="left"
        width={240}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        styles={{ body: { padding: 0 } }}
      >
        {menu}
      </Drawer>
    </Layout>
  );
}
