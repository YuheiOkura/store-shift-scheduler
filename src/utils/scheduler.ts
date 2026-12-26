import {
  makeCellKey,
  type AssignmentMap,
  type CalendarDay,
  type DayDemand,
  type DayEvaluation,
  type PreferenceMap,
  type ScheduleEvaluation,
  type ShiftAssignment,
  type ShiftKind,
  type Staff,
  type StaffSummary,
  type StoreSettings,
} from '../types/shift';
import { calculateBreakMinutes, minutesToTime, timeToMinutes } from './calendar';

const SLOT_STEP = 30;
const MIN_SHIFT_MINUTES = 180; // 最低3時間

export function getDayTypeAndDemand(
  day: CalendarDay,
  settings: StoreSettings,
): { dayType: 'weekday' | 'weekend' | 'busy'; demand: DayDemand } {
  if (settings.busyDates.includes(day.date)) {
    return { dayType: 'busy', demand: settings.busyDemand };
  }
  if (day.isWeekend || day.isHoliday) {
    return { dayType: 'weekend', demand: settings.weekendDemand };
  }
  return { dayType: 'weekday', demand: settings.weekdayDemand };
}

export function classifyShiftKind(
  start: string,
  end: string,
  settings: StoreSettings,
): ShiftKind {
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  const open = timeToMinutes(settings.openTime);
  const close = timeToMinutes(settings.closeTime);
  const earlyEnd = timeToMinutes(settings.earlyEndTime);
  const lateStart = timeToMinutes(settings.lateStartTime);
  const duration = e - s;

  if (duration >= 450 && s <= open + 60 && e >= close - 60) {
    return 'full';
  }
  if (s <= open + 30 && e <= earlyEnd + 60) {
    return 'early';
  }
  if (s >= lateStart - 60 && e >= close - 30) {
    return 'late';
  }
  if (s > open + 30 && e < close - 30) {
    return 'mid';
  }
  return 'custom';
}

export function createAssignment(
  staffId: string,
  date: string,
  start: string,
  end: string,
  settings: StoreSettings,
  isManual = false,
): ShiftAssignment {
  const duration = Math.max(0, timeToMinutes(end) - timeToMinutes(start));
  const breakMinutes = calculateBreakMinutes(duration, settings.autoBreakRules);
  const workMinutes = Math.max(0, duration - breakMinutes);
  return {
    staffId,
    date,
    start,
    end,
    breakMinutes,
    workMinutes,
    shiftKind: classifyShiftKind(start, end, settings),
    isManual,
  };
}

interface CandidateWindow {
  startMin: number;
  endMin: number;
  breakMin: number;
  workMin: number;
  kind: ShiftKind;
}

/**
 * スタッフの希望時間枠 [prefStart, prefEnd] と店舗営業時間・上限時間から
 * 妥当なシフト候補（フル、早番、中番、遅番、希望そのまま）を生成する
 */
function buildCandidateWindows(
  prefStartStr: string,
  prefEndStr: string,
  staff: Staff,
  settings: StoreSettings,
): CandidateWindow[] {
  const openMin = timeToMinutes(settings.openTime);
  const closeMin = timeToMinutes(settings.closeTime);
  const coreStartMin = timeToMinutes(settings.coreStartTime);
  const coreEndMin = timeToMinutes(settings.coreEndTime);
  const earlyEndMin = timeToMinutes(settings.earlyEndTime);
  const lateStartMin = timeToMinutes(settings.lateStartTime);

  const availStart = Math.max(openMin, timeToMinutes(prefStartStr));
  const availEnd = Math.min(closeMin, timeToMinutes(prefEndStr));
  const availDuration = availEnd - availStart;

  if (availDuration < MIN_SHIFT_MINUTES) {
    return [];
  }

  // 最大実働時間に応じた最大拘束時間を計算（30分刻みに整える）
  const maxWorkMin = Math.round(staff.maxHoursPerDay * 60);
  const rawMaxSpanMin = settings.autoBreakRules
    ? maxWorkMin >= 480
      ? maxWorkMin + 60
      : maxWorkMin >= 360
        ? maxWorkMin + 45
        : maxWorkMin
    : maxWorkMin;
  const maxSpanMin = Math.floor(rawMaxSpanMin / SLOT_STEP) * SLOT_STEP;

  const rawPairs: Array<[number, number]> = [];

  // 1. 希望時間そのまま（上限以内なら最有力候補）
  if (availDuration <= maxSpanMin) {
    rawPairs.push([availStart, availEnd]);
  } else {
    // 希望枠が1日の上限を超える場合は、早めフル・遅めフル・中央フルを候補にする
    rawPairs.push([availStart, availStart + maxSpanMin]);
    rawPairs.push([availEnd - maxSpanMin, availEnd]);
    const midStart = Math.round((availStart + availEnd - maxSpanMin) / 2 / SLOT_STEP) * SLOT_STEP;
    if (midStart > availStart && midStart + maxSpanMin < availEnd) {
      rawPairs.push([midStart, midStart + maxSpanMin]);
    }
  }

  // 2. 早番候補（開店〜早番終了）
  if (availStart <= openMin + 30 && availEnd >= earlyEndMin) {
    const end = Math.min(availEnd, earlyEndMin, availStart + maxSpanMin);
    if (end - availStart >= MIN_SHIFT_MINUTES) {
      rawPairs.push([availStart, end]);
    }
  }

  // 3. 遅番候補（遅番開始〜閉店）
  if (availStart <= lateStartMin && availEnd >= closeMin - 30) {
    const start = Math.max(availStart, lateStartMin, availEnd - maxSpanMin);
    if (availEnd - start >= MIN_SHIFT_MINUTES) {
      rawPairs.push([start, availEnd]);
    }
  }

  // 4. コアタイム・中番候補（ピーク帯をカバー）
  if (availStart <= coreStartMin && availEnd >= coreEndMin) {
    const midEnd = Math.min(availEnd, Math.max(coreEndMin, coreStartMin + 300), coreStartMin + maxSpanMin);
    if (midEnd - coreStartMin >= MIN_SHIFT_MINUTES) {
      rawPairs.push([coreStartMin, midEnd]);
    }
  }

  // 重複排除してバリデーション
  const seen = new Set<string>();
  const windows: CandidateWindow[] = [];

  for (const [s, e] of rawPairs) {
    const startMin = Math.max(availStart, s);
    const endMin = Math.min(availEnd, e);
    const duration = endMin - startMin;
    if (duration < MIN_SHIFT_MINUTES) continue;

    const breakMin = calculateBreakMinutes(duration, settings.autoBreakRules);
    const workMin = duration - breakMin;
    if (workMin > maxWorkMin) continue;

    const key = `${startMin}-${endMin}`;
    if (seen.has(key)) continue;
    seen.add(key);

    windows.push({
      startMin,
      endMin,
      breakMin,
      workMin,
      kind: classifyShiftKind(minutesToTime(startMin), minutesToTime(endMin), settings),
    });
  }

  return windows;
}

/** 30分刻みの営業時間スロット配列を生成 */
function buildTimeSlots(settings: StoreSettings): number[] {
  const open = timeToMinutes(settings.openTime);
  const close = timeToMinutes(settings.closeTime);
  const slots: number[] = [];
  for (let m = open; m < close; m += SLOT_STEP) {
    slots.push(m);
  }
  return slots;
}

function getSlotTarget(slotStart: number, demand: DayDemand, settings: StoreSettings): number {
  const coreStart = timeToMinutes(settings.coreStartTime);
  const coreEnd = timeToMinutes(settings.coreEndTime);
  if (slotStart < coreStart) return demand.openCount;
  if (slotStart < coreEnd) return demand.coreCount;
  return demand.closeCount;
}

/** 指定日を追加した場合の連勤日数を計算（前後すでに割り当て済みの日と連結） */
function getConsecutiveStreakIfAssigned(
  staffId: string,
  dayIndex: number,
  days: CalendarDay[],
  assignments: AssignmentMap,
): number {
  let streak = 1;
  for (let i = dayIndex - 1; i >= 0; i--) {
    if (assignments[makeCellKey(staffId, days[i].date)]) {
      streak++;
    } else {
      break;
    }
  }
  for (let i = dayIndex + 1; i < days.length; i++) {
    if (assignments[makeCellKey(staffId, days[i].date)]) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

/**
 * 自動シフト生成アルゴリズム
 * 1. 繁忙日・土日祝・人手がタイトな日を優先的にスケジューリング
 * 2. 各日で30分スロットの不足人数＋必須ポジションを最適スコアで充足
 * 3. 月間上限日数・最大連勤日数・スタッフ間の公平性バランスを自動調整
 */
export function generateAutoSchedule(
  days: CalendarDay[],
  staffList: Staff[],
  preferences: PreferenceMap,
  settings: StoreSettings,
): AssignmentMap {
  const assignments: AssignmentMap = {};
  const slots = buildTimeSlots(settings);
  if (slots.length === 0 || staffList.length === 0) return assignments;

  const staffDaysCount: Record<string, number> = {};
  const staffWorkMinutes: Record<string, number> = {};
  for (const st of staffList) {
    staffDaysCount[st.id] = 0;
    staffWorkMinutes[st.id] = 0;
  }

  // 日別の優先順位を計算（繁忙日 > 土日祝 > 希望者/必要人数比がタイトな日 > 日付順）
  const dayOrder = days
    .map((day, index) => {
      const { dayType, demand } = getDayTypeAndDemand(day, settings);
      let availableCount = 0;
      for (const st of staffList) {
        const pref = preferences[makeCellKey(st.id, day.date)];
        if (pref && pref.type === 'available') {
          availableCount++;
        }
      }
      const typeWeight = dayType === 'busy' ? 300 : dayType === 'weekend' ? 200 : 100;
      const tightness = demand.coreCount / Math.max(1, availableCount);
      return { day, index, dayType, demand, priority: typeWeight + tightness * 40 };
    })
    .sort((a, b) => b.priority - a.priority || a.index - b.index);

  for (const { day, index, demand } of dayOrder) {
    const slotCounts = new Array<number>(slots.length).fill(0);
    const slotTargets = slots.map((slot) => getSlotTarget(slot, demand, settings));
    const assignedToday = new Set<string>();
    let primaryAssigned = 0;
    let secondaryAssigned = 0;

    // 必要人数または必須ポジションが不足している間、1名ずつ最適な候補を割り当てる
    for (let round = 0; round < staffList.length; round++) {
      const totalDeficit = slotTargets.reduce(
        (sum, target, idx) => sum + Math.max(0, target - slotCounts[idx]),
        0,
      );
      const primaryNeeded = Math.max(0, demand.minPrimary - primaryAssigned);
      const secondaryNeeded = Math.max(0, demand.minSecondary - secondaryAssigned);

      if (totalDeficit === 0 && primaryNeeded === 0 && secondaryNeeded === 0) {
        break;
      }

      let bestChoice: {
        staff: Staff;
        window: CandidateWindow;
        score: number;
      } | null = null;

      for (const staff of staffList) {
        if (assignedToday.has(staff.id)) continue;

        const pref = preferences[makeCellKey(staff.id, day.date)];
        if (!pref || pref.type !== 'available') continue;

        // 月間勤務上限チェック
        if (staffDaysCount[staff.id] >= staff.maxDaysPerMonth) continue;

        // 連勤上限チェック
        const streak = getConsecutiveStreakIfAssigned(staff.id, index, days, assignments);
        if (streak > staff.maxConsecutiveDays) continue;

        const candidates = buildCandidateWindows(pref.start, pref.end, staff, settings);
        if (candidates.length === 0) continue;

        const targetRatio = staffDaysCount[staff.id] / Math.max(1, staff.maxDaysPerMonth);
        const adjacentDays =
          (index > 0 && assignments[makeCellKey(staff.id, days[index - 1].date)] ? 1 : 0) +
          (index < days.length - 1 && assignments[makeCellKey(staff.id, days[index + 1].date)] ? 1 : 0);

        for (const win of candidates) {
          let coveredDeficitSlots = 0;
          let deficitSeverityScore = 0;
          let excessSlots = 0;
          let openEdgeCovered = 0;
          let closeEdgeCovered = 0;

          for (let sIdx = 0; sIdx < slots.length; sIdx++) {
            const slotStart = slots[sIdx];
            const slotEnd = slotStart + SLOT_STEP;
            if (win.startMin <= slotStart && win.endMin >= slotEnd) {
              const deficit = slotTargets[sIdx] - slotCounts[sIdx];
              if (deficit > 0) {
                coveredDeficitSlots++;
                // 不足人数が大きい時間帯・まだ0〜1名の時間帯を優先的に埋める（早番/遅番が自然に交互になる）
                deficitSeverityScore += 10 + deficit * 5 + (slotCounts[sIdx] === 0 ? 8 : 0);
                if (sIdx <= 1) openEdgeCovered += deficit;
                if (sIdx >= slots.length - 2) closeEdgeCovered += deficit;
              } else {
                excessSlots++;
              }
            }
          }

          const fillsPrimary = primaryNeeded > 0 && staff.roles.includes('primary');
          const fillsSecondary = secondaryNeeded > 0 && staff.roles.includes('secondary');

          // どの不足スロットも必須ポジションも埋めない場合はスキップ
          if (coveredDeficitSlots === 0 && !fillsPrimary && !fillsSecondary) {
            continue;
          }

          let score = 0;
          // 1. 不足時間帯カバー（不足度が大きい時間帯・開閉店端を最重視）
          score += deficitSeverityScore;
          score += (openEdgeCovered + closeEdgeCovered) * 6;
          // 2. 必須ポジション充足
          if (fillsPrimary) score += 65;
          if (fillsSecondary) score += 65;
          // 3. 公平性（月間目標に対する消化率が低いスタッフを優先）
          score += (1 - targetRatio) * 38;
          // 4. 社員は基本シフトに入りやすくする微調整
          if (staff.employment === 'fulltime') {
            score += 6;
            if (win.kind === 'full') score += 8;
          }
          // 5. 過剰配置の抑制（無駄に人員がダブつかないように）
          score -= excessSlots * 2.5;
          // 6. 連勤の自然な分散（前後に休みがあるスタッフを少し優先）
          score -= adjacentDays * 5;
          if (streak >= staff.maxConsecutiveDays) {
            score -= 12;
          }
          // 7. 希望時間に近いシフトを微優遇（パートの短い希望を不自然に切らない）
          const prefDuration = timeToMinutes(pref.end) - timeToMinutes(pref.start);
          if (win.endMin - win.startMin === prefDuration) {
            score += 4;
          }
          // 8. 労働時間の均等化タイブレーカー
          score -= (staffWorkMinutes[staff.id] / 60) * 0.12;

          if (!bestChoice || score > bestChoice.score) {
            bestChoice = { staff, window: win, score };
          }
        }
      }

      if (!bestChoice) {
        break;
      }

      const { staff, window: win } = bestChoice;
      const assignment: ShiftAssignment = {
        staffId: staff.id,
        date: day.date,
        start: minutesToTime(win.startMin),
        end: minutesToTime(win.endMin),
        breakMinutes: win.breakMin,
        workMinutes: win.workMin,
        shiftKind: win.kind,
        isManual: false,
      };

      assignments[makeCellKey(staff.id, day.date)] = assignment;
      assignedToday.add(staff.id);
      staffDaysCount[staff.id]++;
      staffWorkMinutes[staff.id] += win.workMin;

      if (staff.roles.includes('primary')) primaryAssigned++;
      if (staff.roles.includes('secondary')) secondaryAssigned++;

      for (let sIdx = 0; sIdx < slots.length; sIdx++) {
        const slotStart = slots[sIdx];
        const slotEnd = slotStart + SLOT_STEP;
        if (win.startMin <= slotStart && win.endMin >= slotEnd) {
          slotCounts[sIdx]++;
        }
      }
    }
  }

  return assignments;
}

/**
 * 現在のシフト表（自動生成後または手動編集後）を総合評価し、
 * 日別の過不足・ポジション充足・スタッフ別の集計と警告を算出する
 */
export function evaluateSchedule(
  days: CalendarDay[],
  staffList: Staff[],
  assignments: AssignmentMap,
  settings: StoreSettings,
): ScheduleEvaluation {
  const slots = buildTimeSlots(settings);
  const coreStart = timeToMinutes(settings.coreStartTime);
  const coreEnd = timeToMinutes(settings.coreEndTime);

  const byDate: Record<string, DayEvaluation> = {};
  const byStaff: Record<string, StaffSummary> = {};

  let totalShifts = 0;
  let totalWorkMinutesAll = 0;
  let satisfiedDays = 0;
  let warningCount = 0;

  for (const day of days) {
    const { dayType, demand } = getDayTypeAndDemand(day, settings);
    const dayAssignments: Array<{ staff: Staff; shift: ShiftAssignment }> = [];

    for (const staff of staffList) {
      const shift = assignments[makeCellKey(staff.id, day.date)];
      if (shift) {
        dayAssignments.push({ staff, shift });
      }
    }

    let openMinCount = Infinity;
    let coreMinCount = Infinity;
    let closeMinCount = Infinity;

    for (const slotStart of slots) {
      const slotEnd = slotStart + SLOT_STEP;
      let count = 0;
      for (const { shift } of dayAssignments) {
        if (timeToMinutes(shift.start) <= slotStart && timeToMinutes(shift.end) >= slotEnd) {
          count++;
        }
      }
      if (slotStart < coreStart) {
        openMinCount = Math.min(openMinCount, count);
      } else if (slotStart < coreEnd) {
        coreMinCount = Math.min(coreMinCount, count);
      } else {
        closeMinCount = Math.min(closeMinCount, count);
      }
    }

    if (openMinCount === Infinity) openMinCount = dayAssignments.length;
    if (coreMinCount === Infinity) coreMinCount = dayAssignments.length;
    if (closeMinCount === Infinity) closeMinCount = dayAssignments.length;

    const primaryCount = dayAssignments.filter((a) => a.staff.roles.includes('primary')).length;
    const secondaryCount = dayAssignments.filter((a) => a.staff.roles.includes('secondary')).length;

    const warnings: string[] = [];
    if (openMinCount < demand.openCount) {
      warnings.push(`早番帯が不足 (${openMinCount}/${demand.openCount}名)`);
    }
    if (coreMinCount < demand.coreCount) {
      warnings.push(`コアタイムが不足 (${coreMinCount}/${demand.coreCount}名)`);
    }
    if (closeMinCount < demand.closeCount) {
      warnings.push(`遅番帯が不足 (${closeMinCount}/${demand.closeCount}名)`);
    }
    if (primaryCount < demand.minPrimary) {
      warnings.push(`${settings.roleLabels.primary}が不足 (${primaryCount}/${demand.minPrimary}名)`);
    }
    if (secondaryCount < demand.minSecondary) {
      warnings.push(`${settings.roleLabels.secondary}が不足 (${secondaryCount}/${demand.minSecondary}名)`);
    }

    const isSatisfied = warnings.length === 0;
    if (isSatisfied) satisfiedDays++;
    warningCount += warnings.length;

    byDate[day.date] = {
      date: day.date,
      dayType,
      demand,
      assignedCount: dayAssignments.length,
      openMinCount,
      coreMinCount,
      closeMinCount,
      primaryCount,
      secondaryCount,
      warnings,
      isSatisfied,
    };
  }

  for (const staff of staffList) {
    let workDays = 0;
    let totalWorkMinutes = 0;
    let totalBreakMinutes = 0;
    let currentStreak = 0;
    let maxConsecutiveDays = 0;

    for (const day of days) {
      const shift = assignments[makeCellKey(staff.id, day.date)];
      if (shift) {
        workDays++;
        totalWorkMinutes += shift.workMinutes;
        totalBreakMinutes += shift.breakMinutes;
        currentStreak++;
        if (currentStreak > maxConsecutiveDays) {
          maxConsecutiveDays = currentStreak;
        }
        totalShifts++;
        totalWorkMinutesAll += shift.workMinutes;
      } else {
        currentStreak = 0;
      }
    }

    const warnings: string[] = [];
    if (workDays > staff.maxDaysPerMonth) {
      warnings.push(`月間上限超過 (${workDays}/${staff.maxDaysPerMonth}日)`);
    }
    if (maxConsecutiveDays > staff.maxConsecutiveDays) {
      warnings.push(`連勤上限超過 (${maxConsecutiveDays}/${staff.maxConsecutiveDays}連勤)`);
    }
    warningCount += warnings.length;

    byStaff[staff.id] = {
      staffId: staff.id,
      workDays,
      totalWorkMinutes,
      totalBreakMinutes,
      maxConsecutiveDays,
      warnings,
    };
  }

  return {
    byDate,
    byStaff,
    totalShifts,
    totalWorkHours: Math.round((totalWorkMinutesAll / 60) * 10) / 10,
    satisfiedDays,
    totalDays: days.length,
    warningCount,
  };
}
