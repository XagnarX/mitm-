import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Typography,
  Spin,
  Breadcrumb,
  Tag,
  Tooltip,
  message,
  Row,
  Col,
  Alert,
  Badge,
  Checkbox,
} from 'antd';
import {
  ArrowLeftOutlined,
  EyeOutlined,
  ReloadOutlined,
  DiffOutlined,
} from '@ant-design/icons';
import { api, Request, EndpointRequestsResponse } from '../services/api';
import RequestComparisonModal from '../components/RequestComparisonModal';
import { formatBytes, formatTime, formatRelativeTime, getMethodColor } from '../utils/format';

const { Title, Text } = Typography;

// Multi-request comparison data generator
const generateMultiRequestComparison = (requests: Request[]) => {
  const allHeaderKeys = new Set<string>();
  const allParamKeys = new Set<string>();
  const allBodyKeys = new Set<string>();

  // Collect all possible keys from all requests
  requests.forEach(request => {
    // Headers
    Object.keys(request.headers || {}).forEach(key => allHeaderKeys.add(key));

    // Query parameters
    Object.keys(request.query_params || {}).forEach(key => allParamKeys.add(key));

    // Body (if JSON)
    if (request.content_type?.includes('json') && request.body) {
      try {
        const body = JSON.parse(request.body);
        Object.keys(body || {}).forEach(key => allBodyKeys.add(key));
      } catch (e) {
        // Invalid JSON, skip
      }
    }
  });

  // Generate comparison data
  const headers = Array.from(allHeaderKeys).map(key => ({
    key,
    ...requests.reduce((acc, req, idx) => ({
      ...acc,
      [`request_${idx}`]: req.headers?.[key] ? '✓' : '✗'
    }), {})
  }));

  const params = Array.from(allParamKeys).map(key => ({
    key,
    ...requests.reduce((acc, req, idx) => ({
      ...acc,
      [`request_${idx}`]: req.query_params?.[key] ? '✓' : '✗'
    }), {})
  }));

  const body = Array.from(allBodyKeys).map(key => ({
    key,
    ...requests.reduce((acc, req, idx) => {
      let hasKey = false;
      if (req.content_type?.includes('json') && req.body) {
        try {
          const bodyObj = JSON.parse(req.body);
          hasKey = bodyObj && bodyObj.hasOwnProperty(key);
        } catch (e) {
          hasKey = false;
        }
      }
      return {
        ...acc,
        [`request_${idx}`]: hasKey ? '✓' : '✗'
      };
    }, {})
  }));

  return {
    headers,
    params,
    body,
    requests: requests.map((req, index) => ({
      index,
      hash: req.request_hash,
      time: req.created_at
    }))
  };
};

const EndpointDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [endpoint, setEndpoint] = useState<any>(null);
  const [requests, setRequests] = useState<Request[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  // Comparison states
  const [selectedRequests, setSelectedRequests] = useState<Request[]>([]);
  const [compareModalVisible, setCompareModalVisible] = useState(false);
  const [comparisonData, setComparisonData] = useState<any>(null);

  const loadEndpointDetail = async () => {
    if (!id) return;

    try {
      const response = await api.getEndpoint(parseInt(id));
      setEndpoint(response);
    } catch (error) {
      message.error('加载端点详情失败');
      console.error(error);
    }
  };

  const loadEndpointRequests = async (page = 1, pageSize = 10) => {
    if (!id) return;

    setLoading(true);
    try {
      const response: EndpointRequestsResponse = await api.getEndpointRequests(parseInt(id), { page, limit: pageSize });
      setRequests(response.data);
      setPagination({
        current: response.pagination?.page || 1,
        pageSize: response.pagination?.limit || 10,
        total: response.pagination?.total || 0,
      });
    } catch (error) {
      message.error('加载端点请求失败');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEndpointDetail();
    loadEndpointRequests();
  }, [id]);

  const handleRequestSelect = (request: Request, checked: boolean) => {
    if (checked) {
      if (selectedRequests.length < 6) {
        setSelectedRequests([...selectedRequests, request]);
      } else {
        message.warning('最多只能选择6个请求进行比较');
      }
    } else {
      setSelectedRequests(selectedRequests.filter(r => r.id !== request.id));
    }
  };

  const handleCompareRequests = () => {
    if (selectedRequests.length < 2) {
      message.warning('请至少选择2个请求进行比较');
      return;
    }

    const comparison = generateMultiRequestComparison(selectedRequests);
    setComparisonData(comparison);
    setCompareModalVisible(true);
  };

  const columns = [
    {
      title: '选择',
      key: 'select',
      width: 60,
      render: (record: Request) => (
        <Checkbox
          checked={selectedRequests.some(r => r.id === record.id)}
          onChange={(e) => handleRequestSelect(record, e.target.checked)}
          disabled={!selectedRequests.some(r => r.id === record.id) && selectedRequests.length >= 6}
        />
      ),
    },
    {
      title: '请求Hash',
      dataIndex: 'request_hash',
      key: 'request_hash',
      width: 140,
      render: (hash: string) => (
        <Tooltip title={hash}>
          <Text code>{hash.substring(0, 12)}...</Text>
        </Tooltip>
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

  if (loading && !endpoint) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>
          <Text>加载端点详情中...</Text>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <Breadcrumb style={{ marginBottom: 16 }}>
          <Breadcrumb.Item>
            <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => navigate('/endpoints')}>
              端点管理
            </Button>
          </Breadcrumb.Item>
          <Breadcrumb.Item>端点详情</Breadcrumb.Item>
        </Breadcrumb>

        {endpoint && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
              <Tag color={getMethodColor(endpoint.method)} style={{ marginRight: 8 }}>
                {endpoint.method}
              </Tag>
              <Title level={3} style={{ margin: 0 }}>
                {endpoint.uri}
              </Title>
            </div>
            <Row gutter={16}>
              <Col span={8}>
                <Card size="small">
                  <div>请求数: <Badge count={endpoint.request_count} style={{ backgroundColor: '#52c41a' }} /></div>
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small">
                  <div>创建时间: <Text type="secondary">{formatTime(endpoint.created_at)}</Text></div>
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small">
                  <div>最后活跃: <Text type="secondary">{formatRelativeTime(endpoint.created_at)}</Text></div>
                </Card>
              </Col>
            </Row>
          </div>
        )}
      </div>

      {/* Actions */}
      <div style={{ marginBottom: 16 }}>
        <Space>
          <Button
            type="primary"
            icon={<DiffOutlined />}
            onClick={handleCompareRequests}
            disabled={selectedRequests.length < 2}
          >
            比较选中请求 ({selectedRequests.length})
          </Button>
          <Button icon={<ReloadOutlined />} onClick={() => loadEndpointRequests(pagination.current, pagination.pageSize)}>
            刷新
          </Button>
        </Space>
      </div>

      {/* Selection Status */}
      {selectedRequests.length > 0 && (
        <Alert
          message={`已选择 ${selectedRequests.length} 个请求`}
          description={`可选择最多6个请求进行结构比较分析。${selectedRequests.length >= 2 ? '点击"比较选中请求"按钮开始分析。' : '至少需要选择2个请求才能进行比较。'}`}
          type="info"
          style={{ marginBottom: 16 }}
          closable
          onClose={() => setSelectedRequests([])}
        />
      )}

      {/* Requests Table */}
      <Card title="请求记录">
        <Table
          columns={columns}
          dataSource={requests}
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
              loadEndpointRequests(page, pageSize);
            },
          }}
        />
      </Card>

      {/* Comparison Modal */}
      <RequestComparisonModal
        visible={compareModalVisible}
        onClose={() => setCompareModalVisible(false)}
        selectedRequests={selectedRequests}
        comparisonData={comparisonData}
      />
    </div>
  );
};

export default EndpointDetail;