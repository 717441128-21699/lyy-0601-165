import { useState } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Input, Select, message,
  Row, Col, Descriptions, Statistic, Progress, Alert, Timeline, List,
  Avatar, Typography, Radio, Badge,
} from 'antd';
import {
  ToolOutlined, WarningOutlined, CheckCircleOutlined,
  ExclamationCircleOutlined, ClockCircleOutlined, PlayCircleOutlined,
  CloseCircleOutlined, UserOutlined, TeamOutlined, FileTextOutlined,
  HistoryOutlined, SafetyOutlined, PlusOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import type { MaintenanceWorkOrder, DeviceSparePart } from '../types';
import dayjs from 'dayjs';

const { Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;

const typeNames: Record<string, string> = { preventive: '预防性', corrective: '纠正性', emergency: '紧急抢修' };
const typeColors: Record<string, string> = { preventive: 'blue', corrective: 'orange', emergency: 'red' };
const priorityColors: Record<string, string> = { high: 'red', medium: 'orange', low: 'blue' };
const priorityNames: Record<string, string> = { high: '高', medium: '中', low: '低' };
const statusColors: Record<string, string> = { pending: 'default', in_progress: 'processing', completed: 'success', cancelled: 'default' };
const statusNames: Record<string, string> = { pending: '待处理', in_progress: '处理中', completed: '已完成', cancelled: '已取消' };
const teamNames: Record<string, string> = { TEAM1: '维修一班', TEAM2: '维修二班', TEAM3: '维修三班' };

const MaintenanceManagement = () => {
  const maintenanceOrders = useAppStore(s => s.maintenanceOrders);
  const spareParts = useAppStore(s => s.spareParts);
  const devices = useAppStore(s => s.devices);
  const currentUser = useAppStore(s => s.currentUser);

  const [detailModal, setDetailModal] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<MaintenanceWorkOrder | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filtered = maintenanceOrders.filter(o => statusFilter === 'all' || o.status === statusFilter);

  const pending = maintenanceOrders.filter(o => o.status === 'pending').length;
  const inProgress = maintenanceOrders.filter(o => o.status === 'in_progress').length;
  const completed = maintenanceOrders.filter(o => o.status === 'completed').length;
  const emergency = maintenanceOrders.filter(o => o.type === 'emergency').length;

  const handleStart = (order: MaintenanceWorkOrder) => {
    message.success(`工单【${order.id}】已开始处理，维修班组已通知`);
  };

  const handleComplete = (order: MaintenanceWorkOrder) => {
    Modal.confirm({
      title: '完成工单',
      content: '请确认工单已完成，相关配件已消耗登记',
      onOk: () => message.success(`工单【${order.id}】已完成`),
    });
  };

  const columns = [
    { title: '工单编号', dataIndex: 'id', width: 120, render: v => <Text code style={{ fontSize: 12 }}>{v}</Text> },
    { title: '标题', dataIndex: 'title', ellipsis: true, width: 200,
      render: (v, r) => <a onClick={() => { setCurrentOrder(r); setDetailModal(true); }}><Text strong>{v}</Text></a> },
    { title: '设备', dataIndex: 'deviceName', width: 140 },
    {
      title: '类型', dataIndex: 'type', width: 100,
      render: v => <Tag color={typeColors[v]}>{typeNames[v]}</Tag>,
    },
    {
      title: '优先级', dataIndex: 'priority', width: 80,
      render: v => <Tag color={priorityColors[v]} icon={v === 'high' ? <WarningOutlined /> : undefined}>{priorityNames[v]}</Tag>,
    },
    { title: '维修班组', dataIndex: 'teamId', width: 100, render: v => teamNames[v] || v },
    {
      title: '创建时间', dataIndex: 'createdTime', width: 160,
      render: v => <Text type="secondary" style={{ fontSize: 12 }}>{v}</Text>,
    },
    {
      title: '状态', dataIndex: 'status', width: 100,
      render: v => (
        <Badge status={statusColors[v] as any}
          text={<Tag color={statusColors[v]} style={{ margin: 0 }}>{statusNames[v]}</Tag>} />
      ),
    },
    {
      title: '耗时', width: 100,
      render: (r: MaintenanceWorkOrder) => {
        if (r.status === 'pending') return <Tag color="default">未开始</Tag>;
        const end = r.completedTime ? dayjs(r.completedTime) : dayjs();
        const hours = end.diff(dayjs(r.createdTime), 'hour');
        return <span>{hours > 24 ? `${Math.floor(hours / 24)}天${hours % 24}h` : `${hours}h`}</span>;
      },
    },
    {
      title: '操作', key: 'action', width: 160, fixed: 'right' as const,
      render: (_: any, record) => (
        <Space size={4}>
          <Button size="small" onClick={() => { setCurrentOrder(record); setDetailModal(true); }}>详情</Button>
          {record.status === 'pending' && (
            <Button size="small" type="primary" icon={<PlayCircleOutlined />} onClick={() => handleStart(record)}>开始</Button>
          )}
          {record.status === 'in_progress' && (
            <Button size="small" type="primary" icon={<CheckCircleOutlined />} onClick={() => handleComplete(record)}>完成</Button>
          )}
        </Space>
      )
    },
  ];

  return (
    <div className="page-container">
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><ClockCircleOutlined />待处理</Space>} value={pending} valueStyle={{ color: '#faad14' }} suffix="单" />
            <Tag color="red" style={{ marginTop: 4 }}>紧急 {emergency}</Tag>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><ToolOutlined />处理中</Space>} value={inProgress} valueStyle={{ color: '#1890ff' }} suffix="单" />
            <Progress percent={60} size="small" showInfo={false} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><CheckCircleOutlined />本月完成</Space>} value={completed + 18} valueStyle={{ color: '#52c41a' }} suffix="单" />
            <Text type="secondary" style={{ fontSize: 12 }}>完成率 86%</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><SafetyOutlined />MTBF</Space>} value={386} valueStyle={{ color: '#722ed1' }} suffix="小时" />
            <Text type="secondary" style={{ fontSize: 12 }}>平均无故障时间</Text>
          </Card>
        </Col>
      </Row>

      <Card
        className="page-card"
        bordered={false}
        title={<Space><FileTextOutlined />维保工单列表</Space>}
        extra={
          <Space>
            <Radio.Group value={statusFilter} onChange={e => setStatusFilter(e.target.value)} size="small">
              <Radio.Button value="all">全部 ({maintenanceOrders.length})</Radio.Button>
              <Radio.Button value="pending">待处理 ({pending})</Radio.Button>
              <Radio.Button value="in_progress">处理中 ({inProgress})</Radio.Button>
              <Radio.Button value="completed">已完成 ({completed})</Radio.Button>
            </Radio.Group>
            <Button type="primary" icon={<PlusOutlined />}>新建工单</Button>
          </Space>
        }
      >
        {emergency > 0 && (
          <Alert
            type="error"
            showIcon
            icon={<ExclamationCircleOutlined />}
            message={`当前有 ${emergency} 个紧急抢修工单，请优先处理`}
            style={{ marginBottom: 16 }}
          />
        )}
        <Table
          size="middle"
          dataSource={filtered.sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (b.status === 'pending' && a.status !== 'pending') return 1;
            const pOrder = { high: 0, medium: 1, low: 2 };
            if (a.status === 'pending' && b.status === 'pending') {
              return pOrder[a.priority] - pOrder[b.priority];
            }
            return b.createdTime.localeCompare(a.createdTime);
          })}
          rowKey="id"
          columns={columns}
          scroll={{ x: 1300 }}
          pagination={{ pageSize: 10, showTotal: t => `共 ${t} 个工单` }}
          rowClassName={r => r.priority === 'high' ? 'bg-red-50' : ''}
        />
      </Card>

      <Modal
        title={<Space><FileTextOutlined />工单详情</Space>}
        open={detailModal}
        onCancel={() => setDetailModal(false)}
        width={720}
        footer={[
          <Button key="close" onClick={() => setDetailModal(false)}>关闭</Button>,
          currentOrder?.status === 'pending' && (
            <Button key="start" type="primary" icon={<PlayCircleOutlined />} onClick={() => handleStart(currentOrder)}>
              开始处理
            </Button>
          ),
          currentOrder?.status === 'in_progress' && (
            <Button key="complete" type="primary" icon={<CheckCircleOutlined />} onClick={() => handleComplete(currentOrder)}>
              完成工单
            </Button>
          ),
        ]}
      >
        {currentOrder && (
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            <Row gutter={16}>
              <Col span={16}>
                <Space>
                  <Tag color={typeColors[currentOrder.type]} style={{ fontSize: 14 }}>{typeNames[currentOrder.type]}</Tag>
                  <Tag color={priorityColors[currentOrder.priority]} icon={currentOrder.priority === 'high' ? <WarningOutlined /> : undefined}>
                    优先级: {priorityNames[currentOrder.priority]}
                  </Tag>
                  <Tag color={statusColors[currentOrder.status]}>{statusNames[currentOrder.status]}</Tag>
                </Space>
              </Col>
              <Col span={8} style={{ textAlign: 'right' }}>
                <Text code>{currentOrder.id}</Text>
              </Col>
            </Row>
            <Title level={5} style={{ margin: 0 }}>{currentOrder.title}</Title>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="关联设备">{currentOrder.deviceName} ({currentOrder.deviceId})</Descriptions.Item>
              <Descriptions.Item label="维修班组">
                <Space><TeamOutlined />{teamNames[currentOrder.teamId]}</Space>
              </Descriptions.Item>
              <Descriptions.Item label="创建时间">{currentOrder.createdTime}</Descriptions.Item>
              <Descriptions.Item label="分配时间">{currentOrder.assignedTime || '-'}</Descriptions.Item>
              <Descriptions.Item label="问题描述" span={2}>{currentOrder.description}</Descriptions.Item>
            </Descriptions>

            {currentOrder.usedParts.length > 0 && (
              <Card size="small" title={<Space><HistoryOutlined />已更换配件</Space>}>
                <List
                  size="small"
                  dataSource={currentOrder.usedParts}
                  renderItem={p => (
                    <List.Item>
                      <Space style={{ width: '100%' }} justify="space-between">
                        <Text>{p.partName}</Text>
                        <Tag>×{p.quantity}</Tag>
                      </Space>
                    </List.Item>
                  )}
                />
              </Card>
            )}

            <Card size="small" title={<Space><ClockCircleOutlined />工单处理进度</Space>}>
              <Timeline
                items={[
                  {
                    color: 'blue',
                    children: (
                      <div>
                        <Space><Text strong>工单创建</Text><Text type="secondary" style={{ fontSize: 12 }}>{currentOrder.createdTime}</Text></Space>
                        <div style={{ fontSize: 12, color: '#666' }}>系统自动生成 / 人工创建</div>
                      </div>
                    ),
                  },
                  ...(currentOrder.assignedTime ? [
                    {
                      color: 'green',
                      children: (
                        <div>
                          <Space><Text strong>班组分配</Text><Text type="secondary" style={{ fontSize: 12 }}>{currentOrder.assignedTime}</Text></Space>
                          <div style={{ fontSize: 12, color: '#666' }}>{teamNames[currentOrder.teamId]} 已接单</div>
                        </div>
                      ),
                    },
                  ] : []),
                  ...(currentOrder.completedTime ? [
                    {
                      color: 'cyan',
                      children: (
                        <div>
                          <Space><Text strong>工单完成</Text><Text type="secondary" style={{ fontSize: 12 }}>{currentOrder.completedTime}</Text></Space>
                          <div style={{ fontSize: 12, color: '#666' }}>维修合格，设备已恢复运行</div>
                        </div>
                      ),
                    },
                  ] : [
                    {
                      color: 'gray',
                      dot: currentOrder.status !== 'pending' ? <Badge status="processing" /> : undefined,
                      children: (
                        <div>
                          <Text strong>{currentOrder.status === 'pending' ? '等待接单' : '维修作业中'}</Text>
                        </div>
                      ),
                    },
                  ]),
                ]}
              />
            </Card>
          </Space>
        )}
      </Modal>
    </div>
  );
};

const SparePartsManagement = () => {
  const spareParts = useAppStore(s => s.spareParts);

  const lowStock = spareParts.filter(p => p.stock <= p.safeStock);
  const totalStock = spareParts.reduce((s, p) => s + p.stock, 0);

  const typeNames: Record<string, string> = { xray: 'X光机配件', radiation: '辐射探测仪配件', toolkit: '工具配件' };
  const typeColors: Record<string, string> = { xray: 'blue', radiation: 'cyan', toolkit: 'purple' };

  const columns = [
    { title: '备件编号', dataIndex: 'id', width: 100, render: v => <Text code style={{ fontSize: 12 }}>{v}</Text> },
    { title: '备件名称', dataIndex: 'name', width: 150, render: v => <Text strong>{v}</Text> },
    { title: '规格型号', dataIndex: 'model', width: 130 },
    {
      title: '适用设备', dataIndex: 'deviceType', width: 130,
      render: v => <Tag color={typeColors[v]}>{typeNames[v]}</Tag>,
    },
    {
      title: '当前库存', dataIndex: 'stock', width: 100,
      render: (v, r: DeviceSparePart) => (
        <Space>
          <Text strong style={{ color: v <= r.safeStock ? '#ff4d4f' : v <= r.safeStock * 1.5 ? '#faad14' : '#52c41a' }}>
            {v}
          </Text>
          {v <= r.safeStock && <Badge count="低" size="small" style={{ backgroundColor: '#ff4d4f' }} />}
        </Space>
      ),
    },
    { title: '安全库存', dataIndex: 'safeStock', width: 90 },
    {
      title: '库存状态', width: 100,
      render: (_: any, r: DeviceSparePart) => (
        r.stock === 0 ? <Tag color="red">缺货</Tag> :
        r.stock <= r.safeStock ? <Tag color="orange">预警</Tag> :
        r.stock <= r.safeStock * 1.5 ? <Tag color="blue">偏低</Tag> : <Tag color="green">充足</Tag>
      ),
    },
    { title: '单位', dataIndex: 'unit', width: 70 },
    { title: '供应商', dataIndex: 'supplier', width: 130 },
    { title: '上次补货', dataIndex: 'lastRestock', width: 110,
      render: v => <Text type="secondary" style={{ fontSize: 12 }}>{v}</Text> },
    {
      title: '操作', key: 'action', width: 150, fixed: 'right' as const,
      render: () => (
        <Space size={4}>
          <Button size="small">补货</Button>
          <Button size="small">记录</Button>
        </Space>
      )
    },
  ];

  return (
    <div className="page-container">
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><SafetyOutlined />备件种类</Space>} value={spareParts.length} valueStyle={{ color: '#1890ff' }} suffix="种" />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><HistoryOutlined />库存总量</Space>} value={totalStock} valueStyle={{ color: '#52c41a' }} />
            <Text type="secondary" style={{ fontSize: 12 }}>累计金额: ¥86,400</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><WarningOutlined />库存预警</Space>} value={lowStock.length} valueStyle={{ color: '#faad14' }} suffix="种" />
            <Tag color="red">缺货 {spareParts.filter(p => p.stock === 0).length}</Tag>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><CheckCircleOutlined />补货中</Space>} value={3} valueStyle={{ color: '#722ed1' }} suffix="批" />
            <Text type="secondary" style={{ fontSize: 12 }}>预计到货: 3-5天</Text>
          </Card>
        </Col>
      </Row>

      <Card
        className="page-card"
        bordered={false}
        title={<Space><SafetyOutlined />备件库存管理</Space>}
        extra={
          <Space>
            <Button icon={<HistoryOutlined />}>出入库记录</Button>
            <Button type="primary" icon={<PlusOutlined />}>登记入库</Button>
          </Space>
        }
      >
        {lowStock.length > 0 && (
          <Alert
            type="warning"
            showIcon
            message={`检测到 ${lowStock.length} 种备件库存低于安全阈值，${spareParts.filter(p => p.stock === 0).length} 种缺货，请及时补货`}
            description={`请及时通知采购部门采购：${lowStock.map(p => p.name).join('、')}`}
            style={{ marginBottom: 16 }}
          />
        )}
        <Table
          size="middle"
          dataSource={spareParts}
          rowKey="id"
          columns={columns}
          scroll={{ x: 1200 }}
          pagination={false}
          rowClassName={r => r.stock <= r.safeStock ? 'bg-orange-50' : ''}
        />
      </Card>
    </div>
  );
};

export default MaintenanceManagement;
export { SparePartsManagement };
