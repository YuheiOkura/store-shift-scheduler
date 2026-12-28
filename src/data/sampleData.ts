import {
  DEFAULT_ROLE_LABELS,
  makeCellKey,
  type CalendarDay,
  type PreferenceMap,
  type Staff,
  type StoreSettings,
} from '../types/shift';

export function createInitialSettings(days: CalendarDay[]): StoreSettings {
  // サンプルとして中旬の土曜日を繁忙日（イベント・ピーク日）に設定
  const peakSat = days.find((d) => d.dayOfWeek === 6 && d.dayOfMonth >= 8);
  return {
    storeName: 'みなとみらい店（サンプル）',
    openTime: '09:30',
    closeTime: '19:30',
    coreStartTime: '11:00',
    coreEndTime: '16:00',
    earlyEndTime: '15:00',
    lateStartTime: '14:00',
    roleLabels: { ...DEFAULT_ROLE_LABELS },
    weekdayDemand: {
      openCount: 2,
      coreCount: 3,
      closeCount: 2,
      minPrimary: 1,
      minSecondary: 1,
    },
    weekendDemand: {
      openCount: 3,
      coreCount: 5,
      closeCount: 3,
      minPrimary: 2,
      minSecondary: 2,
    },
    busyDemand: {
      openCount: 4,
      coreCount: 6,
      closeCount: 4,
      minPrimary: 2,
      minSecondary: 2,
    },
    busyDates: peakSat ? [peakSat.date] : [],
    autoBreakRules: true,
  };
}

export function createSampleStaff(): Staff[] {
  return [
    {
      id: 'st-1',
      name: '佐藤 美咲（店長）',
      employment: 'fulltime',
      roles: ['primary', 'secondary', 'general'],
      maxDaysPerMonth: 21,
      maxConsecutiveDays: 5,
      maxHoursPerDay: 8,
      colorIndex: 0,
    },
    {
      id: 'st-2',
      name: '高橋 健太',
      employment: 'fulltime',
      roles: ['primary', 'general'],
      maxDaysPerMonth: 21,
      maxConsecutiveDays: 5,
      maxHoursPerDay: 8,
      colorIndex: 1,
    },
    {
      id: 'st-3',
      name: '鈴木 彩香',
      employment: 'fulltime',
      roles: ['secondary', 'general'],
      maxDaysPerMonth: 21,
      maxConsecutiveDays: 5,
      maxHoursPerDay: 8,
      colorIndex: 2,
    },
    {
      id: 'st-4',
      name: '田中 優子',
      employment: 'parttime',
      roles: ['secondary', 'general'],
      maxDaysPerMonth: 16,
      maxConsecutiveDays: 4,
      maxHoursPerDay: 6,
      colorIndex: 3,
    },
    {
      id: 'st-5',
      name: '伊藤 陽菜',
      employment: 'parttime',
      roles: ['primary', 'secondary'],
      maxDaysPerMonth: 18,
      maxConsecutiveDays: 4,
      maxHoursPerDay: 8,
      colorIndex: 4,
    },
    {
      id: 'st-6',
      name: '渡辺 さくら',
      employment: 'parttime',
      roles: ['general', 'secondary'],
      maxDaysPerMonth: 16,
      maxConsecutiveDays: 4,
      maxHoursPerDay: 6,
      colorIndex: 5,
    },
    {
      id: 'st-7',
      name: '小林 葵',
      employment: 'parttime',
      roles: ['primary', 'general'],
      maxDaysPerMonth: 18,
      maxConsecutiveDays: 4,
      maxHoursPerDay: 8,
      colorIndex: 6,
    },
    {
      id: 'st-8',
      name: '中村 結衣',
      employment: 'parttime',
      roles: ['general'],
      maxDaysPerMonth: 16,
      maxConsecutiveDays: 4,
      maxHoursPerDay: 6,
      colorIndex: 7,
    },
    {
      id: 'st-9',
      name: '加藤 凛',
      employment: 'parttime',
      roles: ['secondary', 'general'],
      maxDaysPerMonth: 16,
      maxConsecutiveDays: 4,
      maxHoursPerDay: 7,
      colorIndex: 0,
    },
    {
      id: 'st-10',
      name: '吉田 紬',
      employment: 'parttime',
      roles: ['primary', 'general'],
      maxDaysPerMonth: 15,
      maxConsecutiveDays: 4,
      maxHoursPerDay: 7,
      colorIndex: 1,
    },
  ];
}

/**
 * 店舗運営の勤務希望パターンを再現したサンプル希望マップを生成（10名体制）
 */
export function createSamplePreferences(
  days: CalendarDay[],
  staffList: Staff[],
): PreferenceMap {
  const prefs: PreferenceMap = {};

  for (const day of days) {
    const d = day.dayOfMonth;
    const dow = day.dayOfWeek; // 0=日..6=土
    const isHolOrWknd = day.isWeekend || day.isHoliday;

    for (const staff of staffList) {
      const key = makeCellKey(staff.id, day.date);

      switch (staff.id) {
        case 'st-1': // 店長: 毎週火曜休み希望、他終日OK
          if (dow === 2) {
            prefs[key] = { type: 'off', note: '公休希望' };
          } else {
            prefs[key] = { type: 'available', start: '09:30', end: '19:30' };
          }
          break;

        case 'st-2': // 社員A: 毎週水曜休み希望、他終日OK
          if (dow === 3) {
            prefs[key] = { type: 'off', note: '公休希望' };
          } else {
            prefs[key] = { type: 'available', start: '09:30', end: '19:30' };
          }
          break;

        case 'st-3': // 社員B: 毎週木曜休み希望、他終日OK
          if (dow === 4) {
            prefs[key] = { type: 'off', note: '公休希望' };
          } else {
            prefs[key] = { type: 'available', start: '09:30', end: '19:30' };
          }
          break;

        case 'st-4': // パートA: 平日早番メイン、土曜月2回午前OK
          if (dow === 0 || day.isHoliday || dow === 3) {
            prefs[key] = { type: 'off' };
          } else if (dow === 6) {
            prefs[key] =
              d <= 16
                ? { type: 'available', start: '09:30', end: '15:30' }
                : { type: 'off' };
          } else {
            prefs[key] = { type: 'available', start: '09:30', end: '15:00' };
          }
          break;

        case 'st-5': // パートB: 土日祝フルOK、平日火木金 13:00-19:30
          if (isHolOrWknd) {
            prefs[key] = { type: 'available', start: '09:30', end: '19:30' };
          } else if (dow === 2 || dow === 4 || dow === 5) {
            prefs[key] = { type: 'available', start: '13:00', end: '19:30' };
          } else {
            prefs[key] = { type: 'off' };
          }
          break;

        case 'st-6': // パートC: 月水金 9:30-16:00、土日祝 9:30-17:00
          if (isHolOrWknd) {
            prefs[key] = { type: 'available', start: '09:30', end: '17:00' };
          } else if (dow === 1 || dow === 3 || dow === 5) {
            prefs[key] = { type: 'available', start: '09:30', end: '16:00' };
          } else {
            prefs[key] = { type: 'off' };
          }
          break;

        case 'st-7': // アルバイトA: 土日祝フルOK、火水木 14:00-19:30
          if (isHolOrWknd) {
            prefs[key] = { type: 'available', start: '09:30', end: '19:30' };
          } else if (dow === 2 || dow === 3 || dow === 4) {
            prefs[key] = { type: 'available', start: '14:00', end: '19:30' };
          } else {
            prefs[key] = { type: 'off' };
          }
          break;

        case 'st-8': // パートD: 土日祝 11:00-19:30、月金 14:00-19:30
          if (isHolOrWknd) {
            prefs[key] = { type: 'available', start: '11:00', end: '19:30' };
          } else if (dow === 1 || dow === 5) {
            prefs[key] = { type: 'available', start: '14:00', end: '19:30' };
          } else {
            prefs[key] = { type: 'off' };
          }
          break;

        case 'st-9': // パートE: 土日祝 09:30-19:30、月水木 09:30-16:00
          if (isHolOrWknd) {
            prefs[key] = { type: 'available', start: '09:30', end: '19:30' };
          } else if (dow === 1 || dow === 3 || dow === 4) {
            prefs[key] = { type: 'available', start: '09:30', end: '16:00' };
          } else {
            prefs[key] = { type: 'off' };
          }
          break;

        case 'st-10': // パートF: 土日祝 10:30-19:30、火金 09:30-18:00
          if (isHolOrWknd) {
            prefs[key] = { type: 'available', start: '10:30', end: '19:30' };
          } else if (dow === 2 || dow === 5) {
            prefs[key] = { type: 'available', start: '09:30', end: '18:00' };
          } else {
            prefs[key] = { type: 'off' };
          }
          break;

        default:
          prefs[key] = { type: 'available', start: '09:30', end: '19:30' };
      }
    }
  }

  return prefs;
}

/**
 * 自分の店舗データを最初から入力したいユーザー向けのシンプルな初期テンプレート
 */
export function createBlankStoreTemplate(days: CalendarDay[]): {
  settings: StoreSettings;
  staffList: Staff[];
  preferences: PreferenceMap;
} {
  const settings: StoreSettings = {
    storeName: 'マイ店舗',
    openTime: '09:30',
    closeTime: '19:30',
    coreStartTime: '11:00',
    coreEndTime: '16:00',
    earlyEndTime: '15:00',
    lateStartTime: '14:00',
    roleLabels: { ...DEFAULT_ROLE_LABELS },
    weekdayDemand: {
      openCount: 2,
      coreCount: 2,
      closeCount: 2,
      minPrimary: 1,
      minSecondary: 1,
    },
    weekendDemand: {
      openCount: 2,
      coreCount: 3,
      closeCount: 2,
      minPrimary: 1,
      minSecondary: 1,
    },
    busyDemand: {
      openCount: 3,
      coreCount: 4,
      closeCount: 3,
      minPrimary: 1,
      minSecondary: 1,
    },
    busyDates: [],
    autoBreakRules: true,
  };

  const staffList: Staff[] = [
    {
      id: 'st-init-1',
      name: '店長',
      employment: 'fulltime',
      roles: ['primary', 'secondary', 'general'],
      maxDaysPerMonth: 21,
      maxConsecutiveDays: 5,
      maxHoursPerDay: 8,
      colorIndex: 0,
    },
    {
      id: 'st-init-2',
      name: 'スタッフA',
      employment: 'fulltime',
      roles: ['secondary', 'general'],
      maxDaysPerMonth: 21,
      maxConsecutiveDays: 5,
      maxHoursPerDay: 8,
      colorIndex: 1,
    },
    {
      id: 'st-init-3',
      name: 'スタッフB',
      employment: 'parttime',
      roles: ['general'],
      maxDaysPerMonth: 15,
      maxConsecutiveDays: 4,
      maxHoursPerDay: 6,
      colorIndex: 2,
    },
  ];

  const preferences: PreferenceMap = {};
  for (const st of staffList) {
    for (const d of days) {
      preferences[makeCellKey(st.id, d.date)] = {
        type: 'available',
        start: settings.openTime,
        end: settings.closeTime,
      };
    }
  }

  return { settings, staffList, preferences };
}
