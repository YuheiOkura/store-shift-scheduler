import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import {
  EMPLOYMENT_LABELS,
  makeCellKey,
  type AssignmentMap,
  type CalendarDay,
  type PreferenceMap,
  type ScheduleEvaluation,
  type Staff,
  type StoreSettings,
} from '../types/shift';
import {
  calculateBreakMinutes,
  formatHours,
  generateTimeOptions,
  minutesToTime,
  timeToMinutes,
} from '../utils/calendar';
import { createAssignment } from '../utils/scheduler';

const STAFF_COLORS = [
  '#c85a3f',
  '#2f6f5e',
  '#3b5b8a',
  '#b9771d',
  '#7c4d8a',
  '#b84255',
  '#3f7a85',
  '#6c7a3b',
];

const TIME_OPTIONS = generateTimeOptions('08:00', '22:00', 30);

interface ScheduleViewProps {
  year: number;
  month: number;
  days: CalendarDay[];
  staffList: Staff[];
  preferences: PreferenceMap;
  assignments: AssignmentMap;
  evaluation: ScheduleEvaluation;
  settings: StoreSettings;
  onRegenerate: () => void;
  onUpdateAssignments: (next: AssignmentMap) => void;
  onExportMatrixCsv: () => void;
  onExportDetailCsv: () => void;
}

export function ScheduleView({
  year,
  month,
  days,
  staffList,
  preferences,
  assignments,
  evaluation,
  settings,
  onRegenerate,
  onUpdateAssignments,
  onExportMatrixCsv,
  onExportDetailCsv,
}: ScheduleViewProps) {
  const [selectedDate, setSelectedDate] = useState<string>(
    () => days.find((d) => d.isWeekend)?.date ?? days[0]?.date ?? '',
  );

  // 個別シフト手動調整モーダル
  const [editingShift, setEditingShift] = useState<{
    staff: Staff;
    day: CalendarDay;
    isWorking: boolean;
    start: string;
    end: string;
  } | null>(null);

  const activeDay = useMemo(
    () => days.find((d) => d.date === selectedDate) ?? days[0],
    [days, selectedDate],
  );

  const openShiftModal = (staff: Staff, day: CalendarDay) => {
    const existing = assignments[makeCellKey(staff.id, day.date)];
    const pref = preferences[makeCellKey(staff.id, day.date)];
    if (existing) {
      setEditingShift({
        staff,
        day,
        isWorking: true,
        start: existing.start,
        end: existing.end,
      });
    } else {
      setEditingShift({
        staff,
        day,
        isWorking: true,
        start: pref?.type === 'available' ? pref.start : settings.openTime,
        end: pref?.type === 'available' ? pref.end : settings.earlyEndTime,
      });
    }
  };

  const handleSaveShiftEdit = () => {
    if (!editingShift) return;
    const key = makeCellKey(editingShift.staff.id, editingShift.day.date);
    const next = { ...assignments };
    if (!editingShift.isWorking) {
      delete next[key];
    } else {
      if (timeToMinutes(editingShift.end) <= timeToMinutes(editingShift.start)) {
        return;
      }
      next[key] = createAssignment(
        editingShift.staff.id,
        editingShift.day.date,
        editingShift.start,
        editingShift.end,
        settings,
        true,
      );
    }
    onUpdateAssignments(next);
    setEditingShift(null);
  };

  const handleQuickAssignStandby = (staff: Staff, day: CalendarDay) => {
    const pref = preferences[makeCellKey(staff.id, day.date)];
    if (!pref || pref.type !== 'available') return;
    const startMin = timeToMinutes(pref.start);
    const endMin = timeToMinutes(pref.end);
    const maxSpan =
      staff.maxHoursPerDay * 60 +
      (settings.autoBreakRules
        ? staff.maxHoursPerDay >= 8
          ? 60
          : staff.maxHoursPerDay >= 6
            ? 45
            : 0
        : 0);
    const actualEnd = Math.min(endMin, startMin + maxSpan);
    const key = makeCellKey(staff.id, day.date);
    onUpdateAssignments({
      ...assignments,
      [key]: createAssignment(
        staff.id,
        day.date,
        pref.start,
        minutesToTime(actualEnd),
        settings,
        true,
      ),
    });
  };

  // 日別タイムライン用の計算
  const timelineData = useMemo(() => {
    if (!activeDay) return null;
    const openMin = timeToMinutes(settings.openTime);
    const closeMin = timeToMinutes(settings.closeTime);
    const totalSpan = Math.max(60, closeMin - openMin);
    const coreStart = timeToMinutes(settings.coreStartTime);
    const coreEnd = timeToMinutes(settings.coreEndTime);

    const dayEval = evaluation.byDate[activeDay.date];
    const workingRows = staffList
      .map((staff) => ({
        staff,
        shift: assignments[makeCellKey(staff.id, activeDay.date)],
      }))
      .filter((row): row is { staff: Staff; shift: NonNullable<typeof row.shift> } =>
        Boolean(row.shift),
      )
      .sort((a, b) => timeToMinutes(a.shift.start) - timeToMinutes(b.shift.start));

    const standbyStaff = staffList
      .map((staff) => ({
        staff,
        pref: preferences[makeCellKey(staff.id, activeDay.date)],
        assigned: Boolean(assignments[makeCellKey(staff.id, activeDay.date)]),
      }))
      .filter((item) => !item.assigned && item.pref?.type === 'available');

    // 30分刻みの時間帯カバレッジ
    const slots: Array<{
      time: string;
      count: number;
      target: number;
    }> = [];
    for (let m = openMin; m < closeMin; m += 30) {
      let count = 0;
      for (const { shift } of workingRows) {
        if (timeToMinutes(shift.start) <= m && timeToMinutes(shift.end) >= m + 30) {
          count++;
        }
      }
      const target =
        m < coreStart
          ? dayEval.demand.openCount
          : m < coreEnd
            ? dayEval.demand.coreCount
            : dayEval.demand.closeCount;
      slots.push({ time: minutesToTime(m), count, target });
    }

    // 時間軸目盛り（1時間ごと）
    const ticks: Array<{ label: string; pct: number }> = [];
    const firstHour = Math.ceil(openMin / 60) * 60;
    for (let m = firstHour; m <= closeMin; m += 60) {
      ticks.push({
        label: minutesToTime(m),
        pct: ((m - openMin) / totalSpan) * 100,
      });
    }

    return {
      openMin,
      closeMin,
      totalSpan,
      coreLeftPct: Math.max(0, ((coreStart - openMin) / totalSpan) * 100),
      coreWidthPct: Math.max(0, ((coreEnd - coreStart) / totalSpan) * 100),
      dayEval,
      workingRows,
      standbyStaff,
      slots,
      ticks,
    };
  }, [activeDay, assignments, evaluation, preferences, settings, staffList]);

  const previewBreak = editingShift
    ? calculateBreakMinutes(
        Math.max(0, timeToMinutes(editingShift.end) - timeToMinutes(editingShift.start)),
        settings.autoBreakRules,
      )
    : 0;
  const previewWork = editingShift
    ? Math.max(
        0,
        timeToMinutes(editingShift.end) - timeToMinutes(editingShift.start) - previewBreak,
      )
    : 0;

  return (
    <section aria-label="自動生成シフト表とCSV出力">
      <div className="page-intro">
        <div>
          <h2>
            {settings.storeName} — {year}年{month}月 シフト表
          </h2>
          <p>
            セルをクリックすると個別時間の微調整・休み変更ができます。日付ヘッダーをクリックすると下部の日別タイムラインが切り替わります。
          </p>
        </div>

        <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            id="btn-regenerate-schedule"
            type="button"
            className="btn btn-secondary"
            onClick={onRegenerate}
          >
            <Sparkles size={15} />
            自動再生成
          </button>
          <button
            id="btn-export-matrix-csv"
            type="button"
            className="btn btn-sage"
            onClick={onExportMatrixCsv}
          >
            <FileSpreadsheet size={15} />
            月間シフト表CSV出力
          </button>
          <button
            id="btn-export-detail-csv"
            type="button"
            className="btn btn-primary"
            onClick={onExportDetailCsv}
          >
            <Download size={15} />
            日別明細CSV出力
          </button>
          <button
            id="btn-print-schedule"
            type="button"
            className="btn btn-secondary"
            onClick={() => window.print()}
            title="シフト表を印刷"
          >
            <Printer size={15} />
            印刷
          </button>
        </div>
      </div>

      {/* サマリー指標 */}
      <div className="summary-strip">
        <div className="summary-metric">
          <span className="summary-metric-label">必要体制の充足日数</span>
          <div className="summary-metric-value">
            <span
              style={{
                color:
                  evaluation.satisfiedDays === evaluation.totalDays
                    ? 'var(--accent-sage)'
                    : 'var(--ink-primary)',
              }}
            >
              {evaluation.satisfiedDays}/{evaluation.totalDays}
            </span>
            <span className="summary-metric-sub">
              日（{Math.round((evaluation.satisfiedDays / Math.max(1, evaluation.totalDays)) * 100)}%）
            </span>
          </div>
        </div>

        <div className="summary-metric">
          <span className="summary-metric-label">月間総シフト枠</span>
          <div className="summary-metric-value">
            <span>{evaluation.totalShifts}</span>
            <span className="summary-metric-sub">シフト</span>
          </div>
        </div>

        <div className="summary-metric">
          <span className="summary-metric-label">店舗総実働時間</span>
          <div className="summary-metric-value">
            <span>{evaluation.totalWorkHours.toFixed(1)}</span>
            <span className="summary-metric-sub">時間（休憩控除後）</span>
          </div>
        </div>

        <div className="summary-metric">
          <span className="summary-metric-label">確認・調整が必要な項目</span>
          <div className="summary-metric-value">
            <span
              style={{
                color:
                  evaluation.warningCount === 0
                    ? 'var(--accent-sage)'
                    : 'var(--accent-amber)',
              }}
            >
              {evaluation.warningCount}
            </span>
            <span className="summary-metric-sub">
              {evaluation.warningCount === 0 ? 'すべて充足' : '件の不足・超過'}
            </span>
          </div>
        </div>
      </div>

      {/* 凡例 */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 10,
          flexWrap: 'wrap',
        }}
      >
        <div className="legend-bar">
          <span className="legend-item">
            <span className="legend-swatch shift-pill-full" />
            通し（フル）
          </span>
          <span className="legend-item">
            <span className="legend-swatch shift-pill-early" />
            早番
          </span>
          <span className="legend-item">
            <span className="legend-swatch shift-pill-mid" />
            中番
          </span>
          <span className="legend-item">
            <span className="legend-swatch shift-pill-late" />
            遅番
          </span>
          <span className="legend-item">
            <span className="legend-swatch shift-pill-custom" />
            カスタム
          </span>
          <span className="legend-item">
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'var(--accent-primary)',
                display: 'inline-block',
              }}
            />
            手動調整済み
          </span>
        </div>
        <span style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
          ※ CSVはUTF-8（BOM付き）のためExcelでそのまま開けます
        </span>
      </div>

      {/* 月間シフト表マトリクス */}
      <div className="matrix-card">
        <div className="matrix-scroll">
          <table className="matrix-table">
            <thead>
              <tr>
                <th className="col-sticky-left">スタッフ / スキル</th>
                {days.map((day) => {
                  const ev = evaluation.byDate[day.date];
                  const isBusy = ev?.dayType === 'busy';
                  const isRed = day.dayOfWeek === 0 || day.isHoliday;
                  const isBlue = day.dayOfWeek === 6 && !day.isHoliday;
                  const isSelected = activeDay?.date === day.date;
                  return (
                    <th
                      key={day.date}
                      className={
                        isBusy
                          ? 'day-col-busy'
                          : isRed
                            ? 'day-col-weekend'
                            : isBlue
                              ? 'day-col-sat'
                              : ''
                      }
                    >
                      <button
                        type="button"
                        className={`day-header-btn ${isSelected ? 'day-header-selected' : ''}`}
                        onClick={() => setSelectedDate(day.date)}
                        title={
                          ev?.warnings.length
                            ? `${day.dayOfMonth}日: ${ev.warnings.join(' / ')}`
                            : `${day.dayOfMonth}日(${day.weekdayLabel})のタイムラインを見る`
                        }
                      >
                        <span className={`day-num ${isRed ? 'day-sun' : isBlue ? 'day-sat' : ''}`}>
                          {day.dayOfMonth}
                        </span>
                        <span className={`day-dow ${isRed ? 'day-sun' : isBlue ? 'day-sat' : ''}`}>
                          {day.weekdayLabel}
                          {day.isHoliday ? '祝' : ''}
                        </span>
                        {isBusy && <span className="day-busy-tag">繁忙</span>}
                        <span style={{ marginTop: 2, display: 'inline-flex' }}>
                          {ev?.isSatisfied ? (
                            <CheckCircle2 size={12} color="var(--accent-sage)" />
                          ) : (
                            <AlertTriangle size={12} color="var(--accent-amber)" />
                          )}
                        </span>
                      </button>
                    </th>
                  );
                })}
                <th className="col-summary">月間集計</th>
              </tr>
            </thead>

            <tbody>
              {staffList.map((staff) => {
                const summary = evaluation.byStaff[staff.id];
                return (
                  <tr key={staff.id}>
                    <td className="col-sticky-left">
                      <div className="staff-cell-inner">
                        <div className="staff-name-row">
                          <span
                            className="staff-avatar-dot"
                            style={{
                              background:
                                STAFF_COLORS[staff.colorIndex % STAFF_COLORS.length],
                            }}
                          />
                          <span className="staff-name-text" title={staff.name}>
                            {staff.name}
                          </span>
                        </div>
                        <div className="staff-meta-row">
                          <span className={`badge badge-${staff.employment}`}>
                            {EMPLOYMENT_LABELS[staff.employment]}
                          </span>
                          {staff.roles.map((r) => (
                            <span key={r} className={`role-mini ${r}`}>
                              {settings.roleLabels[r]}
                            </span>
                          ))}
                        </div>
                      </div>
                    </td>

                    {days.map((day) => {
                      const shift = assignments[makeCellKey(staff.id, day.date)];
                      const ev = evaluation.byDate[day.date];
                      const isBusy = ev?.dayType === 'busy';
                      const isRed = day.dayOfWeek === 0 || day.isHoliday;
                      const isBlue = day.dayOfWeek === 6 && !day.isHoliday;

                      return (
                        <td
                          key={day.date}
                          className={`shift-cell ${
                            isBusy
                              ? 'day-col-busy'
                              : isRed
                                ? 'day-col-weekend'
                                : isBlue
                                  ? 'day-col-sat'
                                  : ''
                          }`}
                          onClick={() => openShiftModal(staff, day)}
                          title={
                            shift
                              ? `${staff.name} ${day.dayOfMonth}日: ${shift.start}-${shift.end} (休憩${shift.breakMinutes}分 / 実働${formatHours(shift.workMinutes)}) — クリックで編集`
                              : `${staff.name} ${day.dayOfMonth}日: 休み — クリックで追加`
                          }
                        >
                          {shift ? (
                            <div className={`shift-pill shift-pill-${shift.shiftKind}`}>
                              {shift.isManual && <span className="manual-dot" />}
                              <span className="shift-time-line">{shift.start}</span>
                              <span className="shift-time-line">{shift.end}</span>
                              {shift.breakMinutes > 0 && (
                                <span className="shift-sub-line">休{shift.breakMinutes}</span>
                              )}
                            </div>
                          ) : (
                            <div className="shift-pill shift-pill-off">休</div>
                          )}
                        </td>
                      );
                    })}

                    <td className="col-summary">
                      <div
                        className="mono"
                        style={{
                          fontWeight: 700,
                          fontSize: 12.5,
                          display: 'flex',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span>
                          {summary?.workDays ?? 0}
                          <span style={{ fontSize: 10.5, fontWeight: 400, color: 'var(--ink-muted)' }}>
                            /{staff.maxDaysPerMonth}日
                          </span>
                        </span>
                        <span>{formatHours(summary?.totalWorkMinutes ?? 0)}</span>
                      </div>
                      <div
                        style={{
                          fontSize: 10.5,
                          color: summary?.warnings.length
                            ? 'var(--accent-amber-text)'
                            : 'var(--ink-secondary)',
                          marginTop: 2,
                        }}
                      >
                        最大{summary?.maxConsecutiveDays ?? 0}連勤
                        {summary?.warnings.length ? ' ⚠' : ''}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            <tfoot>
              <tr>
                <td className="col-sticky-left">
                  <div>出勤人数（コア/目標）</div>
                  <div style={{ fontSize: 10, color: 'var(--ink-muted)', fontWeight: 500 }}>
                    {(settings.roleLabels.primary || 'A').slice(0, 1)}＝{settings.roleLabels.primary || '担当A'} / {(settings.roleLabels.secondary || 'B').slice(0, 1)}＝{settings.roleLabels.secondary || '担当B'}
                  </div>
                </td>
                {days.map((day) => {
                  const ev = evaluation.byDate[day.date];
                  const pInitial = (settings.roleLabels.primary || 'A').slice(0, 1);
                  const sInitial = (settings.roleLabels.secondary || 'B').slice(0, 1);
                  return (
                    <td
                      key={day.date}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedDate(day.date)}
                    >
                      <span className={ev?.isSatisfied ? 'status-pill-ok' : 'status-pill-warn'}>
                        {ev?.coreMinCount ?? 0}/{ev?.demand.coreCount ?? 0}
                      </span>
                      <div
                        className="mono"
                        style={{
                          fontSize: 9.5,
                          color: 'var(--ink-secondary)',
                          marginTop: 3,
                        }}
                      >
                        {pInitial}{ev?.primaryCount ?? 0} {sInitial}{ev?.secondaryCount ?? 0}
                      </div>
                    </td>
                  );
                })}
                <td className="col-summary" style={{ textAlign: 'center' }}>
                  <div className="mono" style={{ fontSize: 12 }}>
                    計 {evaluation.totalWorkHours.toFixed(1)}h
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* 日別タイムライン（ガントチャート） */}
      {activeDay && timelineData && (
        <div className="card timeline-card no-print">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                日別タイムライン：{month}月{activeDay.dayOfMonth}日（{activeDay.weekdayLabel}）
                {activeDay.holidayName && (
                  <span className="badge badge-warn">{activeDay.holidayName}</span>
                )}
                {timelineData.dayEval.dayType === 'busy' && (
                  <span className="badge badge-busy">繁忙日</span>
                )}
              </h3>
              <p className="card-subtitle">
                出勤 {timelineData.workingRows.length}名（{settings.roleLabels.primary}{' '}
                {timelineData.dayEval.primaryCount}名・{settings.roleLabels.secondary}{' '}
                {timelineData.dayEval.secondaryCount}名）｜目標：早番{timelineData.dayEval.demand.openCount}・コア
                {timelineData.dayEval.demand.coreCount}・遅番{timelineData.dayEval.demand.closeCount}名
              </p>
            </div>
            <div>
              {timelineData.dayEval.isSatisfied ? (
                <span className="badge badge-ok">
                  <CheckCircle2 size={13} />
                  すべての時間帯・ポジションを充足
                </span>
              ) : (
                <span className="badge badge-warn">
                  <AlertTriangle size={13} />
                  {timelineData.dayEval.warnings.length}件の不足あり
                </span>
              )}
            </div>
          </div>

          <div className="card-body">
            {timelineData.dayEval.warnings.length > 0 && (
              <div className="alert-list">
                {timelineData.dayEval.warnings.map((w) => (
                  <span key={w} className="alert-chip">
                    <AlertTriangle size={13} />
                    {w}
                  </span>
                ))}
              </div>
            )}

            <div className="timeline-grid">
              {/* 時間軸 */}
              <div className="timeline-axis">
                <span>スタッフ</span>
                <div className="timeline-axis-ticks">
                  {timelineData.ticks.map((tk) => (
                    <span
                      key={tk.label}
                      className="timeline-tick"
                      style={{ left: `${tk.pct}%` }}
                    >
                      {tk.label}
                    </span>
                  ))}
                </div>
                <span style={{ textAlign: 'right' }}>実働 / 休憩</span>
              </div>

              {/* スタッフ別バー */}
              {timelineData.workingRows.length === 0 ? (
                <div
                  style={{
                    padding: '20px 0',
                    textAlign: 'center',
                    color: 'var(--ink-muted)',
                  }}
                >
                  この日に割り当てられたスタッフはいません。
                </div>
              ) : (
                timelineData.workingRows.map(({ staff, shift }) => {
                  const leftPct =
                    ((timeToMinutes(shift.start) - timelineData.openMin) /
                      timelineData.totalSpan) *
                    100;
                  const widthPct =
                    ((timeToMinutes(shift.end) - timeToMinutes(shift.start)) /
                      timelineData.totalSpan) *
                    100;
                  return (
                    <div key={staff.id} className="timeline-row">
                      <div style={{ minWidth: 0 }}>
                        <div className="staff-name-text" style={{ fontSize: 12.5 }}>
                          {staff.name}
                        </div>
                        <div className="staff-meta-row" style={{ marginTop: 2 }}>
                          {staff.roles.map((r) => (
                            <span key={r} className={`role-mini ${r}`}>
                              {settings.roleLabels[r]}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="timeline-track">
                        <div
                          className="timeline-core-band"
                          style={{
                            left: `${timelineData.coreLeftPct}%`,
                            width: `${timelineData.coreWidthPct}%`,
                          }}
                        />
                        <button
                          type="button"
                          className={`timeline-bar shift-pill-${shift.shiftKind}`}
                          style={{
                            left: `${Math.max(0, leftPct)}%`,
                            width: `${Math.min(100, widthPct)}%`,
                          }}
                          onClick={() => openShiftModal(staff, activeDay)}
                          title="クリックして時間を微調整"
                        >
                          {shift.start} – {shift.end}
                        </button>
                      </div>

                      <div
                        className="mono"
                        style={{
                          textAlign: 'right',
                          fontSize: 11.5,
                          color: 'var(--ink-secondary)',
                        }}
                      >
                        <strong>{formatHours(shift.workMinutes)}</strong>
                        {shift.breakMinutes > 0 && (
                          <span style={{ display: 'block', fontSize: 10 }}>
                            休{shift.breakMinutes}分
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* 30分刻み在籍人数グラフ */}
              <div className="timeline-row" style={{ marginTop: 6 }}>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                  時間帯別 在籍人数
                  <div style={{ fontSize: 10, fontWeight: 400, color: 'var(--ink-muted)' }}>
                    緑＝充足 / 橙＝不足
                  </div>
                </div>
                <div className="coverage-bars">
                  {timelineData.slots.map((slot) => {
                    const maxRef = Math.max(
                      6,
                      timelineData.dayEval.demand.coreCount + 1,
                      ...timelineData.slots.map((s) => s.count),
                    );
                    const heightPct = Math.max(12, (slot.count / maxRef) * 100);
                    const isShort = slot.count < slot.target;
                    return (
                      <div
                        key={slot.time}
                        className="coverage-slot"
                        title={`${slot.time}〜: ${slot.count}名（目標 ${slot.target}名）`}
                      >
                        <span className="coverage-count">{slot.count}</span>
                        <div
                          className={`coverage-col ${isShort ? 'short' : 'ok'}`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div style={{ textAlign: 'right', fontSize: 10.5, color: 'var(--ink-muted)' }}>
                  30分単位
                </div>
              </div>
            </div>

            {/* 待機スタッフ（希望あり・未配置）のワンクリック追加 */}
            {timelineData.standbyStaff.length > 0 && (
              <div className="standby-box">
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--ink-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <UserPlus size={14} />
                  この日に出勤希望を出している未配置スタッフ（クリックでシフト追加）
                </div>
                <div className="standby-list">
                  {timelineData.standbyStaff.map(({ staff, pref }) => (
                    <div key={staff.id} className="standby-chip">
                      <span style={{ fontWeight: 600 }}>{staff.name}</span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                        {pref?.type === 'available' ? `${pref.start}-${pref.end}` : ''}
                      </span>
                      <span style={{ display: 'inline-flex', gap: 3 }}>
                        {staff.roles.map((r) => (
                          <span key={r} className={`role-mini ${r}`}>
                            {settings.roleLabels[r]}
                          </span>
                        ))}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '3px 8px' }}
                        onClick={() => handleQuickAssignStandby(staff, activeDay)}
                      >
                        <Plus size={12} />
                        追加
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 個別シフト手動調整モーダル */}
      {editingShift && (
        <div
          className="modal-backdrop"
          onClick={() => setEditingShift(null)}
          role="dialog"
          aria-modal="true"
          aria-label="シフトの手動調整"
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{editingShift.staff.name}</h3>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                  {month}月{editingShift.day.dayOfMonth}日（{editingShift.day.weekdayLabel}）のシフト調整
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setEditingShift(null)}
                aria-label="閉じる"
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              {/* 本人の勤務希望を表示 */}
              {(() => {
                const pref =
                  preferences[
                    makeCellKey(editingShift.staff.id, editingShift.day.date)
                  ];
                return (
                  <div
                    style={{
                      padding: '9px 12px',
                      borderRadius: 8,
                      background: 'var(--bg-canvas)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: 'var(--ink-secondary)', marginRight: 8 }}>
                      スタッフの希望：
                    </span>
                    <strong className="mono">
                      {pref?.type === 'available'
                        ? `${pref.start} 〜 ${pref.end}${pref.note ? ` (${pref.note})` : ''}`
                        : '休み希望'}
                    </strong>
                  </div>
                );
              })()}

              <div className="field">
                <span className="field-label">配置ステータス</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${editingShift.isWorking ? 'btn-sage' : 'btn-secondary'}`}
                    onClick={() =>
                      setEditingShift({ ...editingShift, isWorking: true })
                    }
                  >
                    出勤にする
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${!editingShift.isWorking ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() =>
                      setEditingShift({ ...editingShift, isWorking: false })
                    }
                  >
                    休みにする
                  </button>
                </div>
              </div>

              {editingShift.isWorking && (
                <>
                  <div className="form-grid-2">
                    <div className="field">
                      <label className="field-label">開始時間</label>
                      <select
                        className="select mono"
                        value={editingShift.start}
                        onChange={(e) =>
                          setEditingShift({
                            ...editingShift,
                            start: e.target.value,
                          })
                        }
                      >
                        {TIME_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label className="field-label">終了時間</label>
                      <select
                        className="select mono"
                        value={editingShift.end}
                        onChange={(e) =>
                          setEditingShift({
                            ...editingShift,
                            end: e.target.value,
                          })
                        }
                      >
                        {TIME_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {timeToMinutes(editingShift.end) >
                  timeToMinutes(editingShift.start) ? (
                    <div
                      className="mono"
                      style={{ fontSize: 12, color: 'var(--ink-secondary)' }}
                    >
                      実働 <strong>{formatHours(previewWork)}</strong>（自動休憩{' '}
                      {previewBreak}分）
                    </div>
                  ) : (
                    <div style={{ fontSize: 12, color: 'var(--accent-rose)' }}>
                      終了時間は開始時間より後に設定してください。
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditingShift(null)}
              >
                キャンセル
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={
                  editingShift.isWorking &&
                  timeToMinutes(editingShift.end) <= timeToMinutes(editingShift.start)
                }
                onClick={handleSaveShiftEdit}
              >
                変更を保存
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
