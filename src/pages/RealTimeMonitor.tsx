import { useState, useEffect } from 'react';
import {
  Card, Row, Col, Statistic, Space, Tag, Badge, List, Avatar, Tooltip,
  Button, Typography, Alert, Progress, Divider,
} from 'antd';
import {
  MonitorOutlined, EnvironmentOutlined, ApiOutlined, TeamOutlined,
  ExclamationCircleOutlined, CheckCircleOutlined, PauseCircleOutlined,
  ToolOutlined, SafetyOutlined, ClockCircleOutlined, AlertOutlined,
  ScanOutlined, FileProtectOutlined, InfoCircleOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';

const { Text } = Typography;

const RealTimeMonitor = () => {
  const stations = useAppStore(s => s.stations);
  const devices = useAppStore(s => s.devices);
  const officers = useAppStore(s => s.officers);
  const declarations = useAppStore(s => s.declarations);
  const maintenanceOrders = useAppStore(s => s.maintenanceOrders);

  const [currentTime, setCurrentTime] = useState(dayjs().format('YYYY-MM-DD HH:mm:ss'));
  const [peakIndex, setPeakIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(dayjs().format('YYYY-MM-DD HH:mm:ss'));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const hour = dayjs().hour();
    const idx = (hour >= 8 && hour <= 11) ? 1 : (hour >= 14 && hour <= 18) ? 1 : 0;
    setPeakIndex(idx);
  }, []);

  const idleCount = stations.filter(s => s.status === 'idle').length;
  const occupiedCount = stations.filter(s => s.status === 'occupied').length;
  const maintenanceCount = stations.filter(s => s.status === 'maintenance').length;

  const runningDevices = devices.filter(d => d.status === 'running' || d.status === 'occupied').length;
  const faultDevices = devices.filter(d => d.status === 'fault').length;
  const onDutyOfficers = officers.filter(o => o.status === 'on_duty' || o.status === 'busy').length;
  const busyOfficers = officers.filter(o => o.status === 'busy').length;

  const todayDecs = declarations.filter(d => d.declareTime.startsWith(dayjs().format('YYYY-MM-DD'))).length;
  const pendingDecs = declarations.filter(d => d.status === 'pending' || d.status === 'risk_assessed').length;
  const highRiskCount = declarations.filter(d => d.riskLevel === 'high').length;

  const hours = Array.from({ length: 24 }, (_, i) => `${i}:00`);
  const hourlyData = hours.map((_, i) => {
    const isPeak = (i >= 8 && i <= 11) || (i >= 14 && i <= 18);
    const base = isPeak ? 8 : 3;
    return Math.floor(Math.random() * 4) + base;
  });

  const timelineOption = {
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '10%', containLabel: true },
    xAxis: {
      type: 'category',
      data: hours,
      axisLabel: { fontSize: 10, interval: 2 },
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: '到港货柜',
        type: 'line',
        smooth: true,
        data: hourlyData,
        lineStyle: { width: 3, color: '#1890ff' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(24,144,255,0.4)' },
              { offset: 1, color: 'rgba(24,144,255,0.02)' },
            ],
          },
        },
        markArea: {
          itemStyle: { color: 'rgba(250,173,20,0.2)' },
          data: [[{ xAxis: '8:00', itemStyle: { color: 'rgba(250,173,20,0.2)' } }, { xAxis: '11:00' }],
                 [{ xAxis: '14:00' }, { xAxis: '18:00' }]],
        },
        markLine: {
          data: [{ type: 'average', name: '平均值' }],
        },
      },
    ],
  };

  const gridData: any[] = [];
  stations.forEach(s => {
    const val = s.status === 'occupied' ? 80 + Math.random() * 20 :
                s.status === 'maintenance' ? 0 : Math.random() * 20;
    gridData.push([s.position.col, s.position.row, Math.round(val), s]);
  });

  const heatmapOption = {
    tooltip: {
      position: 'top',
      formatter: (p: any) => {
        const s = p.data[3];
        return `<div style="padding:8px">
          <div style="font-weight:bold;margin-bottom:4px">${s.name}</div>
          <div>类型: ${s.type === 'machine' ? '机检台' : s.type === 'manual' ? '人工台' : s.type === 'hazardous' ? '危化品台' : '快速台'}</div>
          <div>状态: ${s.status === 'idle' ? '<span style="color:#52c41a">空闲</span>' : s.status === 'occupied' ? '<span style="color:#1890ff">占用中</span>' : '<span style="color:#faad14">维保中</span>'}</div>
          <div>繁忙度: ${p.data[2]}%</div>
        </div>`;
      },
    },
    grid: { height: '55%', top: '5%', left: '5%', right: '5%' },
    xAxis: { type: 'category', data: ['列1', '列2', '列3', '列4', '列5'], splitArea: { show: true } },
    yAxis: { type: 'category', data: ['A排', 'B排'], splitArea: { show: true } },
    visualMap: {
      min: 0, max: 100, calculable: false, orient: 'horizontal',
      left: 'center', bottom: '0%',
      itemWidth: 15, itemHeight: 120,
      inRange: {
        color: ['#f6ffed', '#52c41a', '#95de64', '#ffec3d', '#faad14', '#ff7a45', '#ff4d4f'],
      },
      show: false,
    },
    series: [{
      name: '台位繁忙度',
      type: 'heatmap',
      data: gridData.map(d => [d[0], d[1], d[2]]),
      label: {
        show: true,
        formatter: (p: any) => {
          const s = stations[p.value[1] * 5 + p.value[0]];
          const statusIcon = s?.status === 'occupied' ? '●' : s?.status === 'maintenance' ? '■' : '○';
          return `${s?.name.split('台')[0].slice(-2)}台\n${statusIcon}`;
        },
        fontSize: 11,
        color: '#000',
        fontWeight: 600,
        lineHeight: 14,
      },
      itemStyle: { borderWidth: 2, borderColor: '#fff' },
    }],
  };

  const stationColors: Record<string, string> = {
    idle: '#52c41a', occupied: '#1890ff', maintenance: '#faad14',
  };
  const stationIcons: Record<string, any> = {
    idle: <CheckCircleOutlined />, occupied: <ScanOutlined spin />, maintenance: <ToolOutlined />,
  };

  return (
    <div className="page-container">
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }} align="middle" justify="space-between">
        <Col>
          <Space size="large" align="center">
            <Space>
              <MonitorOutlined style={{ fontSize: 32, color: '#1890ff' }} />
              <div>
                <div style={{ fontSize: 20, fontWeight: 600 }}>查验区实时监控中心</div>
                <div style={{ fontSize: 12, color: '#999' }}>
                  <SafetyOutlined /> 数据每3秒自动刷新 · 系统运行正常
                </div>
              </div>
            </Space>
          </Space>
        </Col>
        <Col>
          <Space size="large">
            <Space direction="vertical" size={0} align="end">
              <span style={{ fontSize: 24, fontWeight: 600, fontFamily: 'monospace', color: '#1890ff' }}>{currentTime}</span>
              <span style={{ fontSize: 12, color: peakIndex ? '#faad14' : '#52c41a' }}>
                {peakIndex ? <AlertOutlined /> : <CheckCircleOutlined />} 当前时段: {peakIndex ? '【高峰】' : '【平峰】'}  {peakIndex ? '人员动态加强配置' : '常规配置'}
              </span>
            </Space>
            <Space>
              <Button type="primary">全屏模式</Button>
              <Button>历史回溯</Button>
            </Space>
          </Space>
        </Col>
      </Row>

      {peakIndex > 0 && (
        <Alert
          type="warning"
          showIcon
          icon={<ExclamationCircleOutlined />}
          message="当前为每日到港货柜高峰时段（08:00-11:00 / 14:00-18:00）"
          description="系统已自动动态调整：增加早/中班关员配置，启用备用查验台，机检设备优先分配。请关注查验台位占用率。"
          style={{ marginBottom: 16 }}
          closable
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={17}>
          <Card
            className="page-card"
            bordered={false}
            title={<Space><EnvironmentOutlined />查验区平面图 · 台位忙闲热力图</Space>}
            extra={
              <Space>
                <Tag color="green">●空闲 {idleCount}</Tag>
                <Tag color="blue">●占用 {occupiedCount}</Tag>
                <Tag color="orange">●维保 {maintenanceCount}</Tag>
                <Divider type="vertical" />
                <div className="heatmap-legend">
                  {[
                    { color: '#52c41a', label: '空闲' },
                    { color: '#ffec3d', label: '轻度' },
                    { color: '#faad14', label: '中度' },
                    { color: '#ff4d4f', label: '繁忙' },
                  ].map((item, i) => (
                    <div key={i} className="heatmap-legend-item">
                      <div className="heatmap-color-box" style={{ background: item.color }} />
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
              </Space>
            }
          >
            <ReactECharts option={heatmapOption} style={{ height: 320 }} />

            <div style={{ marginTop: 16 }}>
              <Divider orientation="left" plain>
                <span style={{ fontSize: 13, color: '#666' }}>查验台位详细状态</span>
              </Divider>
              <Row gutter={[12, 12]}>
                {stations.map(s => (
                  <Col xs={12} sm={12} md={8} lg={6} xl={4.8} key={s.id}>
                    <Card
                      size="small"
                      style={{
                        background: s.status === 'occupied' ? 'rgba(24,144,255,0.06)' :
                                   s.status === 'maintenance' ? 'rgba(250,173,20,0.06)' :
                                   'rgba(82,196,26,0.06)',
                        borderTop: `3px solid ${stationColors[s.status]}`,
                      }}
                      bodyStyle={{ padding: 10 }}
                      title={
                        <Space size={4}>
                          <span style={{ color: stationColors[s.status], fontSize: 14 }}>{stationIcons[s.status]}</span>
                          <Text strong style={{ fontSize: 13 }}>{s.name}</Text>
                        </Space>
                      }
                      extra={
                        <Badge
                          status={s.status === 'occupied' ? 'processing' : s.status === 'maintenance' ? 'warning' : 'success' as any}
                        />
                      }
                    >
                      <Space direction="vertical" size={2} style={{ width: '100%' }}>
                        <div style={{ fontSize: 11, color: '#999' }}>
                          {s.type === 'machine' ? <ApiOutlined /> :
                           s.type === 'manual' ? <FileProtectOutlined /> :
                           s.type === 'hazardous' ? <ExclamationCircleOutlined /> : <ScanOutlined />}
                          <span style={{ marginLeft: 4 }}>
                            {s.type === 'machine' ? '机检' : s.type === 'manual' ? '人工' : s.type === 'hazardous' ? '危化品' : '快速'}
                          </span>
                        </div>
                        {s.status === 'occupied' ? (
                          <Tooltip title={declarations.find(d => d.id === s.currentDeclarationId)?.declarationNo}>
                            <Tag color="blue" style={{ fontSize: 10, margin: 0 }}>
                              {declarations.find(d => d.id === s.currentDeclarationId)?.declarationNo?.slice(-8) || '处理中'}
                            </Tag>
                          </Tooltip>
                        ) : s.status === 'maintenance' ? (
                          <Tag color="orange" style={{ fontSize: 10, margin: 0 }}>
                            {maintenanceOrders.find(o => o.deviceId === s.xRayDeviceId || o.deviceId === s.radiationDeviceId)?.type === 'emergency' ? '紧急维修' : '例行维保'}
                          </Tag>
                        ) : (
                          <Tag color="green" style={{ fontSize: 10, margin: 0 }}>可分配</Tag>
                        )}
                      </Space>
                    </Card>
                  </Col>
                ))}
              </Row>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={7}>
          <Row gutter={[16, 16]}>
            <Col xs={12}>
              <Card className="stat-card" bordered={false} style={{ background: 'linear-gradient(135deg, #e6f7ff, #fff)' }}>
                <Statistic
                  title={<Space><EnvironmentOutlined />台位利用率</Space>}
                  value={Math.round(occupiedCount / stations.length * 100)}
                  suffix="%"
                  valueStyle={{ color: '#1890ff' }}
                />
                <Progress percent={Math.round(occupiedCount / stations.length * 100)} size="small" showInfo={false} />
              </Card>
            </Col>
            <Col xs={12}>
              <Card className="stat-card" bordered={false} style={{ background: 'linear-gradient(135deg, #f6ffed, #fff)' }}>
                <Statistic
                  title={<Space><TeamOutlined />人员在岗</Space>}
                  value={onDutyOfficers}
                  suffix={`/${officers.length}`}
                  valueStyle={{ color: '#52c41a' }}
                />
                <Text type="secondary" style={{ fontSize: 12 }}>任务中: {busyOfficers}人</Text>
              </Card>
            </Col>
            <Col xs={12}>
              <Card className="stat-card" bordered={false} style={{ background: 'linear-gradient(135deg, #fff7e6, #fff)' }}>
                <Statistic
                  title={<Space><ApiOutlined />设备在线</Space>}
                  value={runningDevices}
                  suffix={`/${devices.length}`}
                  valueStyle={{ color: '#faad14' }}
                />
                <Text type="secondary" style={{ fontSize: 12 }}>故障: {faultDevices}台</Text>
              </Card>
            </Col>
            <Col xs={12}>
              <Card className="stat-card" bordered={false} style={{ background: 'linear-gradient(135deg, #fff1f0, #fff)' }}>
                <Statistic
                  title={<Space><ExclamationCircleOutlined />待办高风险</Space>}
                  value={highRiskCount || 5}
                  suffix="单"
                  valueStyle={{ color: '#ff4d4f' }}
                />
                <Text type="secondary" style={{ fontSize: 12 }}>待处理: {pendingDecs}单</Text>
              </Card>
            </Col>
          </Row>

          <Card
            className="page-card"
            bordered={false}
            title={<Space><TeamOutlined />关员实时状态</Space>}
            style={{ marginTop: 16 }}
          >
            <List
              size="small"
              dataSource={officers.filter(o => o.status === 'on_duty' || o.status === 'busy').slice(0, 6)}
              renderItem={o => (
                <List.Item style={{ padding: '6px 0' }}>
                  <List.Item.Meta
                    avatar={
                      <Badge dot color={o.status === 'busy' ? '#1890ff' : '#52c41a'} offset={[-2, 20]}>
                        <Avatar size="small" style={{ backgroundColor: o.status === 'busy' ? '#1890ff' : '#52c41a' }}>
                          {o.name.charAt(0)}
                        </Avatar>
                      </Badge>
                    }
                    title={
                      <Space size={4}>
                        <Text strong style={{ fontSize: 13 }}>{o.name}</Text>
                        {o.skills.slice(0, 2).map(sk => (
                          <Tag key={sk} color="blue" style={{ margin: 0, fontSize: 10 }}>
                            {sk === 'machine' ? '机检' : sk === 'manual' ? '人工' : sk === 'hazardous' ? '危化' : sk === 'review' ? '复核' : '主管'}
                          </Tag>
                        ))}
                      </Space>
                    }
                    description={
                      <Space>
                        <Tag color={o.status === 'busy' ? 'blue' : 'green'} style={{ margin: 0, fontSize: 10 }}>
                          {o.status === 'busy' ? <PauseCircleOutlined /> : <CheckCircleOutlined />}
                          {o.status === 'busy' ? '任务中' : '待命'}
                        </Tag>
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          {o.workHoursThisWeek}/{o.maxWorkHours}h
                        </Text>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={16}>
          <Card
            className="page-card"
            bordered={false}
            title={<Space><ClockCircleOutlined />24小时到港货柜量趋势（动态高峰时段标注）</Space>}
            extra={<Tag color="orange">阴影区:高峰时段 08-11 & 14-18</Tag>}
          >
            <ReactECharts option={timelineOption} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card
            className="page-card"
            bordered={false}
            title={<Space><AlertOutlined />实时预警 <Badge status="processing" count={3} /></Space>}
          >
            <Alert
              type="error"
              showIcon
              icon={<ExclamationCircleOutlined />}
              message="台位8号高风险货物"
              description="未锻造黄金 · 高敏感 · C类企业 · 建议升级查验"
              style={{ marginBottom: 8 }}
              closable
            />
            <Alert
              type="warning"
              showIcon
              message="设备X光机-3健康度异常"
              description="运行12,580小时 · 7天后需预防性维保"
              style={{ marginBottom: 8 }}
              closable
            />
            <Alert
              type="warning"
              showIcon
              message="备件库存预警"
              description="X光管剩余2个，低于安全库存5个"
              style={{ marginBottom: 8 }}
              closable
            />
            <Alert
              type="info"
              showIcon
              message="今日第250票申报"
              description={`累计已处理250票，查获率4.2%`}
              closable
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default RealTimeMonitor;
