import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Button,
  Space,
  Typography,
  Spin,
  Breadcrumb,
  Tag,
  Row,
  Col,
  Descriptions,
  message,
  Tabs,
  Alert,
} from 'antd';
import {
  ArrowLeftOutlined,
  CopyOutlined,
  DownloadOutlined,
} from '@ant-design/icons';
import { api, Response } from '../services/api';
import { formatBytes, formatTime, getMethodColor, getStatusColor, formatJSON, copyToClipboard } from '../utils/format';

const { Title, Text } = Typography;
const { TabPane } = Tabs;

const RequestDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [requestResponse, setRequestResponse] = useState<Response | null>(null);

  const loadRequestDetail = async () => {
    if (!id) return;
    
    setLoading(true);
    try {
      const response = await api.getRequestResponse(parseInt(id));
      setRequestResponse(response);
    } catch (error: any) {
      if (error.response?.status === 404) {
        message.error('请求不存在或无响应数据');
      } else {
        message.error('加载请求详情失败');
      }
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequestDetail();
  }, [id]);

  const handleCopy = async (text: string, label: string) => {
    const success = await copyToClipboard(text);
    if (success) {
      message.success(`${label}已复制到剪贴板`);
    } else {
      message.error('复制失败');
    }
  };

  const handleExport = () => {
    if (!requestResponse) return;
    
    const exportData = {
      request_id: requestResponse.request_id,
      request_hash: requestResponse.request_hash,
      response: requestResponse.response,
      export_time: new Date().toISOString(),
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `request_${requestResponse.request_id}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    message.success('导出成功');
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>
          <Text>加载请求详情中...</Text>
        </div>
      </div>
    );
  }

  if (!requestResponse) {
    return (
      <div>
        <Breadcrumb style={{ marginBottom: 16 }}>
          <Breadcrumb.Item>
            <Button type="link" onClick={() => navigate('/dashboard')}>
              仪表盘
            </Button>
          </Breadcrumb.Item>
          <Breadcrumb.Item>请求详情</Breadcrumb.Item>
        </Breadcrumb>
        
        <Alert
          message="请求不存在"
          description="请求不存在或无响应数据"
          type="error"
          showIcon
          action={
            <Button size="small" onClick={() => navigate('/dashboard')}>
              返回仪表盘
            </Button>
          }
        />
      </div>
    );
  }

  const { response } = requestResponse;

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <Breadcrumb style={{ marginBottom: 16 }}>
          <Breadcrumb.Item>
            <Button type="link" onClick={() => navigate('/dashboard')}>
              仪表盘
            </Button>
          </Breadcrumb.Item>
          <Breadcrumb.Item>请求详情</Breadcrumb.Item>
        </Breadcrumb>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Title level={2} style={{ margin: 0, display: 'flex', alignItems: 'center' }}>
              <Button
                type="text"
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate('/dashboard')}
                style={{ marginRight: 8 }}
              />
              请求详情
            </Title>
            <div style={{ marginTop: 8 }}>
              <Text code>{requestResponse.request_hash}</Text>
            </div>
          </div>
          <Space>
            <Button 
              icon={<CopyOutlined />}
              onClick={() => handleCopy(requestResponse.request_hash, '请求Hash')}
            >
              复制Hash
            </Button>
            <Button 
              type="primary" 
              icon={<DownloadOutlined />} 
              onClick={handleExport}
            >
              导出数据
            </Button>
          </Space>
        </div>
      </div>

      {/* Content */}
      <Row gutter={[16, 16]}>
        {/* Basic Info */}
        <Col span={24}>
          <Card title="基本信息">
            <Descriptions column={2} bordered>
              <Descriptions.Item label="请求ID">
                {requestResponse.request_id}
              </Descriptions.Item>
              <Descriptions.Item label="请求Hash">
                <Text code copyable>{requestResponse.request_hash}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="状态码">
                <Tag 
                  color={getStatusColor(response.status_code)}
                  style={{ color: 'white', border: 'none' }}
                >
                  {response.status_code}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="响应时间">
                {response.response_time_ms ? `${response.response_time_ms}ms` : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Content-Type">
                {response.content_type || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="响应大小">
                {response.content_length ? formatBytes(response.content_length) : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="创建时间">
                {formatTime(response.created_at)}
              </Descriptions.Item>
              <Descriptions.Item label="更新时间">
                {formatTime(response.updated_at)}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>

        {/* Headers and Body */}
        <Col span={24}>
          <Card>
            <Tabs defaultActiveKey="headers">
              <TabPane tab="响应头" key="headers">
                <div style={{ position: 'relative' }}>
                  <Button
                    size="small"
                    icon={<CopyOutlined />}
                    style={{ position: 'absolute', top: 8, right: 8, zIndex: 1 }}
                    onClick={() => handleCopy(formatJSON(response.headers), '响应头')}
                  >
                    复制
                  </Button>
                  <pre style={{ 
                    background: '#f5f5f5', 
                    padding: 16, 
                    borderRadius: 6, 
                    fontSize: 13,
                    maxHeight: 400,
                    overflow: 'auto',
                    margin: 0,
                  }}>
                    {formatJSON(response.headers)}
                  </pre>
                </div>
              </TabPane>
              
              <TabPane tab="响应体" key="body">
                <div style={{ position: 'relative' }}>
                  <Button
                    size="small"
                    icon={<CopyOutlined />}
                    style={{ position: 'absolute', top: 8, right: 8, zIndex: 1 }}
                    onClick={() => handleCopy(response.body || '', '响应体')}
                  >
                    复制
                  </Button>
                  {response.body ? (
                    <pre style={{ 
                      background: '#f5f5f5', 
                      padding: 16, 
                      borderRadius: 6, 
                      fontSize: 13,
                      maxHeight: 500,
                      overflow: 'auto',
                      margin: 0,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}>
                      {response.content_type?.includes('json') ? 
                        formatJSON(response.body) : 
                        response.body
                      }
                    </pre>
                  ) : (
                    <div style={{ 
                      padding: 40, 
                      textAlign: 'center', 
                      color: '#999',
                      background: '#fafafa',
                      borderRadius: 6,
                    }}>
                      <Text type="secondary">无响应体数据</Text>
                    </div>
                  )}
                </div>
              </TabPane>
              
              <TabPane tab="原始数据" key="raw">
                <div style={{ position: 'relative' }}>
                  <Button
                    size="small"
                    icon={<CopyOutlined />}
                    style={{ position: 'absolute', top: 8, right: 8, zIndex: 1 }}
                    onClick={() => handleCopy(JSON.stringify(requestResponse, null, 2), '原始数据')}
                  >
                    复制
                  </Button>
                  <pre style={{ 
                    background: '#f5f5f5', 
                    padding: 16, 
                    borderRadius: 6, 
                    fontSize: 13,
                    maxHeight: 500,
                    overflow: 'auto',
                    margin: 0,
                  }}>
                    {JSON.stringify(requestResponse, null, 2)}
                  </pre>
                </div>
              </TabPane>
            </Tabs>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default RequestDetail;