export type RoleType = 'primary' | 'secondary' | 'general';

export type EmploymentType = 'fulltime' | 'parttime';

export interface Staff {
  id: string;
  name: string;
  employment: EmploymentType;
  roles: RoleType[];
  maxDaysPerMonth: number;
  maxConsecutiveDays: number;
  /** 1日の最大実働時間（時間単位、例: 8） */
  maxHoursPerDay: number;
  colorIndex: number;
}

export type ShiftPreference =
  | { type: 'off'; note?: string }
  | { type: 'available'; start: string; end: string; note?: string };

/** key: `${staffId}::${YYYY-MM-DD}` */
export type PreferenceMap = Record<string, ShiftPreference>;

export interface DayDemand {
  /** 開店〜コアタイム開始までの必要人数（早番帯） */
  openCount: number;
  /** コアタイム（ピーク帯）の必要人数 */
  coreCount: number;
  /** コアタイム終了〜閉店までの必要人数（遅番帯） */
  closeCount: number;
  /** 担当ポジションA（primary）の最低人数 */
  minPrimary: number;
  /** 担当ポジションB（secondary）の最低人数 */
  minSecondary: number;
}

export interface StoreSettings {
  storeName: string;
  openTime: string;
  closeTime: string;
  coreStartTime: string;
  coreEndTime: string;
  earlyEndTime: string;
  lateStartTime: string;
  /** 店舗に合わせて自由にカスタマイズできる担当ポジション名 */
  roleLabels: Record<RoleType, string>;
  weekdayDemand: DayDemand;
  weekendDemand: DayDemand;
  busyDemand: DayDemand;
  /** 繁忙日（イベント・キャンペーン日等）として指定された日付 YYYY-MM-DD */
  busyDates: string[];
  autoBreakRules: boolean;
}

export type ShiftKind = 'full' | 'early' | 'mid' | 'late' | 'custom';

export interface ShiftAssignment {
  staffId: string;
  date: string;
  start: string;
  end: string;
  breakMinutes: number;
  workMinutes: number;
  shiftKind: ShiftKind;
  isManual?: boolean;
}

/** key: `${staffId}::${YYYY-MM-DD}` */
export type AssignmentMap = Record<string, ShiftAssignment>;

export interface CalendarDay {
  date: string; // YYYY-MM-DD
  dayOfMonth: number;
  dayOfWeek: number; // 0=Sun ... 6=Sat
  weekdayLabel: string;
  isWeekend: boolean;
  isHoliday: boolean;
  holidayName?: string;
}

export interface DayEvaluation {
  date: string;
  dayType: 'weekday' | 'weekend' | 'busy';
  demand: DayDemand;
  assignedCount: number;
  openMinCount: number;
  coreMinCount: number;
  closeMinCount: number;
  primaryCount: number;
  secondaryCount: number;
  warnings: string[];
  isSatisfied: boolean;
}

export interface StaffSummary {
  staffId: string;
  workDays: number;
  totalWorkMinutes: number;
  totalBreakMinutes: number;
  maxConsecutiveDays: number;
  warnings: string[];
}

export interface ScheduleEvaluation {
  byDate: Record<string, DayEvaluation>;
  byStaff: Record<string, StaffSummary>;
  totalShifts: number;
  totalWorkHours: number;
  satisfiedDays: number;
  totalDays: number;
  warningCount: number;
}

export const DEFAULT_ROLE_LABELS: Record<RoleType, string> = {
  primary: 'リーダー',
  secondary: '専門担当',
  general: '接客・受付',
};

export const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  fulltime: '社員',
  parttime: 'パート',
};

export function makeCellKey(staffId: string, date: string): string {
  return `${staffId}::${date}`;
}
