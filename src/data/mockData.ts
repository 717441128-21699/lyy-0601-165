import {
  Declaration,
  InspectionStation,
  Device,
  DeviceSparePart,
  MaintenanceWorkOrder,
  Officer,
  Schedule,
  InspectionTask,
  DetentionOrder,
  RiskControlRule,
  SwapRequest,
  ReleaseOrder,
} from '../types';
import dayjs from 'dayjs';

const DECLARE_COMPANIES = [
  '中远海运物流有限公司',
  '中外运报关有限公司',
  '上港集团物流有限公司',
  '嘉里大通物流有限公司',
  '东方国际物流有限公司',
  '宁波港国际物流有限公司',
  '锦海捷亚国际货运有限公司',
  '德迅国际货运代理有限公司',
];

const COMMODITIES = [
  { code: '8471300000', name: '便携式自动数据处理设备', sensitivity: 'normal' as const },
  { code: '8517121010', name: '智能手机', sensitivity: 'normal' as const },
  { code: '8443999090', name: '其他印刷设备零件', sensitivity: 'normal' as const },
  { code: '6110200063', name: '棉制针织男式套头衫', sensitivity: 'normal' as const },
  { code: '3004909099', name: '其他中成药', sensitivity: 'sensitive' as const },
  { code: '3808911100', name: '含有机磷杀虫剂', sensitivity: 'high_sensitive' as const },
  { code: '8703234110', name: '排量2500-3000cc小轿车', sensitivity: 'normal' as const },
  { code: '9503001000', name: '三轮脚踏车', sensitivity: 'normal' as const },
  { code: '7108200000', name: '未锻造黄金', sensitivity: 'high_sensitive' as const },
  { code: '0902309000', name: '其他乌龙茶', sensitivity: 'normal' as const },
];

const COUNTRIES = [
  '中国', '日本', '韩国', '美国', '德国', '英国',
  '法国', '意大利', '越南', '泰国', '印度尼西亚',
  '马来西亚', '新加坡', '巴西', '澳大利亚',
];

const DESTINATIONS = [
  '上海洋山港', '上海外高桥港', '宁波舟山港', '深圳盐田港',
  '广州南沙港', '青岛港', '天津港', '厦门港',
];

const CONTAINER_PREFIX = ['MSKU', 'MAEU', 'COSU', 'OOLU', 'EMCU', 'HLCU'];

const NAMES = [
  '张伟', '王芳', '李强', '刘洋', '陈静', '杨帆',
  '赵磊', '黄敏', '周杰', '吴昊', '郑峰', '孙莉',
  '朱伟', '马俊', '胡娜', '林涛', '何明', '高翔',
];

function generateId(prefix: string = ''): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).substring(2, 8)}`.toUpperCase();
}

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min: number, max: number, decimals: number = 2): number {
  return Number((Math.random() * (max - min) + min).toFixed(decimals));
}

export function generateDeclaration(count: number): Declaration[] {
  const declarations: Declaration[] = [];
  const statuses: Declaration['status'][] = [
    'pending', 'risk_assessed', 'allocated', 'machine_inspecting',
    'unpacking', 'reviewing', 'passed', 'detained',
  ];
  const credits: ('AAA' | 'AA' | 'A' | 'B' | 'C')[] = ['AAA', 'AA', 'AA', 'A', 'A', 'A', 'B', 'C'];

  for (let i = 0; i < count; i++) {
    const commodity = randomChoice(COMMODITIES);
    const company = randomChoice(DECLARE_COMPANIES);
    const status = i < Math.floor(count * 0.3) ? 'passed' :
                   i < Math.floor(count * 0.5) ? 'detained' :
                   randomChoice(statuses);
    const declareTime = dayjs().subtract(randomInt(0, 30), 'day').subtract(randomInt(0, 86400), 'second');
    const arrivalTime = declareTime.add(randomInt(2, 48), 'hour');
    const quantity = randomInt(1, 1000);
    const unitPrice = randomFloat(10, 10000);
    const value = Number((quantity * unitPrice).toFixed(2));
    const hour = arrivalTime.hour();
    const peakHour = (hour >= 8 && hour <= 11) || (hour >= 14 && hour <= 18);

    declarations.push({
      id: generateId('DEC'),
      declarationNo: `BG${dayjs().format('YYYYMMDD')}${String(i + 1).padStart(6, '0')}`,
      declareTime: declareTime.format('YYYY-MM-DD HH:mm:ss'),
      declareCompany: company,
      companyCredit: randomChoice(credits),
      commodityCode: commodity.code,
      commodityName: commodity.name,
      commoditySensitivity: commodity.sensitivity,
      quantity,
      unit: '件',
      value,
      currency: 'USD',
      originCountry: randomChoice(COUNTRIES.filter(c => c !== '中国')),
      destination: randomChoice(DESTINATIONS),
      customsBroker: `${randomChoice(NAMES)}（${randomChoice(DECLARE_COMPANIES)}）`,
      containerNo: `${randomChoice(CONTAINER_PREFIX)}${randomInt(1000000, 9999999)}`,
      arrivalTime: arrivalTime.format('YYYY-MM-DD HH:mm:ss'),
      peakHour,
      status,
      note: i % 7 === 0 ? '重点关注商品' : undefined,
    });
  }
  return declarations.sort((a, b) => b.declareTime.localeCompare(a.declareTime));
}

export function generateStations(): InspectionStation[] {
  const stations: InspectionStation[] = [];
  const methods: ('machine' | 'manual' | 'hazardous' | 'quick')[] = ['machine', 'machine', 'machine', 'machine', 'manual', 'manual', 'manual', 'hazardous', 'hazardous', 'quick'];
  const statuses: ('idle' | 'occupied' | 'maintenance')[] = ['idle', 'occupied', 'occupied', 'idle', 'occupied', 'idle', 'occupied', 'idle', 'maintenance', 'idle'];
  const typeNames: Record<string, string> = {
    machine: '机检台',
    manual: '人工查验台',
    hazardous: '危化品查验台',
    quick: '快速查验台',
  };

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const idx = row * 5 + col;
      stations.push({
        id: `STN${String(idx + 1).padStart(3, '0')}`,
        name: `${typeNames[methods[idx]]}${idx + 1}号`,
        type: methods[idx],
        status: statuses[idx],
        position: { row, col },
        capacity: randomInt(2, 4),
      });
    }
  }
  return stations;
}

export function generateDevices(): Device[] {
  const devices: Device[] = [];
  const xrayModels = ['DS-CargoVision 5200', 'DS-CargoVision 6500', 'Rapiscan Eagle', 'Heimann CargoVision'];
  const radiationModels = ['RadEye-N', 'SAIC R200', 'Mini-InSpec'];
  const toolkitModels = ['CT-2000', 'PK-800'];
  const statuses: ('running' | 'occupied' | 'standby' | 'maintenance' | 'fault')[] = ['running', 'occupied', 'standby', 'maintenance', 'fault'];

  for (let i = 0; i < 6; i++) {
    devices.push({
      id: `DEV-X${String(i + 1).padStart(3, '0')}`,
      name: `X光机-${i + 1}`,
      type: 'xray',
      model: randomChoice(xrayModels),
      status: randomChoice(statuses),
      runHours: randomInt(2000, 15000),
      lastMaintenance: dayjs().subtract(randomInt(10, 120), 'day').format('YYYY-MM-DD'),
      nextMaintenance: dayjs().add(randomInt(5, 60), 'day').format('YYYY-MM-DD'),
      healthScore: randomInt(60, 100),
      location: `查验区${randomInt(1, 3)}号机检房`,
    });
  }
  for (let i = 0; i < 4; i++) {
    devices.push({
      id: `DEV-R${String(i + 1).padStart(3, '0')}`,
      name: `辐射探测仪-${i + 1}`,
      type: 'radiation',
      model: randomChoice(radiationModels),
      status: randomChoice(statuses.slice(0, 3)),
      runHours: randomInt(1000, 8000),
      lastMaintenance: dayjs().subtract(randomInt(15, 150), 'day').format('YYYY-MM-DD'),
      nextMaintenance: dayjs().add(randomInt(10, 90), 'day').format('YYYY-MM-DD'),
      healthScore: randomInt(70, 100),
      location: `查验区${randomInt(1, 3)}号入口`,
    });
  }
  for (let i = 0; i < 10; i++) {
    devices.push({
      id: `DEV-T${String(i + 1).padStart(3, '0')}`,
      name: `开箱工具套装-${i + 1}`,
      type: 'toolkit',
      model: randomChoice(toolkitModels),
      status: randomChoice(statuses.slice(0, 4)),
      runHours: randomInt(500, 5000),
      lastMaintenance: dayjs().subtract(randomInt(30, 180), 'day').format('YYYY-MM-DD'),
      nextMaintenance: dayjs().add(randomInt(20, 120), 'day').format('YYYY-MM-DD'),
      healthScore: randomInt(65, 100),
      location: `工具柜${randomInt(1, 5)}号`,
    });
  }
  return devices;
}

export function generateSpareParts(): DeviceSparePart[] {
  return [
    { id: 'SP001', name: 'X光管', model: 'XR-T200', deviceType: 'xray', stock: randomInt(0, 10), safeStock: 5, unit: '个', lastRestock: dayjs().subtract(randomInt(1, 90), 'day').format('YYYY-MM-DD'), supplier: '丹东奥龙' },
    { id: 'SP002', name: '探测器阵列', model: 'DA-1600', deviceType: 'xray', stock: randomInt(1, 8), safeStock: 3, unit: '套', lastRestock: dayjs().subtract(randomInt(5, 60), 'day').format('YYYY-MM-DD'), supplier: '上海高晶' },
    { id: 'SP003', name: '传送带电机', model: 'BM-500W', deviceType: 'xray', stock: randomInt(2, 12), safeStock: 4, unit: '台', lastRestock: dayjs().subtract(randomInt(3, 45), 'day').format('YYYY-MM-DD'), supplier: '西门子' },
    { id: 'SP004', name: '辐射传感器', model: 'RS-GM100', deviceType: 'radiation', stock: randomInt(0, 6), safeStock: 4, unit: '个', lastRestock: dayjs().subtract(randomInt(7, 100), 'day').format('YYYY-MM-DD'), supplier: 'Thermo Fisher' },
    { id: 'SP005', name: '数据采集板卡', model: 'DAQ-USB', deviceType: 'radiation', stock: randomInt(1, 5), safeStock: 2, unit: '块', lastRestock: dayjs().subtract(randomInt(10, 80), 'day').format('YYYY-MM-DD'), supplier: 'NI' },
    { id: 'SP006', name: '切割机刀片', model: 'BL-HSS-300', deviceType: 'toolkit', stock: randomInt(5, 30), safeStock: 15, unit: '片', lastRestock: dayjs().subtract(randomInt(2, 30), 'day').format('YYYY-MM-DD'), supplier: '博世' },
    { id: 'SP007', name: '液压剪配件', model: 'HC-PARTS', deviceType: 'toolkit', stock: randomInt(1, 8), safeStock: 3, unit: '套', lastRestock: dayjs().subtract(randomInt(5, 60), 'day').format('YYYY-MM-DD'), supplier: '史丹利' },
  ];
}

export function generateMaintenanceOrders(devices: Device[]): MaintenanceWorkOrder[] {
  const orders: MaintenanceWorkOrder[] = [];
  const teams = ['维修一班', '维修二班', '维修三班'];
  const types: ('preventive' | 'corrective' | 'emergency')[] = ['preventive', 'preventive', 'corrective', 'emergency'];
  const statuses: ('pending' | 'in_progress' | 'completed' | 'cancelled')[] = ['pending', 'in_progress', 'completed', 'pending', 'completed'];
  const priorities: ('high' | 'medium' | 'low')[] = ['high', 'medium', 'low', 'medium', 'low'];
  const descs = [
    '预防性维护检查', '设备运行异响需检修', '传送带卡顿严重', '传感器读数异常', '定期更换易损件', '软件系统升级',
  ];

  for (let i = 0; i < 12; i++) {
    const device = devices[i % devices.length];
    const createdTime = dayjs().subtract(randomInt(0, 15), 'day').subtract(randomInt(0, 86400), 'second');
    const status = statuses[i % statuses.length];
    orders.push({
      id: `WO${String(i + 1).padStart(6, '0')}`,
      title: `${device.name}-${descs[i % descs.length]}`,
      deviceId: device.id,
      deviceName: device.name,
      type: types[i % types.length],
      priority: priorities[i % priorities.length],
      description: descs[i % descs.length],
      teamId: `TEAM${(i % 3) + 1}`,
      status,
      createdTime: createdTime.format('YYYY-MM-DD HH:mm:ss'),
      assignedTime: status !== 'pending' ? createdTime.add(randomInt(1, 24), 'hour').format('YYYY-MM-DD HH:mm:ss') : undefined,
      completedTime: status === 'completed' ? createdTime.add(randomInt(2, 72), 'hour').format('YYYY-MM-DD HH:mm:ss') : undefined,
      usedParts: i % 3 === 0 ? [
      { partId: 'SP001', partName: '配件A', quantity: randomInt(1, 3) },
    ] : [],
    });
  }
  return orders.sort((a, b) => b.createdTime.localeCompare(a.createdTime));
}

export function generateOfficers(): Officer[] {
  const officers: Officer[] = [];
  const positions = ['查验关员', '查验关员', '查验关员', '高级查验关员', '查验组长', '监管科长'];
  const skillsMap = [
    ['machine'],
    ['machine', 'manual'],
    ['manual', 'hazardous'],
    ['machine', 'manual', 'review'],
    ['hazardous', 'review', 'supervisor'],
    ['machine', 'manual', 'hazardous', 'review', 'supervisor'],
  ];
  const ranks: ('junior' | 'senior' | 'supervisor' | 'chief')[] = ['junior', 'junior', 'senior', 'senior', 'supervisor', 'chief'];
  const statuses: ('on_duty' | 'off_duty' | 'leave' | 'busy')[] = ['on_duty', 'on_duty', 'busy', 'on_duty', 'off_duty', 'on_duty', 'busy', 'leave', 'on_duty', 'on_duty', 'on_duty', 'busy', 'on_duty', 'on_duty', 'off_duty', 'on_duty'];

  for (let i = 0; i < 16; i++) {
    const skillIdx = Math.min(Math.floor(i / 3), skillsMap.length - 1);
    officers.push({
      id: `OFF${String(i + 1).padStart(4, '0')}`,
      name: NAMES[i % NAMES.length],
      employeeNo: `CUS${String(10000 + i)}`,
      position: positions[i % positions.length],
      department: '查验一科',
      skills: skillsMap[skillIdx],
      workHoursThisWeek: randomInt(8, 48),
      maxWorkHours: 48,
      status: statuses[i % statuses.length],
      rank: ranks[skillIdx],
      contact: `138${String(randomInt(10000000, 99999999))}`,
    });
  }
  return officers;
}

export function generateSchedules(officers: Officer[]): Schedule[] {
  const schedules: Schedule[] = [];
  const shifts: ('morning' | 'afternoon' | 'night')[] = ['morning', 'afternoon', 'night'];
  const today = dayjs();
  for (let d = 0; d < 7; d++) {
    const date = today.add(d, 'day');
    officers.forEach((officer, idx) => {
      if (d === 0 && idx % 4 === 3) return;
      schedules.push({
        id: `SCH${d}-${officer.id}`,
        officerId: officer.id,
        officerName: officer.name,
        date: date.format('YYYY-MM-DD'),
        shift: shifts[(idx + d) % 3],
        stations: [],
        isGenerated: true,
      });
    });
  }
  return schedules;
}

export function generateSwapRequests(officers: Officer[], schedules: Schedule[]): SwapRequest[] {
  return [
    {
      id: 'SW001',
      applicantId: officers[0].id,
      applicantName: officers[0].name,
      originalScheduleId: schedules[0].id,
      originalShift: '早班',
      originalDate: schedules[0].date,
      reason: '家中有事，需调班',
      status: 'pending',
      createdTime: dayjs().subtract(2, 'hour').format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      id: 'SW002',
      applicantId: officers[3].id,
      applicantName: officers[3].name,
      targetOfficerId: officers[5].id,
      targetOfficerName: officers[5].name,
      originalScheduleId: schedules[20]?.id || 'SCH-003',
      originalShift: '中班',
      originalDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
      reason: '身体不适',
      status: 'approved',
      createdTime: dayjs().subtract(8, 'hour').format('YYYY-MM-DD HH:mm:ss'),
      approverId: officers[15]?.id,
      approverName: officers[15]?.name,
      approvalTime: dayjs().subtract(6, 'hour').format('YYYY-MM-DD HH:mm:ss'),
      approvalNote: '同意，注意休息',
    },
  ];
}

export function generateRiskRules(): RiskControlRule[] {
  return [
    { id: 'R001', name: '高敏感商品', description: '商品敏感度为"高敏感"', factorType: 'commodity', condition: 'commoditySensitivity == "high_sensitive"', weight: 30, enabled: true },
    { id: 'R002', name: '敏感商品', description: '商品敏感度为"敏感"', factorType: 'commodity', condition: 'commoditySensitivity == "sensitive"', weight: 15, enabled: true },
    { id: 'R003', name: 'C类企业', description: '企业信用等级为C', factorType: 'company', condition: 'companyCredit == "C"', weight: 25, enabled: true },
    { id: 'R004', name: 'B类企业', description: '企业信用等级为B', factorType: 'company', condition: 'companyCredit == "B"', weight: 10, enabled: true },
    { id: 'R005', name: '高价值货物', description: '申报价值超过100万美元', factorType: 'value', condition: 'value > 1000000', weight: 20, enabled: true },
    { id: 'R006', name: '超大数量', description: '数量超过5000件', factorType: 'quantity', condition: 'quantity > 5000', weight: 10, enabled: true },
    { id: 'R007', name: '特定原产国', description: '原产国为高风险国家', factorType: 'country', condition: 'originCountry in ["越南","伊朗","朝鲜"]', weight: 20, enabled: true },
    { id: 'R008', name: '高峰时段', description: '每日到港高峰时段', factorType: 'time', condition: 'peakHour == true', weight: 5, enabled: true },
  ];
}

export function generateDetentionOrders(declarations: Declaration[]): DetentionOrder[] {
  const detained = declarations.filter(d => d.status === 'detained').slice(0, 5);
  return detained.map((dec, idx) => ({
    id: `DET${String(idx + 1).padStart(4, '0')}`,
    declarationId: dec.id,
    declarationNo: dec.declarationNo,
    taskId: `TASK${dec.id}`,
    reason: idx % 3 === 0 ? '发现疑似违禁品' : idx % 3 === 1 ? '申报不实，货证不符' : '需进一步查验，疑似走私',
    basis: '根据《中华人民共和国海关法》第八十五条',
    applicantId: 'OFF0001',
    applicantName: '张伟',
    status: (idx % 3 === 0 ? 'pending' : idx % 3 === 1 ? 'approved' : 'executed') as any,
    approverId: idx !== 0 ? 'OFF0016' : undefined,
    approverName: idx !== 0 ? '高翔' : undefined,
    approvalTime: idx !== 0 ? dayjs().subtract(idx + 1, 'hour').format('YYYY-MM-DD HH:mm:ss') : undefined,
    approvalNote: idx !== 0 ? (idx % 3 === 1 ? '同意扣留，移交缉私部门' : '已执行扣留，货物移送监管仓库') : undefined,
    notarizedForwarder: idx !== 0,
    notarizedInspectionTeam: idx !== 0,
    notarizedTime: idx !== 0 ? dayjs().subtract(idx, 'hour').format('YYYY-MM-DD HH:mm:ss') : undefined,
    createdTime: dayjs().subtract(idx + 2, 'hour').format('YYYY-MM-DD HH:mm:ss'),
  }));
}

export function generateReleaseOrders(declarations: Declaration[]): ReleaseOrder[] {
  const passed = declarations.filter(d => d.status === 'passed').slice(0, 8);
  return passed.map((dec, idx) => ({
    id: `REL${String(idx + 1).padStart(4, '0')}`,
    declarationId: dec.id,
    declarationNo: dec.declarationNo,
    paymentVerified: true,
    paymentRef: `PAY${Date.now()}${idx}`,
    issuedBy: '系统自动签发',
    issuedTime: dayjs().subtract(idx, 'hour').format('YYYY-MM-DD HH:mm:ss'),
    pickupLocation: `港区堆场${randomInt(1, 8)}号提箱点`,
    validUntil: dayjs().add(3, 'day').format('YYYY-MM-DD HH:mm:ss'),
  }));
}

export const initialData = {
  declarations: generateDeclaration(50),
  stations: generateStations(),
  devices: generateDevices(),
  spareParts: generateSpareParts(),
  officers: (() => { const off = generateOfficers(); off[15].rank = 'chief'; off[15].position = '监管科长'; return off; })(),
  riskRules: generateRiskRules(),
};

initialData.maintenanceOrders = generateMaintenanceOrders(initialData.devices);
initialData.schedules = generateSchedules(initialData.officers);
initialData.swapRequests = generateSwapRequests(initialData.officers, initialData.schedules);
initialData.detentionOrders = generateDetentionOrders(initialData.declarations);
initialData.releaseOrders = generateReleaseOrders(initialData.declarations);
