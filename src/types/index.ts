export type DeclarationStatus =
  | 'pending'
  | 'risk_assessed'
  | 'allocated'
  | 'inspecting'
  | 'machine_inspecting'
  | 'unpacking'
  | 'reviewing'
  | 'passed'
  | 'detained';

export type InspectionStatus =
  | 'pending'
  | 'machine_inspecting'
  | 'unpacking'
  | 'reviewing'
  | 'passed'
  | 'detained';

export type InspectionMethod = 'machine' | 'manual' | 'hazardous' | 'quick';

export type RiskLevel = 'high' | 'medium' | 'low';

export type CreditLevel = 'AAA' | 'AA' | 'A' | 'B' | 'C';

export interface Declaration {
  id: string;
  declarationNo: string;
  declareTime: string;
  declareCompany: string;
  companyCredit: CreditLevel;
  commodityCode: string;
  commodityName: string;
  commoditySensitivity: 'normal' | 'sensitive' | 'high_sensitive';
  quantity: number;
  unit: string;
  value: number;
  currency: string;
  originCountry: string;
  destination: string;
  customsBroker: string;
  containerNo: string;
  arrivalTime: string;
  peakHour: boolean;
  riskScore?: number;
  riskLevel?: RiskLevel;
  riskFactors?: string[];
  inspectionMethod?: InspectionMethod;
  inspectionStationId?: string;
  assignedOfficerId?: string;
  assignedTime?: string;
  status: DeclarationStatus;
  feeInfo?: FeeInfo;
  paymentStatus?: 'unpaid' | 'paid' | 'partial';
  note?: string;
}

export interface FeeInfo {
  inspectionFee: number;
  lateFee: number;
  deposit: number;
  total: number;
  paymentTime?: string;
  paymentRef?: string;
}

export interface InspectionStation {
  id: string;
  name: string;
  type: InspectionMethod;
  status: 'idle' | 'occupied' | 'maintenance';
  currentDeclarationId?: string;
  xRayDeviceId?: string;
  radiationDeviceId?: string;
  position: { row: number; col: number };
  capacity: number;
}

export type DeviceType = 'xray' | 'radiation' | 'toolkit';

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  model: string;
  status: 'running' | 'occupied' | 'standby' | 'maintenance' | 'fault';
  runHours: number;
  lastMaintenance: string;
  nextMaintenance: string;
  currentStationId?: string;
  workOrderId?: string;
  healthScore: number;
  location: string;
}

export interface DeviceSparePart {
  id: string;
  name: string;
  model: string;
  deviceType: DeviceType;
  stock: number;
  safeStock: number;
  unit: string;
  lastRestock: string;
  supplier: string;
}

export interface MaintenanceWorkOrder {
  id: string;
  title: string;
  deviceId: string;
  deviceName: string;
  type: 'preventive' | 'corrective' | 'emergency';
  priority: 'high' | 'medium' | 'low';
  description: string;
  teamId: string;
  teamName?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  createdTime: string;
  assignedTime?: string;
  completedTime?: string;
  usedParts: { partId: string; partName: string; quantity: number }[];
  note?: string;
}

export type OfficerSkill = 'machine' | 'manual' | 'hazardous' | 'review' | 'supervisor';

export interface Officer {
  id: string;
  name: string;
  employeeNo: string;
  position: string;
  department: string;
  skills: OfficerSkill[];
  workHoursThisWeek: number;
  maxWorkHours: number;
  status: 'on_duty' | 'off_duty' | 'leave' | 'busy';
  currentTaskId?: string;
  rank: 'junior' | 'senior' | 'supervisor' | 'chief';
  avatar?: string;
  contact: string;
}

export interface Schedule {
  id: string;
  officerId: string;
  officerName: string;
  date: string;
  shift: 'morning' | 'afternoon' | 'night';
  stations: string[];
  isGenerated: boolean;
  swapRequestId?: string;
}

export interface SwapRequest {
  id: string;
  applicantId: string;
  applicantName: string;
  targetOfficerId?: string;
  targetOfficerName?: string;
  originalScheduleId: string;
  originalShift: string;
  originalDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdTime: string;
  approverId?: string;
  approverName?: string;
  approvalTime?: string;
  approvalNote?: string;
}

export interface InspectionTask {
  id: string;
  declarationId: string;
  declarationNo: string;
  declaration: Declaration;
  method: InspectionMethod;
  stationId: string;
  stationName: string;
  officerId: string;
  officerName: string;
  status: InspectionStatus;
  assignedTime: string;
  startedTime?: string;
  completedTime?: string;
  confirmedByOfficer: boolean;
  reassignedRequest?: ReassignRequest;
  timeline: TaskTimelineItem[];
  machineScanData?: MachineScanData;
  inspectionResult?: InspectionResult;
}

export interface ReassignRequest {
  id: string;
  taskId: string;
  applicantId: string;
  applicantName: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdTime: string;
  approverId?: string;
  approverName?: string;
  approvalTime?: string;
  newOfficerId?: string;
  newOfficerName?: string;
}

export interface TaskTimelineItem {
  time: string;
  action: string;
  operator: string;
  note?: string;
}

export interface MachineScanData {
  scanTime: string;
  deviceId: string;
  anomalies: ScanAnomaly[];
  hasAlert: boolean;
  alertLevel: 'none' | 'suspicious' | 'high';
  scanImageData: string;
}

export interface ScanAnomaly {
  id: string;
  type: 'contraband' | 'undeclared_goods' | 'suspicious_shape' | 'radiation' | 'density';
  description: string;
  confidence: number;
  location: string;
  highlighted: boolean;
}

export interface InspectionResult {
  result: 'qualified' | 'unqualified' | 'reinspection';
  inspectorId: string;
  inspectorName: string;
  completedTime: string;
  findings: string;
  evidencePhotos: string[];
  needsReview: boolean;
  reviewedBy?: string;
  reviewedTime?: string;
  reviewNote?: string;
}

export interface DetentionOrder {
  id: string;
  declarationId: string;
  declarationNo: string;
  taskId: string;
  reason: string;
  basis: string;
  applicantId: string;
  applicantName: string;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  approverId?: string;
  approverName?: string;
  approvalTime?: string;
  approvalNote?: string;
  notarizedForwarder: boolean;
  notarizedInspectionTeam: boolean;
  notarizedTime?: string;
  createdTime: string;
}

export interface ReleaseOrder {
  id: string;
  declarationId: string;
  declarationNo: string;
  paymentVerified: boolean;
  paymentRef?: string;
  issuedBy: string;
  issuedTime: string;
  pickupLocation: string;
  validUntil: string;
}

export interface StatisticsReport {
  period: string;
  startDate: string;
  endDate: string;
  totalDeclarations: number;
  inspectedCount: number;
  inspectionRate: number;
  seizureCount: number;
  seizureRate: number;
  avgClearanceTime: number;
  byCommodity: CommodityStat[];
  byCompany: CompanyStat[];
  byOfficer: OfficerStat[];
  byDate: DateStat[];
}

export interface CommodityStat {
  commodityCode: string;
  commodityName: string;
  count: number;
  inspected: number;
  seized: number;
  rate: number;
}

export interface CompanyStat {
  companyName: string;
  count: number;
  inspected: number;
  seized: number;
  rate: number;
}

export interface OfficerStat {
  officerId: string;
  officerName: string;
  tasksCount: number;
  avgTime: number;
  seized: number;
}

export interface DateStat {
  date: string;
  count: number;
  inspected: number;
  seized: number;
}

export interface RiskControlRule {
  id: string;
  name: string;
  description: string;
  factorType: 'commodity' | 'country' | 'company' | 'value' | 'quantity' | 'time';
  condition: string;
  weight: number;
  enabled: boolean;
}
