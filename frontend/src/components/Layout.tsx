import React, { useState, useEffect } from 'react';
import { Layout as AntLayout, Menu, Badge, Avatar, Space, Dropdown, Typography, Tooltip } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  DashboardOutlined,
  ApiOutlined,
  SettingOutlined,
  BellOutlined,
  UserOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  WifiOutlined,
  DatabaseOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import styled from 'styled-components';
import { api } from '../services/api';

const { Header, Sider, Content } = AntLayout;
const { Text } = Typography;

const StyledLayout = styled(AntLayout)`
  min-height: 100vh;
`;

const StyledHeader = styled(Header)`
  padding: 0 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #001529;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
`;

const LogoArea = styled.div`
  display: flex;
  align-items: center;
  color: white;
  font-size: 18px;
  font-weight: bold;
`;

const TriggerButton = styled.div`
  color: white;
  font-size: 18px;
  cursor: pointer;
  padding: 0 16px;
  transition: color 0.3s;
  
  &:hover {
    color: #1890ff;
  }
`;

const HeaderRight = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
`;

const StatusIndicator = styled.div<{ status: 'online' | 'offline' }>`
  display: flex;
  align-items: center;
  gap: 8px;
  color: ${props => props.status === 'online' ? '#52c41a' : '#ff4d4f'};
  font-size: 14px;
`;

const StyledContent = styled(Content)`
  margin: 24px;
  padding: 24px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  min-height: calc(100vh - 112px);
`;

interface LayoutProps {
  children: React.ReactNode;
}

interface Stats {
  endpoints: number;
  requests: number;
  responses: number;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [apiStatus, setApiStatus] = useState<'online' | 'offline'>('offline');
  const [stats, setStats] = useState<Stats>({ endpoints: 0, requests: 0, responses: 0 });
  const navigate = useNavigate();
  const location = useLocation();

  // Check API status
  useEffect(() => {
    const checkStatus = async () => {
      try {
        await api.healthCheck();
        setApiStatus('online');
        
        // Load stats if API is online
        const statsData = await api.getStats();
        setStats(statsData.totals);
      } catch (error) {
        setApiStatus('offline');
        console.error('API connection failed:', error);
      }
    };

    checkStatus();
    
    // Check status every 30 seconds
    const interval = setInterval(checkStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  // Menu items
  const menuItems = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: '仪表盘',
    },
    {
      key: '/endpoints',
      icon: <ApiOutlined />,
      label: 'API端点',
    },
    {
      key: '/requests',
      icon: <DatabaseOutlined />,
      label: '请求记录',
    },
    {
      key: '/analytics',
      icon: <ThunderboltOutlined />,
      label: '数据分析',
    },
  ];

  // User dropdown menu
  const userMenuItems = [
    {
      key: 'profile',
      label: '个人资料',
      icon: <UserOutlined />,
    },
    {
      key: 'settings',
      label: '系统设置',
      icon: <SettingOutlined />,
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'logout',
      label: '退出登录',
    },
  ];

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  const getSelectedKeys = () => {
    const path = location.pathname;
    if (path === '/' || path === '/dashboard') return ['/dashboard'];
    return [path];
  };

  return (
    <StyledLayout>
      <Sider 
        trigger={null} 
        collapsible 
        collapsed={collapsed}
        theme="dark"
        width={240}
        style={{
          position: 'fixed',
          height: '100vh',
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 100,
        }}
      >
        <LogoArea style={{ padding: '16px', borderBottom: '1px solid #1f1f1f' }}>
          <WifiOutlined style={{ marginRight: 8, fontSize: 24, color: '#1890ff' }} />
          {!collapsed && 'mitm++'}
        </LogoArea>
        
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={getSelectedKeys()}
          items={menuItems}
          onClick={handleMenuClick}
          style={{ borderRight: 0 }}
        />
        
        {/* Stats in collapsed sidebar */}
        {!collapsed && (
          <div style={{ 
            position: 'absolute', 
            bottom: 20, 
            left: 16, 
            right: 16, 
            padding: 12, 
            background: 'rgba(255,255,255,0.1)', 
            borderRadius: 6,
            fontSize: 12,
            color: '#fff'
          }}>
            <div style={{ marginBottom: 4 }}>端点: {stats.endpoints}</div>
            <div style={{ marginBottom: 4 }}>请求: {stats.requests}</div>
            <div>响应: {stats.responses}</div>
          </div>
        )}
      </Sider>

      <StyledLayout style={{ marginLeft: collapsed ? 80 : 240, transition: 'margin-left 0.2s' }}>
        <StyledHeader>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <TriggerButton onClick={() => setCollapsed(!collapsed)}>
              {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            </TriggerButton>
            
            <StatusIndicator status={apiStatus}>
              <WifiOutlined />
              <Text style={{ color: 'inherit' }}>
                API {apiStatus === 'online' ? '在线' : '离线'}
              </Text>
            </StatusIndicator>
          </div>

          <HeaderRight>
            <Space size="large">
              {/* Notifications */}
              <Tooltip title="通知">
                <Badge count={0} size="small">
                  <BellOutlined style={{ color: 'white', fontSize: 16 }} />
                </Badge>
              </Tooltip>

              {/* User Menu */}
              <Dropdown
                menu={{ 
                  items: userMenuItems,
                  onClick: ({ key }) => {
                    if (key === 'settings') {
                      navigate('/settings');
                    }
                  }
                }}
                placement="bottomRight"
              >
                <Space style={{ cursor: 'pointer' }}>
                  <Avatar size="small" icon={<UserOutlined />} />
                  <Text style={{ color: 'white' }}>管理员</Text>
                </Space>
              </Dropdown>
            </Space>
          </HeaderRight>
        </StyledHeader>

        <StyledContent>
          {children}
        </StyledContent>
      </StyledLayout>
    </StyledLayout>
  );
};

export default Layout;