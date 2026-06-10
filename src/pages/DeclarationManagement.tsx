import { useState } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Input, Select, InputNumber,
  DatePicker, message, Tooltip, Popconfirm, Row, Col, Descriptions, Progress,
} from 'antd';
import {
  PlusOutlined, SearchOutlined, ReloadOutlined, FilterOutlined,
  EditOutlined, DeleteOutlined, EyeOutlined, CheckCircleOutlined,
  AlertOutlined, InfoCircleOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import type { Declaration, CreditLevel } from '../types';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;
const { Option } = Select;
const { TextArea } = Input;

const statusColors: Record<string, string> = {
  pending: 'default', risk_assessed: 'blue', allocated: 'cyan',
  inspecting: 'processing', machine_inspecting: 'geekblue', unpacking: 'purple',
  reviewing: 'orange', passed: 'green', detained: 'red',
};

const statusNames: Record<string, string> = {
  pending: '待评估', risk_assessed: '已评估', allocated: '已分配',
  inspecting: '查验中', machine_inspecting: '机检中', unpacking: '开箱中',
  reviewing: '待复核', passed: '已放行', detained: '已扣留',
};

const creditTags: Record<string, string> = { AAA: 'green', AA: 'cyan', A: 'blue', B: 'orange', C: 'red' };
const sensitivityNames: Record<string, string> = { normal: '普通', sensitive: '敏感', high_sensitive: '高敏感' };
const sensitivityTags: Record<string, string> = { normal: 'green', sensitive: 'orange', high_sensitive: 'red' };

const DeclarationManagement = () => {
  const declarations = useAppStore(s => s.declarations);
  const addDeclaration = useAppStore(s => s.addDeclaration);
  const calculateRisk = useAppStore(s => s.calculateRisk);

  const [modalOpen, setModalOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [currentDec, setCurrentDec] = useState<Declaration | null>(null);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [form] = Form.useForm();

  const filteredData = declarations.filter(d => {
    if (searchText && !d.declarationNo.includes(searchText) && !d.declareCompany.includes(searchText)
        && !d.commodityName.includes(searchText) && !d.commodityCode.includes(searchText)) {
      return false;
    }
    if (statusFilter.length > 0 && !statusFilter.includes(d.status)) return false;
    return true;
  });

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const arrivalTime = values.arrivalTime ? values.arrivalTime.toDate() : new Date();
      const hour = arrivalTime.getHours();
      const peakHour = (hour >= 8 && hour <= 11) || (hour >= 14 && hour <= 18);
      addDeclaration({
        ...values,
        declareTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        arrivalTime: dayjs(arrivalTime).format('YYYY-MM-DD HH:mm:ss'),
        peakHour,
        quantity: Number(values.quantity),
        value: Number(values.value),
      });
      message.success('申报单录入成功');
      setModalOpen(false);
      form.resetFields();
    } catch (e) {
      message.error('请填写完整信息');
    }
  };

  const handleRiskCalc = (record: Declaration) => {
    const result = calculateRisk(record.id);
    message.success(`风险计算完成：${result.score}分 - ${result.level === 'high' ? '高风险' : result.level === 'medium' ? '中风险' : '低风险'}`);
  };

  const columns = [
    { title: '申报单号', dataIndex: 'declarationNo', width: 160, fixed: 'left' as const,
      render: (v, r) => (
        <Space>
          <a onClick={() => { setCurrentDec(r); setDetailOpen(true); }}>{v}</a>
          {r.peakHour && <Tooltip title="高峰时段"><Tag color="orange" style={{ margin: 0 }} icon={<AlertOutlined />}>高峰</Tag></Tooltip>}
        </Space>
      )
    },
    { title: '申报时间', dataIndex: 'declareTime', width: 170, render: v => <span style={{ fontSize: 12 }}>{v}</span> },
    { title: '申报单位', dataIndex: 'declareCompany', ellipsis: true, width: 180 },
    { title: '信用等级', dataIndex: 'companyCredit', width: 90,
      render: (v: CreditLevel) => <Tag color={creditTags[v]}>{v}</Tag> },
    { title: '商品编码', dataIndex: 'commodityCode', width: 130 },
    { title: '商品名称', dataIndex: 'commodityName', ellipsis: true, width: 180 },
    { title: '敏感度', dataIndex: 'commoditySensitivity', width: 90,
      render: v => <Tag color={sensitivityTags[v]}>{sensitivityNames[v]}</Tag> },
    { title: '数量', dataIndex: 'quantity', width: 80, render: (v, r) => `${v}${r.unit}` },
    { title: '申报价值', dataIndex: 'value', width: 110, render: v => `$${v.toLocaleString()}` },
    { title: '原产国', dataIndex: 'originCountry', width: 90 },
    { title: '目的地', dataIndex: 'destination', width: 110 },
    { title: '到港时间', dataIndex: 'arrivalTime', width: 170, render: v => <span style={{ fontSize: 12 }}>{v}</span> },
    {
      title: '风险评分', dataIndex: 'riskScore', width: 130,
      render: (v, r: Declaration) => v !== undefined ? (
        <Space direction="vertical" size={0}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className={`risk-${r.riskLevel}`}>{v}分</span>
            <Tag className={`risk-${r.riskLevel}`} style={{ margin: 0 }}>
              {r.riskLevel === 'high' ? '高' : r.riskLevel === 'medium' ? '中' : '低'}
            </Tag>
          </div>
          <Progress percent={Math.min(v, 100)} size="small"
            strokeColor={r.riskLevel === 'high' ? '#ff4d4f' : r.riskLevel === 'medium' ? '#faad14' : '#52c41a'}
            showInfo={false} style={{ margin: 0 }} />
        </Space>
      ) : (
        <Button size="small" type="dashed" icon={<CheckCircleOutlined />} onClick={() => handleRiskCalc(r)}>
          计算风险
        </Button>
      )
    },
    { title: '状态', dataIndex: 'status', width: 100, fixed: 'right' as const,
      render: v => <Tag color={statusColors[v]}>{statusNames[v]}</Tag> },
    { title: '操作', key: 'action', width: 140, fixed: 'right' as const,
      render: (_: any, record: Declaration) => (
        <Space size={4}>
          <Tooltip title="查看详情">
            <Button type="text" size="small" icon={<EyeOutlined />} onClick={() => { setCurrentDec(record); setDetailOpen(true); }} />
          </Tooltip>
          <Tooltip title="编辑">
            <Button type="text" size="small" icon={<EditOutlined />} />
          </Tooltip>
          <Popconfirm title="确认删除？" okType="danger">
            <Button type="text" size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      )
    },
  ];

  return (
    <div className="page-container">
      <Card className="page-card" bordered={false}>
        <Row gutter={[16, 12]} style={{ marginBottom: 16 }} align="middle" justify="space-between">
          <Col>
            <Space wrap>
              <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder="搜索单号/单位/商品"
                style={{ width: 260 }}
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
              />
              <Select
                mode="multiple"
                allowClear
                placeholder="状态筛选"
                style={{ minWidth: 200 }}
                value={statusFilter}
                onChange={setStatusFilter}
                maxTagCount={3}
                tagRender={props => <Tag color={statusColors[props.value as string]}>{statusNames[props.value as string]}</Tag>}
              >
                {Object.entries(statusNames).map(([k, v]) => (
                  <Option key={k} value={k}>{v}</Option>
                ))}
              </Select>
              <RangePicker showTime={{ format: 'HH:mm' }} format="YYYY-MM-DD" />
              <Button icon={<FilterOutlined />}>更多筛选</Button>
              <Button icon={<ReloadOutlined />}>刷新</Button>
            </Space>
          </Col>
          <Col>
            <Button type="primary" icon={<PlusOutlined />} size="large" onClick={() => setModalOpen(true)}>
              录入申报单
            </Button>
          </Col>
        </Row>

        <Table
          size="middle"
          dataSource={filteredData}
          rowKey="id"
          columns={columns}
          scroll={{ x: 1800 }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
        />
      </Card>

      <Modal
        title={<Space><PlusOutlined />新增申报单</Space>}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); form.resetFields(); }}
        footer={[
          <Button key="cancel" onClick={() => setModalOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" onClick={handleSubmit}>提交录入</Button>,
        ]}
        width={800}
        destroyOnClose
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="declareCompany" label="申报单位" rules={[{ required: true, message: '请选择申报单位' }]}>
                <Select placeholder="请选择申报单位">
                  {['中远海运物流有限公司','中外运报关有限公司','上港集团物流有限公司','嘉里大通物流有限公司','东方国际物流有限公司','宁波港国际物流有限公司'].map(c => (
                    <Option key={c} value={c}>{c}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="companyCredit" label="企业信用等级" initialValue="A" rules={[{ required: true }]}>
                <Select>
                  <Option value="AAA"><Tag color="green">AAA - 极高信用</Tag></Option>
                  <Option value="AA"><Tag color="cyan">AA - 高信用</Tag></Option>
                  <Option value="A"><Tag color="blue">A - 良好信用</Tag></Option>
                  <Option value="B"><Tag color="orange">B - 一般信用</Tag></Option>
                  <Option value="C"><Tag color="red">C - 失信企业</Tag></Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="commodityCode" label="商品编码(HS)" rules={[{ required: true, message: '请输入商品编码' }]}>
                <Input placeholder="如8471300000" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="commodityName" label="商品名称" rules={[{ required: true, message: '请输入商品名称' }]}>
                <Input placeholder="商品中文名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="commoditySensitivity" label="商品敏感度" initialValue="normal" rules={[{ required: true }]}>
                <Select>
                  <Option value="normal"><Tag color="green">普通商品</Tag></Option>
                  <Option value="sensitive"><Tag color="orange">敏感商品</Tag></Option>
                  <Option value="high_sensitive"><Tag color="red">高敏感/危化品</Tag></Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="quantity" label="数量" rules={[{ required: true }]}>
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="unit" label="计量单位" initialValue="件" rules={[{ required: true }]}>
                <Select>
                  {['件','箱','千克','吨','立方米','台','套','个'].map(u => <Option key={u}>{u}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="value" label="申报价值(USD)" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} prefix="$" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="currency" label="币种" initialValue="USD">
                <Select>
                  <Option value="USD">USD 美元</Option>
                  <Option value="CNY">CNY 人民币</Option>
                  <Option value="EUR">EUR 欧元</Option>
                  <Option value="JPY">JPY 日元</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="originCountry" label="原产国" rules={[{ required: true }]}>
                <Select showSearch placeholder="选择原产国">
                  {['日本','韩国','美国','德国','英国','法国','意大利','越南','泰国','印度尼西亚','马来西亚','新加坡','巴西','澳大利亚'].map(c => (
                    <Option key={c} value={c}>{c}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="destination" label="目的地港口" rules={[{ required: true }]}>
                <Select>
                  {['上海洋山港','上海外高桥港','宁波舟山港','深圳盐田港','广州南沙港','青岛港','天津港','厦门港'].map(p => (
                    <Option key={p} value={p}>{p}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="customsBroker" label="报关员/货代">
                <Input placeholder="请输入" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="containerNo" label="集装箱号">
                <Input placeholder="如MSKU1234567" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="arrivalTime" label="预计到港时间" rules={[{ required: true }]}>
                <DatePicker showTime={{ format: 'HH:mm' }} style={{ width: '100%' }} format="YYYY-MM-DD HH:mm" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="note" label="备注">
                <TextArea rows={2} placeholder="特殊说明或备注信息" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title={<Space><InfoCircleOutlined />申报单详情</Space>}
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={[<Button key="ok" type="primary" onClick={() => setDetailOpen(false)}>关闭</Button>]}
        width={900}
      >
        {currentDec && (
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="申报单号" span={2}>{currentDec.declarationNo}</Descriptions.Item>
              <Descriptions.Item label="申报时间">{currentDec.declareTime}</Descriptions.Item>
              <Descriptions.Item label="到港时间">{currentDec.arrivalTime} {currentDec.peakHour && <Tag color="orange">高峰</Tag>}</Descriptions.Item>
              <Descriptions.Item label="申报单位" span={2}>{currentDec.declareCompany} <Tag color={creditTags[currentDec.companyCredit]}>{currentDec.companyCredit}</Tag></Descriptions.Item>
              <Descriptions.Item label="商品编码">{currentDec.commodityCode}</Descriptions.Item>
              <Descriptions.Item label="商品名称">{currentDec.commodityName} <Tag color={sensitivityTags[currentDec.commoditySensitivity]}>{sensitivityNames[currentDec.commoditySensitivity]}</Tag></Descriptions.Item>
              <Descriptions.Item label="数量/单位">{currentDec.quantity} {currentDec.unit}</Descriptions.Item>
              <Descriptions.Item label="申报价值">{currentDec.currency} {currentDec.value.toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="原产国">{currentDec.originCountry}</Descriptions.Item>
              <Descriptions.Item label="目的地">{currentDec.destination}</Descriptions.Item>
              <Descriptions.Item label="报关行/货代" span={2}>{currentDec.customsBroker}</Descriptions.Item>
              <Descriptions.Item label="集装箱号" span={2}>{currentDec.containerNo || '-'}</Descriptions.Item>
            </Descriptions>
            {currentDec.riskScore !== undefined && (
              <Card size="small" title="风险评估结果">
                <Row gutter={24} align="middle">
                  <Col>
                    <div style={{ fontSize: 32, fontWeight: 600 }} className={`risk-${currentDec.riskLevel}`}>
                      {currentDec.riskScore}分
                    </div>
                    <Tag color={currentDec.riskLevel === 'high' ? 'red' : currentDec.riskLevel === 'medium' ? 'orange' : 'green'}>
                      {currentDec.riskLevel === 'high' ? '高风险' : currentDec.riskLevel === 'medium' ? '中风险' : '低风险'}
                    </Tag>
                  </Col>
                  <Col flex="auto">
                    <Progress percent={Math.min(currentDec.riskScore, 100)} strokeColor={currentDec.riskLevel === 'high' ? '#ff4d4f' : currentDec.riskLevel === 'medium' ? '#faad14' : '#52c41a'} />
                    <div style={{ marginTop: 8 }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>触发因素：</Text>
                      <Space wrap style={{ marginTop: 4 }}>
                        {(currentDec.riskFactors || []).map(f => <Tag key={f} color="blue">{f}</Tag>)}
                      </Space>
                    </div>
                  </Col>
                </Row>
              </Card>
            )}
            <Descriptions bordered column={2} size="small" title="状态流转">
              <Descriptions.Item label="当前状态" span={2}>
                <Tag color={statusColors[currentDec.status]} style={{ fontSize: 14 }}>{statusNames[currentDec.status]}</Tag>
              </Descriptions.Item>
              {currentDec.inspectionMethod && (
                <Descriptions.Item label="分配查验方式">
                  {currentDec.inspectionMethod === 'machine' ? '机检' :
                   currentDec.inspectionMethod === 'manual' ? '人工查验' :
                   currentDec.inspectionMethod === 'hazardous' ? '危化品查验' : '快速查验'}
                </Descriptions.Item>
              )}
              {currentDec.assignedOfficerId && <Descriptions.Item label="负责关员">{currentDec.assignedOfficerId}</Descriptions.Item>}
              {currentDec.assignedTime && <Descriptions.Item label="分配时间">{currentDec.assignedTime}</Descriptions.Item>}
            </Descriptions>
            {currentDec.note && (
              <Card size="small" title="备注"><Text>{currentDec.note}</Text></Card>
            )}
          </Space>
        )}
      </Modal>
    </div>
  );
};

export default DeclarationManagement;
