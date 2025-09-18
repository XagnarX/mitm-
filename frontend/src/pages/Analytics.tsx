import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Row,
  Col,
  Typography,
  Spin,
  Statistic,
  Progress,
  Table,
  Tag,
  Space,
  Button,
  Select,
  DatePicker,
  message,
} from 'antd';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
  ResponsiveContainer,
} from 'recharts';
import {
  GlobalOutlined,
  ApiOutlined,
  ClockCircleOutlined,
  DatabaseOutlined,
  ReloadOutlined,
  DownloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { api, APIEndpoint, Request, Stats } from '../services/api';
import { formatBytes, getMethodColor } from '../utils/format';

const { Title, Text } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

// Chart colors
const COLORS = ['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2', '#eb2f96'];

const Analytics: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);
  const [endpoints, setEndpoints] = useState<APIEndpoint[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [timeRange, setTimeRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statsData, endpointsData, requestsData] = await Promise.all([
        api.getStats(),
        api.getEndpoints({ limit: 100 }),
        api.getRequests({ limit: 100 }),
      ]);

      setStats(statsData);
      setEndpoints(endpointsData.data);
      setRequests(requestsData.data);
    } catch (error) {
      message.error('加载分析数据失败');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Analyze data
  const analytics = useMemo(() => {
    if (!stats || !endpoints.length || !requests.length) {
      return null;
    }

    // Domain analysis
    const domainStats = endpoints.reduce((acc, endpoint) => {
      try {
        const domain = new URL(endpoint.uri).hostname;
        if (!acc[domain]) {
          acc[domain] = { endpoints: 0, requests: 0 };
        }
        acc[domain].endpoints += 1;
        acc[domain].requests += endpoint.request_count;
      } catch {
        // Invalid URL
      }
      return acc;
    }, {} as Record<string, { endpoints: number; requests: number }>);

    const domainChartData = Object.entries(domainStats)
      .map(([domain, data]) => ({ domain, ...data }))
      .sort((a, b) => b.requests - a.requests)
      .slice(0, 10);

    // Method analysis
    const methodStats = endpoints.reduce((acc, endpoint) => {
      acc[endpoint.method] = (acc[endpoint.method] || 0) + endpoint.request_count;
      return acc;
    }, {} as Record<string, number>);

    const methodChartData = Object.entries(methodStats).map(([method, count]) => ({
      method,
      count,
      color: getMethodColor(method)
    }));

    // Content type analysis
    const contentTypeStats = requests.reduce((acc, request) => {
      const type = request.content_type?.split(';')[0] || 'unknown';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const contentTypeChartData = Object.entries(contentTypeStats)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Response rate analysis
    const responseStats = requests.reduce((acc, request) => {
      acc.total += 1;
      if (request.has_response) {
        acc.withResponse += 1;
      }
      return acc;
    }, { total: 0, withResponse: 0 });

    const responseRate = responseStats.total > 0 ?
      (responseStats.withResponse / responseStats.total * 100) : 0;

    // Time-based analysis (simulated - would need actual timestamps)
    const timeData = Array.from({ length: 24 }, (_, hour) => ({
      hour: `${hour}:00`,
      requests: Math.floor(Math.random() * 50) + 10
    }));

    // Size analysis
    const sizeStats = requests.reduce((acc, request) => {
      if (request.content_length) {
        acc.total += request.content_length;
        acc.count += 1;
        if (request.content_length > acc.max) acc.max = request.content_length;
        if (request.content_length < acc.min) acc.min = request.content_length;
      }
      return acc;
    }, { total: 0, count: 0, max: 0, min: Infinity });

    const avgSize = sizeStats.count > 0 ? sizeStats.total / sizeStats.count : 0;

    return {
      domainChartData,
      methodChartData,
      contentTypeChartData,
      timeData,
      responseRate,
      responseStats,
      sizeStats: {
        ...sizeStats,
        average: avgSize,
        min: sizeStats.min === Infinity ? 0 : sizeStats.min
      }
    };
  }, [stats, endpoints, requests]);

  if (loading || !analytics) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>
          <Text>加载分析数据中...</Text>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Title level={2}>数据分析</Title>
          <Text type="secondary">流量拦截和API调用深度分析</Text>
        </div>
        <Space>
          <RangePicker
            value={timeRange}
            onChange={setTimeRange}
            showTime
            format="YYYY-MM-DD HH:mm"
            placeholder={['开始时间', '结束时间']}
          />
          <Button type="primary" icon={<ReloadOutlined />} onClick={loadData}>
            刷新数据
          </Button>
          <Button icon={<DownloadOutlined />}>
            导出报告
          </Button>
        </Space>
      </div>

      {/* Overview Statistics */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="总端点数"
              value={stats?.totals.endpoints || 0}
              prefix={<ApiOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="总请求数"
              value={stats?.totals.requests || 0}
              prefix={<DatabaseOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="响应率"
              value={analytics.responseRate}
              suffix="%"
              precision={1}
              prefix={<ClockCircleOutlined />}
              valueStyle={{
                color: analytics.responseRate > 80 ? '#3f8600' :
                       analytics.responseRate > 60 ? '#faad14' : '#cf1322'
              }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="平均请求大小"
              value={formatBytes(analytics.sizeStats.average)}
              prefix={<GlobalOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* Charts Grid */}
      <Row gutter={16}>
        {/* Domain Distribution */}
        <Col span={12}>
          <Card title="域名请求分布" style={{ marginBottom: 16 }}>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={analytics.domainChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="domain"
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis />
                <Tooltip />
                <Bar dataKey="requests" fill="#1890ff" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>

        {/* HTTP Method Distribution */}
        <Col span={12}>
          <Card title="HTTP方法分布" style={{ marginBottom: 16 }}>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={analytics.methodChartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ method, percent }) => `${method} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="count"
                >
                  {analytics.methodChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </Col>

        {/* Content Type Distribution */}
        <Col span={12}>
          <Card title="Content-Type分布" style={{ marginBottom: 16 }}>
            <div style={{ height: 300 }}>
              {analytics.contentTypeChartData.map((item, index) => (
                <div key={item.type} style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text>{item.type}</Text>
                    <Text strong>{item.count}</Text>
                  </div>
                  <Progress
                    percent={(item.count / analytics.contentTypeChartData[0].count) * 100}
                    strokeColor={COLORS[index % COLORS.length]}
                    showInfo={false}
                  />
                </div>
              ))}
            </div>
          </Card>
        </Col>

        {/* Time Distribution */}
        <Col span={12}>
          <Card title="24小时请求分布" style={{ marginBottom: 16 }}>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={analytics.timeData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="hour" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="requests" stroke="#1890ff" fill="#1890ff" fillOpacity={0.3} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>

      {/* Detailed Tables */}
      <Row gutter={16}>
        {/* Top Domains */}
        <Col span={12}>
          <Card title="活跃域名排行" style={{ marginBottom: 16 }}>
            <Table
              dataSource={analytics.domainChartData}
              pagination={false}
              size="small"
              columns={[
                {
                  title: '域名',
                  dataIndex: 'domain',
                  key: 'domain',
                  render: (domain: string) => (
                    <Tag icon={<GlobalOutlined />}>{domain}</Tag>
                  ),
                },
                {
                  title: '端点数',
                  dataIndex: 'endpoints',
                  key: 'endpoints',
                  width: 80,
                },
                {
                  title: '请求数',
                  dataIndex: 'requests',
                  key: 'requests',
                  width: 80,
                  render: (count: number) => (
                    <Text strong style={{ color: '#1890ff' }}>{count}</Text>
                  ),
                },
              ]}
            />
          </Card>
        </Col>

        {/* Top Endpoints */}
        <Col span={12}>
          <Card title="热门API端点" style={{ marginBottom: 16 }}>
            <Table
              dataSource={stats?.most_active_endpoints || []}
              pagination={false}
              size="small"
              columns={[
                {
                  title: '方法',
                  dataIndex: 'method',
                  key: 'method',
                  width: 80,
                  render: (method: string) => (
                    <Tag color={getMethodColor(method)}>{method}</Tag>
                  ),
                },
                {
                  title: 'URI',
                  dataIndex: 'uri',
                  key: 'uri',
                  ellipsis: true,
                },
                {
                  title: '请求数',
                  dataIndex: 'request_count',
                  key: 'request_count',
                  width: 80,
                  render: (count: number) => (
                    <Text strong style={{ color: '#52c41a' }}>{count}</Text>
                  ),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>

      {/* Summary Stats */}
      <Card title="数据摘要">
        <Row gutter={16}>
          <Col span={8}>
            <Statistic
              title="最大请求大小"
              value={formatBytes(analytics.sizeStats.max)}
              valueStyle={{ color: '#f5222d' }}
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="最小请求大小"
              value={formatBytes(analytics.sizeStats.min)}
              valueStyle={{ color: '#52c41a' }}
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="总数据传输量"
              value={formatBytes(analytics.sizeStats.total)}
              valueStyle={{ color: '#1890ff' }}
            />
          </Col>
        </Row>
      </Card>
    </div>
  );
};

export default Analytics;