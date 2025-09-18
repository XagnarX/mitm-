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
  Tag,
  Tooltip,
  Badge,
  message,
  DatePicker,
  Switch,
  Statistic,
} from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  FilterOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { api, Request, APIResponse } from '../services/api';
import { formatBytes, formatTime, formatRelativeTime, getMethodColor } from '../utils/format';

const { Title, Text } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

const Requests: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [requests, setRequests] = useState<Request[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 });

  // Filter states
  const [searchHash, setSearchHash] = useState('');
  const [selectedEndpointId, setSelectedEndpointId] = useState<number | undefined>();
  const [hasResponseFilter, setHasResponseFilter] = useState<boolean | undefined>();
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  const [showStats, setShowStats] = useState(true);

  const loadRequests = async (page = 1, pageSize = 20) => {
    setLoading(true);
    try {
      const params: any = { page, limit: pageSize };
      if (searchHash) params.hash = searchHash;
      if (selectedEndpointId) params.endpoint_id = selectedEndpointId;

      const response = await api.getRequests(params);
      setRequests(response.data);
      setPagination({
        current: response.pagination?.page || 1,
        pageSize: response.pagination?.limit || 20,
        total: response.pagination?.total || 0,
      });
    } catch (error) {
      message.error('加载请求记录失败');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, [searchHash, selectedEndpointId]);

  // Process and filter data
  const processedRequests = useMemo(() => {
    let filtered = [...requests];

    // Response filter
    if (hasResponseFilter !== undefined) {
      filtered = filtered.filter(request => request.has_response === hasResponseFilter);
    }

    // Date range filter
    if (dateRange) {
      const [start, end] = dateRange;
      filtered = filtered.filter(request => {
        const requestDate = dayjs(request.created_at);
        return requestDate.isAfter(start) && requestDate.isBefore(end);
      });
    }

    return filtered;
  }, [requests, hasResponseFilter, dateRange]);

  // Generate statistics
  const stats = useMemo(() => {
    const withResponse = processedRequests.filter(r => r.has_response).length;
    const withoutResponse = processedRequests.length - withResponse;
    const responseRate = processedRequests.length > 0 ? (withResponse / processedRequests.length * 100) : 0;

    const totalSize = processedRequests.reduce((sum, request) => sum + (request.content_length || 0), 0);
    const avgSize = processedRequests.length > 0 ? Math.round(totalSize / processedRequests.length) : 0;

    const contentTypes = processedRequests.reduce((acc, request) => {
      const type = request.content_type || 'unknown';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const methods = processedRequests.reduce((acc, request) => {
      if (request.endpoint) {
        acc[request.endpoint.method] = (acc[request.endpoint.method] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);

    return {
      total: processedRequests.length,
      withResponse,
      withoutResponse,
      responseRate,
      totalSize,
      avgSize,
      contentTypes,
      methods,
      topContentTypes: Object.entries(contentTypes)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5)
    };
  }, [processedRequests]);

  const columns = [
    {
      title: '请求Hash',
      dataIndex: 'request_hash',
      key: 'request_hash',
      width: 120,
      render: (hash: string) => (
        <Tooltip title={hash}>
          <Text code>{hash.substring(0, 12)}...</Text>
        </Tooltip>
      ),
    },
    {
      title: '端点信息',
      dataIndex: 'endpoint',
      key: 'endpoint',
      width: 300,
      render: (endpoint: any) => (
        endpoint ? (
          <div>
            <div>
              <Tag color={getMethodColor(endpoint.method)}>
                {endpoint.method}
              </Tag>
              <Button
                type="link"
                size="small"
                onClick={() => navigate(`/endpoint/${endpoint.id}`)}
                style={{ padding: 0, height: 'auto' }}
              >
                查看端点
              </Button>
            </div>
            <Tooltip title={endpoint.uri}>
              <Text ellipsis style={{ fontSize: '12px', color: '#666' }}>
                {endpoint.uri.length > 50 ? `${endpoint.uri.substring(0, 50)}...` : endpoint.uri}
              </Text>
            </Tooltip>
          </div>
        ) : (
          <Text type="secondary">未知端点</Text>
        )
      ),
    },
    {
      title: 'Content-Type',
      dataIndex: 'content_type',
      key: 'content_type',
      width: 150,
      render: (type: string) => (
        type ? (
          <Tag>{type.split(';')[0]}</Tag>
        ) : (
          <Text type="secondary">-</Text>
        )
      ),
    },
    {
      title: '大小',
      dataIndex: 'content_length',
      key: 'content_length',
      width: 100,
      render: (size: number) => size ? formatBytes(size) : '-',
    },
    {
      title: '响应状态',
      dataIndex: 'has_response',
      key: 'has_response',
      width: 100,
      render: (hasResponse: boolean) => (
        <Tag
          color={hasResponse ? 'success' : 'default'}
          icon={hasResponse ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
        >
          {hasResponse ? '有响应' : '无响应'}
        </Tag>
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
      width: 100,
      render: (record: Request) => (
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => navigate(`/request/${record.id}`)}
        >
          详情
        </Button>
      ),
    },
  ];

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2}>请求记录</Title>
        <Text type="secondary">
          查看和分析所有捕获的HTTP请求，共 {stats.total} 条记录
        </Text>
      </div>

      {/* Statistics Cards */}
      {showStats && (
        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col span={6}>
            <Card>
              <Statistic
                title="总请求数"
                value={stats.total}
                prefix={<ClockCircleOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="响应率"
                value={stats.responseRate}
                suffix="%"
                precision={1}
                prefix={<CheckCircleOutlined />}
                valueStyle={{ color: stats.responseRate > 80 ? '#3f8600' : '#cf1322' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="平均大小"
                value={formatBytes(stats.avgSize)}
                prefix={<FilterOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="总数据量"
                value={formatBytes(stats.totalSize)}
                prefix={<FilterOutlined />}
              />
            </Card>
          </Col>
        </Row>
      )}

      {/* Filters */}
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16} align="middle">
          <Col span={6}>
            <Input
              placeholder="搜索请求Hash..."
              prefix={<SearchOutlined />}
              value={searchHash}
              onChange={(e) => setSearchHash(e.target.value)}
              allowClear
            />
          </Col>
          <Col span={4}>
            <Select
              placeholder="响应状态"
              value={hasResponseFilter}
              onChange={setHasResponseFilter}
              allowClear
              style={{ width: '100%' }}
            >
              <Option value={true}>有响应</Option>
              <Option value={false}>无响应</Option>
            </Select>
          </Col>
          <Col span={6}>
            <RangePicker
              value={dateRange}
              onChange={setDateRange}
              showTime
              format="YYYY-MM-DD HH:mm"
              placeholder={['开始时间', '结束时间']}
              style={{ width: '100%' }}
            />
          </Col>
          <Col span={4}>
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={() => loadRequests(pagination.current, pagination.pageSize)}
              loading={loading}
            >
              刷新
            </Button>
          </Col>
          <Col span={4}>
            <Switch
              checked={showStats}
              onChange={setShowStats}
              checkedChildren="显示统计"
              unCheckedChildren="隐藏统计"
            />
          </Col>
        </Row>

        {/* Quick Stats */}
        <Row style={{ marginTop: 16 }}>
          <Col span={24}>
            <Space wrap>
              <span>快速统计：</span>
              <Badge count={stats.withResponse} status="success" text="有响应" />
              <Badge count={stats.withoutResponse} status="default" text="无响应" />
              {stats.topContentTypes.map(([type, count]) => (
                <Badge key={type} count={count} status="processing" text={type} />
              ))}
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Main Table */}
      <Card title="请求列表">
        <Table
          columns={columns}
          dataSource={processedRequests}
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
              loadRequests(page, pageSize);
            },
          }}
          scroll={{ x: 1200 }}
        />
      </Card>
    </div>
  );
};

export default Requests;