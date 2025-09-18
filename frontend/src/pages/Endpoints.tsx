import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Typography,
  Input,
  Select,
  Row,
  Col,
  Statistic,
  Tag,
  Tooltip,
  Badge,
  Progress,
  message,
  Collapse,
  Switch,
} from 'antd';
import {
  SearchOutlined,
  FilterOutlined,
  ReloadOutlined,
  EyeOutlined,
  CopyOutlined,
  GlobalOutlined,
  BarChartOutlined,
  ClusterOutlined,
} from '@ant-design/icons';
import { api, APIEndpoint, APIResponse } from '../services/api';
import { formatTime, formatRelativeTime, getMethodColor } from '../utils/format';

const { Title, Text } = Typography;
const { Option } = Select;
const { Panel } = Collapse;

// Domain grouping utilities
const extractDomain = (url: string): string => {
  try {
    return new URL(url).hostname;
  } catch {
    return 'unknown';
  }
};

const groupEndpointsByDomain = (endpoints: APIEndpoint[]) => {
  return endpoints.reduce((groups, endpoint) => {
    const domain = extractDomain(endpoint.uri);
    if (!groups[domain]) {
      groups[domain] = [];
    }
    groups[domain].push(endpoint);
    return groups;
  }, {} as Record<string, APIEndpoint[]>);
};

const Endpoints: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [endpoints, setEndpoints] = useState<APIEndpoint[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 });

  // Filter states
  const [searchText, setSearchText] = useState('');
  const [selectedMethod, setSelectedMethod] = useState<string>('');
  const [selectedDomain, setSelectedDomain] = useState<string>('');
  const [sortBy, setSortBy] = useState<'created_at' | 'request_count' | 'uri'>('request_count');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // View states
  const [groupByDomain, setGroupByDomain] = useState(false);
  const [showStats, setShowStats] = useState(true);

  const loadEndpoints = async (page = 1, pageSize = 20) => {
    setLoading(true);
    try {
      const params: any = { page, limit: pageSize };
      if (selectedMethod) params.method = selectedMethod;
      if (searchText) params.search = searchText;

      const response = await api.getEndpoints(params);
      setEndpoints(response.data);
      setPagination({
        current: response.pagination?.page || 1,
        pageSize: response.pagination?.limit || 20,
        total: response.pagination?.total || 0,
      });
    } catch (error) {
      message.error('加载端点列表失败');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEndpoints();
  }, [selectedMethod, searchText]);

  // Process and filter data
  const processedEndpoints = useMemo(() => {
    let filtered = [...endpoints];

    // Domain filter
    if (selectedDomain) {
      filtered = filtered.filter(endpoint =>
        extractDomain(endpoint.uri) === selectedDomain
      );
    }

    // Sort
    filtered.sort((a, b) => {
      let aValue: any = a[sortBy];
      let bValue: any = b[sortBy];

      if (sortBy === 'created_at') {
        aValue = new Date(aValue).getTime();
        bValue = new Date(bValue).getTime();
      }

      if (sortOrder === 'desc') {
        return bValue > aValue ? 1 : -1;
      }
      return aValue > bValue ? 1 : -1;
    });

    return filtered;
  }, [endpoints, selectedDomain, sortBy, sortOrder]);

  // Generate statistics
  const stats = useMemo(() => {
    const domainGroups = groupEndpointsByDomain(processedEndpoints);
    const methods = processedEndpoints.reduce((acc, endpoint) => {
      acc[endpoint.method] = (acc[endpoint.method] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const totalRequests = processedEndpoints.reduce((sum, endpoint) => sum + endpoint.request_count, 0);
    const avgRequestsPerEndpoint = processedEndpoints.length > 0 ? Math.round(totalRequests / processedEndpoints.length) : 0;

    return {
      totalEndpoints: processedEndpoints.length,
      totalDomains: Object.keys(domainGroups).length,
      totalRequests,
      avgRequestsPerEndpoint,
      methodDistribution: methods,
      domainGroups,
      topDomains: Object.entries(domainGroups)
        .map(([domain, endpoints]) => ({
          domain,
          count: endpoints.length,
          requests: endpoints.reduce((sum, ep) => sum + ep.request_count, 0)
        }))
        .sort((a, b) => b.requests - a.requests)
        .slice(0, 5)
    };
  }, [processedEndpoints]);

  const copyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    message.success('URL已复制到剪贴板');
  };

  const copyAsCurl = (endpoint: APIEndpoint) => {
    const curl = `curl -X ${endpoint.method} "${endpoint.uri}"`;
    navigator.clipboard.writeText(curl);
    message.success('cURL命令已复制到剪贴板');
  };

  const columns = [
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
      title: 'API端点',
      dataIndex: 'uri',
      key: 'uri',
      ellipsis: true,
      render: (uri: string, record: APIEndpoint) => (
        <div>
          <Tooltip title={uri}>
            <Text copyable={{ text: uri, tooltips: ['复制URL', '已复制'] }}>
              {uri.length > 80 ? `${uri.substring(0, 80)}...` : uri}
            </Text>
          </Tooltip>
          <div style={{ marginTop: 4 }}>
            <Tag color="blue">
              {extractDomain(uri)}
            </Tag>
          </div>
        </div>
      ),
    },
    {
      title: '请求数',
      dataIndex: 'request_count',
      key: 'request_count',
      width: 100,
      sorter: true,
      render: (count: number) => (
        <Badge count={count} style={{ backgroundColor: '#52c41a' }} />
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (time: string) => (
        <Tooltip title={formatTime(time)}>
          <Text type="secondary">{formatRelativeTime(time)}</Text>
        </Tooltip>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      render: (record: APIEndpoint) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/endpoint/${record.id}`)}
          >
            详情
          </Button>
          <Button
            type="link"
            size="small"
            icon={<CopyOutlined />}
            onClick={() => copyAsCurl(record)}
          >
            cURL
          </Button>
        </Space>
      ),
    },
  ];

  const renderDomainGroupView = () => {
    return (
      <Collapse defaultActiveKey={stats.topDomains.slice(0, 3).map(d => d.domain)}>
        {Object.entries(stats.domainGroups).map(([domain, domainEndpoints]) => (
          <Panel
            key={domain}
            header={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <GlobalOutlined style={{ marginRight: 8 }} />
                  <strong>{domain}</strong>
                </div>
                <div>
                  <Tag>{domainEndpoints.length} 端点</Tag>
                  <Tag color="green">
                    {domainEndpoints.reduce((sum, ep) => sum + ep.request_count, 0)} 请求
                  </Tag>
                </div>
              </div>
            }
          >
            <Table
              columns={columns.filter(col => col.key !== 'actions')}
              dataSource={domainEndpoints}
              rowKey="id"
              size="small"
              pagination={false}
              scroll={{ x: 800 }}
            />
          </Panel>
        ))}
      </Collapse>
    );
  };

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2}>API端点管理</Title>
        <Text type="secondary">
          监控和分析所有捕获的API端点，共 {stats.totalEndpoints} 个端点，{stats.totalDomains} 个域名
        </Text>
      </div>

      {/* Statistics Cards */}
      {showStats && (
        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col span={6}>
            <Card>
              <Statistic
                title="总端点数"
                value={stats.totalEndpoints}
                prefix={<GlobalOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="总请求数"
                value={stats.totalRequests}
                prefix={<BarChartOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="平均请求/端点"
                value={stats.avgRequestsPerEndpoint}
                prefix={<ClusterOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="活跃域名"
                value={stats.totalDomains}
                prefix={<GlobalOutlined />}
              />
            </Card>
          </Col>
        </Row>
      )}

      {/* Filters */}
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16} align="middle">
          <Col span={8}>
            <Input
              placeholder="搜索API端点..."
              prefix={<SearchOutlined />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </Col>
          <Col span={4}>
            <Select
              placeholder="HTTP方法"
              value={selectedMethod}
              onChange={setSelectedMethod}
              allowClear
              style={{ width: '100%' }}
            >
              <Option value="GET">GET</Option>
              <Option value="POST">POST</Option>
              <Option value="PUT">PUT</Option>
              <Option value="DELETE">DELETE</Option>
              <Option value="PATCH">PATCH</Option>
            </Select>
          </Col>
          <Col span={4}>
            <Select
              placeholder="选择域名"
              value={selectedDomain}
              onChange={setSelectedDomain}
              allowClear
              style={{ width: '100%' }}
            >
              {stats.topDomains.map(({ domain }) => (
                <Option key={domain} value={domain}>{domain}</Option>
              ))}
            </Select>
          </Col>
          <Col span={4}>
            <Select
              value={`${sortBy}-${sortOrder}`}
              onChange={(value) => {
                const [field, order] = value.split('-');
                setSortBy(field as any);
                setSortOrder(order as any);
              }}
              style={{ width: '100%' }}
            >
              <Option value="request_count-desc">请求数↓</Option>
              <Option value="request_count-asc">请求数↑</Option>
              <Option value="created_at-desc">创建时间↓</Option>
              <Option value="created_at-asc">创建时间↑</Option>
              <Option value="uri-asc">URL↑</Option>
              <Option value="uri-desc">URL↓</Option>
            </Select>
          </Col>
          <Col span={4}>
            <Space>
              <Button
                type="primary"
                icon={<ReloadOutlined />}
                onClick={() => loadEndpoints(pagination.current, pagination.pageSize)}
                loading={loading}
              >
                刷新
              </Button>
            </Space>
          </Col>
        </Row>

        <Row style={{ marginTop: 16 }}>
          <Col span={24}>
            <Space>
              <span>视图选项：</span>
              <Switch
                checked={showStats}
                onChange={setShowStats}
                checkedChildren="显示统计"
                unCheckedChildren="隐藏统计"
              />
              <Switch
                checked={groupByDomain}
                onChange={setGroupByDomain}
                checkedChildren="域名分组"
                unCheckedChildren="列表视图"
              />
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Main Content */}
      <Card title={`端点列表 ${groupByDomain ? '(按域名分组)' : ''}`}>
        {groupByDomain ? (
          renderDomainGroupView()
        ) : (
          <Table
            columns={columns}
            dataSource={processedEndpoints}
            rowKey="id"
            loading={loading}
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: pagination.total,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total, range) => `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
              onChange: (page, pageSize) => {
                loadEndpoints(page, pageSize);
              },
            }}
            scroll={{ x: 1200 }}
          />
        )}
      </Card>
    </div>
  );
};

export default Endpoints;