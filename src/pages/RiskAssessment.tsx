import { useState, useEffect } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Select, InputNumber,
  message, Row, Col, Progress, Divider, List, Typography, Statistic,
  Slider, Switch, Alert, Empty,
} from 'antd';
import {
  SafetyCertificateOutlined, ThunderboltOutlined, DeploymentUnitOutlined,
  AlertOutlined, CheckCircleOutlined, SettingOutlined, InfoCircleOutlined,
  TeamOutlined, BorderOutlined, ApiOutlined, UserOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import type { Declaration, RiskControlRule } from '../types';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;

const statusNames: Record<string, string> = {
  pending: '待评估', risk_assessed: '已评估', allocated: '已分配',
  inspecting: '查验中', machine_inspecting: '机检中', unpacking: '开箱中',
  reviewing: '待复核', passed: '已放行', detained: '已扣留',
};

const methodNames: Record<string, string> = {
  machine: '机检', manual: '人工查验', hazardous: '危化品查验', quick: '快速查验',
};

const methodColors: Record<string, string> = {
  machine: 'blue', manual: 'purple', hazardous: 'red', quick: 'green',
};

const RiskAssessment = () => {
  const declarations = useAppStore(s => s.declarations);
  const stations = useAppStore(s => s.stations);
  const officers = useAppStore(s => s.officers);
  const devices = useAppStore(s => s.devices);
  const calculateRisk = useAppStore(s => s.calculateRisk);
  const allocateInspection = useAppStore(s => s.allocateInspection);
  const riskRules = useAppStore(s => s.riskRules);
  const updateRiskRule = useAppStore(s => s.updateRiskRule);

  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [allocDetail, setAllocDetail] = useState<any>(null);
  const [batchAllocating, setBatchAllocating] = useState(false);

  const pendingRisk = declarations.filter(d => d.status === 'pending');
  const risked = declarations.filter(d => d.status === 'risk_assessed');
  const highRisk = declarations.filter(d => d.riskLevel === 'high');

  const pendingAlloc = declarations.filter(d => d.status === 'risk_assessed');
  const dataSource = declarations.filter(d =>
    d.status === 'pending' || d.status === 'risk_assessed'
  ).sort((a, b) => {
    const order: Record<string, number> = { pending: 0, risk_assessed: 1 };
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    return (b.riskScore || 0) - (a.riskScore || 0);
  });

  const handleCalcRisk = (record: Declaration) => {
    const result = calculateRisk(record.id);
    message.success(`风险计算完成: ${result.score}分 - ${result.level === 'high' ? '高风险' : result.level === 'medium' ? '中风险' : '低风险'}`);
  };

  const handleBatchCalcRisk = () => {
    let count = 0;
    pendingRisk.forEach(d => { calculateRisk(d.id); count++; });
    if (count > 0) message.success(`已批量计算 ${count} 条申报单风险`);
    else message.warning('暂无待评估申报单');
  };

  const handleAllocate = (record: Declaration) => {
    const result = allocateInspection(record.id);
    if (result.success) {
      const station = stations.find(s => s.id === result.stationId);
      const officer = officers.find(o => o.id === result.officerId);
      setAllocDetail({
        declaration: record,
        method: result.method,
        station,
        officer,
      });
      message.success(`分配成功：${result.stationName} - ${result.officerName}`);
    } else {
      Modal.error({
        title: '智能分配失败',
        content: (
          <Alert
            type="error"
            showIcon
            message="无法为该申报单分配合适的查验资源"
            description={result.reason || '未知原因'}
          />
        ),
      });
    }
  };

  const handleBatchAllocate = async () => {
    if (pendingAlloc.length === 0) {
      message.warning('暂无待分配申报单');
      return;
    }
    setBatchAllocating(true);
    let success = 0;
    const failReasons: string[] = [];
    for (const d of pendingAlloc) {
      const r = allocateInspection(d.id);
      if (r.success) success++;
      else failReasons.push(`${d.declarationNo}: ${r.reason}`);
      await new Promise(r => setTimeout(r, 100));
    }
    setBatchAllocating(false);
    const failCount = pendingAlloc.length - success;
    if (failCount === 0) {
      message.success(`批量分配完成：全部${success}条成功`);
    } else {
      Modal.warning({
        title: `批量分配：成功${success}条，失败${failCount}条`,
        content: (
          <List
            size="small"
            dataSource={failReasons}
            renderItem={item => <List.Item style={{ padding: '4px 0' }}><Text type="danger">{item}</Text></List.Item>}
            style={{ maxHeight: 300, overflow: 'auto' }}
          />
        ),
        width: 640,
      });
    }
  };

  const columns = [
    { title: '申报单号', dataIndex: 'declarationNo', width: 160, fixed: 'left' as const,
      render: v => <Text strong>{v}</Text> },
    { title: '申报单位', dataIndex: 'declareCompany', ellipsis: true, width: 160 },
    { title: '商品名称', dataIndex: 'commodityName', ellipsis: true, width: 150 },
    { title: '价值(USD)', dataIndex: 'value', width: 100, render: v => `$${v.toLocaleString()}` },
    { title: '原产国', dataIndex: 'originCountry', width: 80 },
    { title: '企业信用', dataIndex: 'companyCredit', width: 90, render: v => <Tag color={v === 'AAA' ? 'green' : v === 'AA' ? 'cyan' : v === 'A' ? 'blue' : v === 'B' ? 'orange' : 'red'}>{v}</Tag> },
    { title: '敏感度', dataIndex: 'commoditySensitivity', width: 90,
      render: v => <Tag color={v === 'high_sensitive' ? 'red' : v === 'sensitive' ? 'orange' : 'green'}>{v === 'high_sensitive' ? '高敏感' : v === 'sensitive' ? '敏感' : '普通'}</Tag> },
    {
      title: '风险评分', dataIndex: 'riskScore', width: 160,
      render: (v, r: Declaration) => v !== undefined ? (
        <Space direction="vertical" size={0}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className={`risk-${r.riskLevel}`} style={{ fontSize: 16, fontWeight: 600 }}>{v}分</span>
            <Tag className={`risk-${r.riskLevel}`} style={{ margin: 0 }}>
              {r.riskLevel === 'high' ? '高' : r.riskLevel === 'medium' ? '中' : '低'}
            </Tag>
          </div>
          <Progress percent={Math.min(v, 100)} size="small" strokeColor={r.riskLevel === 'high' ? '#ff4d4f' : r.riskLevel === 'medium' ? '#faad14' : '#52c41a'} showInfo={false} />
        </Space>
      ) : <Tag color="default">未评估</Tag>
    },
    { title: '状态', dataIndex: 'status', width: 90, render: v => <Tag color={v === 'pending' ? 'default' : 'blue'}>{statusNames[v]}</Tag> },
    {
      title: '操作', key: 'action', width: 200, fixed: 'right' as const,
      render: (_: any, record: Declaration) => (
        <Space>
          {record.status === 'pending' && (
            <Button size="small" icon={<SafetyCertificateOutlined />} type="primary" onClick={() => handleCalcRisk(record)}>
              风险评估
            </Button>
          )}
          {record.status === 'risk_assessed' && (
            <Button size="small" icon={<DeploymentUnitOutlined />} type="primary" onClick={() => handleAllocate(record)}>
              智能分配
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
            <Statistic title={<Space><SafetyCertificateOutlined />待风险评估</Space>} value={pendingRisk.length} valueStyle={{ color: '#faad14' }} />
            <div style={{ marginTop: 8 }}>
              <Button type="primary" size="small" icon={<ThunderboltOutlined />} onClick={handleBatchCalcRisk}>
                批量评估
              </Button>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><DeploymentUnitOutlined />待查验分配</Space>} value={pendingAlloc.length} valueStyle={{ color: '#1890ff' }} />
            <div style={{ marginTop: 8 }}>
              <Button type="primary" size="small" icon={<ThunderboltOutlined />} loading={batchAllocating} onClick={handleBatchAllocate}>
                批量分配
              </Button>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><AlertOutlined />高风险申报单</Space>} value={highRisk.length} valueStyle={{ color: '#ff4d4f' }} suffix="份" />
            <Text type="secondary" style={{ fontSize: 12 }}>占比 {declarations.filter(d => d.riskLevel).length ? Math.round(highRisk.length / declarations.filter(d => d.riskLevel).length * 100) : 0}%</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><BorderOutlined />可用查验台</Space>} value={stations.filter(s => s.status === 'idle').length} valueStyle={{ color: '#52c41a' }} suffix={`/${stations.length}`} />
            <div style={{ marginTop: 4 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                可用关员：{officers.filter(o => o.status === 'on_duty').length}人
              </Text>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card
            className="page-card"
            bordered={false}
            title={<Space><SafetyCertificateOutlined />风险评估与智能分配</Space>}
            extra={<Button icon={<SettingOutlined />} onClick={() => setRuleModalOpen(true)}>布控规则设置</Button>}
          >
            {dataSource.length > 0 ? (
              <Table
                size="middle"
                dataSource={dataSource}
                rowKey="id"
                columns={columns}
                scroll={{ x: 1200 }}
                rowClassName={(r) => r.riskLevel === 'high' ? 'ant-table-row-selected' : ''}
                pagination={{ pageSize: 8, showTotal: t => `共 ${t} 条` }}
              />
            ) : (
              <Empty description="暂无待评估/分配的申报单" style={{ padding: '40px 0' }} />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card className="page-card" bordered={false} title={<Space><InfoCircleOutlined />分配资源概览</Space>}>
            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ fontSize: 13 }}><BorderOutlined /> 查验台状态</Text>
              <List
                size="small"
                style={{ marginTop: 8 }}
                dataSource={stations}
                renderItem={s => (
                  <List.Item style={{ padding: '6px 0', border: 0 }}>
                    <List.Item.Meta
                      avatar={<Tag color={s.status === 'idle' ? 'green' : s.status === 'occupied' ? 'blue' : 'orange'}>{s.status === 'idle' ? '闲' : s.status === 'occupied' ? '用' : '维'}</Tag>}
                      title={<span style={{ fontSize: 13 }}>{s.name}</span>}
                      description={<Tag color={methodColors[s.type]} style={{ margin: 0, fontSize: 11 }}>{methodNames[s.type]}</Tag>}
                    />
                  </List.Item>
                )}
              />
            </div>
            <Divider style={{ margin: '8px 0' }} />
            <div>
              <Text strong style={{ fontSize: 13 }}><TeamOutlined /> 在岗关员</Text>
              <List
                size="small"
                style={{ marginTop: 8 }}
                dataSource={officers.filter(o => o.status === 'on_duty' || o.status === 'busy').slice(0, 8)}
                renderItem={o => (
                  <List.Item style={{ padding: '6px 0', border: 0 }}>
                    <List.Item.Meta
                      avatar={<Tag color={o.status === 'busy' ? 'blue' : 'green'} style={{ margin: 0 }}>{o.name.charAt(0)}</Tag>}
                      title={<span style={{ fontSize: 13 }}>{o.name} <Text type="secondary" style={{ fontSize: 11 }}>{o.position}</Text></span>}
                      description={<Space size={4} wrap>{o.skills.slice(0, 3).map(sk => (
                        <Tag key={sk} style={{ margin: 0, fontSize: 10 }} color="blue">{sk === 'machine' ? '机检' : sk === 'manual' ? '人工' : sk === 'hazardous' ? '危化' : sk === 'review' ? '复核' : '主管'}</Tag>
                      ))}</Space>}
                    />
                  </List.Item>
                )}
              />
            </div>
          </Card>
        </Col>
      </Row>

      <Modal
        title={<Space><SettingOutlined />布控规则管理</Space>}
        open={ruleModalOpen}
        onCancel={() => setRuleModalOpen(false)}
        footer={<Button type="primary" onClick={() => setRuleModalOpen(false)}>确定</Button>}
        width={900}
      >
        <Alert
          type="info"
          showIcon
          message="系统根据以下布控规则、企业信用等级和商品敏感度自动计算风险评分（满分100分以上按比例归一化）"
          style={{ marginBottom: 16 }}
        />
        <List
          dataSource={riskRules}
          renderItem={(item: RiskControlRule) => (
            <List.Item
              style={{ padding: '12px 0' }}
              actions={[
                <Switch
                  key="sw"
                  checked={item.enabled}
                  onChange={checked => updateRiskRule(item.id, { enabled: checked })}
                />,
              ]}
            >
              <List.Item.Meta
                title={
                  <Space>
                    <Text strong>{item.name}</Text>
                    <Tag color="blue">权重:{item.weight}分</Tag>
                    <Tag color={item.factorType === 'commodity' ? 'purple' : item.factorType === 'company' ? 'cyan' : item.factorType === 'value' ? 'orange' : 'green'}>
                      {item.factorType === 'commodity' ? '商品维度' : item.factorType === 'company' ? '企业维度' : item.factorType === 'value' ? '价值维度' : item.factorType === 'quantity' ? '数量维度' : '时间维度'}
                    </Tag>
                  </Space>
                }
                description={
                  <Space direction="vertical" size={4}>
                    <Text type="secondary" style={{ fontSize: 12 }}>{item.description}</Text>
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>规则权重调整：</Text>
                      <Slider
                        min={1}
                        max={50}
                        value={item.weight}
                        onChange={v => updateRiskRule(item.id, { weight: Number(v) })}
                        style={{ width: 300, display: 'inline-block', margin: '0 12px' }}
                        marks={{ 10: '10', 25: '25', 40: '40' }}
                      />
                    </div>
                  </Space>
                }
              />
            </List.Item>
          )}
        />
      </Modal>

      <Modal
        title={<Space><DeploymentUnitOutlined />智能分配结果</Space>}
        open={!!allocDetail}
        onCancel={() => setAllocDetail(null)}
        footer={<Button type="primary" onClick={() => setAllocDetail(null)}>确认</Button>}
        width={600}
      >
        {allocDetail && (
          <Space direction="vertical" style={{ width: '100%' }} size={12}>
            <Alert
              type="success"
              showIcon
              message="分配成功！系统已根据风险等级、设备占用状态、关员资质自动选择最优方案"
            />
            <Divider style={{ margin: '4px 0' }}>申报单信息</Divider>
            <List size="small">
              <List.Item><Text type="secondary">单号：</Text>{allocDetail.declaration.declarationNo}</List.Item>
              <List.Item><Text type="secondary">商品：</Text>{allocDetail.declaration.commodityName}</List.Item>
              <List.Item><Text type="secondary">风险等级：</Text>
                <Tag className={`risk-${allocDetail.declaration.riskLevel}`}>
                  {allocDetail.declaration.riskScore}分 - {allocDetail.declaration.riskLevel === 'high' ? '高' : allocDetail.declaration.riskLevel === 'medium' ? '中' : '低'}风险
                </Tag>
              </List.Item>
            </List>
            <Divider style={{ margin: '4px 0' }}>分配方案</Divider>
            <Row gutter={16}>
              <Col span={12}>
                <Card size="small" style={{ textAlign: 'center' }}>
                  <ApiOutlined style={{ fontSize: 28, color: '#1890ff' }} />
                  <div style={{ marginTop: 8, fontWeight: 600 }}>
                    <Tag color={methodColors[allocDetail.method]} style={{ fontSize: 14 }}>
                      {methodNames[allocDetail.method]}
                    </Tag>
                  </div>
                  <Text type="secondary" style={{ fontSize: 12 }}>查验方式</Text>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small" style={{ textAlign: 'center' }}>
                  <BorderOutlined style={{ fontSize: 28, color: '#52c41a' }} />
                  <div style={{ marginTop: 8, fontWeight: 600 }}>{allocDetail.station?.name}</div>
                  <Text type="secondary" style={{ fontSize: 12 }}>查验台位</Text>
                </Card>
              </Col>
            </Row>
            <Card size="small" style={{ textAlign: 'center' }}>
              <UserOutlined style={{ fontSize: 28, color: '#722ed1' }} />
              <div style={{ marginTop: 8, fontWeight: 600 }}>
                {allocDetail.officer?.name} <Tag color="purple">{allocDetail.officer?.position}</Tag>
              </div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                技能：{allocDetail.officer?.skills.map((s: string) => s === 'machine' ? '机检' : s === 'manual' ? '人工' : s === 'hazardous' ? '危化品' : '复核').join('、')}
              </Text>
            </Card>
          </Space>
        )}
      </Modal>
    </div>
  );
};

export default RiskAssessment;
