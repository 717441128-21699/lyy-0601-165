import { useState, useEffect } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Input, Select, message,
  Row, Col, Timeline, Badge, Tabs, List, Avatar, Tooltip, Descriptions,
  Drawer, Radio, Dropdown, Typography,
} from 'antd';
import {
  CheckCircleOutlined, SwapOutlined, ClockCircleOutlined, EyeOutlined,
  PlayCircleOutlined, UserOutlined, BorderOutlined, ScanOutlined,
  FileSearchOutlined, AlertOutlined, TeamOutlined, ThunderboltOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import type { InspectionTask, Declaration } from '../types';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;

const statusColors: Record<string, string> = {
  pending: 'default',
  machine_inspecting: 'processing',
  unpacking: 'purple',
  reviewing: 'warning',
  passed: 'success',
  detained: 'error',
};

const statusNames: Record<string, string> = {
  pending: '待查验',
  machine_inspecting: '机检中',
  unpacking: '开箱中',
  reviewing: '待复核',
  passed: '已放行',
  detained: '已扣留',
};

const methodNames: Record<string, string> = {
  machine: '机检', manual: '人工查验', hazardous: '危化品查验', quick: '快速查验',
};

const methodColors: Record<string, string> = {
  machine: 'blue', manual: 'purple', hazardous: 'red', quick: 'green',
};

const TaskManagement = () => {
  const navigate = useNavigate();
  const tasks = useAppStore(s => s.tasks);
  const declarations = useAppStore(s => s.declarations);
  const officers = useAppStore(s => s.officers);
  const stations = useAppStore(s => s.stations);
  const confirmTask = useAppStore(s => s.confirmTask);
  const requestReassign = useAppStore(s => s.requestReassign);
  const approveReassign = useAppStore(s => s.approveReassign);
  const reassignRequests = useAppStore(s => s.reassignRequests);
  const currentUser = useAppStore(s => s.currentUser);
  const addTaskTimeline = useAppStore(s => s.addTaskTimeline);

  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [detailDrawer, setDetailDrawer] = useState(false);
  const [currentTask, setCurrentTask] = useState<InspectionTask | null>(null);
  const [activeTab, setActiveTab] = useState('all');
  const [form] = Form.useForm();

  const currentTasks = tasks.length > 0 ? tasks : generateMockTasks(declarations, stations, officers);

  function generateMockTasks(decs: Declaration[], stns: any[], offs: any[]): InspectionTask[] {
    const statuses: InspectionTask['status'][] = ['pending', 'machine_inspecting', 'unpacking', 'reviewing', 'passed', 'detained'];
    return decs.filter(d => d.status !== 'pending').slice(0, 25).map((d, i) => {
      const method = d.riskLevel === 'high' ? 'manual' : d.riskLevel === 'medium' ? 'machine' : 'quick';
      const station = stns[i % stns.length];
      const officer = offs[i % offs.length];
      const status = statuses[i % statuses.length];
      return {
        id: `MOCK-TASK-${i}`,
        declarationId: d.id,
        declarationNo: d.declarationNo,
        declaration: d,
        method,
        stationId: station.id,
        stationName: station.name,
        officerId: officer.id,
        officerName: officer.name,
        status,
        assignedTime: dayjs().subtract(i * 20, 'minute').format('YYYY-MM-DD HH:mm:ss'),
        startedTime: status !== 'pending' ? dayjs().subtract(i * 20 + 5, 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
        completedTime: status === 'passed' || status === 'detained' ? dayjs().subtract(i * 20 + 30, 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
        confirmedByOfficer: status !== 'pending',
        timeline: [
          { time: dayjs().subtract(i * 20 + 60, 'minute').format('YYYY-MM-DD HH:mm:ss'), action: '系统分配任务', operator: '系统', note: `分配至${station.name}` },
          ...(status !== 'pending' ? [{ time: dayjs().subtract(i * 20 + 5, 'minute').format('YYYY-MM-DD HH:mm:ss'), action: '关员确认任务', operator: officer.name }] : []),
          ...(status === 'machine_inspecting' ? [{ time: dayjs().subtract(i * 20 + 3, 'minute').format('YYYY-MM-DD HH:mm:ss'), action: '开始机检', operator: officer.name }] : []),
          ...(status === 'unpacking' ? [{ time: dayjs().subtract(i * 20 + 3, 'minute').format('YYYY-MM-DD HH:mm:ss'), action: '开箱查验', operator: officer.name }] : []),
          ...(status === 'passed' ? [{ time: dayjs().subtract(i * 20 + 30, 'minute').format('YYYY-MM-DD HH:mm:ss'), action: '查验合格放行', operator: officer.name }] : []),
          ...(status === 'detained' ? [{ time: dayjs().subtract(i * 20 + 30, 'minute').format('YYYY-MM-DD HH:mm:ss'), action: '查验不合格扣留', operator: officer.name }] : []),
        ],
      };
    });
  }

  const pendingCount = currentTasks.filter(t => t.status === 'pending').length;
  const machineCount = currentTasks.filter(t => t.status === 'machine_inspecting').length;
  const unpackCount = currentTasks.filter(t => t.status === 'unpacking').length;
  const reviewCount = currentTasks.filter(t => t.status === 'reviewing').length;
  const passedCount = currentTasks.filter(t => t.status === 'passed').length;
  const detainedCount = currentTasks.filter(t => t.status === 'detained').length;
  const pendingReassign = reassignRequests.filter(r => r.status === 'pending').length;

  const filteredTasks = currentTasks.filter(t => {
    if (activeTab === 'all') return true;
    if (activeTab === 'pending') return t.status === 'pending';
    if (activeTab === 'inspecting') return t.status === 'machine_inspecting' || t.status === 'unpacking';
    if (activeTab === 'reviewing') return t.status === 'reviewing';
    if (activeTab === 'completed') return t.status === 'passed' || t.status === 'detained';
    if (activeTab === 'mine') return t.officerId === currentUser.id;
    return true;
  });

  const handleConfirm = (task: InspectionTask) => {
    if (task.id.startsWith('MOCK-')) {
      addTaskTimeline(task.id, '关员确认任务', currentUser.name);
      message.success('任务已确认');
    } else {
      confirmTask(task.id);
      message.success('任务已确认');
    }
  };

  const handleRequestReassign = async () => {
    try {
      const values = await form.validateFields();
      if (currentTask?.id.startsWith('MOCK-')) {
        message.success('转派申请已提交，等待科长审批');
      } else {
        requestReassign(currentTask!.id, values.reason);
        message.success('转派申请已提交');
      }
      setReassignModalOpen(false);
      form.resetFields();
    } catch (e) {
      message.error('请填写转派原因');
    }
  };

  const handleApproveReassign = (reqId: string, approve: boolean, newOfficerId?: string) => {
    approveReassign(reqId, approve, newOfficerId);
    message.success(approve ? '已批准转派' : '已驳回转派申请');
  };

  const columns = [
    { title: '任务编号', dataIndex: 'id', width: 140, render: v => <Text code style={{ fontSize: 12 }}>{v.slice(-12)}</Text> },
    { title: '申报单号', dataIndex: 'declarationNo', width: 160, render: v => <Text strong>{v}</Text> },
    { title: '申报单位', dataIndex: ['declaration', 'declareCompany'], width: 160, ellipsis: true },
    { title: '商品名称', dataIndex: ['declaration', 'commodityName'], width: 150, ellipsis: true },
    { title: '查验方式', dataIndex: 'method', width: 100, render: v => <Tag color={methodColors[v]}>{methodNames[v]}</Tag> },
    { title: '查验台位', dataIndex: 'stationName', width: 130 },
    {
      title: '负责关员', dataIndex: 'officerName', width: 110,
      render: (v, r: InspectionTask) => (
        <Space>
          <Avatar size="small" style={{ backgroundColor: '#1890ff' }}>{v.charAt(0)}</Avatar>
          <Space direction="vertical" size={0}>
            <Text style={{ fontSize: 13 }}>{v}</Text>
            {r.reassignedRequest?.status === 'pending' && <Tag color="orange" style={{ margin: 0, fontSize: 10 }}>转派中</Tag>}
          </Space>
        </Space>
      )
    },
    {
      title: '分配时间', dataIndex: 'assignedTime', width: 160,
      render: v => <Text style={{ fontSize: 12 }} type="secondary">{v}</Text>
    },
    {
      title: '状态', dataIndex: 'status', width: 100,
      render: (v, r: InspectionTask) => (
        <Badge status={statusColors[v] as any} text={<Tag color={statusColors[v]} style={{ margin: 0 }}>{statusNames[v]}</Tag>} />
      )
    },
    {
      title: '操作', key: 'action', width: 220, fixed: 'right' as const,
      render: (_: any, record: InspectionTask) => (
        <Space size={4} wrap>
          <Tooltip title="查看详情">
            <Button size="small" icon={<EyeOutlined />} onClick={() => { setCurrentTask(record); setDetailDrawer(true); }} />
          </Tooltip>
          {record.status === 'pending' && (
            <>
              <Button size="small" type="primary" icon={<CheckCircleOutlined />} onClick={() => handleConfirm(record)}>
                确认
              </Button>
              <Button size="small" icon={<SwapOutlined />} onClick={() => { setCurrentTask(record); setReassignModalOpen(true); }}>
                转派
              </Button>
            </>
          )}
          {(record.status === 'pending' || record.status === 'machine_inspecting' || record.status === 'unpacking' || record.status === 'reviewing') && (
            <Tooltip title="执行查验">
              <Button size="small" type="primary" icon={<PlayCircleOutlined />} onClick={() => navigate(`/inspection/${record.id}`)}>
                执行
              </Button>
            </Tooltip>
          )}
          {record.status === 'machine_inspecting' && (
            <Tooltip title="查看机检图像">
              <Button size="small" icon={<ScanOutlined />} onClick={() => navigate(`/machine-inspection/${record.id}`)}>
                图像
              </Button>
            </Tooltip>
          )}
        </Space>
      )
    },
  ];

  return (
    <div className="page-container">
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={8} md={4}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><ClockCircleOutlined />待查验</Space>} value={pendingCount} valueStyle={{ color: '#faad14' }} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><ScanOutlined />机检中</Space>} value={machineCount} valueStyle={{ color: '#1890ff' }} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><FileSearchOutlined />开箱查验</Space>} value={unpackCount} valueStyle={{ color: '#722ed1' }} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><AlertOutlined />待复核</Space>} value={reviewCount} valueStyle={{ color: '#ff4d4f' }} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><CheckCircleOutlined />已放行</Space>} value={passedCount} valueStyle={{ color: '#52c41a' }} />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><ExclamationCircleOutlined />已扣留</Space>} value={detainedCount} valueStyle={{ color: '#ff4d4f' }} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={17}>
          <Card className="page-card" bordered={false}>
            <Tabs
              activeKey={activeTab}
              onChange={setActiveTab}
              items={[
                { key: 'all', label: `全部 (${currentTasks.length})` },
                { key: 'pending', label: <Badge count={pendingCount} size="small"><span>待查验</span></Badge> },
                { key: 'inspecting', label: `查验中 (${machineCount + unpackCount})` },
                { key: 'reviewing', label: `待复核 (${reviewCount})` },
                { key: 'completed', label: `已完成 (${passedCount + detainedCount})` },
                { key: 'mine', label: <Space><UserOutlined />我的任务</Space> },
              ]}
              tabBarExtraContent={
                <Space>
                  <Button icon={<SwapOutlined />}>
                    转派审批 {pendingReassign > 0 && <Badge count={pendingReassign} size="small" style={{ marginLeft: 4 }} />}
                  </Button>
                </Space>
              }
            />
            <Table
              size="small"
              dataSource={filteredTasks}
              rowKey="id"
              columns={columns}
              scroll={{ x: 1400 }}
              pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条任务` }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={7}>
          <Card
            className="page-card"
            bordered={false}
            title={<Space><SwapOutlined />转派审批 <Badge count={pendingReassign} size="small" /></Space>}
            style={{ marginBottom: 16 }}
          >
            {(reassignRequests.length > 0 ? reassignRequests : generateMockReassign(officers)).map(req => (
              <Card key={req.id} size="small" style={{ marginBottom: 8 }}
                extra={
                  req.status === 'pending' && (
                    <Dropdown
                      menu={{
                        items: [
                          { key: 'approve', label: '批准转派', onClick: () => {
                            Modal.confirm({
                              title: '选择新的关员',
                              content: (
                                <Select placeholder="请选择新关员" style={{ width: '100%' }}>
                                  {officers.filter(o => o.status === 'on_duty').map(o => (
                                    <Option key={o.id} value={o.id}>{o.name} - {o.position}</Option>
                                  ))}
                                </Select>
                              ),
                              onOk: () => message.success('已批准转派'),
                            });
                          }},
                          { key: 'reject', label: '驳回', danger: true, onClick: () => handleApproveReassign(req.id, false) },
                        ],
                      }}
                      trigger={['click']}
                    >
                      <Button size="small" type="primary">审批</Button>
                    </Dropdown>
                  )
                }
              >
                <Space direction="vertical" size={2} style={{ width: '100%' }}>
                  <Space>
                    <Tag color={req.status === 'approved' ? 'green' : req.status === 'rejected' ? 'red' : 'orange'}>
                      {req.status === 'approved' ? '已批准' : req.status === 'rejected' ? '已驳回' : '待审批'}
                    </Tag>
                    <Text strong style={{ fontSize: 13 }}>{req.applicantName}</Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>申请转派</Text>
                  </Space>
                  <Text type="secondary" style={{ fontSize: 12 }}>原因：{req.reason}</Text>
                  <Text type="secondary" style={{ fontSize: 11 }}>{req.createdTime}</Text>
                </Space>
              </Card>
            ))}
          </Card>
        </Col>
      </Row>

      <Drawer
        title={<Space><EyeOutlined />任务详情</Space>}
        open={detailDrawer}
        onClose={() => setDetailDrawer(false)}
        width={560}
        extra={<Space>
          <Button onClick={() => setDetailDrawer(false)}>关闭</Button>
          {currentTask && (currentTask.status === 'pending' || currentTask.status === 'machine_inspecting') && (
            <Button type="primary" onClick={() => navigate(`/inspection/${currentTask.id}`)}>
              执行查验
            </Button>
          )}
        </Space>}
      >
        {currentTask && (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="任务编号" span={2}><Text code>{currentTask.id}</Text></Descriptions.Item>
              <Descriptions.Item label="申报单号">{currentTask.declarationNo}</Descriptions.Item>
              <Descriptions.Item label="查验方式"><Tag color={methodColors[currentTask.method]}>{methodNames[currentTask.method]}</Tag></Descriptions.Item>
              <Descriptions.Item label="查验台位">{currentTask.stationName}</Descriptions.Item>
              <Descriptions.Item label="负责关员">{currentTask.officerName}</Descriptions.Item>
              <Descriptions.Item label="分配时间" span={2}>{currentTask.assignedTime}</Descriptions.Item>
              <Descriptions.Item label="开始时间" span={2}>{currentTask.startedTime || '-'}</Descriptions.Item>
              <Descriptions.Item label="完成时间" span={2}>{currentTask.completedTime || '-'}</Descriptions.Item>
              <Descriptions.Item label="状态" span={2}><Tag color={statusColors[currentTask.status]} style={{ fontSize: 14 }}>{statusNames[currentTask.status]}</Tag></Descriptions.Item>
            </Descriptions>
            <Card size="small" title="申报单摘要">
              <List size="small">
                <List.Item><Text type="secondary">申报单位：</Text>{currentTask.declaration?.declareCompany}</List.Item>
                <List.Item><Text type="secondary">商品：</Text>{currentTask.declaration?.commodityCode} - {currentTask.declaration?.commodityName}</List.Item>
                <List.Item><Text type="secondary">数量/价值：</Text>{currentTask.declaration?.quantity}件 / {currentTask.declaration?.currency} {currentTask.declaration?.value?.toLocaleString()}</List.Item>
                <List.Item><Text type="secondary">风险：</Text>
                  <Tag className={`risk-${currentTask.declaration?.riskLevel}`}>{currentTask.declaration?.riskScore}分 - {currentTask.declaration?.riskLevel === 'high' ? '高' : currentTask.declaration?.riskLevel === 'medium' ? '中' : '低'}</Tag>
                </List.Item>
              </List>
            </Card>
            <Card size="small" title={<Space><ThunderboltOutlined />处理时间线</Space>}>
              <Timeline
                className="timeline-container"
                items={currentTask.timeline.map(item => ({
                  color: item.action.includes('放行') ? 'green' :
                    item.action.includes('扣留') ? 'red' :
                    item.action.includes('分配') ? 'blue' : 'blue',
                  children: (
                    <div>
                      <Space>
                        <Text strong style={{ fontSize: 13 }}>{item.action}</Text>
                        <Text type="secondary" style={{ fontSize: 11 }}>{item.time}</Text>
                      </Space>
                      <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>
                        <Space>
                          <UserOutlined /> {item.operator}
                          {item.note && <span>— {item.note}</span>}
                        </Space>
                      </div>
                    </div>
                  ),
                }))}
              />
            </Card>
          </Space>
        )}
      </Drawer>

      <Modal
        title={<Space><SwapOutlined />申请任务转派</Space>}
        open={reassignModalOpen}
        onCancel={() => { setReassignModalOpen(false); form.resetFields(); }}
        footer={[
          <Button key="cancel" onClick={() => setReassignModalOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" onClick={handleRequestReassign}>提交申请</Button>,
        ]}
      >
        {currentTask && (
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            <Alert
              type="info"
              showIcon
              message="转派申请需要科长审批后生效"
              description={`任务：${currentTask.declarationNo}，当前关员：${currentTask.officerName}`}
            />
            <Form form={form} layout="vertical">
              <Form.Item label="转派原因" name="reason" rules={[{ required: true, message: '请填写转派原因' }]}>
                <TextArea rows={4} placeholder="请详细说明转派原因，例如：工作冲突、技能不匹配、身体不适等" />
              </Form.Item>
              <Form.Item label="建议转派给(可选)">
                <Select
                  showSearch
                  placeholder="选择建议的关员（可选）"
                  allowClear
                  optionFilterProp="children"
                >
                  {officers.filter(o => o.status === 'on_duty' && o.id !== currentTask.officerId).map(o => (
                    <Option key={o.id} value={o.id}>
                      {o.name} - {o.position} [{o.skills.map(s => s === 'machine' ? '机检' : s === 'manual' ? '人工' : s === 'hazardous' ? '危化' : '复核').join('/')}]
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Form>
          </Space>
        )}
      </Modal>
    </div>
  );
};

function generateMockReassign(officers: any[]): any[] {
  return [
    { id: 'MOCK-RAR-1', applicantId: officers[0]?.id, applicantName: officers[0]?.name, reason: '与其他任务冲突', status: 'pending' as const, createdTime: dayjs().subtract(15, 'minute').format('YYYY-MM-DD HH:mm:ss') },
    { id: 'MOCK-RAR-2', applicantId: officers[3]?.id, applicantName: officers[3]?.name, reason: '身体不适，需要休息', status: 'approved' as const, createdTime: dayjs().subtract(2, 'hour').format('YYYY-MM-DD HH:mm:ss') },
    { id: 'MOCK-RAR-3', applicantId: officers[5]?.id, applicantName: officers[5]?.name, reason: '技能不匹配，危化品资质不足', status: 'pending' as const, createdTime: dayjs().subtract(45, 'minute').format('YYYY-MM-DD HH:mm:ss') },
  ];
}

export default TaskManagement;
