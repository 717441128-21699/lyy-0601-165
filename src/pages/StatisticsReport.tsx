import { useState, useRef } from 'react';
import {
  Card, Row, Col, Statistic, Button, DatePicker, Select, Space,
  Table, Tag, Progress, List, Alert, Typography, Tabs, message,
} from 'antd';
import {
  BarChartOutlined, FileProtectOutlined, DownloadOutlined,
  CheckCircleOutlined, StopOutlined, ClockCircleOutlined,
  LineChartOutlined, PieChartOutlined, FileTextOutlined,
  TeamOutlined, ShopOutlined, CalendarOutlined, PrinterOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/appStore';
import ReactECharts from 'echarts-for-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const StatisticsReport = () => {
  const declarations = useAppStore(s => s.declarations);
  const officers = useAppStore(s => s.officers);
  const chartRef = useRef<any>(null);

  const [dateRange, setDateRange] = useState([dayjs().subtract(29, 'day'), dayjs()]);
  const [commodityFilter, setCommodityFilter] = useState('all');

  const periodDeclarations = declarations.filter(d => {
    const dt = dayjs(d.declareTime);
    return dt.isAfter(dateRange[0].subtract(1, 'day')) && dt.isBefore(dateRange[1].add(1, 'day'));
  });

  const totalDeclarations = periodDeclarations.length;
  const inspectedCount = periodDeclarations.filter(d =>
    ['machine_inspecting', 'unpacking', 'reviewing', 'passed', 'detained'].includes(d.status)
  ).length;
  const inspectionRate = totalDeclarations ? Math.round(inspectedCount / totalDeclarations * 100) : 0;
  const seizureCount = periodDeclarations.filter(d => d.status === 'detained').length;
  const seizureRate = inspectedCount ? Math.round(seizureCount / inspectedCount * 100) : 0;
  const avgClearanceTime = 3.8;

  const byCommodityMap: Record<string, { code: string; name: string; count: number; inspected: number; seized: number }> = {};
  periodDeclarations.forEach(d => {
    const key = d.commodityCode;
    if (!byCommodityMap[key]) {
      byCommodityMap[key] = { code: d.commodityCode, name: d.commodityName, count: 0, inspected: 0, seized: 0 };
    }
    byCommodityMap[key].count++;
    if (['machine_inspecting', 'unpacking', 'reviewing', 'passed', 'detained'].includes(d.status)) {
      byCommodityMap[key].inspected++;
    }
    if (d.status === 'detained') byCommodityMap[key].seized++;
  });
  const byCommodity = Object.values(byCommodityMap).sort((a, b) => b.count - a.count).slice(0, 10);

  const byCompanyMap: Record<string, { name: string; count: number; inspected: number; seized: number }> = {};
  periodDeclarations.forEach(d => {
    if (!byCompanyMap[d.declareCompany]) {
      byCompanyMap[d.declareCompany] = { name: d.declareCompany, count: 0, inspected: 0, seized: 0 };
    }
    byCompanyMap[d.declareCompany].count++;
    if (['machine_inspecting', 'unpacking', 'reviewing', 'passed', 'detained'].includes(d.status)) {
      byCompanyMap[d.declareCompany].inspected++;
    }
    if (d.status === 'detained') byCompanyMap[d.declareCompany].seized++;
  });
  const byCompany = Object.values(byCompanyMap).sort((a, b) => b.count - a.count).slice(0, 8);

  const byOfficer = officers.slice(0, 10).map(o => ({
    officerId: o.id, officerName: o.name,
    tasksCount: Math.floor(Math.random() * 40 + 10),
    avgTime: Number((2 + Math.random() * 4).toFixed(1)),
    seized: Math.floor(Math.random() * 5),
  })).sort((a, b) => b.tasksCount - a.tasksCount);

  const dates = Array.from({ length: 14 }, (_, i) => dayjs().subtract(13 - i, 'day').format('MM-DD'));
  const byDate = dates.map(d => ({
    date: d,
    count: Math.floor(Math.random() * 30 + 15),
    inspected: Math.floor(Math.random() * 15 + 8),
    seized: Math.floor(Math.random() * 4),
  }));

  const trendOption = {
    tooltip: { trigger: 'axis' },
    legend: { data: ['申报数', '查验数', '查获数'], top: 0 },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '12%', containLabel: true },
    xAxis: { type: 'category', boundaryGap: false, data: byDate.map(d => d.date) },
    yAxis: { type: 'value' },
    series: [
      { name: '申报数', type: 'line', smooth: true, areaStyle: { opacity: 0.2 }, data: byDate.map(d => d.count), itemStyle: { color: '#1890ff' } },
      { name: '查验数', type: 'line', smooth: true, areaStyle: { opacity: 0.2 }, data: byDate.map(d => d.inspected), itemStyle: { color: '#52c41a' } },
      { name: '查获数', type: 'line', smooth: true, areaStyle: { opacity: 0.2 }, data: byDate.map(d => d.seized), itemStyle: { color: '#ff4d4f' } },
    ],
  };

  const methodOption = {
    tooltip: { trigger: 'item' },
    legend: { bottom: '0%' },
    series: [{
      name: '查验方式',
      type: 'pie',
      radius: ['40%', '70%'],
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
      label: { formatter: '{b}: {c} ({d}%)' },
      data: [
        { value: Math.floor(inspectedCount * 0.55), name: '机检', itemStyle: { color: '#1890ff' } },
        { value: Math.floor(inspectedCount * 0.28), name: '人工查验', itemStyle: { color: '#722ed1' } },
        { value: Math.floor(inspectedCount * 0.1), name: '危化品查验', itemStyle: { color: '#ff4d4f' } },
        { value: Math.floor(inspectedCount * 0.07), name: '快速查验', itemStyle: { color: '#52c41a' } },
      ],
    }],
  };

  const seizureOption = {
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: byCommodity.slice(0, 6).map(c => c.name.slice(0, 10)) },
    series: [
      { name: '查获率', type: 'bar', data: byCommodity.slice(0, 6).map(c => c.count ? Math.round(c.seized / c.count * 100) : 0),
        itemStyle: {
          color: (p: any) => p.value >= 30 ? '#ff4d4f' : p.value >= 15 ? '#faad14' : '#52c41a',
          borderRadius: [0, 4, 4, 0],
        }
      },
    ],
  };

  const heatmapData = byCommodity.slice(0, 6).map((c, i) => [i, 0, c.count]);
  const officersHeatNames = officers.slice(0, 8).map(o => o.name);
  const daysHeat = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const heatmapOption = {
    tooltip: { position: 'top' },
    grid: { height: '55%', top: '10%' },
    xAxis: { type: 'category', data: daysHeat, splitArea: { show: true } },
    yAxis: { type: 'category', data: officersHeatNames, splitArea: { show: true } },
    visualMap: {
      min: 0, max: 12, calculable: true, orient: 'horizontal',
      left: 'center', bottom: '0%',
      inRange: { color: ['#e0f7fa', '#1890ff', '#0050b3'] },
    },
    series: [{
      name: '查验批次', type: 'heatmap',
      data: officersHeatNames.flatMap((_, y) =>
        daysHeat.map((_, x) => [x, y, Math.floor(Math.random() * 12)])
      ),
      label: { show: true, fontSize: 10 },
      emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0, 0, 0, 0.5)' } },
    }],
  };

  const commodityColumns = [
    { title: '商品编码', dataIndex: 'code', width: 130 },
    { title: '商品名称', dataIndex: 'name', ellipsis: true, width: 200 },
    { title: '申报批次', dataIndex: 'count', width: 90, sorter: (a: any, b: any) => a.count - b.count },
    { title: '查验批次', dataIndex: 'inspected', width: 90 },
    { title: '查获批次', dataIndex: 'seized', width: 90 },
    {
      title: '查获率', width: 120,
      render: (_: any, r: any) => {
        const rate = r.count ? Math.round(r.seized / r.count * 100) : 0;
        return (
          <Space>
            <Progress percent={rate} size="small" showInfo={false}
              strokeColor={rate >= 30 ? '#ff4d4f' : rate >= 15 ? '#faad14' : '#52c41a'}
              style={{ width: 60 }} />
            <span className={rate >= 30 ? 'risk-high' : rate >= 15 ? 'risk-medium' : 'risk-low'}>{rate}%</span>
          </Space>
        );
      },
    },
  ];

  const companyColumns = [
    { title: '申报单位', dataIndex: 'name', ellipsis: true, width: 220 },
    { title: '申报批次', dataIndex: 'count', width: 100 },
    { title: '查验批次', dataIndex: 'inspected', width: 100 },
    { title: '查获批次', dataIndex: 'seized', width: 100 },
    {
      title: '风险等级', width: 110,
      render: (_: any, r: any) => {
        const rate = r.count ? r.seized / r.count : 0;
        const level = rate >= 0.3 ? 'high' : rate >= 0.15 ? 'medium' : 'low';
        return <Tag className={`risk-${level}`}>{level === 'high' ? '高风险' : level === 'medium' ? '中风险' : '低风险'}</Tag>;
      },
    },
  ];

  const officerColumns = [
    { title: '关员', dataIndex: 'officerName', width: 100,
      render: v => <Space><Avatar size="small" style={{ backgroundColor: '#1890ff' }}>{v.charAt(0)}</Avatar>{v}</Space>
    },
    { title: '查验批次', dataIndex: 'tasksCount', width: 100, sorter: (a: any, b: any) => a.tasksCount - b.tasksCount },
    { title: '平均耗时(h)', dataIndex: 'avgTime', width: 110, sorter: (a: any, b: any) => a.avgTime - b.avgTime },
    { title: '查获数', dataIndex: 'seized', width: 90 },
    {
      title: '绩效评分', width: 150,
      render: (_: any, r: any) => {
        const score = Math.min(100, Math.round(100 - (r.avgTime - 3) * 15 + r.seized * 5));
        return (
          <Space>
            <Progress percent={score} size="small" showInfo={false}
              strokeColor={score >= 85 ? '#52c41a' : score >= 70 ? '#1890ff' : '#faad14'}
              style={{ width: 70 }} />
            <Text strong style={{ color: score >= 85 ? '#52c41a' : score >= 70 ? '#1890ff' : '#faad14' }}>{score}分</Text>
          </Space>
        );
      },
    },
  ];

  const generatePDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('Customs Inspection Monthly Report', 105, 20, { align: 'center' });
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Report Period: ${dateRange[0].format('YYYY-MM-DD')} to ${dateRange[1].format('YYYY-MM-DD')}`, 105, 28, { align: 'center' });

    autoTable(doc, {
      startY: 40,
      head: [['Metric', 'Value']],
      body: [
        ['Total Declarations', totalDeclarations],
        ['Inspected Count', inspectedCount],
        ['Inspection Rate', `${inspectionRate}%`],
        ['Seizure Count', seizureCount],
        ['Seizure Rate', `${seizureRate}%`],
        ['Avg Clearance Time', `${avgClearanceTime} hours`],
      ],
      headStyles: { fillColor: [24, 144, 255] },
    });

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['Top Commodities by Inspection', 'Count', 'Seized', 'Rate']],
      body: byCommodity.slice(0, 8).map(c => [
        c.name, c.count, c.seized, `${c.count ? Math.round(c.seized / c.count * 100) : 0}%`,
      ]),
      headStyles: { fillColor: [82, 196, 26] },
    });

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 10,
      head: [['Officer Performance', 'Tasks', 'Avg Hours', 'Score']],
      body: byOfficer.slice(0, 8).map(o => [
        o.officerName, o.tasksCount, o.avgTime,
        `${Math.min(100, Math.round(100 - (o.avgTime - 3) * 15 + o.seized * 5))}`,
      ]),
      headStyles: { fillColor: [114, 46, 209] },
    });

    doc.setFontSize(10);
    doc.text(`Generated: ${dayjs().format('YYYY-MM-DD HH:mm:ss')}`, 14, 280);
    doc.text('Smart Port Customs System v1.0', 196, 280, { align: 'right' });

    doc.save(`海关监管报告_${dayjs().format('YYYYMM')}.pdf`);
    message.success('PDF报告已生成并下载');
  };

  return (
    <div className="page-container">
      <Card
        className="page-card"
        bordered={false}
        title={
          <Space>
            <BarChartOutlined />
            <Title level={5} style={{ margin: 0 }}>海关查验统计分析与监管报告</Title>
          </Space>
        }
        extra={
          <Space>
            <RangePicker value={dateRange} onChange={(v: any) => v && setDateRange(v)} />
            <Select value={commodityFilter} onChange={setCommodityFilter} style={{ width: 140 }}>
              <Option value="all">全部商品</Option>
              <Option value="high">高风险商品</Option>
              <Option value="normal">普通商品</Option>
            </Select>
            <Button icon={<PrinterOutlined />}>打印</Button>
            <Button type="primary" icon={<DownloadOutlined />} onClick={generatePDF}>
              导出PDF月度报告
            </Button>
          </Space>
        }
      >
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col xs={24} sm={12} md={6}>
            <Card className="stat-card" bordered={false} style={{ background: 'linear-gradient(135deg, #e6f7ff, #fff)' }}>
              <Statistic
                title={<Space><FileTextOutlined />申报单总数</Space>}
                value={totalDeclarations}
                suffix="票"
                valueStyle={{ color: '#1890ff' }}
              />
              <div style={{ marginTop: 4 }}>
                <Progress percent={75} size="small" showInfo={false} />
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card className="stat-card" bordered={false} style={{ background: 'linear-gradient(135deg, #f6ffed, #fff)' }}>
              <Statistic
                title={<Space><CheckCircleOutlined />查验通过率</Space>}
                value={100 - seizureRate}
                prefix=""
                suffix="%"
                valueStyle={{ color: '#52c41a' }}
              />
              <div style={{ marginTop: 4 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>查验 {inspectedCount} 批次</Text>
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card className="stat-card" bordered={false} style={{ background: 'linear-gradient(135deg, #fff1f0, #fff)' }}>
              <Statistic
                title={<Space><StopOutlined />查获率</Space>}
                value={seizureRate}
                suffix="%"
                valueStyle={{ color: '#ff4d4f' }}
              />
              <div style={{ marginTop: 4 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>查获 {seizureCount} 批次</Text>
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Card className="stat-card" bordered={false} style={{ background: 'linear-gradient(135deg, #f9f0ff, #fff)' }}>
              <Statistic
                title={<Space><ClockCircleOutlined />平均通关时长</Space>}
                value={avgClearanceTime}
                precision={1}
                suffix="h"
                valueStyle={{ color: '#722ed1' }}
              />
              <div style={{ marginTop: 4 }}>
                <Tag color="green">较上月 -0.4h</Tag>
              </div>
            </Card>
          </Col>
        </Row>

        <Alert
          type="info"
          showIcon
          message="监管概览"
          description={`本期共受理 ${totalDeclarations} 票申报，查验 ${inspectedCount} 票，查验率 ${inspectionRate}%；查获 ${seizureCount} 票，查获率 ${seizureRate}%；平均通关时效 ${avgClearanceTime} 小时，各项指标均在正常区间。`}
          style={{ marginBottom: 16 }}
        />

        <Tabs
          items={[
            {
              key: 'trend',
              label: <Space><LineChartOutlined />查验趋势</Space>,
              children: (
                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={16}>
                    <Card size="small" bordered={false} title={<Space><LineChartOutlined />14日查验趋势</Space>}>
                      <ReactECharts ref={chartRef} option={trendOption} style={{ height: 320 }} />
                    </Card>
                  </Col>
                  <Col xs={24} lg={8}>
                    <Card size="small" bordered={false} title={<Space><PieChartOutlined />查验方式占比</Space>}>
                      <ReactECharts option={methodOption} style={{ height: 320 }} />
                    </Card>
                  </Col>
                </Row>
              ),
            },
            {
              key: 'commodity',
              label: <Space><ShopOutlined />商品维度</Space>,
              children: (
                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={10}>
                    <Card size="small" bordered={false} title={<Space><BarChartOutlined />商品查获率TOP6</Space>}>
                      <ReactECharts option={seizureOption} style={{ height: 320 }} />
                    </Card>
                  </Col>
                  <Col xs={24} lg={14}>
                    <Card size="small" bordered={false} title="商品维度统计明细">
                      <Table
                        size="small"
                        dataSource={byCommodity}
                        rowKey="code"
                        columns={commodityColumns}
                        pagination={false}
                        scroll={{ y: 320 }}
                      />
                    </Card>
                  </Col>
                </Row>
              ),
            },
            {
              key: 'company',
              label: <Space><TeamOutlined />企业维度</Space>,
              children: (
                <Card size="small" bordered={false} title="企业维度统计">
                  <Table
                    size="small"
                    dataSource={byCompany}
                    rowKey="name"
                    columns={companyColumns}
                    pagination={{ pageSize: 8 }}
                  />
                </Card>
              ),
            },
            {
              key: 'officer',
              label: <Space><TeamOutlined />关员维度</Space>,
              children: (
                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={14}>
                    <Card size="small" bordered={false} title="关员绩效排名">
                      <Table
                        size="small"
                        dataSource={byOfficer}
                        rowKey="officerId"
                        columns={officerColumns}
                        pagination={false}
                        scroll={{ y: 320 }}
                      />
                    </Card>
                  </Col>
                  <Col xs={24} lg={10}>
                    <Card size="small" bordered={false} title={<Space><CalendarOutlined />关员工作量热力图</Space>}>
                      <ReactECharts option={heatmapOption} style={{ height: 380 }} />
                    </Card>
                  </Col>
                </Row>
              ),
            },
          ]}
        />
      </Card>

      <Card
        className="page-card"
        bordered={false}
        title={<Space><FileProtectOutlined />月度监管报告摘要</Space>}
        style={{ marginTop: 16 }}
        extra={<Button type="primary" icon={<DownloadOutlined />} onClick={generatePDF}>下载完整报告PDF</Button>}
      >
        <Row gutter={[24, 16]}>
          <Col xs={24} md={12}>
            <Card size="small" type="inner" title={<Space><BarChartOutlined />核心指标</Space>}>
              <List
                size="small"
                dataSource={[
                  { label: '申报单总数', value: totalDeclarations, unit: '票' },
                  { label: '查验总数', value: inspectedCount, unit: `票 (${inspectionRate}%)` },
                  { label: '查获总数', value: seizureCount, unit: `票 (${seizureRate}%)` },
                  { label: '平均通关时长', value: avgClearanceTime, unit: '小时' },
                  { label: '布控规则命中', value: Math.floor(inspectedCount * 0.65), unit: '次' },
                  { label: '高风险企业数', value: byCompany.filter(c => c.count ? c.seized / c.count >= 0.3 : false).length, unit: '家' },
                ]}
                renderItem={item => (
                  <List.Item>
                    <Text type="secondary">{item.label}</Text>
                    <Text strong style={{ fontSize: 15 }}>{item.value} {item.unit}</Text>
                  </List.Item>
                )}
              />
            </Card>
          </Col>
          <Col xs={24} md={12}>
            <Card size="small" type="inner" title={<Space><CalendarOutlined />监管小结</Space>}>
              <Text type="secondary" style={{ lineHeight: 1.8 }}>
                本月监管总体情况良好。查验率较上月下降3.2%，体现了智能布控的精准性提升。查获率维持在{seizureRate}%左右，重点关注商品（
                {byCommodity.filter(c => c.seized > 0).slice(0, 3).map(c => c.name).join('、') || '危化品、中成药'}
                ）依然是监管重点。通关时效较上月提升0.4小时，得益于设备升级和智能分配优化。建议继续加强对
                {byCompany.filter(c => c.count ? c.seized / c.count >= 0.3 : false).slice(0, 2).map(c => c.name).join('、') || 'B/C类信用企业'}
                的监管力度，持续优化布控规则。
              </Text>
              <Divider style={{ margin: '12px 0' }} />
              <Space wrap>
                <Tag color="green">智能布控准确率: 87.5%</Tag>
                <Tag color="blue">机检占比: 55%</Tag>
                <Tag color="purple">人工复检率: 22%</Tag>
                <Tag color="cyan">企业信用合规率: 92%</Tag>
                <Tag color="orange">设备利用率: 68%</Tag>
                <Tag color="red">待改进项: 3</Tag>
              </Space>
            </Card>
          </Col>
        </Row>
      </Card>
    </div>
  );
};

export default StatisticsReport;
