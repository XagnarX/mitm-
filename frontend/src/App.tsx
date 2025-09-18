import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ConfigProvider, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import styled from 'styled-components';

// Pages
import Dashboard from './pages/Dashboard';
import Endpoints from './pages/Endpoints';
import Requests from './pages/Requests';
import Analytics from './pages/Analytics';
import EndpointDetail from './pages/EndpointDetail';
import RequestDetail from './pages/RequestDetail';

// Layout
import Layout from './components/Layout';

const AppContainer = styled.div`
  min-height: 100vh;
  background: #f0f2f5;
`;

const App: React.FC = () => {
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: {
          colorPrimary: '#1890ff',
          borderRadius: 6,
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif',
        },
        components: {
          Layout: {
            headerBg: '#001529',
            siderBg: '#001529',
          },
          Menu: {
            darkItemBg: '#001529',
            darkSubMenuItemBg: '#000c17',
          },
        },
      }}
    >
      <AppContainer>
        <Router>
          <Layout>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/endpoints" element={<Endpoints />} />
              <Route path="/requests" element={<Requests />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/endpoint/:id" element={<EndpointDetail />} />
              <Route path="/request/:id" element={<RequestDetail />} />
            </Routes>
          </Layout>
        </Router>
      </AppContainer>
    </ConfigProvider>
  );
};

export default App;