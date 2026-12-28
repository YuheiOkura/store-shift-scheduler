import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  Lightbulb,
  Plus,
  Printer,
  Sparkles,
  Table2,
  User,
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

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const;
const TIME_OPTIONS = generateTimeOptions('08:00', '22:00', 30);

type ScheduleViewMode = 'daily' | 'staff' | 'matrix';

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
  onOpenGuide: () => void;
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
  onOpenGuide,
}: ScheduleViewProps) {
  const [viewMode, setViewMode] = useState<ScheduleViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 820
      ? 'daily'
      : 'matrix',
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    () => days.find((d) => d.isWeekend)?.date ?? days[0]?.date ?? '',
  );
  const [selectedStaffId, setSelectedStaffId] = useState<string>(
    () => staffList[0]?.id ?? '',
  );

  // 個別シフト手動調整モーダル
  const [editingShift, setEditingShift] = useState<{
    staff: Staff;
    day: CalendarDay;
    isWorking: boolean;
    start: string;
    end: string;
  } | null>(null);

  const activeDayIndex = useMemo(() => {
    const idx = days.findIndex((d) => d.date === selectedDate);
    return idx >= 0 ? idx : 0;
  }, [days, selectedDate]);

  const activeDay = days[activeDayIndex] ?? days[0];

  const selectedStaffIndex = useMemo(() => {
    const idx = staffList.findIndex((s) => s.id === selectedStaffId);
    return idx >= 0 ? idx : 0;
  }, [staffList, selectedStaffId]);

  const activeStaff = staffList[selectedStaffIndex] ?? staffList[0];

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

  const leadingEmptyDays = days[0]?.dayOfWeek ?? 0;

  const renderTimelineCard = (showDateNav: boolean) => {
    if (!activeDay || !timelineData) return null;
    return (
      <div className="card timeline-card no-print">
        {showDateNav && (
          /* スマホ・日別モード用の日付ピルストリップ */
          <div className="date-strip-scroll" role="tablist" aria-label="表示する日付を選択">
            {days.map((d) => {
              const ev = evaluation.byDate[d.date];
              const isSelected = d.date === activeDay.date;
              const isRed = d.dayOfWeek === 0 || d.isHoliday;
              const isBlue = d.dayOfWeek === 6 && !d.isHoliday;
              return (
                <button
                  key={d.date}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`date-strip-pill ${isSelected ? 'active' : ''}`}
                  onClick={() => setSelectedDate(d.date)}
                >
                  <span
                    className={`date-strip-num mono ${
                      isRed ? 'day-sun' : isBlue ? 'day-sat' : ''
                    }`}
                  >
                    {d.dayOfMonth}
                  </span>
                  <span className="date-strip-dow">
                    {d.weekdayLabel}
                    {ev?.dayType === 'busy' ? '・繁' : ''}
                  </span>
                  <span className="date-strip-icon">
                    {ev?.isSatisfied ? (
                      <CheckCircle2 size={11} color="var(--accent-sage)" />
                    ) : (
                      <AlertTriangle size={11} color="var(--accent-amber)" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="card-header">
          <div className="daily-header-nav">
            {showDateNav && (
              <button
                type="button"
                className="icon-btn"
                disabled={activeDayIndex <= 0}
                onClick={() =>
                  setSelectedDate(days[Math.max(0, activeDayIndex - 1)].date)
                }
                aria-label="前日へ"
              >
                <ChevronLeft size={18} />
              </button>
            )}
            <div>
              <h3 className="card-title" style={{ flexWrap: 'wrap' }}>
                {month}月{activeDay.dayOfMonth}日（{activeDay.weekdayLabel}）のシフト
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
                {timelineData.dayEval.secondaryCount}名）｜目標：早番
                {timelineData.dayEval.demand.openCount}・コア
                {timelineData.dayEval.demand.coreCount}・遅番
                {timelineData.dayEval.demand.closeCount}名
              </p>
            </div>
            {showDateNav && (
              <button
                type="button"
                className="icon-btn"
                disabled={activeDayIndex >= days.length - 1}
                onClick={() =>
                  setSelectedDate(
                    days[Math.min(days.length - 1, activeDayIndex + 1)].date,
                  )
                }
                aria-label="翌日へ"
              >
                <ChevronRight size={18} />
              </button>
            )}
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

          {/* PC用ガントチャート */}
          <div className="timeline-grid desktop-only-block">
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

            {timelineData.workingRows.length === 0 ? (
              <div className="empty-day-msg">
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
                        title="タップして時間を微調整"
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
          </div>

          {/* スマホ用シフトカード一覧（横幅100%・タップで即編集） */}
          <div className="mobile-only-block mobile-daily-cards">
            {timelineData.workingRows.length === 0 ? (
              <div className="empty-day-msg">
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
                  <button
                    key={staff.id}
                    type="button"
                    className="mobile-shift-card"
                    onClick={() => openShiftModal(staff, activeDay)}
                  >
                    <div className="mobile-shift-card-top">
                      <div className="staff-name-row">
                        <span
                          className="staff-avatar-dot"
                          style={{
                            background:
                              STAFF_COLORS[staff.colorIndex % STAFF_COLORS.length],
                          }}
                        />
                        <span className="staff-name-text">{staff.name}</span>
                        {shift.isManual && (
                          <span className="badge badge-busy" style={{ fontSize: 9.5 }}>
                            手動調整
                          </span>
                        )}
                      </div>
                      <div className={`mobile-shift-time-badge shift-pill-${shift.shiftKind} mono`}>
                        {shift.start} – {shift.end}
                      </div>
                    </div>

                    <div className="mobile-shift-card-meta">
                      <div className="staff-meta-row">
                        {staff.roles.map((r) => (
                          <span key={r} className={`role-mini ${r}`}>
                            {settings.roleLabels[r]}
                          </span>
                        ))}
                      </div>
                      <span className="mono" style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                        実働 <strong>{formatHours(shift.workMinutes)}</strong>
                        {shift.breakMinutes > 0 ? `（休${shift.breakMinutes}分）` : ''}
                      </span>
                    </div>

                    <div className="mobile-mini-track">
                      <div
                        className="timeline-core-band"
                        style={{
                          left: `${timelineData.coreLeftPct}%`,
                          width: `${timelineData.coreWidthPct}%`,
                        }}
                      />
                      <div
                        className={`mobile-mini-bar shift-pill-${shift.shiftKind}`}
                        style={{
                          left: `${Math.max(0, leftPct)}%`,
                          width: `${Math.min(100, widthPct)}%`,
                        }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* 30分刻み在籍人数グラフ */}
          <div className="coverage-section">
            <div className="coverage-header">
              <span>時間帯別 在籍人数（30分単位）</span>
              <span style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 400 }}>
                {settings.openTime}〜{settings.closeTime}（緑＝充足 / 橙＝不足）
              </span>
            </div>
            <div className="coverage-bars">
              {timelineData.slots.map((slot) => {
                const maxRef = Math.max(
                  6,
                  timelineData.dayEval.demand.coreCount + 1,
                  ...timelineData.slots.map((s) => s.count),
                );
                const heightPct = Math.max(14, (slot.count / maxRef) * 100);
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
          </div>

          {/* 待機スタッフ（希望あり・未配置）のワンタップ追加 */}
          {timelineData.standbyStaff.length > 0 && (
            <div className="standby-box">
              <div className="standby-title">
                <UserPlus size={14} />
                この日に出勤希望がある未配置スタッフ（タップで追加）
              </div>
              <div className="standby-list">
                {timelineData.standbyStaff.map(({ staff, pref }) => (
                  <div key={staff.id} className="standby-chip">
                    <div className="standby-chip-info">
                      <span style={{ fontWeight: 600 }}>{staff.name}</span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                        {pref?.type === 'available' ? `${pref.start}-${pref.end}` : ''}
                      </span>
                      <span style={{ display: 'inline-flex', gap: 3, flexWrap: 'wrap' }}>
                        {staff.roles.map((r) => (
                          <span key={r} className={`role-mini ${r}`}>
                            {settings.roleLabels[r]}
                          </span>
                        ))}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '4px 9px' }}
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
    );
  };

  return (
    <section aria-label="自動生成シフト表とCSV出力">
      {/* ワンポイントガイドバー */}
      <div className="step-guide-banner no-print">
        <div className="step-guide-text">
          <Lightbulb size={16} className="step-guide-icon" />
          <span>
            <strong>STEP 3：</strong>
            シフト枠をタップすると時間を手直しできます。完成したらCSV出力ボタンで保存（Excel対応）しましょう。
          </span>
        </div>
        <button
          type="button"
          className="step-guide-link"
          onClick={onOpenGuide}
        >
          詳しい使い方を見る
        </button>
      </div>

      <div className="page-intro">
        <div>
          <h2>
            {settings.storeName} — {year}年{month}月 シフト表
          </h2>
          <p>
            各シフト枠をタップすると開始・終了時間の微調整や休み変更ができます。CSVはExcelで文字化けせずそのまま開けます。
          </p>
        </div>

        <div id="tour-export-actions" className="export-actions-bar no-print">
          <button
            id="btn-export-matrix-csv"
            type="button"
            className="btn btn-sage"
            onClick={onExportMatrixCsv}
          >
            <FileSpreadsheet size={15} />
            月間シフト表CSV
          </button>
          <button
            id="btn-export-detail-csv"
            type="button"
            className="btn btn-primary"
            onClick={onExportDetailCsv}
          >
            <Download size={15} />
            日別明細CSV
          </button>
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
            id="btn-print-schedule"
            type="button"
            className="btn btn-secondary hide-mobile-print"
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
            <span className="summary-metric-sub">枠</span>
          </div>
        </div>

        <div className="summary-metric">
          <span className="summary-metric-label">店舗総実働時間</span>
          <div className="summary-metric-value">
            <span>{evaluation.totalWorkHours.toFixed(1)}</span>
            <span className="summary-metric-sub">時間</span>
          </div>
        </div>

        <div className="summary-metric">
          <span className="summary-metric-label">要確認・不足項目</span>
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
              {evaluation.warningCount === 0 ? 'すべて充足' : '件'}
            </span>
          </div>
        </div>
      </div>

      {/* 表示モード切替（日別シフト / スタッフ別 / 月間一覧表） */}
      <div className="view-mode-bar no-print">
        <div className="segmented-control" role="tablist" aria-label="シフト表の表示形式">
          <button
            id="btn-sched-view-daily"
            type="button"
            role="tab"
            aria-selected={viewMode === 'daily'}
            className={`segment-btn ${viewMode === 'daily' ? 'active' : ''}`}
            onClick={() => setViewMode('daily')}
          >
            <Clock size={14} />
            日別シフト
          </button>
          <button
            id="btn-sched-view-staff"
            type="button"
            role="tab"
            aria-selected={viewMode === 'staff'}
            className={`segment-btn ${viewMode === 'staff' ? 'active' : ''}`}
            onClick={() => setViewMode('staff')}
          >
            <User size={14} />
            スタッフ別
          </button>
          <button
            id="btn-sched-view-matrix"
            type="button"
            role="tab"
            aria-selected={viewMode === 'matrix'}
            className={`segment-btn ${viewMode === 'matrix' ? 'active' : ''}`}
            onClick={() => setViewMode('matrix')}
          >
            <Table2 size={14} />
            月間一覧表
          </button>
        </div>

        <div className="legend-bar">
          <span className="legend-item">
            <span className="legend-swatch shift-pill-full" />
            通し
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
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'var(--accent-primary)',
                display: 'inline-block',
              }}
            />
            手動調整
          </span>
        </div>
      </div>

      {viewMode === 'daily' && renderTimelineCard(true)}

      {viewMode === 'staff' && activeStaff && (
        /* スタッフ別7列シフトカレンダー（スマホでの個人シフト確認・微調整に最適） */
        <div className="card staff-calendar-card no-print">
          <div className="staff-switcher-strip" role="tablist" aria-label="確認するスタッフを選択">
            {staffList.map((st) => {
              const isSelected = st.id === activeStaff.id;
              const sum = evaluation.byStaff[st.id];
              return (
                <button
                  key={st.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`staff-pill-tab ${isSelected ? 'active' : ''}`}
                  onClick={() => setSelectedStaffId(st.id)}
                >
                  <span
                    className="staff-avatar-dot"
                    style={{
                      background:
                        STAFF_COLORS[st.colorIndex % STAFF_COLORS.length],
                    }}
                  />
                  <span className="staff-pill-name">{st.name}</span>
                  <span className="staff-pill-count mono">
                    {sum?.workDays ?? 0}日
                  </span>
                </button>
              );
            })}
          </div>

          {(() => {
            const sum = evaluation.byStaff[activeStaff.id];
            return (
              <div className="staff-calendar-header">
                <div className="staff-calendar-nav">
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={selectedStaffIndex <= 0}
                    onClick={() =>
                      setSelectedStaffId(
                        staffList[Math.max(0, selectedStaffIndex - 1)].id,
                      )
                    }
                    aria-label="前のスタッフへ"
                  >
                    <ChevronLeft size={18} />
                  </button>

                  <div className="staff-calendar-person">
                    <div className="staff-calendar-name-line">
                      <span
                        className="staff-avatar-dot"
                        style={{
                          background:
                            STAFF_COLORS[
                              activeStaff.colorIndex % STAFF_COLORS.length
                            ],
                        }}
                      />
                      <strong>{activeStaff.name}</strong>
                      <span className={`badge badge-${activeStaff.employment}`}>
                        {EMPLOYMENT_LABELS[activeStaff.employment]}
                      </span>
                    </div>
                    <div className="staff-meta-row">
                      {activeStaff.roles.map((r) => (
                        <span key={r} className={`role-mini ${r}`}>
                          {settings.roleLabels[r]}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="icon-btn"
                    disabled={selectedStaffIndex >= staffList.length - 1}
                    onClick={() =>
                      setSelectedStaffId(
                        staffList[
                          Math.min(staffList.length - 1, selectedStaffIndex + 1)
                        ].id,
                      )
                    }
                    aria-label="次のスタッフへ"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>

                <div className="staff-monthly-stats mono">
                  <span>
                    出勤 <strong>{sum?.workDays ?? 0}</strong>/{activeStaff.maxDaysPerMonth}日
                  </span>
                  <span>
                    実働 <strong>{formatHours(sum?.totalWorkMinutes ?? 0)}</strong>
                  </span>
                  <span>
                    最大 <strong>{sum?.maxConsecutiveDays ?? 0}</strong>連勤
                  </span>
                </div>
              </div>
            );
          })()}

          <div className="month-cal-wrap">
            <div className="month-cal-weekdays">
              {WEEKDAYS.map((w, idx) => (
                <div
                  key={w}
                  className={`month-cal-dow ${idx === 0 ? 'day-sun' : idx === 6 ? 'day-sat' : ''}`}
                >
                  {w}
                </div>
              ))}
            </div>

            <div className="month-cal-grid">
              {Array.from({ length: leadingEmptyDays }).map((_, i) => (
                <div key={`empty-${i}`} className="month-cal-empty" />
              ))}

              {days.map((day) => {
                const shift = assignments[makeCellKey(activeStaff.id, day.date)];
                const isBusy = settings.busyDates.includes(day.date);
                const isRed = day.dayOfWeek === 0 || day.isHoliday;
                const isBlue = day.dayOfWeek === 6 && !day.isHoliday;

                return (
                  <button
                    key={day.date}
                    type="button"
                    className={`month-cal-cell ${isBusy ? 'is-busy' : ''}`}
                    onClick={() => openShiftModal(activeStaff, day)}
                  >
                    <div className="month-cal-cell-top">
                      <span
                        className={`month-cal-daynum mono ${
                          isRed ? 'day-sun' : isBlue ? 'day-sat' : ''
                        }`}
                      >
                        {day.dayOfMonth}
                      </span>
                      {shift?.isManual && <span className="manual-dot-inline" />}
                    </div>

                    {shift ? (
                      <div className={`month-cal-badge shift-pill-${shift.shiftKind}`}>
                        <span className="mono">{shift.start}</span>
                        <span className="mono">{shift.end}</span>
                      </div>
                    ) : (
                      <div className="month-cal-badge pref-pill-off">
                        <span>休</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="staff-calendar-footer">
            <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
              <Calendar size={13} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
              日付セルをタップすると時間を個別に変更できます
            </span>
          </div>
        </div>
      )}

      {/* 月間一覧表（マトリクス）表示（印刷時は常に表示） */}
      <div className={viewMode === 'matrix' ? '' : 'print-only-matrix'}>
        <div className="matrix-card">
          <div className="matrix-scroll">
            <table className="matrix-table">
              <thead>
                <tr>
                  <th className="col-sticky-left">スタッフ / 担当</th>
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
                                ? `${staff.name} ${day.dayOfMonth}日: ${shift.start}-${shift.end} (休憩${shift.breakMinutes}分 / 実働${formatHours(shift.workMinutes)}) — タップで編集`
                                : `${staff.name} ${day.dayOfMonth}日: 休み — タップで追加`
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
                      {(settings.roleLabels.primary || 'A').slice(0, 1)}＝{settings.roleLabels.primary || '担当A'} /{' '}
                      {(settings.roleLabels.secondary || 'B').slice(0, 1)}＝{settings.roleLabels.secondary || '担当B'}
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
                          {pInitial}
                          {ev?.primaryCount ?? 0} {sInitial}
                          {ev?.secondaryCount ?? 0}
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

        {viewMode === 'matrix' && renderTimelineCard(false)}
      </div>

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
