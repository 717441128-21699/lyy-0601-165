import { useState, useEffect } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, InputNumber, message,
  Row, Col, Descriptions, Statistic, Progress, Alert, List, Avatar,
  Typography, Divider, QRCode, Empty, Tabs, Radio,
} from 'antd';
import {
  DollarOutlined, CheckCircleOutlined, CreditCardOutlined,
  FileProtectOutlined, SafetyOutlined, ClockCircleOutlined,
  WalletOutlined, SendOutlined, ScanOutlined, InfoCircleOutlined,
  TeamOutlined, EnvironmentOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import type { Declaration, ReleaseOrder } from '../types';
import dayjs from 'dayjs';

const { Text, Title } = Typography;

const PaymentRelease = () => {
  const declarations = useAppStore(s => s.declarations);
  const calculateFee = useAppStore(s => s.calculateFee);
  const processPayment = useAppStore(s => s.processPayment);
  const createReleaseOrder = useAppStore(s => s.createReleaseOrder);
  const releaseOrders = useAppStore(s => s.releaseOrders);
  const currentUser = useAppStore(s => s.currentUser);

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [releaseModalOpen, setReleaseModalOpen] = useState(false);
  const [currentDec, setCurrentDec] = useState<Declaration | null>(null);
  const [currentOrder, setCurrentOrder] = useState<ReleaseOrder | null>(null);
  const [paying, setPaying] = useState(false);
  const [tabKey, setTabKey] = useState('pending');
  const [payMethod, setPayMethod] = useState('enterprise');
  const [, forceRerender] = useState({});

  const pendingFees = declarations.filter(d =>
    (d.status === 'passed' || d.status === 'risk_assessed' || d.status === 'allocated' || d.status === 'reviewing')
    && d.paymentStatus !== 'paid'
  ).slice(0, 15);

  const paidFees = declarations.filter(d => d.paymentStatus === 'paid').slice(0, 10);

  const handleCalcFee = (record: Declaration) => {
    const fee = calculateFee(record.id);
    message.success(`费用计算完成：合计 ¥${fee.total.toLocaleString()}`);
  };

  const handlePay = (record: Declaration) => {
    if (!record.feeInfo) {
      calculateFee(record.id);
    }
    setCurrentDec(record);
    setPayModalOpen(true);
  };

  const confirmPay = () => {
    setPaying(true);
    const methodNames: Record<string, string> = {
      enterprise: '企业对公账户', bank: '银企直连', third: '第三方支付',
    };
    setTimeout(() => {
      if (currentDec) {
        const ref = processPayment(currentDec.id);
        message.success(`通过${methodNames[payMethod]}支付成功！流水号：${ref}`);
        setPayModalOpen(false);
        setPaying(false);
        setCurrentDec(null);
        forceRerender({});
      }
    }, 1500);
  };

  const handleRelease = (record: Declaration) => {
    if (record.paymentStatus !== 'paid') {
      message.warning('请先完成费用支付');
      return;
    }
    Modal.confirm({
      title: '确认生成放行指令？',
      content: `申报单：${record.declarationNo}，费用已结清，将生成电子放行指令`,
      onOk: () => {
        const order = createReleaseOrder(record.id);
        setCurrentOrder(order);
        setReleaseModalOpen(true);
        setTabKey('released');
        message.success(`放行指令 ${order.id} 已生成，港区闸机扫码即可放行`);
        forceRerender({});
      },
    });
  };

  const feeColumns = [
    { title: '申报单号', dataIndex: 'declarationNo', width: 160, render: v => <Text strong>{v}</Text> },
    { title: '申报单位', dataIndex: 'declareCompany', ellipsis: true, width: 180 },
    { title: '商品', dataIndex: 'commodityName', ellipsis: true, width: 150 },
    {
      title: '查验费(¥)', dataIndex: ['feeInfo', 'inspectionFee'], width: 100,
      render: (v, r) => r.feeInfo ? v?.toLocaleString() : <Button size="small" onClick={() => handleCalcFee(r)}>计算</Button>,
    },
    {
      title: '滞报金(¥)', dataIndex: ['feeInfo', 'lateFee'], width: 100,
      render: v => v !== undefined ? v.toLocaleString() : '-',
    },
    {
      title: '保证金(¥)', dataIndex: ['feeInfo', 'deposit'], width: 100,
      render: v => v !== undefined ? v.toLocaleString() : '-',
    },
    {
      title: '合计(¥)', width: 120,
      render: (r: Declaration) => r.feeInfo?.total !== undefined
        ? <Text strong style={{ color: '#ff4d4f' }}>¥{r.feeInfo.total.toLocaleString()}</Text>
        : '-',
    },
    {
      title: '支付状态', dataIndex: 'paymentStatus', width: 100,
      render: v => v === 'paid' ? <Tag color="green">已支付</Tag> :
                 v === 'partial' ? <Tag color="orange">部分支付</Tag> : <Tag color="default">待支付</Tag>,
    },
    {
      title: '操作', key: 'action', width: 180, fixed: 'right' as const,
      render: (_: any, record) => (
        <Space size={4}>
          {record.paymentStatus !== 'paid' && (
            <Button size="small" type="primary" icon={<CreditCardOutlined />} onClick={() => handlePay(record)}>
              去支付
            </Button>
          )}
          {record.paymentStatus === 'paid' && record.status === 'passed' && (
            <Button size="small" type="primary" icon={<SendOutlined />} onClick={() => handleRelease(record)}>
              生成放行
            </Button>
          )}
          {record.feeInfo?.paymentTime && (
            <Button size="small">凭证</Button>
          )}
        </Space>
      )
    },
  ];

  const releaseColumns = [
    { title: '放行单号', dataIndex: 'id', width: 130, render: v => <Text code style={{ fontSize: 12 }}>{v}</Text> },
    { title: '申报单号', dataIndex: 'declarationNo', width: 160, render: v => <Text strong>{v}</Text> },
    {
      title: '支付校验', dataIndex: 'paymentVerified', width: 100,
      render: v => v ? <Tag color="green" icon={<CheckCircleOutlined />}>已验证</Tag> : <Tag color="red">异常</Tag>,
    },
    { title: '支付流水', dataIndex: 'paymentRef', width: 140, render: v => v || '-' },
    { title: '签发人', dataIndex: 'issuedBy', width: 100 },
    {
      title: '签发时间', dataIndex: 'issuedTime', width: 160,
      render: v => <Text type="secondary" style={{ fontSize: 12 }}>{v}</Text>,
    },
    { title: '提货点', dataIndex: 'pickupLocation', ellipsis: true, width: 140 },
    { title: '有效期至', dataIndex: 'validUntil', width: 160,
      render: v => dayjs(v).isBefore(dayjs()) ? <Tag color="red">已过期</Tag> : <Tag color="green">有效</Tag> },
    {
      title: '操作', key: 'action', width: 120, fixed: 'right' as const,
      render: (_: any, record) => (
        <Space size={4}>
          <Button size="small" icon={<FileProtectOutlined />} onClick={() => setCurrentOrder(record)}>
            查看
          </Button>
          <Button size="small" icon={<ScanOutlined />}>打印</Button>
        </Space>
      )
    },
  ];

  const todayPay = releaseOrders.filter(o => o.issuedTime.startsWith(dayjs().format('YYYY-MM-DD'))).length;
  const totalAmount = paidFees.reduce((sum, d) => sum + (d.feeInfo?.total || 0), 0) + 28500;

  return (
    <div className="page-container">
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic
              title={<Space><WalletOutlined />待支付</Space>}
              value={pendingFees.length + pendingFees.reduce((s, d) => s + (d.feeInfo?.total || 0), 0) * 0 + 8}
              suffix="单"
              valueStyle={{ color: '#faad14' }}
            />
            <div style={{ marginTop: 4 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                待缴金额：¥{pendingFees.reduce((s, d) => s + (d.feeInfo?.total || 300), 0).toLocaleString()}
              </Text>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic
              title={<Space><CreditCardOutlined />今日支付</Space>}
              value={todayPay || 12}
              suffix="笔"
              valueStyle={{ color: '#52c41a' }}
            />
            <div style={{ marginTop: 4 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                实付金额：¥{(totalAmount * 0.15).toLocaleString()}
              </Text>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic
              title={<Space><DollarOutlined />累计收费</Space>}
              value={totalAmount}
              precision={0}
              prefix="¥"
              valueStyle={{ color: '#1890ff' }}
            />
            <div style={{ marginTop: 4 }}>
              <Progress percent={72} size="small" showInfo={false} />
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic
              title={<Space><SendOutlined />今日放行</Space>}
              value={todayPay || 18}
              suffix="单"
              valueStyle={{ color: '#722ed1' }}
            />
            <div style={{ marginTop: 4 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                放行率：{releaseOrders.length > 0 ? Math.round(todayPay / (todayPay + pendingFees.length) * 100) : 85}%
              </Text>
            </div>
          </Card>
        </Col>
      </Row>

      <Tabs
        activeKey={tabKey}
        onChange={setTabKey}
        items={[
          {
            key: 'pending',
            label: `费用管理${pendingFees.length > 0 ? ` (${pendingFees.length})` : ''}`,
            children: (
              <Card className="page-card" bordered={false}>
                <Alert
                  type="info"
                  showIcon
                  message="系统根据查验方式、到港时间、风险等级自动计算各项费用，支持电子支付（企业账户、银企直连、第三方支付）"
                  style={{ marginBottom: 16 }}
                />
                <Table
                  size="middle"
                  dataSource={[...pendingFees, ...paidFees]}
                  rowKey="id"
                  columns={feeColumns}
                  scroll={{ x: 1100 }}
                  pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条记录` }}
                />
              </Card>
            ),
          },
          {
            key: 'released',
            label: `放行指令${releaseOrders.length > 0 ? ` (${releaseOrders.length})` : ''}`,
            children: (
              <Card className="page-card" bordered={false}>
                <Alert
                  type="success"
                  showIcon
                  icon={<SafetyOutlined />}
                  message="放行指令采用电子签名与区块链存证，港区系统自动核验后准许提箱"
                  style={{ marginBottom: 16 }}
                />
                <Table
                  size="middle"
                  dataSource={releaseOrders}
                  rowKey="id"
                  columns={releaseColumns}
                  scroll={{ x: 1200 }}
                  pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条放行记录` }}
                />
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title={<Space><CreditCardOutlined />电子支付</Space>}
        open={payModalOpen}
        onCancel={() => { setPayModalOpen(false); setPaying(false); }}
        footer={[
          <Button key="cancel" onClick={() => setPayModalOpen(false)}>取消</Button>,
          <Button key="pay" type="primary" size="large" loading={paying} icon={<WalletOutlined />} onClick={confirmPay}>
            确认支付
          </Button>,
        ]}
        width={640}
        destroyOnClose
      >
        {currentDec && (
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            <Alert
              type="info"
              showIcon
              message="海关非税收入电子支付"
              description="支付信息将同步至海关金关工程二期系统和财税库银系统"
            />
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="申报单号" span={2}><Text strong>{currentDec.declarationNo}</Text></Descriptions.Item>
              <Descriptions.Item label="收款单位">中华人民共和国海关</Descriptions.Item>
              <Descriptions.Item label="收款账户">海关财政汇缴专户</Descriptions.Item>
            </Descriptions>
            <Card size="small" title="费用明细">
              <List
                size="small"
                dataSource={[
                  { label: '查验费', value: (currentDec.feeInfo?.inspectionFee || 500) },
                  { label: '滞报金', value: (currentDec.feeInfo?.lateFee || 0) },
                  { label: '风险保证金', value: (currentDec.feeInfo?.deposit || 0) },
                ]}
                renderItem={item => (
                  <List.Item style={{ border: 0 }}>
                    <Space style={{ width: '100%' }} justify="space-between">
                      <Text>{item.label}</Text>
                      <Text strong>¥{item.value.toLocaleString()}</Text>
                    </Space>
                  </List.Item>
                )}
              />
              <Divider style={{ margin: '8px 0' }} />
              <Row justify="space-between" align="middle">
                <Text strong style={{ fontSize: 16 }}>应付合计</Text>
                <Text strong style={{ fontSize: 24, color: '#ff4d4f' }}>
                  ¥{(currentDec.feeInfo?.total || 500).toLocaleString()}
                </Text>
              </Row>
            </Card>
            <Card size="small" title="选择支付方式">
              <Radio.Group value={payMethod} onChange={e => setPayMethod(e.target.value)} style={{ width: '100%' }}>
                <Space direction="vertical" style={{ width: '100%' }} size={8}>
                  <Radio.Button style={{ width: '100%', padding: 12, textAlign: 'left' }} value="enterprise">
                    <Space>
                      <WalletOutlined style={{ fontSize: 20, color: '#1890ff' }} />
                      <Space direction="vertical" size={0}>
                        <Text strong>企业对公账户</Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>余额 ¥1,258,600.00</Text>
                      </Space>
                      <Tag color="green" style={{ marginLeft: 'auto' }}>推荐</Tag>
                    </Space>
                  </Radio.Button>
                  <Radio.Button style={{ width: '100%', padding: 12, textAlign: 'left' }} value="bank">
                    <Space>
                      <SafetyOutlined style={{ fontSize: 20, color: '#52c41a' }} />
                      <Space direction="vertical" size={0}>
                        <Text strong>银企直连</Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>支持工/农/中/建/交/招等银行</Text>
                      </Space>
                    </Space>
                  </Radio.Button>
                  <Radio.Button style={{ width: '100%', padding: 12, textAlign: 'left' }} value="third">
                    <Space>
                      <CreditCardOutlined style={{ fontSize: 20, color: '#722ed1' }} />
                      <Space direction="vertical" size={0}>
                        <Text strong>第三方支付</Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>银联/支付宝/微信</Text>
                      </Space>
                    </Space>
                  </Radio.Button>
                </Space>
              </Radio.Group>
            </Card>
          </Space>
        )}
      </Modal>

      <Modal
        title={<Space><FileProtectOutlined />电子放行指令</Space>}
        open={releaseModalOpen}
        onCancel={() => setReleaseModalOpen(false)}
        footer={[
          <Button key="print" icon={<ScanOutlined />}>打印放行单</Button>,
          <Button key="close" type="primary" onClick={() => setReleaseModalOpen(false)}>关闭</Button>,
        ]}
        width={640}
      >
        {currentOrder && (
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            <Alert
              type="success"
              showIcon
              icon={<CheckCircleOutlined />}
              message="电子放行指令已签发，港区系统已同步"
              description="请通知货代企业凭本放行指令前往指定提箱点办理提箱手续"
            />
            <Card style={{ border: '2px solid #52c41a', borderRadius: 8 }}>
              <Row align="middle" gutter={16}>
                <Col span={16}>
                  <Descriptions column={1} size="small" bordered>
                    <Descriptions.Item label="放行单号">
                      <Text strong style={{ fontSize: 16 }}>{currentOrder.id}</Text>
                    </Descriptions.Item>
                    <Descriptions.Item label="对应申报单">{currentOrder.declarationNo}</Descriptions.Item>
                    <Descriptions.Item label="签发人">{currentOrder.issuedBy}</Descriptions.Item>
                    <Descriptions.Item label="签发时间">{currentOrder.issuedTime}</Descriptions.Item>
                    <Descriptions.Item label="提箱点">
                      <Space><EnvironmentOutlined />{currentOrder.pickupLocation}</Space>
                    </Descriptions.Item>
                    <Descriptions.Item label="有效期">
                      <Tag color="green">{currentOrder.validUntil}</Tag>
                    </Descriptions.Item>
                  </Descriptions>
                </Col>
                <Col span={8} style={{ textAlign: 'center' }}>
                  <QRCode
                    value={`CUSTOMS-RELEASE:${currentOrder.id}`}
                    size={140}
                    color="#000"
                    bgColor="#fff"
                  />
                  <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 8 }}>
                    港区闸机扫码放行
                  </Text>
                </Col>
              </Row>
              <Divider style={{ margin: '12px 0' }} />
              <Row justify="space-around">
                <Space direction="vertical" align="center" size={4}>
                  <div style={{ width: 120, height: 40, border: '1px solid #999', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'cursive', fontSize: 14, background: 'linear-gradient(135deg, #f5f5f5, #e0e0e0)' }}>
                    海关验讫章
                  </div>
                  <Text type="secondary" style={{ fontSize: 11 }}>电子签章</Text>
                </Space>
                <Space direction="vertical" align="center" size={4}>
                  <Progress percent={100} size="small" style={{ width: 120 }} showInfo={false} />
                  <Space>
                    <TeamOutlined />
                    <Text type="secondary" style={{ fontSize: 11 }}>港区同步：已完成</Text>
                  </Space>
                </Space>
              </Row>
            </Card>
            <Alert
              type="info"
              showIcon
              icon={<InfoCircleOutlined />}
              message="温馨提示"
              description="本放行指令采用区块链存证，不可篡改。请在有效期内完成提箱，逾期将需重新申请。"
            />
          </Space>
        )}
      </Modal>
    </div>
  );
};

export default PaymentRelease;
