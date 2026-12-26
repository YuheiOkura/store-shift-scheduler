import { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  CheckCheck,
  Eraser,
  Pencil,
  Sparkles,
  X,
} from 'lucide-react';
import {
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
}

export function PreferenceGrid({
  days,
  staffList,
  preferences,
  settings,
  onUpdatePreferences,
  onGenerateSchedule,
}: PreferenceGridProps) {
  const [activeStamp, setActiveStamp] = useState<StampId>('full');
  const [isPainting, setIsPainting] = useState(false);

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
        sub: 'セル詳細入力',
        color: '#c85a3f',
      },
    ],
    [settings],
  );

  useEffect(() => {
    const handleMouseUp = () => setIsPainting(false);
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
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

  const handleCellMouseDown = (staff: Staff, day: CalendarDay) => {
    if (activeStamp === 'edit') {
      openEditModal(staff, day);
      return;
    }
    setIsPainting(true);
    applyStampToCell(staff.id, day.date);
  };

  const handleCellMouseEnter = (staff: Staff, day: CalendarDay) => {
    if (!isPainting || activeStamp === 'edit') return;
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

  // 日別の出勤可能人数を集計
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

  return (
    <section aria-label="勤務希望時間の入力">
      <div className="page-intro">
        <div>
          <h2>スタッフ勤務希望の入力</h2>
          <p>
            下のスタンプを選んでセルをクリック（またはドラッグ）すると素早く入力できます。ダブルクリックまたは「時間指定」モードで任意の時間帯を入力できます。
          </p>
        </div>
        <button
          id="btn-generate-schedule-primary"
          type="button"
          className="btn btn-primary btn-lg"
          onClick={onGenerateSchedule}
        >
          <Sparkles size={16} />
          この希望でシフトを自動生成
        </button>
      </div>

      {/* スタンプツールバー */}
      <div className="stamp-toolbar">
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
              <span>{stamp.label}</span>
              <span
                className="mono"
                style={{ fontSize: 10.5, opacity: 0.72, fontWeight: 500 }}
              >
                {stamp.sub}
              </span>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            id="btn-fill-all-ok"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleFillAllAvailable}
          >
            <CheckCheck size={14} />
            全員を終日OKにする
          </button>
          <button
            id="btn-clear-all-prefs"
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleClearAll}
          >
            <Eraser size={14} />
            全て休みにリセット
          </button>
        </div>
      </div>

      {/* 希望入力マトリクス */}
      <div className="matrix-card">
        <div className="matrix-scroll">
          <table className="matrix-table">
            <thead>
              <tr>
                <th className="col-sticky-left">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>スタッフ（曜日一括入力）</span>
                  </div>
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
                let availDays = 0;
                for (const d of days) {
                  if (preferences[makeCellKey(staff.id, d.date)]?.type === 'available') {
                    availDays++;
                  }
                }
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
                          onMouseDown={() => handleCellMouseDown(staff, day)}
                          onMouseEnter={() => handleCellMouseEnter(staff, day)}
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
                  <span style={{ color: 'var(--ink-secondary)' }}>出勤希望人数 / コア必要</span>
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
                <div style={{ display: 'flex', gap: 8 }}>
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
                        style={{ minWidth: 42 }}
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
                <div style={{ display: 'flex', gap: 8 }}>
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
