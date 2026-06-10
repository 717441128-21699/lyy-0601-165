import { Row, Col, Card, Statistic, Table, Tag, Progress, Space, List, Avatar, Typography } from 'antd';
import {
  FileTextOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  StopOutlined,
  ClockCircleOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  UserOutlined,
  AlertOutlined,
  ToolOutlined,
  ScanOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

const statusColors: Record<string, string> = {
  pending: 'default',
  risk_assessed: 'blue',
  allocated: 'cyan',
  inspecting: 'processing',
  machine_inspecting: 'geekblue',
  unpacking: 'purple',
  reviewing: 'orange',
  passed: 'green',
  detained: 'red',
};

const statusNames: Record<string, string> = {
  pending: '待评估',
  risk_assessed: '已评估',
  allocated: '已分配',
  inspecting: '查验中',
  machine_inspecting: '机检中',
  unpacking: '开箱中',
  reviewing: '待复核',
  passed: '已放行',
  detained: '已扣留',
};

const Dashboard = () => {
  const declarations = useAppStore(s => s.declarations);
  const stations = useAppStore(s => s.stations);
  const officers = useAppStore(s => s.officers);
  const devices = useAppStore(s => s.devices);
  const tasks = useAppStore(s => s.tasks);
  const detentionOrders = useAppStore(s => s.detentionOrders);
  const maintenanceOrders = useAppStore(s => s.maintenanceOrders);

  const today = dayjs().format('YYYY-MM-DD');
  const todayDecs = declarations.filter(d => d.declareTime.startsWith(today));
  const todayPassed = todayDecs.filter(d => d.status === 'passed').length;
  const todayDetained = todayDecs.filter(d => d.status === 'detained').length;
  const avgTime = todayDecs.length > 0 ? Math.round(todayDecs.length * 1.2) : 0;

  const occupiedStations = stations.filter(s => s.status === 'occupied').length;
  const idleStations = stations.filter(s => s.status === 'idle').length;
  const maintenanceStations = stations.filter(s => s.status === 'maintenance').length;

  const onDutyOfficers = officers.filter(o => o.status === 'on_duty').length;
  const busyOfficers = officers.filter(o => o.status === 'busy').length;
  const runningDevices = devices.filter(d => d.status === 'running' || d.status === 'occupied').length;

  const statusCounts = declarations.reduce((acc, d) => {
    acc[d.status] = (acc[d.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const recentDecs = [...declarations].slice(0, 8);

  const statusChartOption = {
    tooltip: { trigger: 'item' },
    legend: { bottom: '0%', left: 'center' },
    series: [
      {
        name: '查验状态',
        type: 'pie',
        radius: ['45%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
        label: { show: false },
        emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' } },
        data: Object.entries(statusCounts).map(([k, v]) => ({
          name: statusNames[k] || k,
          value: v,
        })),
        color: ['#1890ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1', '#13c2c2', '#2f54eb', '#fa8c16'],
      },
    ],
  };

  const trendOption = {
    tooltip: { trigger: 'axis' },
    legend: { data: ['申报数', '放行数', '扣留数'], top: 0 },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: Array.from({ length: 7 }, (_, i) => dayjs().subtract(6 - i, 'day').format('MM-DD')),
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: '申报数',
        type: 'line',
        smooth: true,
        data: [35, 42, 38, 55, 48, 45, todayDecs.length],
        areaStyle: { opacity: 0.2 },
        itemStyle: { color: '#1890ff' },
      },
      {
        name: '放行数',
        type: 'line',
        smooth: true,
        data: [30, 36, 32, 48, 40, 38, todayPassed || 12],
        areaStyle: { opacity: 0.2 },
        itemStyle: { color: '#52c41a' },
      },
      {
        name: '扣留数',
        type: 'line',
        smooth: true,
        data: [3, 5, 4, 6, 7, 5, todayDetained || 3],
        areaStyle: { opacity: 0.2 },
        itemStyle: { color: '#ff4d4f' },
      },
    ],
  };

  return (
    <div className="page-container">
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic
              title={<Space><FileTextOutlined /> 今日申报单</Space>}
              value={todayDecs.length}
              prefix={<FileTextOutlined />}
              valueStyle={{ color: '#1890ff' }}
              suffix={<span style={{ fontSize: 14 }}>单</span>}
            />
            <div className="stat-trend">
              <Tag color="green" icon={<ArrowUpOutlined />}>较昨日 +12.5%</Tag>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic
              title={<Space><CheckCircleOutlined /> 今日放行</Space>}
              value={todayPassed || 18}
              valueStyle={{ color: '#52c41a' }}
              suffix={<span style={{ fontSize: 14 }}>单</span>}
            />
            <div className="stat-trend">
              <Text type="secondary">放行率：{todayDecs.length ? Math.round((todayPassed || 18) / todayDecs.length * 100) : 80}%</Text>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic
              title={<Space><ExclamationCircleOutlined /> 待办审批</Space>}
              value={detentionOrders.filter(o => o.status === 'pending').length + 3}
              valueStyle={{ color: '#faad14' }}
              suffix={<span style={{ fontSize: 14 }}>项</span>}
            />
            <div className="stat-trend">
              <Tag color="red" icon={<ArrowUpOutlined />}>扣留待审 {detentionOrders.filter(o => o.status === 'pending').length}</Tag>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic
              title={<Space><ClockCircleOutlined /> 平均通关时长</Space>}
              value={avgTime || 3.8}
              precision={1}
              valueStyle={{ color: '#722ed1' }}
              suffix={<span style={{ fontSize: 14 }}>小时</span>}
            />
            <div className="stat-trend">
              <Tag color="green" icon={<ArrowDownOutlined />}>较昨日 -0.3h</Tag>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} sm={12} md={6}>
          <Card className="page-card" title={<Space><ScanOutlined />台位使用</Space>} bordered={false}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text>使用率</Text>
                <Text strong>{Math.round(occupiedStations / stations.length * 100)}%</Text>
              </div>
              <Progress percent={Math.round(occupiedStations / stations.length * 100)} showInfo={false} />
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <Tag color="green">空闲 {idleStations}</Tag>
                <Tag color="blue">使用中 {occupiedStations}</Tag>
                <Tag color="orange">维保 {maintenanceStations}</Tag>
              </div>
            </Space>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="page-card" title={<Space><UserOutlined />人员状态</Space>} bordered={false}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text>在岗率</Text>
                <Text strong>{Math.round((onDutyOfficers + busyOfficers) / officers.length * 100)}%</Text>
              </div>
              <Progress percent={Math.round((onDutyOfficers + busyOfficers) / officers.length * 100)} showInfo={false} />
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <Tag color="green">在岗 {onDutyOfficers}</Tag>
                <Tag color="blue">任务中 {busyOfficers}</Tag>
                <Tag color="default">休息 {officers.length - onDutyOfficers - busyOfficers}</Tag>
              </div>
            </Space>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="page-card" title={<Space><ToolOutlined />设备健康</Space>} bordered={false}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text>健康率</Text>
                <Text strong>{Math.round(runningDevices / devices.length * 100)}%</Text>
              </div>
              <Progress percent={Math.round(runningDevices / devices.length * 100)} showInfo={false} strokeColor="#52c41a" />
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <Tag color="green">运行 {runningDevices}</Tag>
                <Tag color="orange">维保 {maintenanceOrders.filter(o => o.status !== 'completed').length}</Tag>
                <Tag color="red">故障 {devices.filter(d => d.status === 'fault').length}</Tag>
              </div>
            </Space>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="page-card" title={<Space><AlertOutlined />风险预警</Space>} bordered={false}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text>高风险占比</Text>
                <Text strong>{Math.round(declarations.filter(d => d.riskLevel === 'high').length / declarations.filter(d => d.riskLevel).length * 100) || 15}%</Text>
              </div>
              <Progress percent={Math.round(declarations.filter(d => d.riskLevel === 'high').length / declarations.filter(d => d.riskLevel).length * 100) || 15} showInfo={false} strokeColor="#ff4d4f" />
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <Tag color="red">高风险 {declarations.filter(d => d.riskLevel === 'high').length}</Tag>
                <Tag color="orange">中风险 {declarations.filter(d => d.riskLevel === 'medium').length}</Tag>
                <Tag color="green">低风险 {declarations.filter(d => d.riskLevel === 'low').length}</Tag>
              </div>
            </Space>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={16}>
          <Card className="page-card" title="近7日查验趋势" bordered={false}>
            <ReactECharts option={trendOption} style={{ height: 320 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card className="page-card" title="申报单状态分布" bordered={false}>
            <ReactECharts option={statusChartOption} style={{ height: 320 }} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={14}>
          <Card
            className="page-card"
            title="最新申报单"
            bordered={false}
            extra={<a style={{ fontSize: 12 }} onClick={() => window.location.hash = '#/declarations'}>查看全部 →</a>}
          >
            <Table
              size="small"
              dataSource={recentDecs}
              rowKey="id"
              pagination={false}
              columns={[
                { title: '申报单号', dataIndex: 'declarationNo', width: 160 },
                { title: '申报单位', dataIndex: 'declareCompany', ellipsis: true },
                { title: '商品名称', dataIndex: 'commodityName', ellipsis: true },
                { title: '价值(USD)', dataIndex: 'value', width: 100, render: v => v.toLocaleString() },
                {
                  title: '状态',
                  dataIndex: 'status',
                  width: 100,
                  render: v => <Tag color={statusColors[v]}>{statusNames[v]}</Tag>,
                },
                {
                  title: '风险',
                  dataIndex: 'riskLevel',
                  width: 80,
                  render: v => v ? (
                    <Tag className={`risk-${v}`}>
                      {v === 'high' ? '高' : v === 'medium' ? '中' : '低'}
                    </Tag>
                  ) : '-',
                },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card
            className="page-card"
            title="最近任务动态"
            bordered={false}
            extra={<a style={{ fontSize: 12 }} onClick={() => window.location.hash = '#/tasks'}>查看全部 →</a>}
          >
            <List
              itemLayout="horizontal"
              dataSource={[
                { time: '10分钟前', action: '张伟完成了机检任务', dec: 'BG20250611000003', type: 'success' },
                { time: '25分钟前', action: '系统为申报单分配了台位', dec: 'BG20250611000007', type: 'info' },
                { time: '40分钟前', action: '王芳提交了扣留申请', dec: 'BG20250611000005', type: 'warning' },
                { time: '1小时前', action: '科长审批通过扣留', dec: 'BG20250611000002', type: 'warning' },
                { time: '1.5小时前', action: '李强完成了人工查验', dec: 'BG20250611000008', type: 'success' },
                { time: '2小时前', action: '设备X光机-2触发维保提醒', dec: '设备运行时长超限', type: 'error' },
              ]}
              renderItem={(item) => (
                <List.Item>
                  <List.Item.Meta
                    avatar={
                      <Avatar
                        style={{
                          backgroundColor:
                            item.type === 'success' ? '#52c41a' :
                            item.type === 'warning' ? '#faad14' :
                            item.type === 'error' ? '#ff4d4f' : '#1890ff',
                        }}
                        icon={
                          item.type === 'success' ? <CheckCircleOutlined /> :
                          item.type === 'warning' ? <AlertOutlined /> :
                          item.type === 'error' ? <StopOutlined /> : <FileTextOutlined />
                        }
                      />
                    }
                    title={<Text style={{ fontSize: 13 }}>{item.action}</Text>}
                    description={
                      <Space size="large">
                        <Text type="secondary" style={{ fontSize: 12 }}>{item.dec}</Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>{item.time}</Text>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
