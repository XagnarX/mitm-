import React from 'react';
import { Modal, Button, Alert, Table, Tag, Typography, Space } from 'antd';
import { SwapOutlined } from '@ant-design/icons';
import { Request } from '../services/api';
import { formatTime } from '../utils/format';

const { Title, Text } = Typography;

interface RequestComparisonModalProps {
  visible: boolean;
  onClose: () => void;
  selectedRequests: Request[];
  comparisonData: {
    headers: any[];
    params: any[];
    body: any[];
    requests: Array<{index: number, hash: string, time: string}>;
  } | null;
}

const RequestComparisonModal: React.FC<RequestComparisonModalProps> = ({
  visible,
  onClose,
  selectedRequests,
  comparisonData
}) => {
  if (!comparisonData) return null;

  // Generate table columns dynamically
  const generateColumns = (category: string) => [
    {
      title: '字段名',
      dataIndex: 'key',
      key: 'key',
      width: 200,
      fixed: 'left' as const,
      render: (key: string) => <Text strong>{key}</Text>
    },
    ...comparisonData.requests.map((req, index) => ({
      title: `请求${index + 1}`,
      dataIndex: `request_${index}`,
      key: `request_${index}`,
      width: 100,
      align: 'center' as const,
      render: (value: string) => (
        <Tag color={value === '✓' ? 'green' : 'red'}>
          {value}
        </Tag>
      )
    }))
  ];

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <SwapOutlined style={{ marginRight: 8 }} />
          请求结构比较分析
        </div>
      }
      open={visible}
      onCancel={onClose}
      width={1200}
      footer={[
        <Button key="close" onClick={onClose}>
          关闭
        </Button>
      ]}
    >
      <div>
        {/* Request Info Header */}
        <div style={{ marginBottom: 16 }}>
          <Title level={4}>已选择 {selectedRequests.length} 个请求进行比较</Title>
          <Space wrap>
            {comparisonData.requests.map((req, index) => (
              <Tag key={index} color="blue">
                请求{index + 1}: {req.hash.substring(0, 8)}... ({formatTime(req.time).split(' ')[1]})
              </Tag>
            ))}
          </Space>
        </div>

        {/* Headers Comparison */}
        <div style={{ marginBottom: 24 }}>
          <Title level={5}>请求头字段比较 ({comparisonData.headers.length} 个字段)</Title>
          {comparisonData.headers.length === 0 ? (
            <Alert
              message="所有请求都没有请求头字段"
              type="info"
            />
          ) : (
            <Table
              dataSource={comparisonData.headers}
              columns={generateColumns('headers')}
              pagination={false}
              size="small"
              scroll={{ x: 600 }}
              bordered
            />
          )}
        </div>

        {/* Parameters Comparison */}
        <div style={{ marginBottom: 24 }}>
          <Title level={5}>查询参数比较 ({comparisonData.params.length} 个参数)</Title>
          {comparisonData.params.length === 0 ? (
            <Alert
              message="所有请求都没有查询参数"
              type="info"
            />
          ) : (
            <Table
              dataSource={comparisonData.params}
              columns={generateColumns('params')}
              pagination={false}
              size="small"
              scroll={{ x: 600 }}
              bordered
            />
          )}
        </div>

        {/* Body Fields Comparison */}
        <div style={{ marginBottom: 24 }}>
          <Title level={5}>请求体字段比较 ({comparisonData.body.length} 个字段)</Title>
          {comparisonData.body.length === 0 ? (
            <Alert
              message="所有请求都没有JSON请求体字段"
              type="info"
            />
          ) : (
            <Table
              dataSource={comparisonData.body}
              columns={generateColumns('body')}
              pagination={false}
              size="small"
              scroll={{ x: 600 }}
              bordered
            />
          )}
        </div>

        <Alert
          message="比较说明"
          description="✓ 表示该请求包含此字段，✗ 表示该请求不包含此字段。字段的差异是导致请求hash不同的主要原因。"
          type="success"
          showIcon
        />
      </div>
    </Modal>
  );
};

export default RequestComparisonModal;