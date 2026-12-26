import {
  EMPLOYMENT_LABELS,
  makeCellKey,
  type AssignmentMap,
  type CalendarDay,
  type ScheduleEvaluation,
  type Staff,
  type StoreSettings,
} from '../types/shift';
import { pad2 } from './calendar';
import { getDayTypeAndDemand } from './scheduler';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsvString(rows: Array<Array<string | number>>): string {
  const bom = '\uFEFF'; // Excelでの日本語文字化け防止用 UTF-8 BOM
  return bom + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

function triggerDownload(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * 月間シフト表（マトリクス形式）CSVを生成・ダウンロード
 * 縦：スタッフ / 横：1日〜末日 + 集計列
 */
export function exportMatrixCsv(
  year: number,
  month: number,
  days: CalendarDay[],
  staffList: Staff[],
  assignments: AssignmentMap,
  evaluation: ScheduleEvaluation,
  settings: StoreSettings,
): string {
  const header: string[] = [
    'スタッフ名',
    '雇用区分',
    '担当ポジション',
    ...days.map((d) => `${d.dayOfMonth}日(${d.weekdayLabel})`),
    '出勤日数',
    '総実働(時間)',
    '総休憩(分)',
  ];

  const rows: Array<Array<string | number>> = [
    [`${settings.storeName} ${year}年${month}月 シフト表`],
    header,
  ];

  for (const staff of staffList) {
    const summary = evaluation.byStaff[staff.id];
    const roleText = staff.roles.map((r) => settings.roleLabels[r]).join('・');
    const dayCells = days.map((day) => {
      const shift = assignments[makeCellKey(staff.id, day.date)];
      if (!shift) return '休';
      return shift.breakMinutes > 0
        ? `${shift.start}-${shift.end}(休${shift.breakMinutes}分)`
        : `${shift.start}-${shift.end}`;
    });

    rows.push([
      staff.name,
      EMPLOYMENT_LABELS[staff.employment],
      roleText,
      ...dayCells,
      summary ? summary.workDays : 0,
      summary ? (summary.totalWorkMinutes / 60).toFixed(1) : '0.0',
      summary ? summary.totalBreakMinutes : 0,
    ]);
  }

  // 最下行に日別出勤人数合計
  const totalsRow: Array<string | number> = [
    '出勤人数合計',
    '',
    '',
    ...days.map((d) => evaluation.byDate[d.date]?.assignedCount ?? 0),
    evaluation.totalShifts,
    evaluation.totalWorkHours.toFixed(1),
    '',
  ];
  rows.push(totalsRow);

  const csv = toCsvString(rows);
  const safeStore = settings.storeName.replace(/[\\/:*?"<>|\s]+/g, '_') || 'store';
  triggerDownload(csv, `${safeStore}_シフト表_${year}${pad2(month)}.csv`);
  return csv;
}

/**
 * 日別シフト明細（リスト形式）CSVを生成・ダウンロード
 * 勤怠システムやシフト共有アプリへの転記用（1シフト1行）
 */
export function exportDetailListCsv(
  year: number,
  month: number,
  days: CalendarDay[],
  staffList: Staff[],
  assignments: AssignmentMap,
  settings: StoreSettings,
): string {
  const header = [
    '日付',
    '曜日',
    '営業区分',
    'スタッフ名',
    '雇用区分',
    '担当ポジション',
    '開始時間',
    '終了時間',
    '休憩(分)',
    '実働(時間)',
  ];

  const rows: Array<Array<string | number>> = [header];

  for (const day of days) {
    const { dayType } = getDayTypeAndDemand(day, settings);
    const dayTypeLabel =
      dayType === 'busy'
        ? '繁忙日'
        : day.isHoliday
          ? `祝日(${day.holidayName ?? ''})`
          : day.isWeekend
            ? '土日'
            : '平日';

    for (const staff of staffList) {
      const shift = assignments[makeCellKey(staff.id, day.date)];
      if (!shift) continue;

      rows.push([
        day.date,
        day.weekdayLabel,
        dayTypeLabel,
        staff.name,
        EMPLOYMENT_LABELS[staff.employment],
        staff.roles.map((r) => settings.roleLabels[r]).join('・'),
        shift.start,
        shift.end,
        shift.breakMinutes,
        (shift.workMinutes / 60).toFixed(2),
      ]);
    }
  }

  const csv = toCsvString(rows);
  const safeStore = settings.storeName.replace(/[\\/:*?"<>|\s]+/g, '_') || 'store';
  triggerDownload(csv, `${safeStore}_シフト明細_${year}${pad2(month)}.csv`);
  return csv;
}
