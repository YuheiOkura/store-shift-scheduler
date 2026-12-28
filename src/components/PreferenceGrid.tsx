import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarRange,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Lightbulb,
  Pencil,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import {
  EMPLOYMENT_LABELS,
  makeCellKey,
  type CalendarDay,
  type PreferenceMap,
  type ShiftPreference,
  type Staff,
  type StoreSettings,
} from '../types/shift';
import { generateTimeOptions, timeToMinutes } from '../utils/calendar';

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

type StampId = 'full' | 'early' | 'mid' | 'late' | 'off' | 'edit';
type PrefViewMode = 'calendar' | 'matrix';

interface StampDef {
  id: StampId;
  label: string;
  sub: string;
  color: string;
  preference?: ShiftPreference;
}

interface PreferenceGridProps {
  days: CalendarDay[];
  staffList: Staff[];
  preferences: PreferenceMap;
  settings: StoreSettings;
  onUpdatePreferences: (next: PreferenceMap) => void;
  onGenerateSchedule: () => void;
  onOpenGuide: () => void;
}

export function PreferenceGrid({
  days,
  staffList,
  preferences,
  settings,
  onUpdatePreferences,
  onGenerateSchedule,
  onOpenGuide,
}: PreferenceGridProps) {
  const [activeStamp, setActiveStamp] = useState<StampId>('full');
  const [isPainting, setIsPainting] = useState(false);
  const [viewMode, setViewMode] = useState<PrefViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth <= 820
      ? 'calendar'
      : 'matrix',
  );
  const [selectedStaffId, setSelectedStaffId] = useState<string>(
    () => staffList[0]?.id ?? '',
  );

  // 個別時間編集モーダル
  const [editingCell, setEditingCell] = useState<{
    staff: Staff;
    day: CalendarDay;
    type: 'available' | 'off';
    start: string;
    end: string;
    note: string;
  } | null>(null);

  // 曜日一括適用モーダル
  const [bulkModal, setBulkModal] = useState<{
    staff: Staff;
    weekdays: number[];
    type: 'available' | 'off';
    start: string;
    end: string;
  } | null>(null);

  const selectedStaffIndex = useMemo(() => {
    const idx = staffList.findIndex((s) => s.id === selectedStaffId);
    return idx >= 0 ? idx : 0;
  }, [staffList, selectedStaffId]);

  const activeStaff = staffList[selectedStaffIndex] ?? staffList[0];

  const stamps: StampDef[] = useMemo(
    () => [
      {
        id: 'full',
        label: '終日OK',
        sub: `${settings.openTime}-${settings.closeTime}`,
        color: '#2f6f5e',
        preference: {
          type: 'available',
          start: settings.openTime,
          end: settings.closeTime,
        },
      },
      {
        id: 'early',
        label: '早番希望',
        sub: `${settings.openTime}-${settings.earlyEndTime}`,
        color: '#c67b1f',
        preference: {
          type: 'available',
          start: settings.openTime,
          end: settings.earlyEndTime,
        },
      },
      {
        id: 'mid',
        label: '中番希望',
        sub: `${settings.coreStartTime}-${settings.coreEndTime}`,
        color: '#564272',
        preference: {
          type: 'available',
          start: settings.coreStartTime,
          end: settings.coreEndTime,
        },
      },
      {
        id: 'late',
        label: '遅番希望',
        sub: `${settings.lateStartTime}-${settings.closeTime}`,
        color: '#3b5b8a',
        preference: {
          type: 'available',
          start: settings.lateStartTime,
          end: settings.closeTime,
        },
      },
      {
        id: 'off',
        label: '休み希望',
        sub: '出勤不可',
        color: '#b84255',
        preference: { type: 'off' },
      },
      {
        id: 'edit',
        label: '時間指定',
        sub: '自由入力',
        color: '#c85a3f',
      },
    ],
    [settings],
  );

  useEffect(() => {
    const handlePointerUp = () => setIsPainting(false);
    window.addEventListener('pointerup', handlePointerUp);
    return () => window.removeEventListener('pointerup', handlePointerUp);
  }, []);

  const applyStampToCell = (staffId: string, date: string) => {
    const stamp = stamps.find((s) => s.id === activeStamp);
    if (!stamp || !stamp.preference) return;
    const key = makeCellKey(staffId, date);
    onUpdatePreferences({
      ...preferences,
      [key]: { ...stamp.preference },
    });
  };

  const openEditModal = (staff: Staff, day: CalendarDay) => {
    const current = preferences[makeCellKey(staff.id, day.date)];
    if (current && current.type === 'available') {
      setEditingCell({
        staff,
        day,
        type: 'available',
        start: current.start,
        end: current.end,
        note: current.note ?? '',
      });
    } else {
      setEditingCell({
        staff,
        day,
        type: current?.type === 'off' ? 'off' : 'available',
        start: settings.openTime,
        end: settings.closeTime,
        note: current?.note ?? '',
      });
    }
  };

  const handleCellTapOrClick = (staff: Staff, day: CalendarDay) => {
    if (activeStamp === 'edit') {
      openEditModal(staff, day);
      return;
    }
    applyStampToCell(staff.id, day.date);
  };

  const handleMatrixPointerDown = (
    e: React.PointerEvent,
    staff: Staff,
    day: CalendarDay,
  ) => {
    if (e.pointerType !== 'mouse') return;
    if (activeStamp === 'edit') {
      openEditModal(staff, day);
      return;
    }
    setIsPainting(true);
    applyStampToCell(staff.id, day.date);
  };

  const handleMatrixPointerEnter = (
    e: React.PointerEvent,
    staff: Staff,
    day: CalendarDay,
  ) => {
    if (e.pointerType !== 'mouse' || !isPainting || activeStamp === 'edit') {
      return;
    }
    applyStampToCell(staff.id, day.date);
  };

  const handleSaveEditModal = () => {
    if (!editingCell) return;
    const key = makeCellKey(editingCell.staff.id, editingCell.day.date);
    if (editingCell.type === 'off') {
      onUpdatePreferences({
        ...preferences,
        [key]: { type: 'off', note: editingCell.note.trim() || undefined },
      });
    } else {
      if (timeToMinutes(editingCell.end) <= timeToMinutes(editingCell.start)) {
        return;
      }
      onUpdatePreferences({
        ...preferences,
        [key]: {
          type: 'available',
          start: editingCell.start,
          end: editingCell.end,
          note: editingCell.note.trim() || undefined,
        },
      });
    }
    setEditingCell(null);
  };

  const handleApplyBulkWeekdays = () => {
    if (!bulkModal || bulkModal.weekdays.length === 0) return;
    if (
      bulkModal.type === 'available' &&
      timeToMinutes(bulkModal.end) <= timeToMinutes(bulkModal.start)
    ) {
      return;
    }
    const next = { ...preferences };
    for (const day of days) {
      if (bulkModal.weekdays.includes(day.dayOfWeek)) {
        const key = makeCellKey(bulkModal.staff.id, day.date);
        next[key] =
          bulkModal.type === 'off'
            ? { type: 'off' }
            : {
                type: 'available',
                start: bulkModal.start,
                end: bulkModal.end,
              };
      }
    }
    onUpdatePreferences(next);
    setBulkModal(null);
  };

  const handleFillStaffAvailable = (staffId: string) => {
    const next = { ...preferences };
    for (const d of days) {
      next[makeCellKey(staffId, d.date)] = {
        type: 'available',
        start: settings.openTime,
        end: settings.closeTime,
      };
    }
    onUpdatePreferences(next);
  };

  const handleClearStaff = (staffId: string) => {
    const next = { ...preferences };
    for (const d of days) {
      next[makeCellKey(staffId, d.date)] = { type: 'off' };
    }
    onUpdatePreferences(next);
  };

  const handleFillAllAvailable = () => {
    const next: PreferenceMap = {};
    for (const st of staffList) {
      for (const d of days) {
        next[makeCellKey(st.id, d.date)] = {
          type: 'available',
          start: settings.openTime,
          end: settings.closeTime,
        };
      }
    }
    onUpdatePreferences(next);
  };

  const handleClearAll = () => {
    const next: PreferenceMap = {};
    for (const st of staffList) {
      for (const d of days) {
        next[makeCellKey(st.id, d.date)] = { type: 'off' };
      }
    }
    onUpdatePreferences(next);
  };

  const classifyPrefStyle = (pref?: ShiftPreference): string => {
    if (!pref || pref.type === 'off') return 'pref-pill-off';
    const openMin = timeToMinutes(settings.openTime);
    const closeMin = timeToMinutes(settings.closeTime);
    const earlyEndMin = timeToMinutes(settings.earlyEndTime);
    const lateStartMin = timeToMinutes(settings.lateStartTime);
    const s = timeToMinutes(pref.start);
    const e = timeToMinutes(pref.end);
    if (s <= openMin + 30 && e >= closeMin - 30) return 'pref-pill-full';
    if (s <= openMin + 30 && e <= earlyEndMin + 60) return 'pref-pill-early';
    if (s >= lateStartMin - 60 && e >= closeMin - 30) return 'pref-pill-late';
    return 'pref-pill-custom';
  };

  const availableCountByDate = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const day of days) {
      let c = 0;
      for (const st of staffList) {
        const pref = preferences[makeCellKey(st.id, day.date)];
        if (pref && pref.type === 'available') c++;
      }
      counts[day.date] = c;
    }
    return counts;
  }, [days, staffList, preferences]);

  const staffAvailableCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const st of staffList) {
      let c = 0;
      for (const d of days) {
        if (preferences[makeCellKey(st.id, d.date)]?.type === 'available') {
          c++;
        }
      }
      counts[st.id] = c;
    }
    return counts;
  }, [days, staffList, preferences]);

  const leadingEmptyDays = days[0]?.dayOfWeek ?? 0;

  return (
    <section aria-label="勤務希望時間の入力">
      {/* ワンポイントガイドバー */}
      <div className="step-guide-banner">
        <div className="step-guide-text">
          <Lightbulb size={16} className="step-guide-icon" />
          <span>
            <strong>STEP 2：</strong>
            ① スタンプを選ぶ → ② 日付をタップして希望を入力 → ③「シフトを自動生成」を押します。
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
          <h2>スタッフ勤務希望の入力</h2>
          <p>
            スタンプを選んで日付をタップするだけで希望時間を入力できます。「曜日一括」を使えば固定シフトも一瞬で反映できます。
          </p>
        </div>
        <div id="tour-generate-btn" className="intro-cta-wrap">
          <button
            id="btn-generate-schedule-primary"
            type="button"
            className="btn btn-primary btn-lg mobile-full-btn"
            onClick={onGenerateSchedule}
          >
            <Sparkles size={16} />
            この希望でシフトを自動生成
          </button>
        </div>
      </div>

      {/* 表示モード切替バー（スマホ最適なカレンダー入力 / 全体一覧表） */}
      <div className="view-mode-bar">
        <div className="segmented-control" role="tablist" aria-label="希望入力の表示形式">
          <button
            id="btn-pref-view-calendar"
            type="button"
            role="tab"
            aria-selected={viewMode === 'calendar'}
            className={`segment-btn ${viewMode === 'calendar' ? 'active' : ''}`}
            onClick={() => setViewMode('calendar')}
          >
            <Calendar size={14} />
            スタッフ別カレンダー
          </button>
          <button
            id="btn-pref-view-matrix"
            type="button"
            role="tab"
            aria-selected={viewMode === 'matrix'}
            className={`segment-btn ${viewMode === 'matrix' ? 'active' : ''}`}
            onClick={() => setViewMode('matrix')}
          >
            <Table2 size={14} />
            全体一覧表
          </button>
        </div>

        <div className="bulk-global-actions">
          <button
            id="btn-fill-all-ok"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleFillAllAvailable}
          >
            <CheckCheck size={14} />
            全員を終日OK
          </button>
          <button
            id="btn-clear-all-prefs"
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleClearAll}
          >
            <Eraser size={14} />
            全員休み
          </button>
        </div>
      </div>

      {/* スタンプツールバー */}
      <div className="stamp-toolbar" id="tour-stamp-bar">
        <div className="stamp-toolbar-label">
          入力スタンプを選択（選んだスタンプで日付をタップ）：
        </div>
        <div className="stamp-list" role="radiogroup" aria-label="入力スタンプ選択">
          {stamps.map((stamp) => (
            <button
              key={stamp.id}
              id={`stamp-${stamp.id}`}
              type="button"
              role="radio"
              aria-checked={activeStamp === stamp.id}
              className={`stamp-btn ${activeStamp === stamp.id ? 'active' : ''}`}
              onClick={() => setActiveStamp(stamp.id)}
            >
              {stamp.id === 'edit' ? (
                <Pencil size={13} color={stamp.color} />
              ) : (
                <span
                  className="stamp-dot"
                  style={{ background: stamp.color }}
                />
              )}
              <span className="stamp-btn-text">
                <span>{stamp.label}</span>
                <span className="mono stamp-sub-time">{stamp.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'calendar' && activeStaff ? (
        /* スマホでも横スクロール不要のスタッフ別7列カレンダー入力 */
        <div className="card staff-calendar-card">
          {/* スタッフ切替ピルバー */}
          <div className="staff-switcher-strip" role="tablist" aria-label="入力するスタッフを選択">
            {staffList.map((st) => {
              const isSelected = st.id === activeStaff.id;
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
                    {staffAvailableCounts[st.id] ?? 0}日
                  </span>
                </button>
              );
            })}
          </div>

          {/* 選択中スタッフのヘッダー＋曜日一括ボタン */}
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
                        STAFF_COLORS[activeStaff.colorIndex % STAFF_COLORS.length],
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
                  <span className="mono" style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                    希望 {staffAvailableCounts[activeStaff.id] ?? 0}日 / 上限{activeStaff.maxDaysPerMonth}日
                  </span>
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

            <div className="staff-calendar-actions">
              <button
                id="btn-staff-bulk-weekday"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setBulkModal({
                    staff: activeStaff,
                    weekdays: [1, 2, 3, 4, 5],
                    type: 'available',
                    start: settings.openTime,
                    end: settings.earlyEndTime,
                  })
                }
              >
                <CalendarRange size={14} />
                曜日一括設定
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => handleFillStaffAvailable(activeStaff.id)}
              >
                すべて終日OK
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => handleClearStaff(activeStaff.id)}
              >
                すべて休み
              </button>
            </div>
          </div>

          {/* 7列月間カレンダー */}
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
                const pref = preferences[makeCellKey(activeStaff.id, day.date)];
                const isBusy = settings.busyDates.includes(day.date);
                const isRed = day.dayOfWeek === 0 || day.isHoliday;
                const isBlue = day.dayOfWeek === 6 && !day.isHoliday;
                const pillClass = classifyPrefStyle(pref);

                return (
                  <button
                    key={day.date}
                    type="button"
                    className={`month-cal-cell ${isBusy ? 'is-busy' : ''}`}
                    onClick={() => handleCellTapOrClick(activeStaff, day)}
                  >
                    <div className="month-cal-cell-top">
                      <span
                        className={`month-cal-daynum mono ${
                          isRed ? 'day-sun' : isBlue ? 'day-sat' : ''
                        }`}
                      >
                        {day.dayOfMonth}
                      </span>
                      {isBusy ? (
                        <span className="cal-mini-tag busy">繁</span>
                      ) : day.isHoliday ? (
                        <span className="cal-mini-tag hol">祝</span>
                      ) : null}
                    </div>

                    <div className={`month-cal-badge ${pillClass}`}>
                      {pref && pref.type === 'available' ? (
                        <>
                          <span className="mono">{pref.start}</span>
                          <span className="mono">{pref.end}</span>
                        </>
                      ) : (
                        <span>休</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="staff-calendar-footer">
            <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
              {selectedStaffIndex + 1} / {staffList.length} 名目（{activeStaff.name}）
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {selectedStaffIndex < staffList.length - 1 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setSelectedStaffId(staffList[selectedStaffIndex + 1].id)
                  }
                >
                  次のスタッフへ
                  <ChevronRight size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* 全体一覧表（マトリクス）表示 */
        <div className="matrix-card">
          <div className="matrix-scroll">
            <table className="matrix-table">
              <thead>
                <tr>
                  <th className="col-sticky-left">
                    <span>スタッフ（曜日一括）</span>
                  </th>
                  {days.map((day) => {
                    const isBusy = settings.busyDates.includes(day.date);
                    const isRed = day.dayOfWeek === 0 || day.isHoliday;
                    const isBlue = day.dayOfWeek === 6 && !day.isHoliday;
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
                        title={day.holidayName ?? undefined}
                      >
                        <div className={`day-num ${isRed ? 'day-sun' : isBlue ? 'day-sat' : ''}`}>
                          {day.dayOfMonth}
                        </div>
                        <div className={`day-dow ${isRed ? 'day-sun' : isBlue ? 'day-sat' : ''}`}>
                          {day.weekdayLabel}
                          {day.isHoliday ? '祝' : ''}
                        </div>
                        {isBusy && <div className="day-busy-tag">繁忙</div>}
                      </th>
                    );
                  })}
                  <th className="col-summary">希望日数</th>
                </tr>
              </thead>

              <tbody>
                {staffList.map((staff) => {
                  const availDays = staffAvailableCounts[staff.id] ?? 0;
                  return (
                    <tr key={staff.id}>
                      <td className="col-sticky-left">
                        <div className="staff-cell-inner">
                          <div className="staff-cell-top">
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
                            <button
                              type="button"
                              className="icon-btn"
                              title="曜日ごとにまとめて希望を設定"
                              aria-label={`${staff.name}の曜日一括設定`}
                              onClick={() =>
                                setBulkModal({
                                  staff,
                                  weekdays: [1, 2, 3, 4, 5],
                                  type: 'available',
                                  start: settings.openTime,
                                  end: settings.earlyEndTime,
                                })
                              }
                            >
                              <CalendarRange size={14} />
                            </button>
                          </div>
                          <div className="staff-meta-row">
                            {staff.roles.map((r) => (
                              <span key={r} className={`role-mini ${r}`}>
                                {settings.roleLabels[r]}
                              </span>
                            ))}
                            <span style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
                              上限{staff.maxDaysPerMonth}日
                            </span>
                          </div>
                        </div>
                      </td>

                      {days.map((day) => {
                        const pref = preferences[makeCellKey(staff.id, day.date)];
                        const isBusy = settings.busyDates.includes(day.date);
                        const isRed = day.dayOfWeek === 0 || day.isHoliday;
                        const isBlue = day.dayOfWeek === 6 && !day.isHoliday;
                        const pillClass = classifyPrefStyle(pref);

                        return (
                          <td
                            key={day.date}
                            className={`pref-cell ${
                              isBusy
                                ? 'day-col-busy'
                                : isRed
                                  ? 'day-col-weekend'
                                  : isBlue
                                    ? 'day-col-sat'
                                    : ''
                            }`}
                            onPointerDown={(e) =>
                              handleMatrixPointerDown(e, staff, day)
                            }
                            onPointerEnter={(e) =>
                              handleMatrixPointerEnter(e, staff, day)
                            }
                            onClick={(e) => {
                              // マウスの場合はonPointerDownで処理済み、タッチ/キーボード操作時に反映
                              if (
                                (e.nativeEvent as PointerEvent).pointerType ===
                                'mouse'
                              ) {
                                return;
                              }
                              handleCellTapOrClick(staff, day);
                            }}
                            onDoubleClick={() => openEditModal(staff, day)}
                            title={
                              pref?.type === 'available'
                                ? `${staff.name} ${day.dayOfMonth}日: ${pref.start}〜${pref.end}${pref.note ? ` (${pref.note})` : ''}`
                                : `${staff.name} ${day.dayOfMonth}日: 休み希望`
                            }
                          >
                            <div className={`pref-pill ${pillClass}`}>
                              {pref && pref.type === 'available' ? (
                                <>
                                  <span className="shift-time-line">{pref.start}</span>
                                  <span className="shift-time-line">{pref.end}</span>
                                </>
                              ) : (
                                <span>休</span>
                              )}
                            </div>
                          </td>
                        );
                      })}

                      <td className="col-summary" style={{ textAlign: 'center' }}>
                        <div className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                          {availDays}
                          <span style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 400 }}>
                            /{days.length}日
                          </span>
                        </div>
                        <div style={{ fontSize: 10.5, color: 'var(--ink-secondary)' }}>
                          出勤上限 {staff.maxDaysPerMonth}日
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot>
                <tr>
                  <td className="col-sticky-left">
                    <span style={{ color: 'var(--ink-secondary)' }}>出勤希望 / コア必要</span>
                  </td>
                  {days.map((day) => {
                    const avail = availableCountByDate[day.date] ?? 0;
                    const isBusy = settings.busyDates.includes(day.date);
                    const need = isBusy
                      ? settings.busyDemand.coreCount
                      : day.isWeekend || day.isHoliday
                        ? settings.weekendDemand.coreCount
                        : settings.weekdayDemand.coreCount;
                    const short = avail < need;
                    return (
                      <td key={day.date}>
                        <span className={short ? 'status-pill-warn' : 'status-pill-ok'}>
                          {avail}/{need}
                        </span>
                      </td>
                    );
                  })}
                  <td className="col-summary" style={{ textAlign: 'center', fontSize: 11 }}>
                    <span style={{ color: 'var(--ink-secondary)' }}>目安チェック</span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* 下部CTA */}
      <div className="bottom-step-cta">
        <button
          id="btn-generate-schedule-bottom"
          type="button"
          className="btn btn-primary btn-lg mobile-full-btn"
          onClick={onGenerateSchedule}
        >
          <Sparkles size={16} />
          この希望でシフトを自動生成する
        </button>
      </div>

      {/* 個別時間指定モーダル */}
      {editingCell && (
        <div
          className="modal-backdrop"
          onClick={() => setEditingCell(null)}
          role="dialog"
          aria-modal="true"
          aria-label="勤務希望の詳細編集"
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{editingCell.staff.name}</h3>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                  {editingCell.day.dayOfMonth}日（{editingCell.day.weekdayLabel}）の勤務希望
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setEditingCell(null)}
                aria-label="閉じる"
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="field">
                <span className="field-label">希望区分</span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${editingCell.type === 'available' ? 'btn-sage' : 'btn-secondary'}`}
                    onClick={() =>
                      setEditingCell({ ...editingCell, type: 'available' })
                    }
                  >
                    出勤可能（時間指定）
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${editingCell.type === 'off' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() =>
                      setEditingCell({ ...editingCell, type: 'off' })
                    }
                  >
                    休み希望
                  </button>
                </div>
              </div>

              {editingCell.type === 'available' && (
                <div className="form-grid-2">
                  <div className="field">
                    <label className="field-label">開始可能時間</label>
                    <select
                      className="select mono"
                      value={editingCell.start}
                      onChange={(e) =>
                        setEditingCell({ ...editingCell, start: e.target.value })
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
                    <label className="field-label">終了可能時間</label>
                    <select
                      className="select mono"
                      value={editingCell.end}
                      onChange={(e) =>
                        setEditingCell({ ...editingCell, end: e.target.value })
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
              )}

              {editingCell.type === 'available' &&
                timeToMinutes(editingCell.end) <= timeToMinutes(editingCell.start) && (
                  <div style={{ fontSize: 12, color: 'var(--accent-rose)' }}>
                    終了時間は開始時間より後に設定してください。
                  </div>
                )}

              <div className="field">
                <label className="field-label">メモ（任意）</label>
                <input
                  type="text"
                  className="input"
                  value={editingCell.note}
                  onChange={(e) =>
                    setEditingCell({ ...editingCell, note: e.target.value })
                  }
                  placeholder="例：15時までなら可、学校行事など"
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditingCell(null)}
              >
                キャンセル
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={
                  editingCell.type === 'available' &&
                  timeToMinutes(editingCell.end) <= timeToMinutes(editingCell.start)
                }
                onClick={handleSaveEditModal}
              >
                希望を反映
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 曜日一括適用モーダル */}
      {bulkModal && (
        <div
          className="modal-backdrop"
          onClick={() => setBulkModal(null)}
          role="dialog"
          aria-modal="true"
          aria-label="曜日一括希望設定"
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{bulkModal.staff.name} — 曜日一括設定</h3>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                  選択した曜日の1ヶ月分をまとめて上書きします
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setBulkModal(null)}
                aria-label="閉じる"
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="field">
                <span className="field-label">適用する曜日</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {WEEKDAYS.map((label, idx) => {
                    const checked = bulkModal.weekdays.includes(idx);
                    return (
                      <button
                        key={label}
                        type="button"
                        className={`btn btn-sm ${checked ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ minWidth: 40 }}
                        onClick={() => {
                          const next = checked
                            ? bulkModal.weekdays.filter((w) => w !== idx)
                            : [...bulkModal.weekdays, idx];
                          setBulkModal({ ...bulkModal, weekdays: next });
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field">
                <span className="field-label">設定内容</span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${bulkModal.type === 'available' ? 'btn-sage' : 'btn-secondary'}`}
                    onClick={() =>
                      setBulkModal({ ...bulkModal, type: 'available' })
                    }
                  >
                    出勤可能（時間指定）
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${bulkModal.type === 'off' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setBulkModal({ ...bulkModal, type: 'off' })}
                  >
                    休み希望
                  </button>
                </div>
              </div>

              {bulkModal.type === 'available' && (
                <div className="form-grid-2">
                  <div className="field">
                    <label className="field-label">開始時間</label>
                    <select
                      className="select mono"
                      value={bulkModal.start}
                      onChange={(e) =>
                        setBulkModal({ ...bulkModal, start: e.target.value })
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
                      value={bulkModal.end}
                      onChange={(e) =>
                        setBulkModal({ ...bulkModal, end: e.target.value })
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
              )}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setBulkModal(null)}
              >
                キャンセル
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={
                  bulkModal.weekdays.length === 0 ||
                  (bulkModal.type === 'available' &&
                    timeToMinutes(bulkModal.end) <= timeToMinutes(bulkModal.start))
                }
                onClick={handleApplyBulkWeekdays}
              >
                選択した曜日に適用
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
