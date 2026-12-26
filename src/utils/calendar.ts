import type { CalendarDay } from '../types/shift';

const WEEKDAY_LABELS = ['日', '月', '火', '水', '木', '金', '土'] as const;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

/** 労働基準法に準拠した休憩時間計算（6時間超45分、8時間超60分） */
export function calculateBreakMinutes(
  durationMinutes: number,
  autoBreakRules: boolean,
): number {
  if (!autoBreakRules) return 0;
  if (durationMinutes > 8 * 60) return 60;
  if (durationMinutes > 6 * 60) return 45;
  return 0;
}

export function formatHours(minutes: number): string {
  const h = minutes / 60;
  return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
}

export function generateTimeOptions(
  startHHMM = '08:00',
  endHHMM = '22:00',
  stepMinutes = 30,
): string[] {
  const start = timeToMinutes(startHHMM);
  const end = timeToMinutes(endHHMM);
  const list: string[] = [];
  for (let m = start; m <= end; m += stepMinutes) {
    list.push(minutesToTime(m));
  }
  return list;
}

/** 第n X曜日の日付を返す (weekday: 0=日..6=土) */
function nthWeekdayOfMonth(
  year: number,
  month: number,
  weekday: number,
  nth: number,
): number {
  const firstDow = new Date(year, month - 1, 1).getDay();
  const offset = (weekday - firstDow + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
}

/** 春分の日（1980〜2099年の略算式） */
function vernalEquinoxDay(year: number): number {
  return Math.floor(20.8431 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
}

/** 秋分の日（1980〜2099年の略算式） */
function autumnEquinoxDay(year: number): number {
  return Math.floor(23.2488 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
}

/** 指定年の日本の祝日マップ (YYYY-MM-DD -> 祝日名) */
export function getJapaneseHolidays(year: number): Record<string, string> {
  const map: Record<string, string> = {};

  const add = (m: number, d: number, name: string) => {
    map[formatDateKey(year, m, d)] = name;
  };

  add(1, 1, '元日');
  add(1, nthWeekdayOfMonth(year, 1, 1, 2), '成人の日');
  add(2, 11, '建国記念の日');
  add(2, 23, '天皇誕生日');
  add(3, vernalEquinoxDay(year), '春分の日');
  add(4, 29, '昭和の日');
  add(5, 3, '憲法記念日');
  add(5, 4, 'みどりの日');
  add(5, 5, 'こどもの日');
  add(7, nthWeekdayOfMonth(year, 7, 1, 3), '海の日');
  add(8, 11, '山の日');
  add(9, nthWeekdayOfMonth(year, 9, 1, 3), '敬老の日');
  add(9, autumnEquinoxDay(year), '秋分の日');
  add(10, nthWeekdayOfMonth(year, 10, 1, 2), 'スポーツの日');
  add(11, 3, '文化の日');
  add(11, 23, '勤労感謝の日');

  // 振替休日（祝日が日曜の場合、翌日以降の最初の平日）
  const baseDates = Object.keys(map).sort();
  for (const key of baseDates) {
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getDay() === 0) {
      const next = new Date(y, m - 1, d + 1);
      while (map[formatDateKey(next.getFullYear(), next.getMonth() + 1, next.getDate())]) {
        next.setDate(next.getDate() + 1);
      }
      if (next.getFullYear() === year) {
        map[formatDateKey(next.getFullYear(), next.getMonth() + 1, next.getDate())] = '振替休日';
      }
    }
  }

  // 国民の休日（祝日に挟まれた平日）
  for (let m = 1; m <= 12; m++) {
    const daysInMonth = new Date(year, m, 0).getDate();
    for (let d = 2; d < daysInMonth; d++) {
      const curr = formatDateKey(year, m, d);
      const prev = formatDateKey(year, m, d - 1);
      const next = formatDateKey(year, m, d + 1);
      if (!map[curr] && map[prev] && map[next]) {
        const dow = new Date(year, m - 1, d).getDay();
        if (dow !== 0) {
          map[curr] = '国民の休日';
        }
      }
    }
  }

  return map;
}

export function getMonthDays(year: number, month: number): CalendarDay[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const holidays = getJapaneseHolidays(year);
  const days: CalendarDay[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, month - 1, d).getDay();
    const dateKey = formatDateKey(year, month, d);
    const holidayName = holidays[dateKey];
    days.push({
      date: dateKey,
      dayOfMonth: d,
      dayOfWeek: dow,
      weekdayLabel: WEEKDAY_LABELS[dow],
      isWeekend: dow === 0 || dow === 6,
      isHoliday: Boolean(holidayName),
      holidayName,
    });
  }

  return days;
}
