import { useState } from 'react';
import {
  Card, Steps, Button, Form, Radio, Input, Select, Upload, message,
  Row, Col, Tag, Space, Descriptions, Modal, Alert, Timeline, Progress,
  Avatar, Typography, Divider, Badge,
} from 'antd';
import {
  PlayCircleOutlined, ScanOutlined, UnorderedListOutlined,
  FileProtectOutlined, CheckCircleOutlined, StopOutlined,
  FileSearchOutlined, EyeOutlined, CameraOutlined, UploadOutlined,
  ClockCircleOutlined, UserOutlined, ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import { useParams, useNavigate } from 'react-router-dom';
import type { Declaration, InspectionTask } from '../types';
import dayjs from 'dayjs';

const { Text, Title } = Typography;
const { Option } = Select;
const { TextArea } = Input;
const { Step } = Steps;

const methodNames: Record<string, string> = {
  machine: '机检', manual: '人工查验', hazardous: '危化品查验', quick: '快速查验',
};

const InspectionExecution = () => {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const updateTaskStatus = useAppStore(s => s.updateTaskStatus);
  const submitInspectionResult = useAppStore(s => s.submitInspectionResult);
  const createDetentionOrder = useAppStore(s => s.createDetentionOrder);
  const currentUser = useAppStore(s => s.currentUser);
  const tasks = useAppStore(s => s.tasks);
  const declarations = useAppStore(s => s.declarations);

  const [currentStep, setCurrentStep] = useState(1);
  const [status, setStatus] = useState<'idle' | 'inspecting' | 'result' | 'completed'>('idle');
  const [form] = Form.useForm();
  const [resultType, setResultType] = useState<'qualified' | 'unqualified' | 'reinspection'>('qualified');
  const [showDetentionModal, setShowDetentionModal] = useState(false);
  const [detentionForm] = Form.useForm();

  const task: InspectionTask = tasks.find(t => t.id === taskId) || {
    id: taskId || 'MOCK',
    declarationId: 'DEC-MOCK',
    declarationNo: 'BG20250611000042',
    declaration: declarations[0] || {
      id: '1', declarationNo: 'BG20250611000042', declareTime: '', declareCompany: '中远海运物流有限公司',
      companyCredit: 'AA', commodityCode: '8517121010', commodityName: '智能手机',
      commoditySensitivity: 'normal', quantity: 500, unit: '件', value: 125000, currency: 'USD',
      originCountry: '韩国', destination: '上海洋山港', customsBroker: '', containerNo: '',
      arrivalTime: '', peakHour: false, status: 'allocated', riskLevel: 'medium', riskScore: 45, riskFactors: ['B类企业'],
    },
    method: 'machine',
    stationId: 'STN001',
    stationName: '机检台1号',
    officerId: currentUser.id,
    officerName: currentUser.name,
    status: 'pending',
    assignedTime: dayjs().subtract(30, 'minute').format('YYYY-MM-DD HH:mm:ss'),
    confirmedByOfficer: true,
    timeline: [
      { time: dayjs().subtract(30, 'minute').format('YYYY-MM-DD HH:mm:ss'), action: '系统分配任务', operator: '系统' },
      { time: dayjs().subtract(25, 'minute').format('YYYY-MM-DD HH:mm:ss'), action: '关员确认任务', operator: currentUser.name },
    ],
  };

  const dec = task.declaration as Declaration;

  const steps = [
    { title: '任务确认', icon: <CheckCircleOutlined />, description: '关员接单' },
    { title: task.method === 'machine' ? '机检扫描' : task.method === 'manual' ? '开箱查验' : '危化品检测', icon: <ScanOutlined />, description: '执行查验' },
    { title: '结果录入', icon: <FileProtectOutlined />, description: '填写结论' },
    { title: '复核/放行', icon: <CheckCircleOutlined />, description: '后续流程' },
  ];

  const handleStart = () => {
    setStatus('inspecting');
    setCurrentStep(1);
    if (!task.id.startsWith('MOCK')) updateTaskStatus(task.id, task.method === 'machine' ? 'machine_inspecting' : 'unpacking');
    message.success('开始查验');
    setTimeout(() => {
      setCurrentStep(2);
      setStatus('result');
    }, 2000);
  };

  const handleSubmitResult = async () => {
    try {
      const values = await form.validateFields();
      Modal.confirm({
        title: '确认提交查验结果？',
        content: resultType === 'unqualified' ? '查验结果为不合格，将自动触发扣留审批流程' :
                 resultType === 'reinspection' ? '需复验，将进入复核队列' : '查验合格，将进入放行流程',
        okText: '确认提交',
        cancelText: '返回修改',
        onOk: () => {
          if (!task.id.startsWith('MOCK')) {
            submitInspectionResult(task.id, resultType, values.findings);
          }
          message.success('查验结果已提交');
          setCurrentStep(3);
          setStatus('completed');
          if (resultType === 'unqualified') {
            setTimeout(() => setShowDetentionModal(true), 500);
          }
        },
      });
    } catch (e) {}
  };

  const handleSubmitDetention = async () => {
    try {
      const values = await detentionForm.validateFields();
      if (!task.id.startsWith('MOCK')) {
        createDetentionOrder(task.id, values.reason, values.basis);
      }
      message.success('扣留申请已提交，等待科长审批');
      setShowDetentionModal(false);
      setTimeout(() => navigate('/detentions'), 1000);
    } catch (e) {}
  };

  return (
    <div className="page-container">
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card className="page-card" bordered={false} title={<Space><FileSearchOutlined />查验执行工作台</Space>}>
            <Steps current={currentStep} items={steps} style={{ marginBottom: 24 }} />

            <Card
              size="small"
              style={{ marginBottom: 16 }}
              title="任务信息"
              type="inner"
            >
              <Descriptions column={3} size="small" bordered>
                <Descriptions.Item label="申报单号" span={1}>
                  <Text strong>{task.declarationNo}</Text>
                </Descriptions.Item>
                <Descriptions.Item label="查验方式">
                  <Tag color={task.method === 'machine' ? 'blue' : task.method === 'manual' ? 'purple' : 'red'}>
                    {methodNames[task.method]}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="查验台位">{task.stationName}</Descriptions.Item>
                <Descriptions.Item label="申报单位" span={2}>{dec?.declareCompany}
                  <Tag color={dec?.companyCredit === 'AAA' ? 'green' : dec?.companyCredit === 'AA' ? 'cyan' : dec?.companyCredit === 'A' ? 'blue' : dec?.companyCredit === 'B' ? 'orange' : 'red'}>
                    {dec?.companyCredit}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="风险等级">
                  <Tag className={`risk-${dec?.riskLevel}`} style={{ fontSize: 13 }}>
                    {dec?.riskScore}分 - {dec?.riskLevel === 'high' ? '高' : dec?.riskLevel === 'medium' ? '中' : '低'}风险
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="商品信息" span={3}>
                  {dec?.commodityCode} - {dec?.commodityName}
                  <Tag color={dec?.commoditySensitivity === 'high_sensitive' ? 'red' : dec?.commoditySensitivity === 'sensitive' ? 'orange' : 'green'}>
                    {dec?.commoditySensitivity === 'high_sensitive' ? '高敏感' : dec?.commoditySensitivity === 'sensitive' ? '敏感' : '普通'}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="数量/价值">{dec?.quantity}{dec?.unit} / {dec?.currency} {dec?.value?.toLocaleString()}</Descriptions.Item>
                <Descriptions.Item label="原产国">{dec?.originCountry}</Descriptions.Item>
                <Descriptions.Item label="目的地">{dec?.destination}</Descriptions.Item>
              </Descriptions>
            </Card>

            {status === 'idle' && (
              <Card size="small" type="inner" title="开始查验">
                <Alert
                  type="info"
                  showIcon
                  message={`请确认查验台位(${task.stationName})和设备已就绪，关员已到位`}
                  style={{ marginBottom: 16 }}
                />
                <div style={{ textAlign: 'center', padding: '40px 0' }}>
                  <Button
                    type="primary"
                    size="large"
                    icon={<PlayCircleOutlined />}
                    onClick={handleStart}
                    style={{ minWidth: 200, height: 48, fontSize: 16 }}
                  >
                    开始{methodNames[task.method]}
                  </Button>
                </div>
              </Card>
            )}

            {status === 'inspecting' && (
              <Card size="small" type="inner" title={<Space><ScanOutlined />正在执行{methodNames[task.method]}...</Space>}>
                <div style={{ textAlign: 'center', padding: '40px 0' }}>
                  <Space direction="vertical" size={24} align="center">
                    <Progress
                      type="circle"
                      percent={75}
                      status="active"
                      width={120}
                      strokeColor="#1890ff"
                    />
                    <Space direction="vertical" size={4} align="center">
                      <Text strong style={{ fontSize: 16 }}>正在进行{methodNames[task.method]}</Text>
                      <Text type="secondary">请耐心等待，预计还需约1-2分钟</Text>
                    </Space>
                    <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                      {task.method === 'machine' && (
                        <Button icon={<ScanOutlined />}>查看机检图像</Button>
                      )}
                      <Button icon={<EyeOutlined />}>打开操作指引</Button>
                    </div>
                  </Space>
                </div>
              </Card>
            )}

            {status === 'result' && (
              <Card size="small" type="inner" title={<Space><FileProtectOutlined />查验结果录入</Space>}>
                <Alert
                  type="warning"
                  showIcon
                  message="请根据实际查验情况如实填写结果，查验记录将永久存档"
                  style={{ marginBottom: 16 }}
                />
                <Form form={form} layout="vertical">
                  <Form.Item label="查验结论" name="result" rules={[{ required: true }]}>
                    <Radio.Group value={resultType} onChange={e => setResultType(e.target.value)}>
                      <Space direction="vertical">
                        <Radio.Button value="qualified" style={{ padding: '12px 24px', borderRadius: 8 }}>
                          <Space>
                            <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 18 }} />
                            <Space direction="vertical" size={0} align="start">
                              <Text strong>查验合格</Text>
                              <Text type="secondary" style={{ fontSize: 12 }}>货物与申报一致，予以放行</Text>
                            </Space>
                          </Space>
                        </Radio.Button>
                        <Radio.Button value="reinspection" style={{ padding: '12px 24px', borderRadius: 8 }}>
                          <Space>
                            <ClockCircleOutlined style={{ color: '#faad14', fontSize: 18 }} />
                            <Space direction="vertical" size={0} align="start">
                              <Text strong>需复验</Text>
                              <Text type="secondary" style={{ fontSize: 12 }}>存疑项目需复核或二次查验</Text>
                            </Space>
                          </Space>
                        </Radio.Button>
                        <Radio.Button value="unqualified" style={{ padding: '12px 24px', borderRadius: 8 }}>
                          <Space>
                            <StopOutlined style={{ color: '#ff4d4f', fontSize: 18 }} />
                            <Space direction="vertical" size={0} align="start">
                              <Text strong>查验不合格</Text>
                              <Text type="secondary" style={{ fontSize: 12 }}>发现问题，需扣留并进一步处理</Text>
                            </Space>
                          </Space>
                        </Radio.Button>
                      </Space>
                    </Radio.Group>
                  </Form.Item>
                  <Form.Item
                    label="查验情况说明"
                    name="findings"
                    rules={[{ required: true, message: '请填写查验情况说明' }]}
                  >
                    <TextArea
                      rows={5}
                      placeholder={
                        resultType === 'qualified' ? '请描述查验过程，确认货物与申报一致...' :
                        resultType === 'reinspection' ? '请描述存疑点和需复验的项目...' :
                        '请详细描述发现的问题：申报不实、违禁品、疑似走私等...'
                      }
                    />
                  </Form.Item>
                  <Form.Item label="上传查验证据（拍照/截图）">
                    <Upload
                      multiple
                      listType="picture-card"
                      beforeUpload={() => { message.success('模拟上传成功'); return false; }}
                    >
                      <div>
                        <CameraOutlined style={{ fontSize: 24 }} />
                        <div style={{ marginTop: 4 }}>拍照/上传</div>
                      </div>
                    </Upload>
                  </Form.Item>
                  <Divider style={{ margin: '8px 0' }} />
                  <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                    <Button>保存草稿</Button>
                    <Button type="primary" size="large" onClick={handleSubmitResult} icon={<FileProtectOutlined />}>
                      提交查验结果
                    </Button>
                  </Space>
                </Form>
              </Card>
            )}

            {status === 'completed' && (
              <Card size="small" type="inner">
                <Alert
                  type={resultType === 'qualified' ? 'success' : resultType === 'reinspection' ? 'warning' : 'error'}
                  showIcon
                  message={
                    resultType === 'qualified' ? '查验合格！放行流程已启动' :
                    resultType === 'reinspection' ? '已提交复验申请，等待复核安排' :
                    '查验不合格！扣留申请已自动发起'
                  }
                  description={
                    resultType === 'qualified' ? '费用校验完成后将自动生成放行指令' :
                    resultType === 'reinspection' ? '相关任务已进入复核队列，将安排高资质关员复验' :
                    '请填写扣留单详细信息，等待科长审批后执行扣留'
                  }
                />
                <div style={{ textAlign: 'center', padding: '24px 0' }}>
                  <Space>
                    {resultType === 'qualified' && (
                      <Button type="primary" size="large" onClick={() => navigate('/payment-release')}>
                        前往费用与放行
                      </Button>
                    )}
                    {resultType === 'unqualified' && (
                      <Button type="primary" danger size="large" onClick={() => setShowDetentionModal(true)}>
                        填写扣留单
                      </Button>
                    )}
                    <Button size="large" onClick={() => navigate('/tasks')}>
                      返回任务列表
                    </Button>
                  </Space>
                </div>
              </Card>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card
            className="page-card"
            bordered={false}
            title={<Space><UserOutlined />查验人员</Space>}
            style={{ marginBottom: 16 }}
          >
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Avatar size={48} style={{ backgroundColor: '#1890ff' }}>
                  {task.officerName.charAt(0)}
                </Avatar>
                <Space direction="vertical" size={0}>
                  <Text strong style={{ fontSize: 15 }}>{task.officerName}</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>{currentUser.position}</Text>
                  <Space>
                    {currentUser.skills.map(sk => (
                      <Tag key={sk} color="blue" style={{ margin: 0, fontSize: 11 }}>
                        {sk === 'machine' ? '机检' : sk === 'manual' ? '人工' : sk === 'hazardous' ? '危化' : sk === 'review' ? '复核' : '主管'}
                      </Tag>
                    ))}
                  </Space>
                </Space>
              </div>
              <Row gutter={12}>
                <Col span={8}>
                  <div style={{ textAlign: 'center' }}>
                    <Text type="secondary" style={{ fontSize: 11 }}>接单时间</Text>
                    <div style={{ fontSize: 12, marginTop: 2 }}>{task.assignedTime?.slice(11) || '-'}</div>
                  </div>
                </Col>
                <Col span={8}>
                  <div style={{ textAlign: 'center' }}>
                    <Text type="secondary" style={{ fontSize: 11 }}>开始查验</Text>
                    <div style={{ fontSize: 12, marginTop: 2 }}>{task.startedTime?.slice(11) || '-'}</div>
                  </div>
                </Col>
                <Col span={8}>
                  <div style={{ textAlign: 'center' }}>
                    <Text type="secondary" style={{ fontSize: 11 }}>完成时间</Text>
                    <div style={{ fontSize: 12, marginTop: 2 }}>{task.completedTime?.slice(11) || '-'}</div>
                  </div>
                </Col>
              </Row>
            </Space>
          </Card>

          <Card
            className="page-card"
            bordered={false}
            title={<Space><ClockCircleOutlined />操作时间线</Space>}
          >
            <Timeline
              items={[
                ...task.timeline.map((item, idx) => ({
                  color: idx === task.timeline.length - 1 ? 'blue' : 'gray',
                  dot: idx === task.timeline.length - 1 ? <Badge status="processing" /> : undefined,
                  children: (
                    <div>
                      <Text strong style={{ fontSize: 13 }}>{item.action}</Text>
                      <div style={{ fontSize: 11, color: '#999', marginTop: 2 }}>
                        {item.time} · {item.operator}
                      </div>
                      {item.note && <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>{item.note}</div>}
                    </div>
                  ),
                })),
                ...(status === 'result' ? [{
                  color: 'green',
                  children: (
                    <div>
                      <Text strong style={{ fontSize: 13 }}>等待查验结果提交</Text>
                      <div style={{ fontSize: 11, color: '#999', marginTop: 2 }}>当前步骤</div>
                    </div>
                  ),
                }] : []),
              ]}
            />
          </Card>

          {task.method === 'machine' && (
            <Card
              className="page-card"
              bordered={false}
              title={<Space><ScanOutlined />机检快捷入口</Space>}
              style={{ marginTop: 16 }}
              extra={<a onClick={() => navigate(`/machine-inspection/${task.id}`)}>进入</a>}
            >
              <Alert type="info" message="检测到异常轮廓，疑似夹带物品，建议立即查看详细图像" showIcon />
              <Button
                type="primary"
                block
                icon={<ScanOutlined />}
                style={{ marginTop: 12 }}
                onClick={() => navigate(`/machine-inspection/${task.id}`)}
              >
                查看机检图像与AI分析
              </Button>
            </Card>
          )}
        </Col>
      </Row>

      <Modal
        title={<Space><ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />扣留申请</Space>}
        open={showDetentionModal}
        onCancel={() => setShowDetentionModal(false)}
        width={640}
        footer={[
          <Button key="cancel" onClick={() => setShowDetentionModal(false)}>取消</Button>,
          <Button key="submit" type="primary" danger onClick={handleSubmitDetention}>提交扣留申请</Button>,
        ]}
      >
        <Alert
          type="error"
          showIcon
          message="扣留申请需要科长审批，审批通过后将自动通知货代和查验组"
          style={{ marginBottom: 16 }}
        />
        <Form form={detentionForm} layout="vertical">
          <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
            <Descriptions.Item label="申报单号">{task.declarationNo}</Descriptions.Item>
            <Descriptions.Item label="申报单位">{dec?.declareCompany}</Descriptions.Item>
            <Descriptions.Item label="商品">{dec?.commodityName}</Descriptions.Item>
            <Descriptions.Item label="查验关员">{task.officerName}</Descriptions.Item>
          </Descriptions>
          <Form.Item label="扣留原因" name="reason" rules={[{ required: true, message: '请填写扣留原因' }]}>
            <Select
              mode="tags"
              placeholder="选择或输入扣留原因（可多选）"
              style={{ width: '100%' }}
              options={[
                { value: '申报不实，货证不符' },
                { value: '发现疑似违禁品' },
                { value: '疑似走私夹带' },
                { value: '危化品申报违规' },
                { value: '侵犯知识产权' },
                { value: '其他违规情况' },
              ]}
            />
          </Form.Item>
          <Form.Item label="法律依据" name="basis" rules={[{ required: true, message: '请填写法律依据' }]} initialValue="根据《中华人民共和国海关法》第八十五条">
            <TextArea rows={3} />
          </Form.Item>
          <Form.Item label="详细说明">
            <TextArea rows={3} placeholder="请补充具体情况描述..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default InspectionExecution;
