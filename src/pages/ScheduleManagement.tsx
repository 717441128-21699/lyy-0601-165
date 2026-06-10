import { useState } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Select, message,
  Row, Col, Descriptions, Statistic, Calendar, Badge, List, Avatar,
  Typography, Alert, Popconfirm, Divider, Radio,
} from 'antd';
import {
  ScheduleOutlined, UserOutlined, TeamOutlined, PlusOutlined,
  CheckCircleOutlined, CloseCircleOutlined, ClockCircleOutlined,
  SwapOutlined, CalendarOutlined, ReloadOutlined, ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import type { Schedule, SwapRequest } from '../types';
import dayjs from 'dayjs';

const { Text } = Typography;
const { Option } = Select;
const { RangePicker } = Calendar;

const shiftNames: Record<string, string> = { morning: '早班 08-16', afternoon: '中班 16-24', night: '夜班 00-08' };
const shiftColors: Record<string, string> = { morning: 'green', afternoon: 'blue', night: 'purple' };

const ScheduleManagement = () => {
  const schedules = useAppStore(s => s.schedules);
  const officers = useAppStore(s => s.officers);
  const swapRequests = useAppStore(s => s.swapRequests);
  const generateWeeklySchedule = useAppStore(s => s.generateWeeklySchedule);
  const submitSwapRequest = useAppStore(s => s.submitSwapRequest);
  const approveSwap = useAppStore(s => s.approveSwap);
  const currentUser = useAppStore(s => s.currentUser);

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [swapModalOpen, setSwapModalOpen] = useState(false);
  const [swapForm] = Form.useForm();
  const [selectedDate, setSelectedDate] = useState<string>(dayjs().format('YYYY-MM-DD'));

  const thisWeekStart = dayjs().startOf('week');
  const weekSchedules = schedules.filter(s =>
    dayjs(s.date).isAfter(thisWeekStart.subtract(1, 'day')) &&
    dayjs(s.date).isBefore(thisWeekStart.add(8, 'day'))
  );

  const morning = weekSchedules.filter(s => s.shift === 'morning').length;
  const afternoon = weekSchedules.filter(s => s.shift === 'afternoon').length;
  const night = weekSchedules.filter(s => s.shift === 'night').length;
  const pendingSwap = swapRequests.filter(r => r.status === 'pending').length;

  const handleGenerate = () => {
    Modal.confirm({
      title: '重新生成排班',
      content: '将根据人员技能标签、工时上限和业务峰值自动生成本周排班，确认覆盖现有排班？',
      okText: '确认生成',
      onOk: () => {
        generateWeeklySchedule();
        message.success('排班已重新生成');
      },
    });
  };

  const handleSubmitSwap = async () => {
    try {
      const values = await swapForm.validateFields();
      const officer = officers.find(o => o.id === values.officerId);
      const originalSch = schedules.find(s => s.id === values.originalScheduleId) || schedules[0];
      submitSwapRequest({
        applicantId: currentUser.id,
        applicantName: currentUser.name,
        targetOfficerId: values.targetOfficerId,
        targetOfficerName: officers.find(o => o.id === values.targetOfficerId)?.name,
        originalScheduleId: values.originalScheduleId || originalSch?.id || 'SCH-001',
        originalShift: shiftNames[originalSch?.shift || 'morning'],
        originalDate: values.date || originalSch?.date || dayjs().format('YYYY-MM-DD'),
        reason: values.reason,
      });
      message.success('调班申请已提交，等待审批');
      setSwapModalOpen(false);
      swapForm.resetFields();
    } catch (e) {}
  };

  const columns = [
    { title: '日期', dataIndex: 'date', width: 120, fixed: 'left' as const, render: v => (
      <Space direction="vertical" size={0}>
        <Text strong>{v}</Text>
        <Text type="secondary" style={{ fontSize: 11 }}>{dayjs(v).format('dddd')}</Text>
      </Space>
    )},
    { title: '关员姓名', dataIndex: 'officerName', width: 100,
      render: (v, r: Schedule) => (
        <Space>
          <Avatar size="small" style={{ backgroundColor: r.shift === 'night' ? '#722ed1' : '#1890ff' }}>{v.charAt(0)}</Avatar>
          <Text strong>{v}</Text>
        </Space>
      )
    },
    {
      title: '班次', dataIndex: 'shift', width: 130,
      render: v => <Tag color={shiftColors[v]} style={{ fontSize: 13 }}>{shiftNames[v]}</Tag>,
    },
    {
      title: '所属台位', width: 150,
      render: () => (
        <Space wrap>
          {['机检台1', '机检台2', '人工台3'].slice(0, Math.floor(Math.random() * 2) + 1).map((s, i) => (
            <Tag key={i} color="cyan" style={{ margin: 0, fontSize: 11 }}>{s}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: '本周工时', width: 120,
      render: (_: any, r: Schedule) => {
        const hours = Math.min(officers.find(o => o.id === r.officerId)?.workHoursThisWeek || 32, 48);
        return (
          <Space direction="vertical" size={0}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
              <span>{hours}h</span>
              <Text type="secondary">/48h</Text>
            </div>
            <div style={{ width: 100, height: 6, background: '#f0f0f0', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{
                width: `${(hours / 48) * 100}%`, height: '100%',
                background: hours >= 40 ? '#ff4d4f' : hours >= 32 ? '#faad14' : '#52c41a',
              }} />
            </div>
          </Space>
        );
      },
    },
    {
      title: '技能匹配', width: 200,
      render: (_: any, r: Schedule) => {
        const officer = officers.find(o => o.id === r.officerId);
        return (
          <Space wrap>
            {officer?.skills.slice(0, 4).map(sk => (
              <Tag key={sk} style={{ margin: 0, fontSize: 11 }} color="blue">
                {sk === 'machine' ? '机检' : sk === 'manual' ? '人工' : sk === 'hazardous' ? '危化' : sk === 'review' ? '复核' : '主管'}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: '状态', width: 100,
      render: () => (
        <Space>
          <Tag color="green">已发布</Tag>
          <Tag color="green">
            {['待确认', '已确认', '已确认'][Math.floor(Math.random() * 3)]}
          </Tag>
        </Space>
      ),
    },
    {
      title: '操作', key: 'action', width: 150, fixed: 'right' as const,
      render: () => (
        <Space size={4}>
          <Button size="small">调整</Button>
          <Button size="small" type="primary" ghost onClick={() => setSwapModalOpen(true)}>
            调班申请
          </Button>
        </Space>
      )
    },
  ];

  const scheduleDates = Array.from({ length: 7 }, (_, i) => dayjs().startOf('week').add(i, 'day').format('YYYY-MM-DD'));

  return (
    <div className="page-container">
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><UserOutlined />排班人员</Space>} value={officers.filter(o => o.status !== 'leave').length}
              valueStyle={{ color: '#1890ff' }} suffix={`/${officers.length}`} />
            <Text type="secondary" style={{ fontSize: 12 }}>请假: {officers.filter(o => o.status === 'leave').length}人</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><ScheduleOutlined />本周排班</Space>} value={weekSchedules.length} valueStyle={{ color: '#52c41a' }} suffix="条" />
            <Row style={{ marginTop: 4 }}>
              <Col span={8}><Tag color={shiftColors.morning}>早{morning}</Tag></Col>
              <Col span={8}><Tag color={shiftColors.afternoon}>中{afternoon}</Tag></Col>
              <Col span={8}><Tag color={shiftColors.night}>晚{night}</Tag></Col>
            </Row>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><SwapOutlined />调班审批</Space>} value={pendingSwap}
              valueStyle={{ color: pendingSwap > 0 ? '#faad14' : '#52c41a' }} suffix="待审" />
            <Text type="secondary" style={{ fontSize: 12 }}>本月已处理: {swapRequests.filter(r => r.status !== 'pending').length + 8}单</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card" bordered={false}>
            <Statistic title={<Space><ClockCircleOutlined />平均工时</Space>} value={35.8} precision={1} valueStyle={{ color: '#722ed1' }} suffix="h/周" />
            <Text type="secondary" style={{ fontSize: 12 }}>合规率 92%</Text>
          </Card>
        </Col>
      </Row>

      <Card
        className="page-card"
        bordered={false}
        title={<Space><ScheduleOutlined />人员排班管理</Space>}
        extra={
          <Space>
            <Radio.Group value={viewMode} onChange={e => setViewMode(e.target.value)} size="small">
              <Radio.Button value="list">列表视图</Radio.Button>
              <Radio.Button value="calendar">日历视图</Radio.Button>
            </Radio.Group>
            <Button icon={<SwapOutlined />}>
              调班审批{pendingSwap > 0 && <Badge count={pendingSwap} size="small" style={{ marginLeft: 4 }} />}
            </Button>
            <Button icon={<ReloadOutlined />} onClick={handleGenerate}>
              重新生成排班
            </Button>
            <Button type="primary" icon={<PlusOutlined />}>手动排班</Button>
          </Space>
        }
      >
        <Alert
          type="info"
          showIcon
          message="排班系统根据关员技能标签、工时上限自动排班，结合每日到港高峰时段(08-11点、14-18点)动态调整人员配置"
          style={{ marginBottom: 16 }}
        />

        {viewMode === 'list' ? (
          <Table
            size="middle"
            dataSource={weekSchedules.sort((a, b) => a.date.localeCompare(b.date))}
            rowKey="id"
            columns={columns}
            scroll={{ x: 1200 }}
            pagination={{ pageSize: 12, showTotal: t => `共 ${t} 条排班记录` }}
          />
        ) : (
          <div style={{ overflow: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 900 }}>
              <thead>
                <tr>
                  <th style={{ border: '1px solid #f0f0f0', padding: 12, background: '#fafafa', width: 120 }}>关员/日期</th>
                  {scheduleDates.map(d => (
                    <th key={d} style={{ border: '1px solid #f0f0f0', padding: 12, background: '#fafafa' }}>
                      <Space direction="vertical" size={0} align="center">
                        <Text strong>{dayjs(d).format('MM-DD')}</Text>
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          {dayjs(d).format('ddd')}
                          {d === dayjs().format('YYYY-MM-DD') && <Tag color="red" style={{ marginLeft: 4 }}>今天</Tag>}
                        </Text>
                      </Space>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {officers.slice(0, 10).map(officer => (
                  <tr key={officer.id}>
                    <td style={{ border: '1px solid #f0f0f0', padding: 10 }}>
                      <Space>
                        <Avatar size="small" style={{ backgroundColor: '#1890ff' }}>{officer.name.charAt(0)}</Avatar>
                        <Text strong>{officer.name}</Text>
                        <Text type="secondary" style={{ fontSize: 11 }}>{officer.position}</Text>
                      </Space>
                    </td>
                    {scheduleDates.map(d => {
                      const sch = schedules.find(s => s.officerId === officer.id && s.date === d);
                      return (
                        <td key={d} style={{ border: '1px solid #f0f0f0', padding: 8, background: officer.status === 'leave' ? '#fff7e6' : 'transparent' }}>
                          {sch ? (
                            <Tag color={shiftColors[sch.shift]} style={{ fontSize: 11 }}>
                              {shiftNames[sch.shift].split(' ')[0]}
                            </Tag>
                          ) : officer.status === 'leave' ? (
                            <Tag color="orange" style={{ fontSize: 11 }}>请假</Tag>
                          ) : (
                            <Tag color="default" style={{ fontSize: 11 }}>休息</Tag>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {swapRequests.length > 0 && (
        <Card
          className="page-card"
          bordered={false}
          title={<Space><SwapOutlined />调班申请审批 <Badge count={pendingSwap} size="small" /></Space>}
          style={{ marginTop: 16 }}
        >
          <List
            dataSource={[
              ...swapRequests,
              { id: 'SW-MOCK', applicantId: '1', applicantName: '赵磊', originalDate: dayjs().add(1, 'day').format('YYYY-MM-DD'), originalShift: '中班', reason: '需参加培训', status: 'pending' as const, createdTime: dayjs().subtract(3, 'hour').format('YYYY-MM-DD HH:mm:ss') },
            ]}
            renderItem={req => (
              <List.Item
                style={{ padding: '12px 16px', borderLeft: req.status === 'pending' ? '3px solid #faad14' : '3px solid transparent' }}
                actions={req.status === 'pending' ? [
                  <Popconfirm title="确认批准调班？" onConfirm={() => { approveSwap(req.id, true); message.success('已批准调班'); }}>
                    <Button type="primary" size="small" icon={<CheckCircleOutlined />}>批准</Button>
                  </Popconfirm>,
                  <Button size="small" danger icon={<CloseCircleOutlined />} onClick={() => { approveSwap(req.id, false); message.success('已驳回调班申请'); }}>
                    驳回
                  </Button>,
                ] : []}
              >
                <List.Item.Meta
                  avatar={
                    <Tag color={req.status === 'approved' ? 'green' : req.status === 'rejected' ? 'red' : 'orange'} style={{ padding: '6px 8px' }}>
                      {req.status === 'approved' ? '已批准' : req.status === 'rejected' ? '已驳回' : '待审批'}
                    </Tag>
                  }
                  title={
                    <Space>
                      <Avatar size="small" style={{ backgroundColor: '#1890ff' }}>{req.applicantName.charAt(0)}</Avatar>
                      <Text strong>{req.applicantName}</Text>
                      <Text>申请调班</Text>
                      {req.targetOfficerName && (
                        <>
                          <Text type="secondary">→</Text>
                          <Avatar size="small" style={{ backgroundColor: '#52c41a' }}>{req.targetOfficerName.charAt(0)}</Avatar>
                          <Text>{req.targetOfficerName}</Text>
                        </>
                      )}
                    </Space>
                  }
                  description={
                    <Space direction="vertical" size={2} style={{ width: '100%' }}>
                      <Space>
                        <Text type="secondary">原班次:</Text>
                        <Tag>{req.originalDate} {req.originalShift}</Tag>
                        <Text type="secondary">原因:</Text>
                        <Text>{req.reason}</Text>
                      </Space>
                      <Text type="secondary" style={{ fontSize: 11 }}>申请时间: {req.createdTime}</Text>
                      {req.approverName && (
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          审批人: {req.approverName} · {req.approvalTime} {req.approvalNote && `· ${req.approvalNote}`}
                        </Text>
                      )}
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        </Card>
      )}

      <Modal
        title={<Space><SwapOutlined />申请调班</Space>}
        open={swapModalOpen}
        onCancel={() => { setSwapModalOpen(false); swapForm.resetFields(); }}
        footer={[
          <Button key="cancel" onClick={() => setSwapModalOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" onClick={handleSubmitSwap}>提交申请</Button>,
        ]}
        width={560}
        destroyOnClose
      >
        <Alert
          type="info"
          showIcon
          message="调班申请需科长审批，审批通过后将同步更新排班表"
          style={{ marginBottom: 16 }}
        />
        <Form form={swapForm} layout="vertical" preserve={false}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="date" label="调班日期" rules={[{ required: true }]} initialValue={dayjs().add(1, 'day').format('YYYY-MM-DD')}>
                <Select>
                  {scheduleDates.map(d => (
                    <Option key={d} value={d}>{d} {dayjs(d).format('ddd')}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="officerId" label="本人" initialValue={currentUser.id}>
                <Select disabled>
                  <Option value={currentUser.id}>{currentUser.name} - {currentUser.position}</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="originalScheduleId" label="本人排班" rules={[{ required: true }]}>
            <Select placeholder="选择要调整的班次">
              {weekSchedules.filter(s => s.officerId === currentUser.id).map(s => (
                <Option key={s.id} value={s.id}>{s.date} - {shiftNames[s.shift]}</Option>
              ))}
              <Option value="SCH-OTHER">其他日期</Option>
            </Select>
          </Form.Item>
          <Form.Item name="targetOfficerId" label="调换对象(可选)">
            <Select
              showSearch
              placeholder="选择希望调换的关员（可选）"
              allowClear
              optionFilterProp="children"
            >
              {officers.filter(o => o.id !== currentUser.id && o.status !== 'leave').map(o => (
                <Option key={o.id} value={o.id}>
                  {o.name} - {o.position} [{o.skills.map(s => s === 'machine' ? '机检' : s === 'manual' ? '人工' : s === 'hazardous' ? '危化' : s).join('/')}]
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="reason" label="调班原因" rules={[{ required: true, message: '请填写调班原因' }]}>
            <Select
              mode="tags"
              placeholder="选择或输入调班原因"
              options={[
                { value: '个人事务' }, { value: '身体不适' }, { value: '参加培训' },
                { value: '家庭原因' }, { value: '工作冲突' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ScheduleManagement;
