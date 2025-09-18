import React, { useState, useEffect } from 'react';
import {
  Row,
  Col,
  Card,
  Statistic,
  Table,
  Tag,
  Input,
  Select,
  Button,
  Space,
  Typography,
  Alert,
  Spin,
  Progress,
  Tooltip,
  Modal,
  Divider,
} from 'antd';
import {
  DashboardOutlined,
  ApiOutlined,
  DatabaseOutlined,
  ClockCircleOutlined,
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  FilterOutlined,
  ExportOutlined,
} from '@ant-design/icons';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import styled from 'styled-components';
import { api, APIEndpoint, Request, Stats } from '../services/api';
import { formatBytes, formatTime, formatRelativeTime, getMethodColor, getStatusColor, debounce } from '../utils/format';

const { Title, Text } = Typography;
const { Search } = Input;
const { Option } = Select;

const DashboardContainer = styled.div`
  .ant-card {
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
    border-radius: 8px;
  }
  
  .stat-card {
    text-align: center;
    
    .ant-statistic-content {
      color: #1890ff;
    }
  }
  
  .chart-card {
    .ant-card-body {
      padding: 20px;
    }
  }
`;

const MethodTag = styled(Tag)<{ method: string }>`
  color: white;
  border: none;
  font-weight: bold;
  background: ${props => getMethodColor(props.method)};
`;

const StatusTag = styled(Tag)<{ status: number }>`
  color: white;
  border: none;
  font-weight: bold;
  background: ${props => getStatusColor(props.status)};
`;

interface RequestWithResponse extends Request {
  response?: {
    status_code: number;
    response_time_ms: number | null;
  };
  fullResponse?: {
    status_code: number;
    headers: Record<string, string>;
    body: string | null;
    response_time_ms: number | null;
    content_length: number;
    content_type: string;
    created_at: string;
    updated_at: string;
  };
}

const Dashboard: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [endpoints, setEndpoints] = useState<APIEndpoint[]>([]);
  const [recentRequests, setRecentRequests] = useState<RequestWithResponse[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState<string>('');
  const [selectedRequest, setSelectedRequest] = useState<RequestWithResponse | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  // Load dashboard data
  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [statsData, endpointsData, requestsData] = await Promise.all([
        api.getStats(),
        api.getEndpoints({ limit: 50 }),
        api.getRequests({ limit: 20 }),
      ]);

      setStats(statsData);
      setEndpoints(endpointsData.data);
      
      // Load response data for recent requests
      const requestsWithResponses = await Promise.all(
        requestsData.data.map(async (request) => {
          try {
            if (request.has_response) {
              const response = await api.getRequestResponse(request.id);
              return {
                ...request,
                response: response.response,
              };
            }
            return request;
          } catch {
            return request;
          }
        })
      );
      
      setRecentRequests(requestsWithResponses);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
    
    // Auto refresh every 30 seconds
    const interval = setInterval(loadDashboardData, 30000);
    return () => clearInterval(interval);
  }, []);

  // Debounced search
  const debouncedSearch = debounce((value: string) => {
    setSearchTerm(value);
  }, 300);

  // Filter endpoints
  const filteredEndpoints = endpoints.filter(endpoint => {
    const matchesSearch = !searchTerm || endpoint.uri.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesMethod = !methodFilter || endpoint.method === methodFilter;
    return matchesSearch && matchesMethod;
  });

  // Generate chart data
  const generateChartData = () => {
    // Group endpoints by hour for the last 24 hours
    const now = new Date();
    const hours = [];
    
    for (let i = 23; i >= 0; i--) {
      const hour = new Date(now.getTime() - i * 60 * 60 * 1000);
      hours.push({
        time: hour.getHours() + ':00',
        requests: Math.floor(Math.random() * 50), // Mock data
        responses: Math.floor(Math.random() * 45),
      });
    }
    
    return hours;
  };

  // Generate method distribution data
  const generateMethodData = () => {
    const methodCounts: Record<string, number> = {};
    endpoints.forEach(endpoint => {
      methodCounts[endpoint.method] = (methodCounts[endpoint.method] || 0) + endpoint.request_count;
    });
    
    return Object.entries(methodCounts).map(([method, count]) => ({
      method,
      count,
      color: getMethodColor(method),
    }));
  };

  // Show request detail
  const showRequestDetail = async (request: RequestWithResponse) => {
    try {
      // Get full request details including response
      if (request.has_response) {
        const response = await api.getRequestResponse(request.id);
        setSelectedRequest({
          ...request,
          fullResponse: response.response,
          request_hash: response.request_hash
        });
      } else {
        setSelectedRequest(request);
      }
      setDetailModalVisible(true);
    } catch (error) {
      console.error('Failed to load request details:', error);
      // Still show what we have
      setSelectedRequest(request);
      setDetailModalVisible(true);
    }
  };

  // Endpoints table columns
  const endpointColumns = [
    {
      title: '方法',
      dataIndex: 'method',
      key: 'method',
      width: 80,
      render: (method: string) => <MethodTag method={method}>{method}</MethodTag>,
    },
    {
      title: 'URI',
      dataIndex: 'uri',
      key: 'uri',
      ellipsis: true,
      render: (uri: string) => (
        <Tooltip title={uri}>
          <Text copyable={{ text: uri }}>{uri}</Text>
        </Tooltip>
      ),
    },
    {
      title: '请求数',
      dataIndex: 'request_count',
      key: 'request_count',
      width: 100,
      render: (count: number) => (
        <Statistic
          value={count}
          valueStyle={{ fontSize: 14 }}
        />
      ),
    },
    {
      title: '最后更新',
      dataIndex: 'updated_at',
      key: 'updated_at',
      width: 120,
      render: (time: string) => (
        <Tooltip title={formatTime(time)}>
          <Text type="secondary">{formatRelativeTime(time)}</Text>
        </Tooltip>
      ),
    },
  ];

  // Recent requests table columns
  const requestColumns = [
    {
      title: '方法',
      dataIndex: ['endpoint', 'method'],
      key: 'method',
      width: 80,
      render: (method: string) => method ? <MethodTag method={method}>{method}</MethodTag> : '-',
    },
    {
      title: 'URI',
      dataIndex: ['endpoint', 'uri'],
      key: 'uri',
      ellipsis: true,
      render: (uri: string) => uri || '-',
    },
    {
      title: '状态',
      key: 'status',
      width: 80,
      render: (record: RequestWithResponse) => {
        if (record.response?.status_code) {
          return <StatusTag status={record.response.status_code}>{record.response.status_code}</StatusTag>;
        }
        return <Tag color="default">无响应</Tag>;
      },
    },
    {
      title: '响应时间',
      key: 'response_time',
      width: 100,
      render: (record: RequestWithResponse) => {
        if (record.response?.response_time_ms) {
          return `${record.response.response_time_ms}ms`;
        }
        return '-';
      },
    },
    {
      title: '大小',
      dataIndex: 'content_length',
      key: 'content_length',
      width: 100,
      render: (size: number) => size ? formatBytes(size) : '-',
    },
    {
      title: '时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 120,
      render: (time: string) => (
        <Tooltip title={formatTime(time)}>
          <Text type="secondary">{formatRelativeTime(time)}</Text>
        </Tooltip>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 80,
      render: (record: RequestWithResponse) => (
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => showRequestDetail(record)}
        >
          详情
        </Button>
      ),
    },
  ];

  if (!stats) {
    return (
      <DashboardContainer>
        <div style={{ textAlign: 'center', padding: '100px 0' }}>
          <Spin size="large" />
          <div style={{ marginTop: 16 }}>
            <Text>加载仪表盘数据中...</Text>
          </div>
        </div>
      </DashboardContainer>
    );
  }

  const chartData = generateChartData();
  const methodData = generateMethodData();
  const coverageRate = stats.totals.requests > 0 ? (stats.totals.responses / stats.totals.requests * 100) : 0;

  return (
    <DashboardContainer>
      {/* Header */}
      <Row style={{ marginBottom: 24 }}>
        <Col span={24}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <Title level={2} style={{ margin: 0, display: 'flex', alignItems: 'center' }}>
                <DashboardOutlined style={{ marginRight: 8, color: '#1890ff' }} />
                流量监控仪表盘
              </Title>
              <Text type="secondary">实时监控HTTP/HTTPS流量拦截与分析</Text>
            </div>
            <Space>
              <Button icon={<ExportOutlined />}>导出报告</Button>
              <Button type="primary" icon={<ReloadOutlined />} onClick={loadDashboardData} loading={loading}>
                刷新数据
              </Button>
            </Space>
          </div>
        </Col>
      </Row>

      {/* Statistics Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic
              title="API端点"
              value={stats.totals.endpoints}
              prefix={<ApiOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic
              title="总请求数"
              value={stats.totals.requests}
              prefix={<DatabaseOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic
              title="总响应数"
              value={stats.totals.responses}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic
              title="响应覆盖率"
              value={coverageRate.toFixed(1)}
              suffix="%"
              valueStyle={{ color: coverageRate > 80 ? '#52c41a' : coverageRate > 50 ? '#faad14' : '#ff4d4f' }}
            />
            <Progress
              percent={coverageRate}
              size="small"
              strokeColor={coverageRate > 80 ? '#52c41a' : coverageRate > 50 ? '#faad14' : '#ff4d4f'}
              style={{ marginTop: 8 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Charts */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={16}>
          <Card title="24小时流量趋势" className="chart-card">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" />
                <YAxis />
                <RechartsTooltip />
                <Line type="monotone" dataKey="requests" stroke="#1890ff" name="请求数" />
                <Line type="monotone" dataKey="responses" stroke="#52c41a" name="响应数" />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="请求方法分布" className="chart-card">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={methodData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="method" />
                <YAxis />
                <RechartsTooltip />
                <Bar dataKey="count" fill="#1890ff" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>

      {/* Hot Endpoints */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col span={24}>
          <Card
            title="热门API端点"
            extra={
              <Space>
                <Search
                  placeholder="搜索URI..."
                  allowClear
                  onChange={e => debouncedSearch(e.target.value)}
                  style={{ width: 200 }}
                />
                <Select
                  placeholder="筛选方法"
                  allowClear
                  value={methodFilter}
                  onChange={setMethodFilter}
                  style={{ width: 120 }}
                >
                  <Option value="GET">GET</Option>
                  <Option value="POST">POST</Option>
                  <Option value="PUT">PUT</Option>
                  <Option value="DELETE">DELETE</Option>
                </Select>
              </Space>
            }
          >
            <Table
              columns={endpointColumns}
              dataSource={filteredEndpoints}
              rowKey="id"
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total, range) => `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
              }}
              size="middle"
            />
          </Card>
        </Col>
      </Row>

      {/* Recent Requests */}
      <Row>
        <Col span={24}>
          <Card title="最近请求">
            <Table
              columns={requestColumns}
              dataSource={recentRequests}
              rowKey="id"
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showTotal: (total, range) => `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
              }}
              size="middle"
            />
          </Card>
        </Col>
      </Row>

      {/* Request Detail Modal */}
      <Modal
        title="请求详情"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={null}
        width={800}
      >
        {selectedRequest && (
          <div>
            <Row gutter={[16, 16]}>
              <Col span={24}>
                <Card size="small" title="基本信息">
                  <Row gutter={[16, 8]}>
                    <Col span={8}>
                      <Text strong>方法:</Text> <MethodTag method={selectedRequest.endpoint?.method || 'UNKNOWN'}>
                        {selectedRequest.endpoint?.method || 'UNKNOWN'}
                      </MethodTag>
                    </Col>
                    <Col span={16}>
                      <Text strong>URI:</Text> <Text copyable>{selectedRequest.endpoint?.uri || 'Unknown'}</Text>
                    </Col>
                    <Col span={8}>
                      <Text strong>请求Hash:</Text>
                    </Col>
                    <Col span={16}>
                      <Text copyable code>{selectedRequest.request_hash}</Text>
                    </Col>
                    <Col span={8}>
                      <Text strong>创建时间:</Text>
                    </Col>
                    <Col span={16}>
                      <Text>{formatTime(selectedRequest.created_at)}</Text>
                    </Col>
                  </Row>
                </Card>
              </Col>
              
              {(selectedRequest.response || selectedRequest.fullResponse) && (
                <Col span={24}>
                  <Card size="small" title="响应信息">
                    <Row gutter={[16, 8]}>
                      <Col span={8}>
                        <Text strong>状态码:</Text> <StatusTag status={selectedRequest.fullResponse?.status_code || selectedRequest.response?.status_code || 0}>
                          {selectedRequest.fullResponse?.status_code || selectedRequest.response?.status_code || 0}
                        </StatusTag>
                      </Col>
                      <Col span={8}>
                        <Text strong>响应时间:</Text> <Text>{selectedRequest.fullResponse?.response_time_ms || selectedRequest.response?.response_time_ms || 0}ms</Text>
                      </Col>
                      <Col span={8}>
                        <Text strong>大小:</Text> <Text>{formatBytes(selectedRequest.fullResponse?.content_length || selectedRequest.content_length || 0)}</Text>
                      </Col>
                    </Row>
                  </Card>
                </Col>
              )}
              
              <Col span={24}>
                <Card size="small" title="请求头">
                  <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 4, fontSize: 12 }}>
                    {JSON.stringify(selectedRequest.headers, null, 2)}
                  </pre>
                </Card>
              </Col>
              
              {selectedRequest.body && (
                <Col span={24}>
                  <Card size="small" title="请求体">
                    <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 4, fontSize: 12, maxHeight: 200, overflow: 'auto' }}>
                      {selectedRequest.body}
                    </pre>
                  </Card>
                </Col>
              )}

              {selectedRequest.fullResponse?.headers && (
                <Col span={24}>
                  <Card size="small" title="响应头">
                    <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 4, fontSize: 12, maxHeight: 200, overflow: 'auto' }}>
                      {JSON.stringify(selectedRequest.fullResponse.headers, null, 2)}
                    </pre>
                  </Card>
                </Col>
              )}

              {selectedRequest.fullResponse?.body && (
                <Col span={24}>
                  <Card size="small" title="响应体">
                    <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 4, fontSize: 12, maxHeight: 300, overflow: 'auto' }}>
                      {selectedRequest.fullResponse.body}
                    </pre>
                  </Card>
                </Col>
              )}
            </Row>
          </div>
        )}
      </Modal>
    </DashboardContainer>
  );
};

export default Dashboard;