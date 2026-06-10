import { create } from 'zustand';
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
  ReassignRequest,
  RiskLevel,
  InspectionMethod,
  FeeInfo,
} from '../types';
import { initialData } from '../data/mockData';
import dayjs from 'dayjs';

function generateId(prefix: string = ''): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).substring(2, 8)}`.toUpperCase();
}

export interface AppState {
  declarations: Declaration[];
  stations: InspectionStation[];
  devices: Device[];
  spareParts: DeviceSparePart[];
  maintenanceOrders: MaintenanceWorkOrder[];
  officers: Officer[];
  schedules: Schedule[];
  swapRequests: SwapRequest[];
  tasks: InspectionTask[];
  detentionOrders: DetentionOrder[];
  releaseOrders: ReleaseOrder[];
  riskRules: RiskControlRule[];
  reassignRequests: ReassignRequest[];
  currentUser: Officer;

  addDeclaration: (d: Omit<Declaration, 'id' | 'status'>) => void;
  calculateRisk: (declarationId: string) => { score: number; level: RiskLevel; factors: string[] };
  allocateInspection: (declarationId: string) => {
    success: boolean;
    method?: InspectionMethod;
    stationId?: string;
    officerId?: string;
    stationName?: string;
    officerName?: string;
    reason?: string;
  };
  confirmTask: (taskId: string) => void;
  requestReassign: (taskId: string, reason: string) => void;
  approveReassign: (requestId: string, approve: boolean, newOfficerId?: string) => void;
  updateTaskStatus: (taskId: string, status: InspectionTask['status']) => void;
  submitInspectionResult: (taskId: string, result: 'qualified' | 'unqualified' | 'reinspection', findings: string) => void;
  createDetentionOrder: (taskId: string, reason: string, basis: string) => void;
  approveDetention: (orderId: string, approve: boolean, note?: string) => void;
  calculateFee: (declarationId: string) => FeeInfo;
  processPayment: (declarationId: string) => string;
  createReleaseOrder: (declarationId: string) => ReleaseOrder;
  createMaintenanceOrder: (deviceId: string, type: 'preventive' | 'corrective' | 'emergency', description: string) => void;
  autoGenerateMaintenanceFromRuntime: () => { created: number; details: string[] };
  generateWeeklySchedule: () => void;
  submitSwapRequest: (req: Omit<SwapRequest, 'id' | 'status' | 'createdTime'>) => void;
  approveSwap: (requestId: string, approve: boolean, note?: string) => void;
  updateRiskRule: (ruleId: string, updates: Partial<RiskControlRule>) => void;
  addTaskTimeline: (taskId: string, action: string, operator: string, note?: string) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  declarations: initialData.declarations,
  stations: initialData.stations,
  devices: initialData.devices,
  spareParts: initialData.spareParts,
  maintenanceOrders: initialData.maintenanceOrders,
  officers: initialData.officers,
  schedules: initialData.schedules,
  swapRequests: initialData.swapRequests,
  tasks: [],
  detentionOrders: initialData.detentionOrders,
  releaseOrders: initialData.releaseOrders,
  riskRules: initialData.riskRules,
  reassignRequests: [],
  currentUser: initialData.officers[initialData.officers.findIndex(o => o.rank === 'chief') >= 0 ? initialData.officers.findIndex(o => o.rank === 'chief') : 0],

  addDeclaration: (d) => {
    const newDec: Declaration = {
      ...d,
      id: generateId('DEC'),
      status: 'pending',
    };
    set(state => ({ declarations: [newDec, ...state.declarations] }));
  },

  calculateRisk: (declarationId) => {
    const state = get();
    const dec = state.declarations.find(d => d.id === declarationId);
    if (!dec) return { score: 0, level: 'low', factors: [] };

    let score = 0;
    const factors: string[] = [];
    const enabledRules = state.riskRules.filter(r => r.enabled);

    enabledRules.forEach(rule => {
      let triggered = false;
      try {
        switch (rule.factorType) {
          case 'commodity':
            triggered = rule.condition.includes('high_sensitive') && dec.commoditySensitivity === 'high_sensitive'
              || rule.condition.includes('sensitive') && dec.commoditySensitivity === 'sensitive';
            break;
          case 'company':
            triggered = rule.condition.includes('"C"') && dec.companyCredit === 'C'
              || rule.condition.includes('"B"') && dec.companyCredit === 'B';
            break;
          case 'value':
            triggered = dec.value > 1000000;
            break;
          case 'quantity':
            triggered = dec.quantity > 5000;
            break;
          case 'country':
            triggered = ['越南', '伊朗', '朝鲜'].includes(dec.originCountry);
            break;
          case 'time':
            triggered = dec.peakHour;
            break;
        }
      } catch (e) {}

      if (triggered) {
        score += rule.weight;
        factors.push(rule.name);
      }
    });

    let level: RiskLevel;
    if (score >= 50) level = 'high';
    else if (score >= 25) level = 'medium';
    else level = 'low';

    set(s => ({
      declarations: s.declarations.map(d =>
        d.id === declarationId
          ? { ...d, riskScore: score, riskLevel: level, riskFactors: factors, status: 'risk_assessed' }
          : d
      ),
    }));

    return { score, level, factors };
  },

  allocateInspection: (declarationId) => {
    const state = get();
    const dec = state.declarations.find(d => d.id === declarationId);
    if (!dec || !dec.riskLevel) return { success: false, reason: '申报单未找到或尚未完成风险评估' };

    const riskLevel = dec.riskLevel;
    const sensitivity = dec.commoditySensitivity;

    let method: InspectionMethod;
    if (sensitivity === 'high_sensitive') method = 'hazardous';
    else if (riskLevel === 'high') method = 'manual';
    else if (riskLevel === 'medium') method = 'machine';
    else method = 'quick';

    const methodToStationType: Record<InspectionMethod, InspectionMethod[]> = {
      machine: ['machine'],
      manual: ['manual', 'machine'],
      hazardous: ['hazardous'],
      quick: ['quick', 'machine', 'manual'],
    };
    const allowedTypes = methodToStationType[method];

    const methodDeviceType: Record<InspectionMethod, ('xray' | 'radiation' | 'toolkit')[]> = {
      machine: ['xray'],
      manual: ['toolkit'],
      hazardous: ['xray', 'radiation', 'toolkit'],
      quick: [],
    };
    const requiredDeviceTypes = methodDeviceType[method];

    const availableStations: InspectionStation[] = [];
    let stationFailReason = '';

    for (const st of state.stations) {
      if (!allowedTypes.includes(st.type)) continue;
      if (st.status !== 'idle') {
        if (!stationFailReason) {
          stationFailReason = `台位被占用或维保中`;
        }
        continue;
      }

      if (requiredDeviceTypes.length > 0) {
        let deviceOk = true;
        const deviceFailReasons: string[] = [];
        for (const devType of requiredDeviceTypes) {
          const devs = state.devices.filter(d =>
            d.type === devType && d.currentStationId === st.id
          );
          if (devs.length === 0) {
            deviceOk = false;
            deviceFailReasons.push(`${devType === 'xray' ? 'X光机' : devType === 'radiation' ? '辐射探测仪' : '开箱工具'}未安装`);
            continue;
          }
          const availableDev = devs.find(d =>
            d.status === 'running' || d.status === 'standby'
          );
          if (!availableDev) {
            deviceOk = false;
            const unavail = devs.map(d => {
              if (d.status === 'fault') return '故障';
              if (d.status === 'maintenance') return '维保中';
              if (d.status === 'occupied') return '使用中';
              return d.status;
            }).join('/');
            deviceFailReasons.push(`${devType === 'xray' ? 'X光机' : devType === 'radiation' ? '辐射探测仪' : '开箱工具'}${unavail}`);
          }
        }
        if (!deviceOk) {
          if (!stationFailReason) stationFailReason = `${st.name}: ${deviceFailReasons.join('，')}`;
          continue;
        }
      }
      availableStations.push(st);
    }

    if (availableStations.length === 0) {
      const typeNames = allowedTypes.map(t =>
        t === 'machine' ? '机检台' : t === 'manual' ? '人工台' : t === 'hazardous' ? '危化台' : '快速通道'
      ).join('/');
      const reasonParts = [
        `无可用${typeNames}`,
        stationFailReason || `台位全忙（${state.stations.filter(s => s.status !== 'idle').length}/${state.stations.length}台占用）`,
      ];
      if (requiredDeviceTypes.length > 0) {
        const devNames = requiredDeviceTypes.map(t =>
          t === 'xray' ? 'X光机' : t === 'radiation' ? '辐射探测仪' : '开箱工具'
        ).join('/');
        const faultCount = state.devices.filter(d =>
          requiredDeviceTypes.includes(d.type) && (d.status === 'fault' || d.status === 'maintenance' || d.status === 'occupied')
        ).length;
        reasonParts.push(`${devNames}不可用（${faultCount}台故障/维保/占用）`);
      }
      return { success: false, reason: reasonParts.join('；') };
    }

    const station = availableStations[0];

    const skillMap: Record<InspectionMethod, string[]> = {
      machine: ['machine'],
      manual: ['manual'],
      hazardous: ['hazardous'],
      quick: ['machine', 'manual', 'hazardous'],
    };
    const requiredSkills = skillMap[method];

    const availableOfficers = state.officers.filter(o => {
      if (o.status !== 'on_duty') return false;
      if (o.workHoursThisWeek >= o.maxWorkHours) return false;
      return requiredSkills.some(s => (o.skills as string[]).includes(s));
    });

    if (availableOfficers.length === 0) {
      const skillNames = requiredSkills.map(s =>
        s === 'machine' ? '机检' : s === 'manual' ? '人工' : s === 'hazardous' ? '危化品' : s
      ).join('/');
      const busy = state.officers.filter(o => o.status === 'busy').length;
      const overtime = state.officers.filter(o => o.workHoursThisWeek >= o.maxWorkHours).length;
      return {
        success: false,
        reason: `无${skillNames}资质的可用关员（在岗${state.officers.filter(o => o.status === 'on_duty').length}人，忙${busy}人，超工时${overtime}人）`,
      };
    }

    availableOfficers.sort((a, b) => a.workHoursThisWeek - b.workHoursThisWeek);
    const officer = availableOfficers[0];

    const task: InspectionTask = {
      id: generateId('TSK'),
      declarationId: dec.id,
      declarationNo: dec.declarationNo,
      declaration: dec,
      method,
      stationId: station.id,
      stationName: station.name,
      officerId: officer.id,
      officerName: officer.name,
      status: 'pending',
      assignedTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      confirmedByOfficer: false,
      timeline: [
        {
          time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          action: '系统分配任务',
          operator: '系统',
          note: `分配至${station.name}，关员：${officer.name}`,
        },
      ],
    };

    set(s => ({
      declarations: s.declarations.map(d =>
        d.id === declarationId
          ? {
              ...d,
              inspectionMethod: method,
              inspectionStationId: station.id,
              assignedOfficerId: officer.id,
              assignedTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
              status: 'allocated',
            }
          : d
      ),
      stations: s.stations.map(st =>
        st.id === station.id ? { ...st, status: 'occupied', currentDeclarationId: dec.id } : st
      ),
      officers: s.officers.map(o =>
        o.id === officer.id ? { ...o, status: 'busy', currentTaskId: task.id } : o
      ),
      tasks: [task, ...s.tasks],
    }));

    return {
      success: true,
      method,
      stationId: station.id,
      stationName: station.name,
      officerId: officer.id,
      officerName: officer.name,
    };
  },

  confirmTask: (taskId) => {
    set(s => ({
      tasks: s.tasks.map(t =>
        t.id === taskId
          ? {
              ...t,
              confirmedByOfficer: true,
              startedTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
              status: 'machine_inspecting',
              timeline: [
                ...t.timeline,
                { time: dayjs().format('YYYY-MM-DD HH:mm:ss'), action: '关员确认任务', operator: t.officerName },
              ],
            }
          : t
      ),
      declarations: s.declarations.map(d =>
        s.tasks.find(t => t.id === taskId)?.declarationId === d.id
          ? { ...d, status: 'machine_inspecting' }
          : d
      ),
    }));
  },

  requestReassign: (taskId, reason) => {
    const state = get();
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    const req: ReassignRequest = {
      id: generateId('RAR'),
      taskId,
      applicantId: task.officerId,
      applicantName: task.officerName,
      reason,
      status: 'pending',
      createdTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };

    set(s => ({
      reassignRequests: [req, ...s.reassignRequests],
      tasks: s.tasks.map(t =>
        t.id === taskId
          ? {
              ...t,
              reassignedRequest: req,
              timeline: [
                ...t.timeline,
                { time: dayjs().format('YYYY-MM-DD HH:mm:ss'), action: '申请转派', operator: task.officerName, note: reason },
              ],
            }
          : t
      ),
    }));
  },

  approveReassign: (requestId, approve, newOfficerId) => {
    const state = get();
    const req = state.reassignRequests.find(r => r.id === requestId);
    if (!req) return;

    const task = state.tasks.find(t => t.id === req.taskId);
    if (!task) return;

    if (approve && newOfficerId) {
      const newOfficer = state.officers.find(o => o.id === newOfficerId);
      set(s => ({
        reassignRequests: s.reassignRequests.map(r =>
          r.id === requestId
            ? {
                ...r,
                status: 'approved',
                approverId: s.currentUser.id,
                approverName: s.currentUser.name,
                approvalTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                newOfficerId,
                newOfficerName: newOfficer?.name,
              }
            : r
        ),
        tasks: s.tasks.map(t =>
          t.id === req.taskId
            ? {
                ...t,
                officerId: newOfficerId,
                officerName: newOfficer?.name || '',
                reassignedRequest: undefined,
                confirmedByOfficer: false,
                timeline: [
                  ...t.timeline,
                  {
                    time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                    action: '转派审批通过',
                    operator: s.currentUser.name,
                    note: `转派至${newOfficer?.name}`,
                  },
                ],
              }
            : t
        ),
        officers: s.officers.map(o => {
          if (o.id === task.officerId) return { ...o, status: 'on_duty', currentTaskId: undefined };
          if (o.id === newOfficerId) return { ...o, status: 'busy', currentTaskId: task.id };
          return o;
        }),
      }));
    } else {
      set(s => ({
        reassignRequests: s.reassignRequests.map(r =>
          r.id === requestId
            ? {
                ...r,
                status: 'rejected',
                approverId: s.currentUser.id,
                approverName: s.currentUser.name,
                approvalTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
              }
            : r
        ),
        tasks: s.tasks.map(t =>
          t.id === req.taskId
            ? {
                ...t,
                reassignedRequest: undefined,
                timeline: [
                  ...t.timeline,
                  { time: dayjs().format('YYYY-MM-DD HH:mm:ss'), action: '转派审批驳回', operator: s.currentUser.name },
                ],
              }
            : t
        ),
      }));
    }
  },

  updateTaskStatus: (taskId, status) => {
    set(s => ({
      tasks: s.tasks.map(t =>
        t.id === taskId
          ? {
              ...t,
              status,
              timeline: [
                ...t.timeline,
                {
                  time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                  action: `状态更新为${status}`,
                  operator: s.currentUser.name,
                },
              ],
            }
          : t
      ),
      declarations: s.declarations.map(d =>
        s.tasks.find(t => t.id === taskId)?.declarationId === d.id ? { ...d, status } : d
      ),
    }));
  },

  submitInspectionResult: (taskId, result, findings) => {
    const state = get();
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    const inspectionResult = {
      result,
      inspectorId: state.currentUser.id,
      inspectorName: state.currentUser.name,
      completedTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      findings,
      evidencePhotos: [],
      needsReview: result === 'unqualified',
    };

    let newStatus: Declaration['status'];
    if (result === 'qualified') newStatus = 'passed';
    else if (result === 'reinspection') newStatus = 'reviewing';
    else newStatus = 'detained';

    set(s => {
      const updatedStations = newStatus === 'passed' || newStatus === 'detained'
        ? s.stations.map(st => st.id === task.stationId ? { ...st, status: 'idle', currentDeclarationId: undefined } : st)
        : s.stations;
      const updatedOfficers = newStatus === 'passed' || newStatus === 'detained'
        ? s.officers.map(o => o.id === task.officerId ? { ...o, status: 'on_duty', currentTaskId: undefined } : o)
        : s.officers;

      return {
        tasks: s.tasks.map(t =>
          t.id === taskId
            ? {
                ...t,
                status: result === 'qualified' ? 'passed' : result === 'unqualified' ? 'detained' : 'reviewing',
                completedTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                inspectionResult,
                timeline: [
                  ...t.timeline,
                  {
                    time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                    action: `查验完成，结果：${result === 'qualified' ? '合格' : result === 'unqualified' ? '不合格' : '需复验'}`,
                    operator: state.currentUser.name,
                    note: findings,
                  },
                ],
              }
            : t
        ),
        declarations: s.declarations.map(d =>
          d.id === task.declarationId ? { ...d, status: newStatus } : d
        ),
        stations: updatedStations,
        officers: updatedOfficers,
      };
    });
  },

  createDetentionOrder: (taskId, reason, basis) => {
    const state = get();
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    const order: DetentionOrder = {
      id: generateId('DET'),
      declarationId: task.declarationId,
      declarationNo: task.declarationNo,
      taskId,
      reason,
      basis,
      applicantId: state.currentUser.id,
      applicantName: state.currentUser.name,
      status: 'pending',
      createdTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };

    set(s => ({ detentionOrders: [order, ...s.detentionOrders] }));
  },

  approveDetention: (orderId, approve, note) => {
    const state = get();
    set(s => {
      const order = s.detentionOrders.find(o => o.id === orderId);
      if (!order) return {};

      const updatedOrders = s.detentionOrders.map(o =>
        o.id === orderId
          ? {
              ...o,
              status: approve ? 'approved' : 'rejected',
              approverId: s.currentUser.id,
              approverName: s.currentUser.name,
              approvalTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
              approvalNote: note,
              notarizedForwarder: approve,
              notarizedInspectionTeam: approve,
              notarizedTime: approve ? dayjs().format('YYYY-MM-DD HH:mm:ss') : undefined,
            }
          : o
      );

      if (approve) {
        return {
          detentionOrders: updatedOrders,
          declarations: s.declarations.map(d =>
            d.id === order.declarationId ? { ...d, status: 'detained' } : d
          ),
          tasks: s.tasks.map(t =>
            t.id === order.taskId
              ? {
                  ...t,
                  status: 'detained',
                  timeline: [
                    ...t.timeline,
                    {
                      time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                      action: '扣留审批通过',
                      operator: s.currentUser.name,
                      note: note,
                    },
                  ],
                }
              : t
          ),
        };
      }
      return { detentionOrders: updatedOrders };
    });
  },

  calculateFee: (declarationId) => {
    const state = get();
    const dec = state.declarations.find(d => d.id === declarationId);
    if (!dec) return { inspectionFee: 0, lateFee: 0, deposit: 0, total: 0 };

    const inspectionFee = dec.value > 100000 ? 800 : dec.value > 50000 ? 500 : 300;
    const daysLate = Math.max(0, dayjs().diff(dayjs(dec.arrivalTime), 'day') - 3);
    const lateFee = daysLate * 50;
    const deposit = dec.riskLevel === 'high' ? Math.round(dec.value * 0.1 * 7.2) : dec.riskLevel === 'medium' ? Math.round(dec.value * 0.05 * 7.2) : 0;

    const feeInfo: FeeInfo = {
      inspectionFee,
      lateFee,
      deposit,
      total: inspectionFee + lateFee + deposit,
    };

    set(s => ({
      declarations: s.declarations.map(d =>
        d.id === declarationId ? { ...d, feeInfo } : d
      ),
    }));

    return feeInfo;
  },

  processPayment: (declarationId) => {
    const paymentRef = generateId('PAY');
    set(s => ({
      declarations: s.declarations.map(d =>
        d.id === declarationId
          ? {
              ...d,
              feeInfo: {
                ...(d.feeInfo || { inspectionFee: 0, lateFee: 0, deposit: 0, total: 0 }),
                paymentTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                paymentRef,
              },
              paymentStatus: 'paid',
            }
          : d
      ),
    }));
    return paymentRef;
  },

  createReleaseOrder: (declarationId) => {
    const state = get();
    const dec = state.declarations.find(d => d.id === declarationId);
    const order: ReleaseOrder = {
      id: generateId('REL'),
      declarationId,
      declarationNo: dec?.declarationNo || '',
      paymentVerified: true,
      paymentRef: dec?.feeInfo?.paymentRef,
      issuedBy: state.currentUser.name,
      issuedTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      pickupLocation: `港区堆场${Math.floor(Math.random() * 8) + 1}号提箱点`,
      validUntil: dayjs().add(3, 'day').format('YYYY-MM-DD HH:mm:ss'),
    };
    set(s => ({
      releaseOrders: [order, ...s.releaseOrders],
      declarations: s.declarations.map(d => d.id === declarationId ? { ...d, status: 'passed' } : d),
    }));
    return order;
  },

  createMaintenanceOrder: (deviceId, type, description) => {
    const state = get();
    const device = state.devices.find(d => d.id === deviceId);
    const teamMap: Record<string, string> = {
      xray: 'TEAM1', radiation: 'TEAM2', toolkit: 'TEAM3',
    };
    const teamId = teamMap[device?.type || 'xray'];
    const teamNames: Record<string, string> = {
      TEAM1: 'X光机维修组', TEAM2: '辐射探测维修组', TEAM3: '开箱工具维修组',
    };
    const order: MaintenanceWorkOrder = {
      id: generateId('WO'),
      title: `${device?.name || '设备'}-${description}`,
      deviceId,
      deviceName: device?.name || '',
      type,
      priority: type === 'emergency' ? 'high' : type === 'corrective' ? 'medium' : 'low',
      description,
      teamId,
      teamName: teamNames[teamId],
      status: 'pending',
      createdTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      usedParts: [],
    };
    set(s => ({
      maintenanceOrders: [order, ...s.maintenanceOrders],
      devices: s.devices.map(d => d.id === deviceId ? { ...d, status: 'maintenance', workOrderId: order.id } : d),
    }));
  },

  autoGenerateMaintenanceFromRuntime: () => {
    const state = get();
    const createdOrders: MaintenanceWorkOrder[] = [];
    const details: string[] = [];
    const runThresholds: Record<string, number> = {
      xray: 500, radiation: 1000, toolkit: 300,
    };
    const teamMap: Record<string, string> = { xray: 'TEAM1', radiation: 'TEAM2', toolkit: 'TEAM3' };
    const teamNames: Record<string, string> = { TEAM1: 'X光机维修组', TEAM2: '辐射探测维修组', TEAM3: '开箱工具维修组' };
    const deviceIdsNeedingWork: string[] = [];

    for (const device of state.devices) {
      if (device.status === 'maintenance' || device.status === 'fault') continue;
      if (state.maintenanceOrders.some(o => o.deviceId === device.id && o.status !== 'completed')) continue;

      const threshold = runThresholds[device.type];
      const exceed = device.runHours >= threshold;
      const daysToMaint = dayjs(device.nextMaintenance).diff(dayjs(), 'day');
      const overdue = daysToMaint <= 0;

      if (exceed || overdue) {
        let reason = '';
        if (exceed && overdue) {
          reason = `累计运行${device.runHours}h超过阈值${threshold}h，且维保已逾期${-daysToMaint}天`;
        } else if (exceed) {
          reason = `累计运行${device.runHours}h，超过运行阈值${threshold}h`;
        } else {
          reason = `维保计划已逾期${-daysToMaint}天`;
        }

        const woType: 'preventive' | 'corrective' = device.healthScore < 50 ? 'corrective' : 'preventive';
        const priority: 'high' | 'medium' | 'low' =
          device.healthScore < 50 ? 'high' :
          device.runHours >= threshold * 1.2 || overdue ? 'medium' : 'low';
        const teamId = teamMap[device.type];
        const order: MaintenanceWorkOrder = {
          id: generateId('WO'),
          title: `${device.name}-自动维保工单`,
          deviceId: device.id,
          deviceName: device.name,
          type: woType,
          priority,
          description: `系统根据运行时长自动生成：${reason}`,
          teamId,
          teamName: teamNames[teamId],
          status: 'pending',
          createdTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          usedParts: [],
        };
        createdOrders.push(order);
        deviceIdsNeedingWork.push(device.id);
        const priorityName = priority === 'high' ? '高' : priority === 'medium' ? '中' : '低';
        details.push(`${device.name}：${reason} → 分配${teamNames[teamId]}，优先级${priorityName}`);
      }
    }

    if (createdOrders.length > 0) {
      set(s => ({
        maintenanceOrders: [...createdOrders, ...s.maintenanceOrders],
        devices: s.devices.map(d =>
          deviceIdsNeedingWork.includes(d.id)
            ? { ...d, status: 'maintenance' as const, workOrderId: createdOrders.find(o => o.deviceId === d.id)?.id }
            : d
        ),
      }));
    }

    return { created: createdOrders.length, details };
  },

  generateWeeklySchedule: () => {
    const state = get();
    const shifts: ('morning' | 'afternoon' | 'night')[] = ['morning', 'afternoon', 'night'];
    const shiftHours: Record<string, number> = { morning: 8, afternoon: 8, night: 8 };
    const stationTypeByShift: Record<string, InspectionMethod> = {
      morning: 'machine', afternoon: 'manual', night: 'quick',
    };
    const newSchedules: Schedule[] = [];
    const today = dayjs();
    const workHoursMap: Record<string, number> = {};

    state.officers.forEach(o => {
      workHoursMap[o.id] = Math.min(o.workHoursThisWeek || 0, o.maxWorkHours - 1);
    });

    const skillToStationMap: Record<string, InspectionMethod[]> = {
      machine: ['machine', 'quick'],
      manual: ['manual', 'quick'],
      hazardous: ['hazardous', 'machine', 'manual', 'quick'],
      review: ['machine', 'manual', 'quick'],
      supervisor: ['machine', 'manual', 'hazardous', 'quick'],
    };

    const getStationForShift = (shift: string, officerSkills: string[]): InspectionMethod => {
      if (shift === 'morning') {
        if (officerSkills.includes('machine')) return 'machine';
        if (officerSkills.includes('hazardous')) return 'hazardous';
        return 'quick';
      } else if (shift === 'afternoon') {
        if (officerSkills.includes('manual')) return 'manual';
        if (officerSkills.includes('machine')) return 'machine';
        return 'quick';
      } else {
        if (officerSkills.includes('machine') || officerSkills.includes('manual')) return 'quick';
        return 'quick';
      }
    };

    const stationNames: Record<InspectionMethod, string[]> = {
      machine: ['机检台1', '机检台2', '机检台3'],
      manual: ['人工台1', '人工台2', '人工台3'],
      hazardous: ['危化品查验台'],
      quick: ['快速通道1', '快速通道2'],
    };

    for (let d = 0; d < 7; d++) {
      const date = today.add(d, 'day');
      const dateStr = date.format('YYYY-MM-DD');
      const isWeekend = d >= 5;

      shifts.forEach(shift => {
        const shiftSkillPriority = shift === 'morning' ? ['machine', 'hazardous', 'manual', 'review', 'supervisor']
          : shift === 'afternoon' ? ['manual', 'hazardous', 'machine', 'review', 'supervisor']
          : ['machine', 'manual', 'hazardous', 'review', 'supervisor'];
        const needed = isWeekend && shift === 'night' ? 1 : shift === 'morning' || shift === 'afternoon' ? 3 : 2;

        const eligible: Officer[] = [];
        for (const skill of shiftSkillPriority) {
          state.officers
            .filter(o =>
              (o.skills as string[]).includes(skill) &&
              o.status !== 'leave' &&
              workHoursMap[o.id] + shiftHours[shift] <= o.maxWorkHours &&
              !newSchedules.some(s => s.officerId === o.id && s.date === dateStr)
            )
            .forEach(o => {
              if (!eligible.find(e => e.id === o.id)) eligible.push(o);
            });
          if (eligible.length >= needed) break;
        }

        eligible.slice(0, needed).forEach(officer => {
          const stationType = getStationForShift(shift, officer.skills as string[]);
          const stations = stationNames[stationType];
          const usedStationsForShift = newSchedules
            .filter(s => s.date === dateStr && s.shift === shift)
            .flatMap(s => s.stations);
          const availableStation = stations.find(s => !usedStationsForShift.includes(s)) || stations[0];

          newSchedules.push({
            id: `SCH-${dateStr}-${shift}-${officer.id}`,
            officerId: officer.id,
            officerName: officer.name,
            date: dateStr,
            shift,
            stations: [availableStation],
            isGenerated: true,
          });
          workHoursMap[officer.id] += shiftHours[shift];
        });
      });
    }

    const updatedOfficers = state.officers.map(o => ({
      ...o,
      workHoursThisWeek: Math.min(workHoursMap[o.id], o.maxWorkHours),
    }));

    set({ schedules: newSchedules, officers: updatedOfficers });
  },

  submitSwapRequest: (req) => {
    const swapReq: SwapRequest = {
      ...req,
      id: generateId('SW'),
      status: 'pending',
      createdTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    set(s => ({ swapRequests: [swapReq, ...s.swapRequests] }));
  },

  approveSwap: (requestId, approve, note) => {
    const state = get();
    const req = state.swapRequests.find(r => r.id === requestId);
    if (!req) return;

    set(s => ({
      swapRequests: s.swapRequests.map(r =>
        r.id === requestId
          ? {
              ...r,
              status: approve ? 'approved' : 'rejected',
              approverId: s.currentUser.id,
              approverName: s.currentUser.name,
              approvalTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
              approvalNote: note,
            }
          : r
      ),
      schedules: approve && req.targetOfficerId
        ? s.schedules.map(sch => {
            if (sch.id === req.originalScheduleId) {
              return { ...sch, officerId: req.targetOfficerId!, officerName: req.targetOfficerName! };
            }
            return sch;
          })
        : s.schedules,
    }));
  },

  updateRiskRule: (ruleId, updates) => {
    set(s => ({
      riskRules: s.riskRules.map(r => (r.id === ruleId ? { ...r, ...updates } : r)),
    }));
  },

  addTaskTimeline: (taskId, action, operator, note) => {
    set(s => ({
      tasks: s.tasks.map(t =>
        t.id === taskId
          ? {
              ...t,
              timeline: [
                ...t.timeline,
                { time: dayjs().format('YYYY-MM-DD HH:mm:ss'), action, operator, note },
              ],
            }
          : t
      ),
    }));
  },
}));
