import {
  ArrowRight,
  CalendarHeart,
  Clock,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  CalendarDay,
  DayDemand,
  EmploymentType,
  RoleType,
  Staff,
  StoreSettings,
} from '../types/shift';
import { generateTimeOptions } from '../utils/calendar';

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

const ALL_ROLES: RoleType[] = ['primary', 'secondary', 'general'];
const TIME_OPTIONS = generateTimeOptions('08:00', '22:00', 30);

interface SetupPanelProps {
  days: CalendarDay[];
  settings: StoreSettings;
  staffList: Staff[];
  onUpdateSettings: (next: StoreSettings) => void;
  onUpdateStaffList: (next: Staff[]) => void;
  onProceedToPreferences: () => void;
}

export function SetupPanel({
  days,
  settings,
  staffList,
  onUpdateSettings,
  onUpdateStaffList,
  onProceedToPreferences,
}: SetupPanelProps) {
  const updateDemand = (
    tier: 'weekdayDemand' | 'weekendDemand' | 'busyDemand',
    field: keyof DayDemand,
    raw: string,
  ) => {
    const val = Math.max(0, Math.min(20, Number(raw) || 0));
    onUpdateSettings({
      ...settings,
      [tier]: {
        ...settings[tier],
        [field]: val,
      },
    });
  };

  const updateRoleLabel = (role: RoleType, label: string) => {
    onUpdateSettings({
      ...settings,
      roleLabels: {
        ...settings.roleLabels,
        [role]: label,
      },
    });
  };

  const toggleBusyDate = (date: string) => {
    const exists = settings.busyDates.includes(date);
    const nextBusy = exists
      ? settings.busyDates.filter((d) => d !== date)
      : [...settings.busyDates, date].sort();
    onUpdateSettings({ ...settings, busyDates: nextBusy });
  };

  const handleAddStaff = () => {
    const nextIndex = staffList.length;
    const newStaff: Staff = {
      id: `st-${Date.now()}`,
      name: `スタッフ ${nextIndex + 1}`,
      employment: 'parttime',
      roles: ['general'],
      maxDaysPerMonth: 15,
      maxConsecutiveDays: 4,
      maxHoursPerDay: 6,
      colorIndex: nextIndex % STAFF_COLORS.length,
    };
    onUpdateStaffList([...staffList, newStaff]);
  };

  const handleUpdateStaff = (id: string, patch: Partial<Staff>) => {
    onUpdateStaffList(
      staffList.map((st) => (st.id === id ? { ...st, ...patch } : st)),
    );
  };

  const handleToggleRole = (staff: Staff, role: RoleType) => {
    const has = staff.roles.includes(role);
    const nextRoles = has
      ? staff.roles.filter((r) => r !== role)
      : [...staff.roles, role];
    if (nextRoles.length === 0) return; // 最低1つはポジションを残す
    handleUpdateStaff(staff.id, { roles: nextRoles });
  };

  const handleDeleteStaff = (id: string) => {
    if (staffList.length <= 1) return;
    onUpdateStaffList(staffList.filter((st) => st.id !== id));
  };

  return (
    <section aria-label="店舗とスタッフの設定">
      <div className="page-intro">
        <div>
          <h2>店舗ルールとスタッフの設定</h2>
          <p>
            営業時間・平日と土日祝の必要人数・担当ポジションを設定します。データはお使いのブラウザ内のみで処理され、外部に保存されません。
          </p>
        </div>
        <button
          id="btn-goto-preferences"
          type="button"
          className="btn btn-primary btn-lg"
          onClick={onProceedToPreferences}
        >
          次へ：勤務希望を入力
          <ArrowRight size={16} />
        </button>
      </div>

      <div className="setup-grid">
        {/* 店舗基本設定 */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <Clock size={16} />
                営業時間・シフト時間帯ルール
              </h3>
              <p className="card-subtitle">
                準備・片付けを含む店舗のシフト枠とピーク時間帯を指定します
              </p>
            </div>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field">
              <label className="field-label" htmlFor="input-store-name">
                店舗名（CSVファイル名・ヘッダーに使用）
              </label>
              <input
                id="input-store-name"
                type="text"
                className="input"
                value={settings.storeName}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, storeName: e.target.value })
                }
                placeholder="例：〇〇店"
              />
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="select-open-time">
                  早番開始（開店準備）
                </label>
                <select
                  id="select-open-time"
                  className="select mono"
                  value={settings.openTime}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, openTime: e.target.value })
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
                <label className="field-label" htmlFor="select-close-time">
                  遅番終了（閉店片付け）
                </label>
                <select
                  id="select-close-time"
                  className="select mono"
                  value={settings.closeTime}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, closeTime: e.target.value })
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

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="select-core-start">
                  コアタイム開始（ピーク時間帯）
                </label>
                <select
                  id="select-core-start"
                  className="select mono"
                  value={settings.coreStartTime}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      coreStartTime: e.target.value,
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
                <label className="field-label" htmlFor="select-core-end">
                  コアタイム終了
                </label>
                <select
                  id="select-core-end"
                  className="select mono"
                  value={settings.coreEndTime}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      coreEndTime: e.target.value,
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

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="select-early-end">
                  早番の標準終了時刻
                </label>
                <select
                  id="select-early-end"
                  className="select mono"
                  value={settings.earlyEndTime}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      earlyEndTime: e.target.value,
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
                <label className="field-label" htmlFor="select-late-start">
                  遅番の標準開始時刻
                </label>
                <select
                  id="select-late-start"
                  className="select mono"
                  value={settings.lateStartTime}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      lateStartTime: e.target.value,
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

            <div className="field">
              <span className="field-label">
                担当ポジション名（店舗の業務に合わせて自由に変更できます）
              </span>
              <div className="form-grid-3">
                <input
                  id="input-role-primary"
                  type="text"
                  className="input input-sm"
                  value={settings.roleLabels.primary}
                  onChange={(e) => updateRoleLabel('primary', e.target.value)}
                  aria-label="ポジション1の名称"
                  placeholder="例：リーダー"
                />
                <input
                  id="input-role-secondary"
                  type="text"
                  className="input input-sm"
                  value={settings.roleLabels.secondary}
                  onChange={(e) => updateRoleLabel('secondary', e.target.value)}
                  aria-label="ポジション2の名称"
                  placeholder="例：専門担当"
                />
                <input
                  id="input-role-general"
                  type="text"
                  className="input input-sm"
                  value={settings.roleLabels.general}
                  onChange={(e) => updateRoleLabel('general', e.target.value)}
                  aria-label="ポジション3の名称"
                  placeholder="例：接客・受付"
                />
              </div>
            </div>

            <div className="toggle-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  休憩時間の自動計算（労働基準法準拠）
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                  6時間超で45分・8時間超で60分の休憩を自動控除して実働時間を算出
                </div>
              </div>
              <button
                id="toggle-auto-break"
                type="button"
                role="switch"
                aria-checked={settings.autoBreakRules}
                className={`toggle-switch ${settings.autoBreakRules ? 'checked' : ''}`}
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    autoBreakRules: !settings.autoBreakRules,
                  })
                }
              />
            </div>
          </div>
        </div>

        {/* 必要人数と繁忙日 */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <CalendarHeart size={16} />
                曜日区分別の必要人数・繁忙日設定
              </h3>
              <p className="card-subtitle">
                土日祝やイベント・キャンペーン日など混雑日に応じた体制を設定します
              </p>
            </div>
          </div>
          <div className="card-body">
            <table className="demand-table">
              <thead>
                <tr>
                  <th>営業区分</th>
                  <th>
                    早番帯
                    <div style={{ fontSize: 10, fontWeight: 400 }}>
                      〜{settings.coreStartTime}
                    </div>
                  </th>
                  <th>
                    コア帯
                    <div style={{ fontSize: 10, fontWeight: 400 }}>
                      {settings.coreStartTime}〜{settings.coreEndTime}
                    </div>
                  </th>
                  <th>
                    遅番帯
                    <div style={{ fontSize: 10, fontWeight: 400 }}>
                      {settings.coreEndTime}〜
                    </div>
                  </th>
                  <th>{settings.roleLabels.primary || '担当A'}最低</th>
                  <th>{settings.roleLabels.secondary || '担当B'}最低</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['weekdayDemand', '平日'],
                    ['weekendDemand', '土日祝'],
                    ['busyDemand', '繁忙日（指定）'],
                  ] as const
                ).map(([tier, label]) => (
                  <tr key={tier}>
                    <td style={{ fontWeight: 600 }}>
                      {tier === 'busyDemand' ? (
                        <span className="badge badge-busy">{label}</span>
                      ) : (
                        label
                      )}
                    </td>
                    {(
                      [
                        'openCount',
                        'coreCount',
                        'closeCount',
                        'minPrimary',
                        'minSecondary',
                      ] as const
                    ).map((field) => (
                      <td key={field}>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          className="input input-sm input-number"
                          value={settings[tier][field]}
                          aria-label={`${label} ${field}`}
                          onChange={(e) =>
                            updateDemand(tier, field, e.target.value)
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ marginTop: 16 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span className="field-label">
                  繁忙日の個別指定（クリックで切替・選択中 {settings.busyDates.length}日）
                </span>
                {settings.busyDates.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      onUpdateSettings({ ...settings, busyDates: [] })
                    }
                  >
                    選択を解除
                  </button>
                )}
              </div>
              <div className="busy-dates-grid">
                {days.map((day) => {
                  const isBusy = settings.busyDates.includes(day.date);
                  const isHolidayLike = day.isWeekend || day.isHoliday;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      className={`busy-day-btn ${isHolidayLike ? 'weekend' : ''} ${isBusy ? 'busy' : ''}`}
                      onClick={() => toggleBusyDate(day.date)}
                      title={
                        day.holidayName
                          ? `${day.dayOfMonth}日(${day.weekdayLabel}) ${day.holidayName}`
                          : `${day.dayOfMonth}日(${day.weekdayLabel})`
                      }
                    >
                      <span className="mono" style={{ fontWeight: 700 }}>
                        {day.dayOfMonth}
                      </span>
                      <span className="busy-day-dow">{day.weekdayLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* スタッフ一覧管理 */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Users size={16} />
              スタッフ登録・担当ポジション設定（{staffList.length}名）
            </h3>
            <p className="card-subtitle">
              各スタッフの対応ポジションと、月間出勤上限・最大連勤・1日の実働上限を設定します
            </p>
          </div>
          <button
            id="btn-add-staff"
            type="button"
            className="btn btn-secondary"
            onClick={handleAddStaff}
          >
            <Plus size={15} />
            スタッフを追加
          </button>
        </div>

        <div className="staff-table-wrap">
          <table className="staff-table">
            <thead>
              <tr>
                <th style={{ width: 220 }}>スタッフ名</th>
                <th style={{ width: 115 }}>雇用区分</th>
                <th>対応可能ポジション（クリックで切替）</th>
                <th style={{ width: 112 }}>月間上限日数</th>
                <th style={{ width: 118 }}>最大連勤数</th>
                <th style={{ width: 122 }}>1日実働上限</th>
                <th style={{ width: 52 }}></th>
              </tr>
            </thead>
            <tbody>
              {staffList.map((staff) => (
                <tr key={staff.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        className="staff-avatar-dot"
                        style={{
                          background:
                            STAFF_COLORS[staff.colorIndex % STAFF_COLORS.length],
                        }}
                      />
                      <input
                        type="text"
                        className="input input-sm"
                        style={{ width: '100%' }}
                        value={staff.name}
                        aria-label="スタッフ名"
                        onChange={(e) =>
                          handleUpdateStaff(staff.id, { name: e.target.value })
                        }
                      />
                    </div>
                  </td>
                  <td>
                    <select
                      className="select select-sm"
                      value={staff.employment}
                      aria-label={`${staff.name}の雇用区分`}
                      onChange={(e) => {
                        const emp = e.target.value as EmploymentType;
                        handleUpdateStaff(staff.id, {
                          employment: emp,
                          maxDaysPerMonth: emp === 'fulltime' ? 21 : 15,
                          maxHoursPerDay: emp === 'fulltime' ? 8 : 6,
                        });
                      }}
                    >
                      <option value="fulltime">社員</option>
                      <option value="parttime">パート</option>
                    </select>
                  </td>
                  <td>
                    <div className="role-chip-group">
                      {ALL_ROLES.map((role) => {
                        const active = staff.roles.includes(role);
                        return (
                          <button
                            key={role}
                            type="button"
                            className={`role-chip role-${role} ${active ? 'active' : ''}`}
                            onClick={() => handleToggleRole(staff, role)}
                          >
                            {settings.roleLabels[role]}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                      <input
                        type="number"
                        min={1}
                        max={31}
                        className="input input-sm input-number"
                        value={staff.maxDaysPerMonth}
                        aria-label={`${staff.name}の月間上限日数`}
                        onChange={(e) =>
                          handleUpdateStaff(staff.id, {
                            maxDaysPerMonth: Math.max(
                              1,
                              Math.min(31, Number(e.target.value) || 1),
                            ),
                          })
                        }
                      />
                      <span style={{ fontSize: 12, color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>日</span>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        className="input input-sm input-number"
                        value={staff.maxConsecutiveDays}
                        aria-label={`${staff.name}の最大連勤数`}
                        onChange={(e) =>
                          handleUpdateStaff(staff.id, {
                            maxConsecutiveDays: Math.max(
                              1,
                              Math.min(12, Number(e.target.value) || 1),
                            ),
                          })
                        }
                      />
                      <span style={{ fontSize: 12, color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>連勤</span>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                      <input
                        type="number"
                        min={3}
                        max={12}
                        step={0.5}
                        className="input input-sm input-number"
                        value={staff.maxHoursPerDay}
                        aria-label={`${staff.name}の1日実働上限`}
                        onChange={(e) =>
                          handleUpdateStaff(staff.id, {
                            maxHoursPerDay: Math.max(
                              3,
                              Math.min(12, Number(e.target.value) || 6),
                            ),
                          })
                        }
                      />
                      <span style={{ fontSize: 12, color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>時間</span>
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="icon-btn btn-danger-ghost"
                      disabled={staffList.length <= 1}
                      onClick={() => handleDeleteStaff(staff.id)}
                      title="スタッフを削除"
                      aria-label={`${staff.name}を削除`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
