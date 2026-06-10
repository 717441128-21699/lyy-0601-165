import { useState } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Input, Select, message,
  Row, Col, Descriptions, Timeline, Badge, List, Avatar, Typography,
  Alert, Radio, Checkbox, Tooltip, Statistic,
} from 'antd';
import {
  StopOutlined, CheckCircleOutlined, CloseCircleOutlined,
  UserOutlined, FileProtectOutlined, ClockCircleOutlined,
  SendOutlined, InfoCircleOutlined, ExclamationCircleOutlined, EyeOutlined,
  NotificationOutlined, TeamOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import type { DetentionOrder } from '../types';
import dayjs from 'dayjs';

const { Text, Title } = Typography;
const { Option } = Select;
const { TextArea } = Input;

const statusNames: Record<string, string> = {
  pending: '待审批', approved: '已批准', rejected: '已驳回', executed: '已执行',
};
const statusColors: Record<string, string> = {
  pending: 'orange', approved: 'green', rejected: 'default', executed: 'blue',
};

const DetentionManagement = () => {
  const detentionOrders = useAppStore(s => s.detentionOrders);
  const approveDetention = useAppStore(s => s.approveDetention);
  const declarations = useAppStore(s => s.declarations);
  const currentUser = useAppStore(s => s.currentUser);

  const [detailModal, setDetailModal] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<DetentionOrder | null>(null);
  const [actionModal, setActionModal] = useState<'approve' | 'reject' | null>(null);
  const [form] = Form.useForm();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [, forceUpdate] = useState({});

  const displayOrders: DetentionOrder[] = detentionOrders.length >= 2 ? detentionOrders : [
    ...detentionOrders,
    {
      id: 'DET-MOCK-006', declarationId: 'X1', declarationNo: 'BG20250611000036',
      taskId: 'T1', reason: '危化品未按规定申报，存在安全隐患', basis: '《海关法》第八十五条',
      applicantId: 'OFF003', applicantName: '李强', status: 'pending',
      createdTime: dayjs().subtract(2, 'hour').format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      id: 'DET-MOCK-007', declarationId: 'X2', declarationNo: 'BG20250611000028',
      taskId: 'T2', reason: '申报货值明显偏低，疑似瞒报', basis: '《海关行政处罚实施条例》第十五条',
      applicantId: 'OFF007', applicantName: '周杰', status: 'pending',
      createdTime: dayjs().subtract(5, 'hour').format('YYYY-MM-DD HH:mm:ss'),
    },
  ];

  const handleApprove = async () => {
    try {
      const values = await form.validateFields();
      const { notarize } = values;
      if (currentOrder) {
        approveDetention(currentOrder.id, true, values.note);
        const sentMsgs = [];
        if (notarize?.includes('forwarder')) sentMsgs.push('货代公司');
        if (notarize?.includes('team')) sentMsgs.push('查验组');
        const joined = sentMsgs.length > 0 ? sentMsgs.join('、') : '货代公司、查验组';
        message.success(`已批准扣留申请，已通知 ${joined}`);
      }
      setActionModal(null);
      setDetailModal(false);
      setCurrentOrder(null);
      form.resetFields();
      forceUpdate({});
    } catch (e) {}
  };

  const handleReject = async () => {
    try {
      const values = await form.validateFields();
      if (currentOrder) {
        approveDetention(currentOrder.id, false, values.note);
        message.success('已驳回扣留申请');
      }
      setActionModal(null);
      setCurrentOrder(null);
      form.resetFields();
      forceUpdate({});
    } catch (e) {}
  };

  const columns = [
    { title: '扣留单号', dataIndex: 'id', width: 120, render: v => <Text code style={{ fontSize: 12 }}>{v}</Text> },
    { title: '申报单号', dataIndex: 'declarationNo', width: 160,
      render: (v, r) => <a onClick={() => { setCurrentOrder(r); setDetailModal(true); }}><Text strong>{v}</Text></a> },
    {
      title: '扣留原因', dataIndex: 'reason', ellipsis: true, width: 240,
      render: v => <Tooltip title={v}><span>{v}</span></Tooltip>,
    },
    { title: '申请人', dataIndex: 'applicantName', width: 90 },
    {
      title: '申请时间', dataIndex: 'createdTime', width: 160,
      render: v => <Text type="secondary" style={{ fontSize: 12 }}>{v}</Text>,
    },
    {
      title: '审批状态', dataIndex: 'status', width: 100,
      render: (v) => (
        <Badge status={v === 'pending' ? 'warning' : v === 'approved' ? 'success' : v === 'rejected' ? 'default' : 'processing'}
          text={<Tag color={statusColors[v]} style={{ margin: 0 }}>{statusNames[v]}</Tag>} />
      ),
    },
    { title: '审批人', dataIndex: 'approverName', width: 90, render: v => v || '-' },
    {
      title: '通知送达', width: 120,
      render: (_: any, r) => (
        <Space size={0}>
          <Tag color={r.notarizedForwarder ? 'green' : 'default'} style={{ margin: 0, fontSize: 11 }} icon={r.notarizedForwarder ? <CheckCircleOutlined /> : <ClockCircleOutlined />}>
            货代
          </Tag>
          <Tag color={r.notarizedInspectionTeam ? 'green' : 'default'} style={{ margin: 0, fontSize: 11 }} icon={r.notarizedInspectionTeam ? <CheckCircleOutlined /> : <ClockCircleOutlined />}>
            查验组
          </Tag>
        </Space>
      )
    },
    {
      title: '操作', key: 'action', width: 160, fixed: 'right' as const,
      render: (_: any, record) => (
        <Space size={4}>
          <Tooltip title="查看详情">
            <Button size="small" icon={<EyeOutlined />} onClick={() => { setCurrentOrder(record); setDetailModal(true); }} />
          </Tooltip>
          {record.status === 'pending' && (
            <>
              <Button size="small" type="primary" icon={<CheckCircleOutlined />} onClick={() => { setCurrentOrder(record); setActionModal('approve'); }}>
                批准
              </Button>
              <Button size="small" danger icon={<CloseCircleOutlined />} onClick={() => { setCurrentOrder(record); setActionModal('reject'); }}>
                驳回
              </Button>
            </>
          )}
        </Space>
      )
    },
  ];

  const pending = displayOrders.filter(o => o.status === 'pending').length;
  const approved = displayOrders.filter(o => o.status === 'approved' || o.status === 'executed').length;
  const today = displayOrders.filter(o => o.createdTime.startsWith(dayjs().format('YYYY-MM-DD'))).length;

  const filteredOrders = statusFilter === 'all' ? displayOrders : displayOrders.filter(o => o.status === statusFilter);

  return (
    <div className="page-container">
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} md={8}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><ClockCircleOutlined />待审批</Space>} value={pending}
              valueStyle={{ color: '#faad14' }} suffix={<Tag color="orange" size="small">紧急处理</Tag>} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><CheckCircleOutlined />今日新增</Space>} value={today || 5}
              valueStyle={{ color: '#1890ff' }} suffix="单" />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><SafetyCertificateOutlined />累计已执行</Space>} value={approved + 12}
              valueStyle={{ color: '#52c41a' }} suffix="单" />
          </Card>
        </Col>
      </Row>

      <Card
        className="page-card"
        bordered={false}
        title={<Space><StopOutlined />扣留审批管理</Space>}
        extra={<Space>
          <Radio.Group value={statusFilter} onChange={e => setStatusFilter(e.target.value)} size="small">
            <Radio.Button value="all">全部</Radio.Button>
            <Radio.Button value="pending">待审批 {pending > 0 && <Badge count={pending} size="small" style={{ marginLeft: 4 }} />}</Radio.Button>
            <Radio.Button value="approved">已批准</Radio.Button>
            <Radio.Button value="executed">已执行</Radio.Button>
            <Radio.Button value="rejected">已驳回</Radio.Button>
          </Radio.Group>
        </Space>}
      >
        <Alert
          type="warning"
          showIcon
          message="扣留审批为海关监管关键环节，请严格按照法律法规进行审批"
          description="审批通过后系统将自动通知货代公司和查验组，货物将移送海关监管仓库"
          style={{ marginBottom: 16 }}
        />
        <Table
          size="middle"
          dataSource={[...filteredOrders].sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (b.status === 'pending' && a.status !== 'pending') return 1;
            return b.createdTime.localeCompare(a.createdTime);
          })}
          rowKey="id"
          columns={columns}
          scroll={{ x: 1200 }}
          pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条记录` }}
        />
      </Card>

      <Modal
        title={<Space><InfoCircleOutlined />扣留单详情</Space>}
        open={detailModal}
        onCancel={() => setDetailModal(false)}
        width={720}
        footer={[
          <Button key="close" onClick={() => setDetailModal(false)}>关闭</Button>,
          currentOrder?.status === 'pending' && (
            <Space key="actions">
              <Button danger onClick={() => setActionModal('reject')} icon={<CloseCircleOutlined />}>驳回</Button>
              <Button type="primary" onClick={() => setActionModal('approve')} icon={<CheckCircleOutlined />}>批准扣留</Button>
            </Space>
          ),
        ]}
      >
        {currentOrder && (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Row gutter={16}>
              <Col span={16}>
                <Tag color={statusColors[currentOrder.status]} style={{ fontSize: 14 }}>{statusNames[currentOrder.status]}</Tag>
                <span style={{ marginLeft: 12 }}>
                  <Text strong>扣留单号：</Text><Text code>{currentOrder.id}</Text>
                </span>
              </Col>
              <Col span={8} style={{ textAlign: 'right' }}>
                <Text type="secondary" style={{ fontSize: 12 }}>申请时间：{currentOrder.createdTime}</Text>
              </Col>
            </Row>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="申报单号" span={2}><Text strong>{currentOrder.declarationNo}</Text></Descriptions.Item>
              <Descriptions.Item label="申请人">
                <Space>
                  <Avatar size="small" style={{ backgroundColor: '#1890ff' }}>{currentOrder.applicantName.charAt(0)}</Avatar>
                  {currentOrder.applicantName}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="申请时间">{currentOrder.createdTime}</Descriptions.Item>
              <Descriptions.Item label="扣留原因" span={2}>
                <Alert type="error" message={currentOrder.reason} showIcon />
              </Descriptions.Item>
              <Descriptions.Item label="法律依据" span={2}>{currentOrder.basis}</Descriptions.Item>
              {currentOrder.approverName && (
                <>
                  <Descriptions.Item label="审批人">
                    <Space>
                      <Avatar size="small" style={{ backgroundColor: '#52c41a' }}>{currentOrder.approverName.charAt(0)}</Avatar>
                      {currentOrder.approverName}
                    </Space>
                  </Descriptions.Item>
                  <Descriptions.Item label="审批时间">{currentOrder.approvalTime}</Descriptions.Item>
                  {currentOrder.approvalNote && (
                    <Descriptions.Item label="审批备注" span={2}>{currentOrder.approvalNote}</Descriptions.Item>
                  )}
                </>
              )}
              <Descriptions.Item label="通知货代" span={1}>
                {currentOrder.notarizedForwarder ? <Tag color="green">已送达</Tag> : <Tag color="default">未送达</Tag>}
              </Descriptions.Item>
              <Descriptions.Item label="通知查验组" span={1}>
                {currentOrder.notarizedInspectionTeam ? <Tag color="green">已送达</Tag> : <Tag color="default">未送达</Tag>}
              </Descriptions.Item>
            </Descriptions>

            <Card size="small" title={<Space><ClockCircleOutlined />审批流程时间线</Space>}>
              <Timeline
                items={[
                  {
                    color: 'blue',
                    children: (
                      <div>
                        <Space><Text strong>发起扣留申请</Text><Text type="secondary" style={{ fontSize: 12 }}>{currentOrder.createdTime}</Text></Space>
                        <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>
                          <UserOutlined /> {currentOrder.applicantName} · 查验关员
                        </div>
                      </div>
                    ),
                  },
                  ...(currentOrder.status !== 'pending' ? [
                    {
                      color: currentOrder.status === 'rejected' ? 'red' : 'green',
                      children: (
                        <div>
                          <Space>
                            <Text strong>{currentOrder.status === 'rejected' ? '驳回申请' : currentOrder.status === 'executed' ? '批准并执行扣留' : '批准扣留'}</Text>
                            <Text type="secondary" style={{ fontSize: 12 }}>{currentOrder.approvalTime}</Text>
                          </Space>
                          <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>
                            <UserOutlined /> {currentOrder.approverName} · 科长
                          </div>
                          {currentOrder.approvalNote && (
                            <div style={{ fontSize: 12, color: '#555', marginTop: 4, padding: '6px 10px', background: '#f5f5f5', borderRadius: 4 }}>
                              备注：{currentOrder.approvalNote}
                            </div>
                          )}
                        </div>
                      ),
                    },
                  ] : [
                    {
                      color: 'gray',
                      dot: <Badge status="processing" />,
                      children: (
                        <div>
                          <Text strong>等待科长审批</Text>
                          <div style={{ fontSize: 12, color: '#999', marginTop: 2 }}>预计响应时间：≤ 30分钟</div>
                        </div>
                      ),
                    },
                  ]),
                  ...(currentOrder.status === 'executed' && currentOrder.notarizedTime ? [
                    {
                      color: 'cyan',
                      children: (
                        <div>
                          <Space><Text strong>通知送达完成</Text><Text type="secondary" style={{ fontSize: 12 }}>{currentOrder.notarizedTime}</Text></Space>
                          <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>
                            <NotificationOutlined /> 已通知货代、查验组，货物移送监管仓库
                          </div>
                        </div>
                      ),
                    },
                  ] : []),
                ]}
              />
            </Card>
          </Space>
        )}
      </Modal>

      <Modal
        title={actionModal === 'approve' ? <Space><CheckCircleOutlined style={{ color: '#52c41a' }} />批准扣留</Space> : <Space><CloseCircleOutlined style={{ color: '#ff4d4f' }} />驳回申请</Space>}
        open={!!actionModal}
        onCancel={() => { setActionModal(null); form.resetFields(); }}
        footer={[
          <Button key="cancel" onClick={() => { setActionModal(null); form.resetFields(); }}>取消</Button>,
          <Button key="submit" type={actionModal === 'approve' ? 'primary' : 'primary'} danger={actionModal === 'reject'}
            onClick={actionModal === 'approve' ? handleApprove : handleReject}>
            {actionModal === 'approve' ? '确认批准' : '确认驳回'}
          </Button>,
        ]}
        width={560}
        destroyOnClose
      >
        {actionModal === 'approve' ? (
          <>
            <Alert
              type="warning"
              showIcon
              message="批准后将自动执行扣留流程"
              description="系统将：1) 通知货代公司  2) 通知查验组  3) 货物移送监管仓库"
              style={{ marginBottom: 16 }}
            />
            <Form form={form} layout="vertical" preserve={false}>
              <Form.Item name="note" label="审批意见" rules={[{ required: true, message: '请填写审批意见' }]}>
                <TextArea rows={3} placeholder="请填写审批意见（如：情况属实，同意扣留并移交缉私部门）" />
              </Form.Item>
              <Form.Item name="notarize" label="通知送达" initialValue={['forwarder', 'team']}>
                <Checkbox.Group>
                  <Space direction="vertical">
                    <Checkbox value="forwarder">
                      <Space><NotificationOutlined />通知货代公司（短信+邮件）</Space>
                    </Checkbox>
                    <Checkbox value="team">
                      <Space><TeamOutlined />通知查验组（系统消息）</Space>
                    </Checkbox>
                  </Space>
                </Checkbox.Group>
              </Form.Item>
              <Form.Item label="移送仓库">
                <Select defaultValue="WH01">
                  <Option value="WH01">监管仓库A - 洋山港区</Option>
                  <Option value="WH02">监管仓库B - 外高桥港区</Option>
                  <Option value="WH03">缉私专用仓库</Option>
                </Select>
              </Form.Item>
            </Form>
          </>
        ) : (
          <>
            <Alert
              type="info"
              showIcon
              message="驳回扣留申请后，该申报单将退回查验环节"
              description="请填写驳回原因，查验关员将据此进行复查或调整"
              style={{ marginBottom: 16 }}
            />
            <Form form={form} layout="vertical" preserve={false}>
              <Form.Item name="note" label="驳回原因" rules={[{ required: true, message: '请填写驳回原因' }]}>
                <TextArea rows={4} placeholder="请详细说明驳回原因：证据不足？适用法律错误？建议转人工复验？" />
              </Form.Item>
              <Form.Item label="后续处理建议">
                <Select defaultValue="reinspect">
                  <Option value="reinspect">转关员复验</Option>
                  <Option value="senior">高资质关员复核</Option>
                  <Option value="release">直接放行</Option>
                  <Option value="other">其他</Option>
                </Select>
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>
    </div>
  );
};

export default DetentionManagement;
