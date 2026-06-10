import { Layout, Menu, Avatar, Dropdown, Badge, Space, Typography } from 'antd';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  DashboardOutlined,
  FileTextOutlined,
  AlertOutlined,
  SolutionOutlined,
  ScanOutlined,
  PictureOutlined,
  StopOutlined,
  DollarOutlined,
  ApiOutlined,
  ToolOutlined,
  StockOutlined,
  ScheduleOutlined,
  BarChartOutlined,
  MonitorOutlined,
  BellOutlined,
  UserOutlined,
  LogoutOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import { useState, useEffect } from 'react';

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;

const menuItems = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: '工作台概览' },
  { key: '/declarations', icon: <FileTextOutlined />, label: '申报单管理' },
  { key: '/risk-assessment', icon: <AlertOutlined />, label: '风险评估分配' },
  { key: '/tasks', icon: <SolutionOutlined />, label: '查验任务中心' },
  { key: '/detentions', icon: <StopOutlined />, label: '扣留审批管理' },
  { key: '/payment-release', icon: <DollarOutlined />, label: '费用与放行' },
  { key: '/devices', icon: <ApiOutlined />, label: '查验设备管理' },
  { key: '/maintenance', icon: <ToolOutlined />, label: '设备维保工单' },
  { key: '/spare-parts', icon: <StockOutlined />, label: '备件库存管理' },
  { key: '/schedule', icon: <ScheduleOutlined />, label: '人员排班管理' },
  { key: '/statistics', icon: <BarChartOutlined />, label: '统计分析报告' },
  { key: '/monitor', icon: <MonitorOutlined />, label: '实时监控中心' },
];

const MainLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = useAppStore(s => s.currentUser);
  const reassignRequests = useAppStore(s => s.reassignRequests);
  const detentionOrders = useAppStore(s => s.detentionOrders);
  const swapRequests = useAppStore(s => s.swapRequests);

  const [collapsed, setCollapsed] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    const pendingReassign = reassignRequests.filter(r => r.status === 'pending');
    const pendingDetention = detentionOrders.filter(o => o.status === 'pending');
    const pendingSwap = swapRequests.filter(s => s.status === 'pending');
    const items = [
      ...pendingReassign.map(r => ({
        id: r.id,
        type: '转派申请',
        content: `${r.applicantName}申请转派任务`,
        time: r.createdTime,
      })),
      ...pendingDetention.map(o => ({
        id: o.id,
        type: '扣留审批',
        content: `申报单${o.declarationNo}待审批`,
        time: o.createdTime,
      })),
      ...pendingSwap.map(s => ({
        id: s.id,
        type: '调班申请',
        content: `${s.applicantName}申请调班`,
        time: s.createdTime,
      })),
    ];
    setNotifications(items);
  }, [reassignRequests, detentionOrders, swapRequests]);

  const userMenuItems = [
    { key: 'profile', icon: <UserOutlined />, label: '个人信息' },
    { key: 'settings', icon: <SettingOutlined />, label: '系统设置' },
    { type: 'divider' as const },
    { key: 'logout', icon: <LogoutOutlined />, label: '退出登录' },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        width={240}
        theme="dark"
      >
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          padding: '0 16px',
        }}>
          <ScanOutlined style={{ fontSize: 24, color: '#1890ff' }} />
          {!collapsed && (
            <div style={{ color: '#fff', fontSize: 16, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              智慧港口海关系统
            </div>
          )}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderRight: 0, padding: '8px 0' }}
        />
      </Sider>
      <Layout>
        <Header style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          background: '#fff',
          boxShadow: '0 1px 4px rgba(0,21,41,0.08)',
        }}>
          <div>
            <Title level={5} style={{ margin: 0 }}>
              {menuItems.find(m => m.key === location.pathname)?.label as string || '工作台'}
            </Title>
            <Text type="secondary" style={{ fontSize: 12 }}>
              智慧港口海关查验与通关管理系统 v1.0
            </Text>
          </div>
          <Space size={24}>
            <Dropdown
              menu={{
                items: notifications.map((n, i) => ({
                  key: n.id + i,
                  label: (
                    <div style={{ padding: '4px 0', minWidth: 240 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Text strong style={{ color: n.type.includes('审批') ? '#ff4d4f' : '#1890ff' }}>
                          【{n.type}】
                        </Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>{n.time}</Text>
                      </div>
                      <Text style={{ fontSize: 13 }}>{n.content}</Text>
                    </div>
                  ),
                })),
                onClick: ({ key }) => {
                  if (String(key).startsWith('RAR')) navigate('/tasks');
                  else if (String(key).startsWith('DET')) navigate('/detentions');
                  else if (String(key).startsWith('SW')) navigate('/schedule');
                },
              }}
              placement="bottomRight"
              trigger={['click']}
            >
              <Badge count={notifications.length} size="small" offset={[-4, 4]}>
                <BellOutlined style={{ fontSize: 20, cursor: 'pointer', color: '#666' }} />
              </Badge>
            </Dropdown>
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
              <Space style={{ cursor: 'pointer', padding: '4px 12px', borderRadius: 6 }} align="center">
                <Avatar size="small" icon={<UserOutlined />} style={{ background: '#1890ff' }}>
                  {currentUser.name.charAt(0)}
                </Avatar>
                <Space direction="vertical" size={0} align="end">
                  <Text style={{ fontSize: 13, lineHeight: 1.2 }}>{currentUser.name}</Text>
                  <Text type="secondary" style={{ fontSize: 11, lineHeight: 1.2 }}>{currentUser.position}</Text>
                </Space>
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ background: '#f0f2f5', overflow: 'auto' }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default MainLayout;
