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
  allocateInspection: (declarationId: string) => { method: InspectionMethod; stationId: string; officerId: string } | null;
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
    if (!dec || !dec.riskLevel) return null;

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

    const availableStations = state.stations.filter(
      s => s.status === 'idle' && allowedTypes.includes(s.type)
    );
    if (availableStations.length === 0) return null;

    const station = availableStations[0];

    const skillMap: Record<InspectionMethod, string[]> = {
      machine: ['machine'],
      manual: ['manual'],
      hazardous: ['hazardous'],
      quick: ['machine', 'manual'],
    };
    const requiredSkills = skillMap[method];

    const availableOfficers = state.officers.filter(o => {
      if (o.status !== 'on_duty') return false;
      if (o.workHoursThisWeek >= o.maxWorkHours) return false;
      return requiredSkills.some(s => (o.skills as string[]).includes(s));
    });
    if (availableOfficers.length === 0) return null;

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

    return { method, stationId: station.id, officerId: officer.id };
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
    const order: MaintenanceWorkOrder = {
      id: generateId('WO'),
      title: `${device?.name || '设备'}-${description}`,
      deviceId,
      deviceName: device?.name || '',
      type,
      priority: type === 'emergency' ? 'high' : type === 'corrective' ? 'medium' : 'low',
      description,
      teamId: `TEAM${Math.floor(Math.random() * 3) + 1}`,
      status: 'pending',
      createdTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      usedParts: [],
    };
    set(s => ({
      maintenanceOrders: [order, ...s.maintenanceOrders],
      devices: s.devices.map(d => d.id === deviceId ? { ...d, status: 'maintenance', workOrderId: order.id } : d),
    }));
  },

  generateWeeklySchedule: () => {
    const state = get();
    const shifts: ('morning' | 'afternoon' | 'night')[] = ['morning', 'afternoon', 'night'];
    const newSchedules: Schedule[] = [];
    const today = dayjs();

    for (let d = 0; d < 7; d++) {
      const date = today.add(d, 'day');
      state.officers.forEach((officer, idx) => {
        if (officer.status === 'leave' && d < 2) return;
        newSchedules.push({
          id: `SCH${d}-${officer.id}-${Date.now()}`,
          officerId: officer.id,
          officerName: officer.name,
          date: date.format('YYYY-MM-DD'),
          shift: shifts[(idx + d + Math.floor(Math.random() * 3)) % 3],
          stations: [],
          isGenerated: true,
        });
      });
    }
    set({ schedules: newSchedules });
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
