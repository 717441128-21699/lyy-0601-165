import { useState, useEffect } from 'react';
import {
  Card, Row, Col, Button, Tag, Space, Alert, List, Progress, Descriptions,
  Statistic, Avatar, Tooltip, Modal, message, Typography, Divider, Badge, Checkbox,
} from 'antd';
import {
  ScanOutlined, WarningOutlined, CheckCircleOutlined, EyeOutlined,
  ZoomInOutlined, ZoomOutOutlined, RotateLeftOutlined, RotateRightOutlined,
  ExclamationCircleOutlined, SafetyOutlined, ApiOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/appStore';
import type { Declaration, MachineScanData, ScanAnomaly } from '../types';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

const MachineInspection = () => {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const tasks = useAppStore(s => s.tasks);
  const declarations = useAppStore(s => s.declarations);
  const currentUser = useAppStore(s => s.currentUser);
  const addTaskTimeline = useAppStore(s => s.addTaskTimeline);

  const [scanProgress, setScanProgress] = useState(0);
  const [scanning, setScanning] = useState(true);
  const [scale, setScale] = useState(1);
  const [selectedAnomalies, setSelectedAnomalies] = useState<string[]>([]);
  const [zoom, setZoom] = useState(false);

  const task = tasks.find(t => t.id === taskId);
  const dec: Declaration | undefined = task?.declaration || declarations[0];

  useEffect(() => {
    if (scanning && scanProgress < 100) {
      const timer = setTimeout(() => {
        setScanProgress(p => Math.min(p + Math.random() * 15 + 5, 100));
      }, 300);
      return () => clearTimeout(timer);
    } else if (scanProgress >= 100 && scanning) {
      setScanning(false);
    }
  }, [scanProgress, scanning]);

  const anomalies: ScanAnomaly[] = [
    { id: 'AN1', type: 'suspicious_shape', description: '货物轮廓与申报不符，疑似额外层叠物品', confidence: 82, location: '左下区域', highlighted: true },
    { id: 'AN2', type: 'density', description: '部分区域密度异常偏高，可能包含金属制品', confidence: 68, location: '中间区域', highlighted: true },
    { id: 'AN3', type: 'undeclared_goods', description: '检测到未申报电子元件形态', confidence: 91, location: '右上区域', highlighted: true },
    { id: 'AN4', type: 'contraband', description: '疑似管制物品轮廓（低置信度）', confidence: 45, location: '右下区域', highlighted: false },
    { id: 'AN5', type: 'radiation', description: '辐射值检测正常，未发现异常', confidence: 99, location: '全域', highlighted: false },
  ];

  const hasHighAlert = anomalies.some(a => a.confidence >= 80 && a.type !== 'radiation');
  const alertLevel = hasHighAlert ? 'high' : anomalies.some(a => a.confidence >= 60) ? 'suspicious' : 'none';

  const scanData: MachineScanData = {
    scanTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    deviceId: 'DEV-X002',
    anomalies,
    hasAlert: hasHighAlert,
    alertLevel,
    scanImageData: '',
  };

  const toggleAnomaly = (id: string) => {
    setSelectedAnomalies(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleConfirmFindings = () => {
    const confirmedCount = selectedAnomalies.length;
    if (confirmedCount === 0) {
      Modal.confirm({
        title: '确认无异常？',
        content: '当前未确认任何异常项，系统将判定机检合格',
        okText: '确认合格',
        cancelText: '返回',
        onOk: () => {
          if (task && !task.id.startsWith('MOCK')) {
            addTaskTimeline(task.id, '机检完成，未发现异常', currentUser.name);
          }
          message.success('已确认机检合格');
          navigate(-1);
        },
      });
    } else {
      Modal.confirm({
        title: '已确认异常',
        type: 'warning',
        content: `已确认 ${confirmedCount} 项异常，系统将推送走私预警并建议转人工开箱查验`,
        okText: '提交异常报告',
        cancelText: '返回修改',
        onOk: () => {
          if (task && !task.id.startsWith('MOCK')) {
            addTaskTimeline(task.id, `机检完成，确认${confirmedCount}项异常，建议人工复验`, currentUser.name, `异常项：${selectedAnomalies.join(',')}`);
          }
          message.success(`已提交 ${confirmedCount} 项异常，已推送预警`);
          navigate(-1);
        },
      });
    }
  };

  const alertTypeColors: Record<string, string> = {
    contraband: 'red',
    undeclared_goods: 'orange',
    suspicious_shape: 'gold',
    radiation: 'cyan',
    density: 'purple',
  };

  const alertTypeNames: Record<string, string> = {
    contraband: '违禁品',
    undeclared_goods: '未申报货物',
    suspicious_shape: '可疑轮廓',
    radiation: '辐射检测',
    density: '密度异常',
  };

  return (
    <div className="page-container">
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card
            className="page-card"
            bordered={false}
            title={<Space><ScanOutlined />机检X光扫描视图 - {scanData.deviceId}</Space>}
            extra={
              <Space>
                <Tooltip title="放大">
                  <Button icon={<ZoomInOutlined />} onClick={() => setScale(s => Math.min(s * 1.2, 3))} />
                </Tooltip>
                <Tooltip title="缩小">
                  <Button icon={<ZoomOutOutlined />} onClick={() => setScale(s => Math.max(s / 1.2, 0.5))} />
                </Tooltip>
                <Tooltip title="向左旋转">
                  <Button icon={<RotateLeftOutlined />} />
                </Tooltip>
                <Tooltip title="向右旋转">
                  <Button icon={<RotateRightOutlined />} />
                </Tooltip>
                <Tooltip title="全屏查看">
                  <Button icon={<EyeOutlined />} onClick={() => setZoom(true)} />
                </Tooltip>
              </Space>
            }
          >
            {scanning ? (
              <div className="inspection-image-container">
                <Space direction="vertical" align="center" size={24}>
                  <ScanOutlined style={{ fontSize: 72, color: '#1890ff', animation: 'pulse 1.5s infinite' }} />
                  <Progress percent={Math.round(scanProgress)} status="active" style={{ width: 400 }} />
                  <Text style={{ color: '#fff', fontSize: 16 }}>正在扫描中... {Math.round(scanProgress)}%</Text>
                  <Text type="secondary" style={{ color: '#aaa', fontSize: 13 }}>
                    设备：DS-CargoVision 5200 | 通道：A2
                  </Text>
                </Space>
              </div>
            ) : (
              <div className="inspection-image-container" onClick={() => setZoom(true)} style={{ cursor: 'zoom-in' }}>
                <svg viewBox="0 0 800 500" style={{ width: '100%', maxHeight: 520, transform: `scale(${scale})`, transition: 'transform 0.3s' }}>
                  <defs>
                    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(0,255,100,0.1)" strokeWidth="0.5" />
                    </pattern>
                  </defs>
                  <rect width="800" height="500" fill="url(#grid)" />
                  <rect x="50" y="80" width="700" height="340" fill="none" stroke="#4ade80" strokeWidth="2" strokeDasharray="8 4" />
                  <text x="60" y="105" fill="#4ade80" fontSize="14" fontFamily="monospace">CONTAINER: MSKU7654321 | 40GP</text>

                  <rect x="80" y="120" width="200" height="140" fill="rgba(100,200,255,0.3)" stroke="#60a5fa" strokeWidth="1.5" />
                  <text x="90" y="140" fill="#60a5fa" fontSize="11">申报:手机×200</text>

                  <rect x="300" y="120" width="180" height="140" fill="rgba(150,100,255,0.3)" stroke="#a78bfa" strokeWidth="1.5" />
                  <text x="310" y="140" fill="#a78bfa" fontSize="11">申报:印刷设备零件</text>

                  <rect x="500" y="120" width="220" height="140" fill="rgba(255,150,255,0.2)" stroke="#f0abfc" strokeWidth="1.5" />

                  <rect x="80" y="280" width="250" height="120" fill="rgba(100,255,200,0.25)" stroke="#34d399" strokeWidth="1.5" />
                  <text x="90" y="300" fill="#34d399" fontSize="11">申报:配件</text>

                  <rect x="350" y="280" width="150" height="120" fill="rgba(255,200,100,0.3)" stroke="#fbbf24" strokeWidth="2" />
                  <text x="360" y="300" fill="#fbbf24" fontSize="11">⚠ 密度异常</text>

                  <rect x="580" y="320" width="120" height="80" fill="rgba(255,80,80,0.3)" stroke="#ef4444" strokeWidth="3" strokeDasharray="5 3">
                    <animate attributeName="stroke-opacity" values="1;0.4;1" dur="1.5s" repeatCount="indefinite" />
                  </rect>
                  <text x="582" y="340" fill="#ef4444" fontSize="11" fontWeight="bold">⚠ 疑似未申报</text>
                  <text x="582" y="358" fill="#ef4444" fontSize="10">置信度: 91%</text>

                  <ellipse cx="620" cy="360" rx="35" ry="25" fill="none" stroke="#ef4444" strokeWidth="2">
                    <animate attributeName="rx" values="35;42;35" dur="1s" repeatCount="indefinite" />
                    <animate attributeName="ry" values="25;30;25" dur="1s" repeatCount="indefinite" />
                  </ellipse>

                  <rect x="150" y="340" width="80" height="50" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="6 3" />
                  <text x="152" y="358" fill="#f59e0b" fontSize="10">可疑:82%</text>

                  <g transform="translate(620,50)">
                    <circle r="18" fill={alertLevel === 'high' ? '#ef4444' : alertLevel === 'suspicious' ? '#f59e0b' : '#10b981'} opacity="0.9">
                      <animate attributeName="r" values="18;24;18" dur="2s" repeatCount="indefinite" />
                      <animate attributeName="opacity" values="0.9;0.5;0.9" dur="2s" repeatCount="indefinite" />
                    </circle>
                    <text y="5" textAnchor="middle" fill="white" fontSize="14" fontWeight="bold">
                      {alertLevel === 'high' ? '!' : alertLevel === 'suspicious' ? '?' : '✓'}
                    </text>
                  </g>
                  <text x="645" y="55" fill={alertLevel === 'high' ? '#ef4444' : alertLevel === 'suspicious' ? '#f59e0b' : '#10b981'} fontSize="13" fontWeight="bold">
                    AI预警: {alertLevel === 'high' ? '高度疑似' : alertLevel === 'suspicious' ? '可疑' : '正常'}
                  </text>
                </svg>
              </div>
            )}

            {!scanning && (
              <Row gutter={12} style={{ marginTop: 12 }}>
                <Col span={6}>
                  <Alert
                    type={alertLevel === 'high' ? 'error' : alertLevel === 'suspicious' ? 'warning' : 'success'}
                    showIcon
                    icon={alertLevel === 'high' ? <WarningOutlined /> : alertLevel === 'suspicious' ? <ExclamationCircleOutlined /> : <SafetyOutlined />}
                    message={
                      <Space>
                        <span>AI检测</span>
                        <Badge
                          count={anomalies.filter(a => a.confidence >= 60 && a.type !== 'radiation').length}
                          showZero
                          color={alertLevel === 'high' ? '#ff4d4f' : '#faad14'}
                        />
                      </Space>
                    }
                    description={alertLevel === 'high' ? '发现高度疑似异常，建议人工查验' : alertLevel === 'suspicious' ? '检测到可疑项，需复核' : '未发现明显异常'}
                  />
                </Col>
                <Col span={6}>
                  <Alert
                    type="info"
                    showIcon
                    icon={<ApiOutlined />}
                    message="辐射检测"
                    description="本批次正常 (0.12μSv/h)"
                  />
                </Col>
                <Col span={6}>
                  <Alert
                    type="info"
                    showIcon
                    message="图像清晰度"
                    description="优 · 98.5%"
                  />
                </Col>
                <Col span={6}>
                  <Alert
                    type="info"
                    showIcon
                    message="扫描耗时"
                    description="26.8秒"
                  />
                </Col>
              </Row>
            )}
          </Card>

          {!scanning && (
            <Card
              className="page-card"
              bordered={false}
              title={<Space><WarningOutlined />异常项列表（点击勾选确认）</Space>}
              style={{ marginTop: 16 }}
              extra={
                <Space>
                  <Text type="secondary" style={{ fontSize: 12 }}>已确认: {selectedAnomalies.length} 项</Text>
                  <Button onClick={() => setSelectedAnomalies(anomalies.filter(a => a.confidence >= 60 && a.type !== 'radiation').map(a => a.id))}>
                    一键确认高置信
                  </Button>
                </Space>
              }
            >
              <List
                dataSource={anomalies}
                renderItem={a => (
                  <List.Item
                    style={{
                      padding: '12px 16px',
                      background: selectedAnomalies.includes(a.id) ? 'rgba(255,77,79,0.06)' : 'transparent',
                      borderLeft: selectedAnomalies.includes(a.id) ? '3px solid #ff4d4f' : '3px solid transparent',
                      borderRadius: 4,
                      marginBottom: 4,
                    }}
                  >
                    <List.Item.Meta
                      avatar={
                        <Checkbox
                          checked={selectedAnomalies.includes(a.id)}
                          onChange={() => toggleAnomaly(a.id)}
                        />
                      }
                      title={
                        <Space>
                          <Tag color={alertTypeColors[a.type]}>{alertTypeNames[a.type]}</Tag>
                          <Text strong>{a.description}</Text>
                          {a.confidence >= 80 && <Badge status="error" text={<Tag color="red">高置信</Tag>} />}
                          {a.confidence >= 60 && a.confidence < 80 && <Tag color="orange">中置信</Tag>}
                          {a.confidence < 60 && a.type !== 'radiation' && <Tag color="default">低置信</Tag>}
                        </Space>
                      }
                      description={
                        <Space size="large">
                          <span><Text type="secondary">置信度:</Text> <Progress percent={a.confidence} size="small" showInfo={false} style={{ width: 100, display: 'inline-block', marginRight: 8 }} />{a.confidence}%</span>
                          <span><Text type="secondary">位置:</Text> {a.location}</span>
                        </Space>
                      }
                    />
                  </List.Item>
                )}
              />
              <Divider style={{ margin: '8px 0' }} />
              <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                <Button onClick={() => navigate(-1)}>返回</Button>
                <Button>保存报告</Button>
                <Button type="primary" icon={<CheckCircleOutlined />} onClick={handleConfirmFindings}>
                  确认并提交
                </Button>
              </Space>
            </Card>
          )}
        </Col>

        <Col xs={24} lg={8}>
          <Card
            className="page-card"
            bordered={false}
            title={<Space><SafetyOutlined />AI智能分析摘要</Space>}
            style={{ marginBottom: 16 }}
          >
            <Row gutter={12}>
              <Col span={12}>
                <Statistic
                  title={<Space><ExclamationCircleOutlined />异常项</Space>}
                  value={anomalies.filter(a => a.type !== 'radiation').length}
                  valueStyle={{ color: alertLevel === 'high' ? '#ff4d4f' : '#faad14' }}
                />
              </Col>
              <Col span={12}>
                <Statistic
                  title={<Space><WarningOutlined />高危项</Space>}
                  value={anomalies.filter(a => a.confidence >= 80 && a.type !== 'radiation').length}
                  valueStyle={{ color: '#ff4d4f' }}
                />
              </Col>
            </Row>
            <Divider style={{ margin: '12px 0' }} />
            <Descriptions column={1} size="small">
              <Descriptions.Item label="综合判定">
                <Tag color={alertLevel === 'high' ? 'red' : alertLevel === 'suspicious' ? 'orange' : 'green'} style={{ fontSize: 14 }}>
                  {alertLevel === 'high' ? '高度疑似走私/违规' : alertLevel === 'suspicious' ? '可疑，建议复核' : '初步合格'}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="建议查验方式">
                {alertLevel === 'high' ? <Tag color="red">立即人工开箱查验</Tag> :
                 alertLevel === 'suspicious' ? <Tag color="orange">转人工复核</Tag> :
                 <Tag color="green">机检通过，直接放行</Tag>}
              </Descriptions.Item>
              <Descriptions.Item label="风险匹配度">
                <Progress percent={alertLevel === 'high' ? 92 : alertLevel === 'suspicious' ? 68 : 15}
                  strokeColor={alertLevel === 'high' ? '#ff4d4f' : alertLevel === 'suspicious' ? '#faad14' : '#52c41a'} />
              </Descriptions.Item>
              <Descriptions.Item label="扫描时间">{scanData.scanTime}</Descriptions.Item>
              <Descriptions.Item label="设备编号">{scanData.deviceId}</Descriptions.Item>
              <Descriptions.Item label="操作员">
                <Space>
                  <Avatar size="small" style={{ backgroundColor: '#1890ff' }}>{currentUser.name.charAt(0)}</Avatar>
                  {currentUser.name}
                </Space>
              </Descriptions.Item>
            </Descriptions>
          </Card>

          {dec && (
            <Card className="page-card" bordered={false} title="申报单信息" style={{ marginBottom: 16 }}>
              <Descriptions column={1} size="small">
                <Descriptions.Item label="单号"><Text strong>{dec.declarationNo}</Text></Descriptions.Item>
                <Descriptions.Item label="申报单位">{dec.declareCompany}</Descriptions.Item>
                <Descriptions.Item label="商品">{dec.commodityName}</Descriptions.Item>
                <Descriptions.Item label="原产国">{dec.originCountry}</Descriptions.Item>
                <Descriptions.Item label="申报数量">{dec.quantity} {dec.unit}</Descriptions.Item>
                <Descriptions.Item label="申报价值">{dec.currency} {dec.value?.toLocaleString()}</Descriptions.Item>
              </Descriptions>
            </Card>
          )}

          <Card
            className="page-card"
            bordered={false}
            title={<Space><WarningOutlined />历史匹配记录</Space>}
          >
            <Alert
              type="warning"
              showIcon
              message="该企业近30天内有2次查验记录"
              description="其中一次查获未申报配件，风险系数偏高"
              style={{ marginBottom: 12 }}
            />
            <List
              size="small"
              dataSource={[
                { date: '15天前', result: '查获未申报配件', status: '不合格' },
                { date: '28天前', result: '机检通过', status: '合格' },
              ]}
              renderItem={item => (
                <List.Item>
                  <Space style={{ width: '100%' }} justify="space-between">
                    <Space>
                      <Text type="secondary" style={{ fontSize: 12 }}>{item.date}</Text>
                      <Text style={{ fontSize: 13 }}>{item.result}</Text>
                    </Space>
                    <Tag color={item.status === '合格' ? 'green' : 'red'} style={{ margin: 0 }}>{item.status}</Tag>
                  </Space>
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>

      <Modal
        open={zoom}
        onCancel={() => setZoom(false)}
        footer={null}
        width="90vw"
        centered
        title={
          <Space>
            <ScanOutlined />
            <span>机检图像 - 全屏查看</span>
            <Tag color="blue">{scanData.deviceId}</Tag>
          </Space>
        }
      >
        <div className="inspection-image-container" style={{ minHeight: 600 }}>
          <svg viewBox="0 0 800 500" style={{ width: '100%' }}>
            <rect width="800" height="500" fill="rgba(0,50,30,0.6)" />
            <rect x="50" y="80" width="700" height="340" fill="none" stroke="#4ade80" strokeWidth="2" />
            <rect x="80" y="120" width="200" height="140" fill="rgba(100,200,255,0.3)" stroke="#60a5fa" strokeWidth="1.5" />
            <rect x="300" y="120" width="180" height="140" fill="rgba(150,100,255,0.3)" stroke="#a78bfa" strokeWidth="1.5" />
            <rect x="580" y="320" width="120" height="80" fill="rgba(255,80,80,0.3)" stroke="#ef4444" strokeWidth="3" />
            <ellipse cx="640" cy="360" rx="40" ry="28" fill="none" stroke="#ef4444" strokeWidth="3">
              <animate attributeName="rx" values="40;50;40" dur="1.5s" repeatCount="indefinite" />
              <animate attributeName="ry" values="28;35;28" dur="1.5s" repeatCount="indefinite" />
            </ellipse>
          </svg>
        </div>
      </Modal>
    </div>
  );
};

export default MachineInspection;
