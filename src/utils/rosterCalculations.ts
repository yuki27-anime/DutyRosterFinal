import {
  DutyCode,
  MonthlyRoster,
  RosterStaffSnapshot,
  StaffMember,
  VALID_DUTY_CODES,
} from '../types/roster';

export interface CalendarDayInfo {
  day: number;
  dateIso: string;
  weekdayShort: string;
  weekdayFull: string;
  isSunday: boolean;
}

export interface EmployeeMonthlyStats {
  staff: RosterStaffSnapshot;
  M: number;
  E: number;
  N: number;
  O: number;
  sundayOff: number; // Strictly a subset of O falling on actual calendar Sundays
  EL: number;
  CL: number;
  CCL: number;
  ML: number;
  totalShifts: number;
  totalLeaves: number;
  assignedDays: number;
  unassignedDays: number;
}

export interface DailyShiftAnalysisRow {
  day: number;
  dateIso: string;
  weekdayShort: string;
  weekdayFull: string;
  isSunday: boolean;
  M: number;
  E: number;
  N: number;
  totalWorkingShifts: number;
  O: number;
  EL: number;
  CL: number;
  CCL: number;
  ML: number;
  totalLeaves: number;
  morningStaff: RosterStaffSnapshot[];
  eveningStaff: RosterStaffSnapshot[];
  nightStaff: RosterStaffSnapshot[];
  offStaff: RosterStaffSnapshot[];
  leaveStaff: Array<{ staff: RosterStaffSnapshot; code: DutyCode }>;
  unassignedStaff: RosterStaffSnapshot[];
}

export interface RosterSummaryTotals {
  rosterId: string;
  year: number;
  month: number;
  monthLabel: string;
  daysInMonth: number;
  sundayCount: number;
  staffCount: number;
  totalCells: number;
  filledCells: number;
  incompleteCells: number;
  completionPercent: number;
  M: number;
  E: number;
  N: number;
  O: number;
  sundayOff: number; // Subset of O
  EL: number;
  CL: number;
  CCL: number;
  ML: number;
  totalLeaves: number;
  employeeStats: EmployeeMonthlyStats[];
  dailyStats: DailyShiftAnalysisRow[];
  calendarDays: CalendarDayInfo[];
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function formatRosterId(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function formatMonthYear(year: number, month: number): string {
  const name = MONTH_NAMES[month - 1] ?? `Month ${month}`;
  return `${name} ${year}`;
}

export function getMonthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? `Month ${month}`;
}

export function formatDayMonthShort(day: number, month: number): string {
  const monthShort = (MONTH_NAMES[month - 1] ?? '').slice(0, 3);
  return `${String(day).padStart(2, '0')} ${monthShort}`;
}

/**
 * Automatically handles 28, 29 (leap year), 30, and 31 day months.
 * month is 1-indexed (1 = January, 12 = December).
 */
export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getMonthCalendarDays(year: number, month: number): CalendarDayInfo[] {
  const totalDays = getDaysInMonth(year, month);
  const days: CalendarDayInfo[] = [];
  const mm = String(month).padStart(2, '0');

  for (let day = 1; day <= totalDays; day++) {
    const date = new Date(year, month - 1, day);
    const dayOfWeek = date.getDay(); // 0 = Sunday
    const dd = String(day).padStart(2, '0');
    days.push({
      day,
      dateIso: `${year}-${mm}-${dd}`,
      weekdayShort: WEEKDAY_SHORT[dayOfWeek],
      weekdayFull: WEEKDAY_FULL[dayOfWeek],
      isSunday: dayOfWeek === 0,
    });
  }
  return days;
}

/**
 * Single centralized employee calculation.
 * CRITICAL SUNDAY OFF RULE:
 * - Total O counts ALL 'O' assignments for the employee.
 * - sundayOff is strictly a SUBSET of Total O: only counted when code === 'O' AND day is an actual calendar Sunday.
 * - Never add sundayOff to O. Never count M, E, N, or leaves as sundayOff.
 */
export function calculateEmployeeMonthlyStats(
  staff: RosterStaffSnapshot,
  staffAssignments: Record<number, DutyCode> | undefined,
  calendarDays: CalendarDayInfo[]
): EmployeeMonthlyStats {
  let M = 0;
  let E = 0;
  let N = 0;
  let O = 0;
  let sundayOff = 0;
  let EL = 0;
  let CL = 0;
  let CCL = 0;
  let ML = 0;
  let assignedDays = 0;

  for (const calDay of calendarDays) {
    const code = staffAssignments?.[calDay.day];
    if (!code || !VALID_DUTY_CODES.has(code)) {
      continue;
    }
    assignedDays += 1;
    switch (code) {
      case 'M':
        M += 1;
        break;
      case 'E':
        E += 1;
        break;
      case 'N':
        N += 1;
        break;
      case 'O':
        O += 1;
        if (calDay.isSunday) {
          sundayOff += 1;
        }
        break;
      case 'EL':
        EL += 1;
        break;
      case 'CL':
        CL += 1;
        break;
      case 'CCL':
        CCL += 1;
        break;
      case 'ML':
        ML += 1;
        break;
    }
  }

  const totalShifts = M + E + N;
  const totalLeaves = EL + CL + CCL + ML;
  const unassignedDays = Math.max(0, calendarDays.length - assignedDays);

  return {
    staff,
    M,
    E,
    N,
    O,
    sundayOff,
    EL,
    CL,
    CCL,
    ML,
    totalShifts,
    totalLeaves,
    assignedDays,
    unassignedDays,
  };
}

/**
 * Single centralized daily shift analysis calculation.
 * Excludes O and all leaves (CL, CCL, EL, ML) from M/E/N working shift counts.
 */
export function calculateDailyAnalysis(
  roster: MonthlyRoster,
  calendarDays: CalendarDayInfo[]
): DailyShiftAnalysisRow[] {
  return calendarDays.map((calDay) => {
    const morningStaff: RosterStaffSnapshot[] = [];
    const eveningStaff: RosterStaffSnapshot[] = [];
    const nightStaff: RosterStaffSnapshot[] = [];
    const offStaff: RosterStaffSnapshot[] = [];
    const leaveStaff: Array<{ staff: RosterStaffSnapshot; code: DutyCode }> = [];
    const unassignedStaff: RosterStaffSnapshot[] = [];

    for (const staff of roster.staffSnapshots) {
      const code = roster.assignments[staff.staffId]?.[calDay.day];
      if (!code || !VALID_DUTY_CODES.has(code)) {
        unassignedStaff.push(staff);
        continue;
      }
      if (code === 'M') {
        morningStaff.push(staff);
      } else if (code === 'E') {
        eveningStaff.push(staff);
      } else if (code === 'N') {
        nightStaff.push(staff);
      } else if (code === 'O') {
        offStaff.push(staff);
      } else {
        leaveStaff.push({ staff, code });
      }
    }

    const M = morningStaff.length;
    const E = eveningStaff.length;
    const N = nightStaff.length;
    const O = offStaff.length;

    let EL = 0;
    let CL = 0;
    let CCL = 0;
    let ML = 0;
    for (const lv of leaveStaff) {
      if (lv.code === 'EL') EL += 1;
      else if (lv.code === 'CL') CL += 1;
      else if (lv.code === 'CCL') CCL += 1;
      else if (lv.code === 'ML') ML += 1;
    }
    const totalLeaves = EL + CL + CCL + ML;

    return {
      day: calDay.day,
      dateIso: calDay.dateIso,
      weekdayShort: calDay.weekdayShort,
      weekdayFull: calDay.weekdayFull,
      isSunday: calDay.isSunday,
      M,
      E,
      N,
      totalWorkingShifts: M + E + N,
      O,
      EL,
      CL,
      CCL,
      ML,
      totalLeaves,
      morningStaff,
      eveningStaff,
      nightStaff,
      offStaff,
      leaveStaff,
      unassignedStaff,
    };
  });
}

/**
 * Resolves roster staff snapshots against the live staff directory:
 * - For active staff members, always prefers current name, employeeId, role, and department.
 * - For deactivated or deleted historical staff, falls back to the saved snapshot.
 */
export function resolveRosterStaffSnapshots(
  roster: MonthlyRoster,
  staffList?: StaffMember[]
): MonthlyRoster {
  if (!staffList || staffList.length === 0) {
    return roster;
  }
  const staffById = new Map<string, StaffMember>();
  for (const member of staffList) {
    staffById.set(member.id, member);
  }

  const resolvedSnapshots = roster.staffSnapshots.map((snap) => {
    const live = staffById.get(snap.staffId);
    if (live && live.active) {
      return {
        ...snap,
        employeeId: live.employeeId,
        name: live.name,
        role: live.role,
        department: live.department,
      };
    }
    return snap;
  });

  return {
    ...roster,
    staffSnapshots: resolvedSnapshots,
  };
}

/**
 * Master centralized calculation engine used across Dashboard, Daily Analysis,
 * Monthly Analysis, History previews, and Vector PDF Reports.
 */
export function calculateRosterSummary(
  roster: MonthlyRoster,
  staffList?: StaffMember[]
): RosterSummaryTotals {
  const resolvedRoster = resolveRosterStaffSnapshots(roster, staffList);
  const calendarDays = getMonthCalendarDays(resolvedRoster.year, resolvedRoster.month);
  const daysInMonth = calendarDays.length;
  const sundayCount = calendarDays.filter((d) => d.isSunday).length;

  const employeeStats = resolvedRoster.staffSnapshots.map((staff) =>
    calculateEmployeeMonthlyStats(staff, resolvedRoster.assignments[staff.staffId], calendarDays)
  );

  const dailyStats = calculateDailyAnalysis(resolvedRoster, calendarDays);

  let M = 0;
  let E = 0;
  let N = 0;
  let O = 0;
  let sundayOff = 0;
  let EL = 0;
  let CL = 0;
  let CCL = 0;
  let ML = 0;
  let filledCells = 0;

  for (const emp of employeeStats) {
    M += emp.M;
    E += emp.E;
    N += emp.N;
    O += emp.O;
    sundayOff += emp.sundayOff;
    EL += emp.EL;
    CL += emp.CL;
    CCL += emp.CCL;
    ML += emp.ML;
    filledCells += emp.assignedDays;
  }

  const totalCells = roster.staffSnapshots.length * daysInMonth;
  const incompleteCells = Math.max(0, totalCells - filledCells);
  const completionPercent =
    totalCells > 0 ? Math.round((filledCells / totalCells) * 100) : 0;

  return {
    rosterId: roster.id,
    year: roster.year,
    month: roster.month,
    monthLabel: formatMonthYear(roster.year, roster.month),
    daysInMonth,
    sundayCount,
    staffCount: roster.staffSnapshots.length,
    totalCells,
    filledCells,
    incompleteCells,
    completionPercent,
    M,
    E,
    N,
    O,
    sundayOff,
    EL,
    CL,
    CCL,
    ML,
    totalLeaves: EL + CL + CCL + ML,
    employeeStats,
    dailyStats,
    calendarDays,
  };
}
