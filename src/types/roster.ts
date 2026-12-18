export type DutyCode = 'M' | 'E' | 'N' | 'O' | 'CL' | 'CCL' | 'EL' | 'ML';

export type DutyCategory = 'shift' | 'off' | 'leave';

export interface DutyDefinition {
  code: DutyCode;
  label: string;
  shortLabel: string;
  category: DutyCategory;
  bgHex: string;
  textHex: string;
  borderHex: string;
  accentHex: string;
  pdfFillRgb: [number, number, number];
  pdfTextRgb: [number, number, number];
}

export const DUTY_DEFINITIONS: DutyDefinition[] = [
  {
    code: 'M',
    label: 'Morning Shift',
    shortLabel: 'Morning',
    category: 'shift',
    bgHex: '#DBEAFE',
    textHex: '#1E40AF',
    borderHex: '#93C5FD',
    accentHex: '#2563EB',
    pdfFillRgb: [219, 234, 254],
    pdfTextRgb: [30, 64, 175],
  },
  {
    code: 'E',
    label: 'Evening Shift',
    shortLabel: 'Evening',
    category: 'shift',
    bgHex: '#FFEDD5',
    textHex: '#9A3412',
    borderHex: '#FDBA74',
    accentHex: '#EA580C',
    pdfFillRgb: [255, 237, 213],
    pdfTextRgb: [154, 52, 18],
  },
  {
    code: 'N',
    label: 'Night Shift',
    shortLabel: 'Night',
    category: 'shift',
    bgHex: '#F3E8FF',
    textHex: '#6B21A8',
    borderHex: '#D8B4FE',
    accentHex: '#7C3AED',
    pdfFillRgb: [243, 232, 255],
    pdfTextRgb: [107, 33, 168],
  },
  {
    code: 'O',
    label: 'Normal Off',
    shortLabel: 'Off',
    category: 'off',
    bgHex: '#F3F4F6',
    textHex: '#374151',
    borderHex: '#D1D5DB',
    accentHex: '#6B7280',
    pdfFillRgb: [243, 244, 246],
    pdfTextRgb: [55, 65, 81],
  },
  {
    code: 'CL',
    label: 'Casual Leave',
    shortLabel: 'Casual Lv',
    category: 'leave',
    bgHex: '#DCFCE7',
    textHex: '#166534',
    borderHex: '#86EFAC',
    accentHex: '#16A34A',
    pdfFillRgb: [220, 252, 231],
    pdfTextRgb: [22, 101, 52],
  },
  {
    code: 'CCL',
    label: 'Compensatory Casual Leave',
    shortLabel: 'Comp Lv',
    category: 'leave',
    bgHex: '#CCFBF1',
    textHex: '#115E59',
    borderHex: '#5EEAD4',
    accentHex: '#0D9488',
    pdfFillRgb: [204, 251, 241],
    pdfTextRgb: [17, 94, 89],
  },
  {
    code: 'EL',
    label: 'Earned Leave',
    shortLabel: 'Earned Lv',
    category: 'leave',
    bgHex: '#FEF3C7',
    textHex: '#92400E',
    borderHex: '#FCD34D',
    accentHex: '#D97706',
    pdfFillRgb: [254, 243, 199],
    pdfTextRgb: [146, 64, 14],
  },
  {
    code: 'ML',
    label: 'Medical Leave',
    shortLabel: 'Medical Lv',
    category: 'leave',
    bgHex: '#FFE4E6',
    textHex: '#9F1239',
    borderHex: '#FDA4AF',
    accentHex: '#E11D48',
    pdfFillRgb: [255, 228, 230],
    pdfTextRgb: [159, 18, 57],
  },
];

export const DUTY_MAP: Record<DutyCode, DutyDefinition> = DUTY_DEFINITIONS.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<DutyCode, DutyDefinition>
);

export const VALID_DUTY_CODES = new Set<DutyCode>(DUTY_DEFINITIONS.map((d) => d.code));

export interface StaffMember {
  id: string;
  employeeId: string;
  name: string;
  role: string;
  department: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  deactivatedAt?: string;
}

export interface RosterStaffSnapshot {
  staffId: string;
  employeeId: string;
  name: string;
  role: string;
  department: string;
  activeAtSnapshot: boolean;
}

export type RosterAssignments = Record<string, Record<number, DutyCode>>;

export type RosterStatus = 'draft' | 'published';

export interface MonthlyRoster {
  id: string; // Format: YYYY-MM
  year: number;
  month: number; // 1-12
  status: RosterStatus;
  staffSnapshots: RosterStaffSnapshot[];
  assignments: RosterAssignments;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface AuditSwapPartner {
  staffId: string;
  employeeId: string;
  staffName: string;
  day: number;
  dateIso: string;
  previousCode: DutyCode | null;
  newCode: DutyCode | null;
}

export interface AuditLogEntry {
  id: string;
  rosterId: string;
  year: number;
  month: number;
  day: number;
  dateIso: string;
  staffId: string;
  employeeId: string;
  staffName: string;
  previousCode: DutyCode | null;
  newCode: DutyCode | null;
  timestamp: string;
  actionType?: 'edit' | 'swap';
  swapId?: string;
  swapPartner?: AuditSwapPartner;
  summaryText?: string;
}

export interface AppSettings {
  organizationName: string;
  defaultPreparedBy: string;
  logoDataUrl: string | null;
  pinEnabled: boolean;
  pinHash: string | null;
  updatedAt: string;
}

export type PageKey =
  | 'dashboard'
  | 'roster'
  | 'staff'
  | 'daily'
  | 'monthly'
  | 'reports'
  | 'history'
  | 'settings';
