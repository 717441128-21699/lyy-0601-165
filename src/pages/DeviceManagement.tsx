import { useState, useEffect } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Input, Select, message,
  Row, Col, Descriptions, Statistic, Progress, Alert, List, Badge,
  Timeline, Typography, Tabs,
} from 'antd';
import {
  ApiOutlined, ToolOutlined, WarningOutlined, CheckCircleOutlined,
  ExclamationCircleOutlined, EnvironmentOutlined, PlusOutlined,
  ClockCircleOutlined, HistoryOutlined, SafetyOutlined, InfoCircleOutlined,
  ScanOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import type { Device } from '../types';
import dayjs from 'dayjs';

const { Text } = Typography;
const { Option } = Select;

const deviceTypeNames: Record<string, string> = { xray: 'X光机', radiation: '辐射探测仪', toolkit: '开箱工具' };
const deviceTypeColors: Record<string, string> = { xray: 'blue', radiation: 'cyan', toolkit: 'purple' };
const statusColors: Record<string, string> = {
  running: 'green', occupied: 'blue', standby: 'default', maintenance: 'orange', fault: 'red',
};
const statusNames: Record<string, string> = {
  running: '运行中', occupied: '使用中', standby: '备用', maintenance: '维保中', fault: '故障',
};

const DeviceManagement = () => {
  const devices = useAppStore(s => s.devices);
  const createMaintenanceOrder = useAppStore(s => s.createMaintenanceOrder);
  const autoGenerateMaintenanceFromRuntime = useAppStore(s => s.autoGenerateMaintenanceFromRuntime);
  const maintenanceOrders = useAppStore(s => s.maintenanceOrders);

  const [detailModal, setDetailModal] = useState(false);
  const [currentDevice, setCurrentDevice] = useState<Device | null>(null);
  const [maintModalOpen, setMaintModalOpen] = useState(false);
  const [maintForm] = Form.useForm();
  const [typeFilter, setTypeFilter] = useState<string>('all');

  useEffect(() => {
    const { created, details } = autoGenerateMaintenanceFromRuntime();
    if (created > 0) {
      message.success(`系统自动检测到 ${created} 台设备需维保，已生成工单`);
      if (details.length > 0) {
        Modal.info({
          title: `自动生成 ${created} 条维保工单`,
          content: (
            <List
              size="small"
              dataSource={details}
              renderItem={(item: string) => (
                <List.Item style={{ padding: '4px 0', fontSize: 12 }}>
                  <Tag color="orange">自动生成</Tag> {item}
                </List.Item>
              )}
              style={{ maxHeight: 300, overflow: 'auto' }}
            />
          ),
          width: 640,
        });
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = devices.filter(d => typeFilter === 'all' || d.type === typeFilter);

  const handleCreateMaint = async () => {
    try {
      const values = await maintForm.validateFields();
      if (currentDevice) {
        createMaintenanceOrder(currentDevice.id, values.type, values.description);
        message.success('维保工单已创建');
        setMaintModalOpen(false);
        setDetailModal(false);
        maintForm.resetFields();
      }
    } catch (e) {}
  };

  const xrayCount = devices.filter(d => d.type === 'xray').length;
  const radCount = devices.filter(d => d.type === 'radiation').length;
  const toolCount = devices.filter(d => d.type === 'toolkit').length;
  const runningCount = devices.filter(d => d.status === 'running' || d.status === 'occupied').length;
  const faultCount = devices.filter(d => d.status === 'fault').length;
  const needMaint = devices.filter(d => dayjs(d.nextMaintenance).diff(dayjs(), 'day') <= 7).length;

  const columns = [
    { title: '设备编号', dataIndex: 'id', width: 110, render: v => <Text code style={{ fontSize: 12 }}>{v}</Text> },
    { title: '设备名称', dataIndex: 'name', width: 150, render: v => <Text strong>{v}</Text> },
    {
      title: '类型', dataIndex: 'type', width: 110,
      render: v => <Tag color={deviceTypeColors[v]} icon={<ScanOutlined />}>{deviceTypeNames[v]}</Tag>,
    },
    { title: '型号', dataIndex: 'model', ellipsis: true, width: 180 },
    {
      title: '运行状态', dataIndex: 'status', width: 90,
      render: v => (
        <Badge status={statusColors[v] as any} text={<Tag color={statusColors[v]} style={{ margin: 0 }}>{statusNames[v]}</Tag>} />
      ),
    },
    {
      title: '健康度', dataIndex: 'healthScore', width: 130,
      render: v => (
        <Space>
          <Progress percent={v} size="small" showInfo={false}
            strokeColor={v >= 80 ? '#52c41a' : v >= 60 ? '#faad14' : '#ff4d4f'}
            style={{ width: 60 }} />
          <span style={{ color: v >= 80 ? '#52c41a' : v >= 60 ? '#faad14' : '#ff4d4f', fontWeight: 600 }}>{v}%</span>
        </Space>
      ),
    },
    { title: '累计运行', dataIndex: 'runHours', width: 100, render: v => `${v.toLocaleString()}h` },
    {
      title: '下次维保', dataIndex: 'nextMaintenance', width: 120,
      render: v => {
        const days = dayjs(v).diff(dayjs(), 'day');
        return days < 0 ? <Tag color="red">已逾期{-days}天</Tag> :
               days <= 7 ? <Tag color="orange">还有{days}天</Tag> :
               <Text type="secondary" style={{ fontSize: 12 }}>{v}</Text>;
      },
    },
    {
      title: '位置', dataIndex: 'location', width: 130,
      render: v => <Space size={4}><EnvironmentOutlined />{v}</Space>,
    },
    {
      title: '操作', key: 'action', width: 140, fixed: 'right' as const,
      render: (_: any, record) => (
        <Space size={4}>
          <Button size="small" onClick={() => { setCurrentDevice(record); setDetailModal(true); }}>详情</Button>
          {(record.status === 'running' || record.status === 'fault') && (
            <Button size="small" type="primary" icon={<ToolOutlined />}
              onClick={() => { setCurrentDevice(record); setMaintModalOpen(true); }}>
              报修
            </Button>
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
            <Statistic title={<Space><ApiOutlined />设备总数</Space>} value={devices.length} valueStyle={{ color: '#1890ff' }} suffix="台" />
            <Row style={{ marginTop: 8 }}>
              <Col span={8} style={{ textAlign: 'center' }}>
                <Tag color={deviceTypeColors.xray}>{deviceTypeNames.xray} {xrayCount}</Tag>
              </Col>
              <Col span={8} style={{ textAlign: 'center' }}>
                <Tag color={deviceTypeColors.radiation}>{deviceTypeNames.radiation} {radCount}</Tag>
              </Col>
              <Col span={8} style={{ textAlign: 'center' }}>
                <Tag color={deviceTypeColors.toolkit}>{deviceTypeNames.toolkit} {toolCount}</Tag>
              </Col>
            </Row>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><CheckCircleOutlined />在线运行</Space>} value={runningCount} valueStyle={{ color: '#52c41a' }} suffix={`/${devices.length}`} />
            <Progress percent={Math.round(runningCount / devices.length * 100)} size="small" showInfo={false} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><WarningOutlined />待维保</Space>} value={needMaint} valueStyle={{ color: '#faad14' }} suffix="台" />
            <Text type="secondary" style={{ fontSize: 12 }}>已自动生成工单</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><ExclamationCircleOutlined />故障</Space>} value={faultCount} valueStyle={{ color: '#ff4d4f' }} suffix="台" />
            <Text type="secondary" style={{ fontSize: 12 }}>当前处理中 {maintenanceOrders.filter(o => o.type === 'emergency' && o.status !== 'completed').length}</Text>
          </Card>
        </Col>
      </Row>

      <Card
        className="page-card"
        bordered={false}
        title={<Space><ApiOutlined />查验设备管理</Space>}
        extra={
          <Space>
            <Select
              value={typeFilter}
              onChange={setTypeFilter}
              style={{ width: 140 }}
              options={[
                { value: 'all', label: '全部类型' },
                { value: 'xray', label: 'X光机' },
                { value: 'radiation', label: '辐射探测仪' },
                { value: 'toolkit', label: '开箱工具' },
              ]}
            />
            <Button icon={<HistoryOutlined />}>运行记录</Button>
            <Button type="primary" icon={<PlusOutlined />}>新增设备</Button>
          </Space>
        }
      >
        <Alert
          type={needMaint > 0 ? 'warning' : 'info'}
          showIcon
          message={needMaint > 0 ? `检测到 ${needMaint} 台设备将在7天内到达维保周期，系统已自动生成预防性维保工单` : '所有设备运行状态良好'}
          style={{ marginBottom: 16 }}
        />
        <Table
          size="middle"
          dataSource={filtered}
          rowKey="id"
          columns={columns}
          scroll={{ x: 1300 }}
          pagination={{ pageSize: 10, showTotal: t => `共 ${t} 台设备` }}
          rowClassName={r => r.status === 'fault' ? 'bg-red-50' : r.status === 'maintenance' ? 'bg-orange-50' : ''}
        />
      </Card>

      <Modal
        title={<Space><InfoCircleOutlined />设备详情</Space>}
        open={detailModal}
        onCancel={() => setDetailModal(false)}
        width={680}
        footer={[
          <Button key="close" onClick={() => setDetailModal(false)}>关闭</Button>,
          currentDevice?.status !== 'maintenance' && (
            <Button key="maint" type="primary" icon={<ToolOutlined />} onClick={() => setMaintModalOpen(true)}>
              创建维保工单
            </Button>
          ),
        ]}
      >
        {currentDevice && (
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="设备编号"><Text code>{currentDevice.id}</Text></Descriptions.Item>
              <Descriptions.Item label="设备名称">{currentDevice.name}</Descriptions.Item>
              <Descriptions.Item label="类型"><Tag color={deviceTypeColors[currentDevice.type]}>{deviceTypeNames[currentDevice.type]}</Tag></Descriptions.Item>
              <Descriptions.Item label="型号">{currentDevice.model}</Descriptions.Item>
              <Descriptions.Item label="当前状态" span={2}>
                <Badge status={statusColors[currentDevice.status] as any}
                  text={<Tag color={statusColors[currentDevice.status]} style={{ fontSize: 14 }}>{statusNames[currentDevice.status]}</Tag>} />
              </Descriptions.Item>
              <Descriptions.Item label="健康指数" span={2}>
                <Space>
                  <Progress percent={currentDevice.healthScore}
                    strokeColor={currentDevice.healthScore >= 80 ? '#52c41a' : currentDevice.healthScore >= 60 ? '#faad14' : '#ff4d4f'}
                    style={{ width: 300 }} />
                  <span style={{ fontSize: 16, fontWeight: 600 }}>{currentDevice.healthScore}%</span>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="累计运行">{currentDevice.runHours.toLocaleString()} 小时</Descriptions.Item>
              <Descriptions.Item label="安装位置"><EnvironmentOutlined /> {currentDevice.location}</Descriptions.Item>
              <Descriptions.Item label="上次维保">{currentDevice.lastMaintenance}</Descriptions.Item>
              <Descriptions.Item label="下次维保">
                {dayjs(currentDevice.nextMaintenance).diff(dayjs(), 'day') < 0
                  ? <Tag color="red">已逾期</Tag>
                  : dayjs(currentDevice.nextMaintenance).diff(dayjs(), 'day') <= 7
                    ? <Tag color="orange">{currentDevice.nextMaintenance}（{dayjs(currentDevice.nextMaintenance).diff(dayjs(), 'day')}天后）</Tag>
                    : currentDevice.nextMaintenance}
              </Descriptions.Item>
            </Descriptions>

            <Card size="small" title={<Space><HistoryOutlined />维保时间线</Space>}>
              <Timeline
                items={[
                  {
                    color: 'green',
                    children: (
                      <div>
                        <Text strong>出厂验收</Text>
                        <div style={{ fontSize: 12, color: '#999' }}>{dayjs(currentDevice.lastMaintenance).subtract(365, 'day').format('YYYY-MM-DD')}</div>
                        <div style={{ fontSize: 12, color: '#666' }}>设备到货验收合格</div>
                      </div>
                    ),
                  },
                  {
                    color: 'blue',
                    children: (
                      <div>
                        <Text strong>上次维保</Text>
                        <div style={{ fontSize: 12, color: '#999' }}>{currentDevice.lastMaintenance}</div>
                        <div style={{ fontSize: 12, color: '#666' }}>预防性维护，更换易损件，运行测试合格</div>
                      </div>
                    ),
                  },
                  {
                    color: 'gray',
                    children: (
                      <div>
                        <Text strong>下次计划维保</Text>
                        <div style={{ fontSize: 12, color: '#999' }}>{currentDevice.nextMaintenance}</div>
                      </div>
                    ),
                  },
                ]}
              />
            </Card>

            <Card size="small" title={<Space><SafetyOutlined />关键参数监控</Space>}>
              <Row gutter={12}>
                <Col span={12}>
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>X光管电压</Text>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Progress percent={85} size="small" showInfo={false} strokeColor="#52c41a" style={{ flex: 1 }} />
                      <Text strong style={{ fontSize: 13 }}>160kV</Text>
                    </div>
                  </Space>
                </Col>
                <Col span={12}>
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>传送带速度</Text>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Progress percent={72} size="small" showInfo={false} strokeColor="#1890ff" style={{ flex: 1 }} />
                      <Text strong style={{ fontSize: 13 }}>0.36m/s</Text>
                    </div>
                  </Space>
                </Col>
                <Col span={12} style={{ marginTop: 8 }}>
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>探测分辨率</Text>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Progress percent={95} size="small" showInfo={false} strokeColor="#722ed1" style={{ flex: 1 }} />
                      <Text strong style={{ fontSize: 13 }}>AWG38</Text>
                    </div>
                  </Space>
                </Col>
                <Col span={12} style={{ marginTop: 8 }}>
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>设备温度</Text>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Progress percent={60} size="small" showInfo={false} strokeColor="#52c41a" style={{ flex: 1 }} />
                      <Text strong style={{ fontSize: 13 }}>42°C</Text>
                    </div>
                  </Space>
                </Col>
              </Row>
            </Card>
          </Space>
        )}
      </Modal>

      <Modal
        title={<Space><ToolOutlined />创建维保工单</Space>}
        open={maintModalOpen}
        onCancel={() => { setMaintModalOpen(false); maintForm.resetFields(); }}
        footer={[
          <Button key="cancel" onClick={() => setMaintModalOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" onClick={handleCreateMaint}>提交工单</Button>,
        ]}
        width={560}
        destroyOnClose
      >
        {currentDevice && (
          <>
            <Alert
              type="info"
              showIcon
              message={`为【${currentDevice.name}】创建维保工单`}
              description={`设备ID: ${currentDevice.id} | 当前状态: ${statusNames[currentDevice.status]}`}
              style={{ marginBottom: 16 }}
            />
            <Form form={maintForm} layout="vertical" preserve={false}>
              <Form.Item label="维保类型" name="type" initialValue={currentDevice.status === 'fault' ? 'corrective' : 'preventive'} rules={[{ required: true }]}>
                <Select>
                  <Option value="preventive"><Tag color="blue">预防性维护</Tag> - 定期保养</Option>
                  <Option value="corrective"><Tag color="orange">纠正性维修</Tag> - 故障修复</Option>
                  <Option value="emergency"><Tag color="red">紧急抢修</Tag> - 突发故障</Option>
                </Select>
              </Form.Item>
              <Form.Item label="故障/维保描述" name="description" rules={[{ required: true, message: '请填写描述' }]}>
                <Input.TextArea rows={4} placeholder={currentDevice.status === 'fault' ? '请详细描述故障现象...' : '请描述需要进行的维保内容...'} />
              </Form.Item>
              <Form.Item label="紧急程度">
                <Select defaultValue="medium">
                  <Option value="high"><Tag color="red">紧急</Tag> - 影响业务</Option>
                  <Option value="medium"><Tag color="orange">中等</Tag> - 计划内</Option>
                  <Option value="low"><Tag color="blue">一般</Tag> - 常规</Option>
                </Select>
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>
    </div>
  );
};

export default DeviceManagement;
