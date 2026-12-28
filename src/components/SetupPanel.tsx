import {
  ArrowRight,
  CalendarHeart,
  Clock,
  Lightbulb,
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
  onOpenGuide: () => void;
}

export function SetupPanel({
  days,
  settings,
  staffList,
  onUpdateSettings,
  onUpdateStaffList,
  onProceedToPreferences,
  onOpenGuide,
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

  const demandTiers = [
    ['weekdayDemand', '平日'],
    ['weekendDemand', '土日祝'],
    ['busyDemand', '繁忙日（指定）'],
  ] as const;

  const demandFields: Array<{ key: keyof DayDemand; label: string; sub?: string }> = [
    { key: 'openCount', label: '早番帯', sub: `〜${settings.coreStartTime}` },
    {
      key: 'coreCount',
      label: 'コア帯',
      sub: `${settings.coreStartTime}〜${settings.coreEndTime}`,
    },
    { key: 'closeCount', label: '遅番帯', sub: `${settings.coreEndTime}〜` },
    { key: 'minPrimary', label: `${settings.roleLabels.primary || '担当A'}最低` },
    { key: 'minSecondary', label: `${settings.roleLabels.secondary || '担当B'}最低` },
  ];

  return (
    <section aria-label="店舗とスタッフの設定">
      {/* ワンポイントガイドバー */}
      <div className="step-guide-banner">
        <div className="step-guide-text">
          <Lightbulb size={16} className="step-guide-icon" />
          <span>
            <strong>STEP 1：</strong>
            お店の営業時間・必要人数とスタッフを確認したら「次へ：勤務希望を入力」へ進みましょう。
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
          <h2>店舗ルールとスタッフの設定</h2>
          <p>
            営業時間・必要人数・担当ポジションを設定します。データはブラウザ内のみで処理され、外部に保存されません。
          </p>
        </div>
        <button
          id="btn-goto-preferences"
          type="button"
          className="btn btn-primary btn-lg mobile-full-btn"
          onClick={onProceedToPreferences}
        >
          次へ：勤務希望を入力
          <ArrowRight size={16} />
        </button>
      </div>

      <div className="setup-grid" id="tour-store-hours">
        {/* 店舗基本設定 */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <Clock size={16} />
                営業時間・シフト時間帯ルール
              </h3>
              <p className="card-subtitle">
                準備・片付けを含むシフト枠とピーク時間帯を指定します
              </p>
            </div>
          </div>
          <div className="card-body setup-form-stack">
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
                  コアタイム開始（ピーク帯）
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
                担当ポジション名（お店の業務に合わせて変更できます）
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
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  休憩時間の自動計算（労基法準拠）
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
            {/* PC用テーブル表示 */}
            <div className="desktop-only-block">
              <table className="demand-table">
                <thead>
                  <tr>
                    <th>営業区分</th>
                    {demandFields.map((f) => (
                      <th key={f.key}>
                        {f.label}
                        {f.sub && (
                          <div style={{ fontSize: 10, fontWeight: 400 }}>{f.sub}</div>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {demandTiers.map(([tier, label]) => (
                    <tr key={tier}>
                      <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {tier === 'busyDemand' ? (
                          <span className="badge badge-busy">{label}</span>
                        ) : (
                          label
                        )}
                      </td>
                      {demandFields.map((field) => (
                        <td key={field.key}>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            className="input input-sm input-number"
                            value={settings[tier][field.key]}
                            aria-label={`${label} ${field.label}`}
                            onChange={(e) =>
                              updateDemand(tier, field.key, e.target.value)
                            }
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* スマホ用カード表示（横はみ出しゼロ） */}
            <div className="mobile-only-block demand-cards-mobile">
              {demandTiers.map(([tier, label]) => (
                <div key={tier} className="demand-mobile-card">
                  <div className="demand-mobile-card-title">
                    {tier === 'busyDemand' ? (
                      <span className="badge badge-busy">{label}</span>
                    ) : (
                      <strong>{label}</strong>
                    )}
                  </div>
                  <div className="demand-mobile-grid">
                    {demandFields.map((field) => (
                      <label key={field.key} className="demand-mobile-field">
                        <span className="demand-mobile-label">
                          {field.label}
                          {field.sub && <small>{field.sub}</small>}
                        </span>
                        <div className="demand-mobile-input-row">
                          <input
                            type="number"
                            min={0}
                            max={20}
                            className="input input-sm input-number"
                            value={settings[tier][field.key]}
                            aria-label={`${label} ${field.label}`}
                            onChange={(e) =>
                              updateDemand(tier, field.key, e.target.value)
                            }
                          />
                          <span className="unit-text">名</span>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 16 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span className="field-label">
                  繁忙日の個別指定（タップで切替・選択中 {settings.busyDates.length}日）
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
      <div className="card" id="tour-staff-list">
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

        {/* PC用テーブル表示 */}
        <div className="staff-table-wrap desktop-only-block">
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
                      <span className="unit-text">日</span>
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
                      <span className="unit-text">連勤</span>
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
                      <span className="unit-text">時間</span>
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

        {/* スマホ用スタッフカード一覧（横スクロール不要・全項目一目で編集可能） */}
        <div className="mobile-only-block staff-cards-mobile">
          {staffList.map((staff) => (
            <div key={staff.id} className="staff-mobile-card">
              <div className="staff-mobile-top">
                <span
                  className="staff-avatar-dot"
                  style={{
                    background:
                      STAFF_COLORS[staff.colorIndex % STAFF_COLORS.length],
                  }}
                />
                <input
                  type="text"
                  className="input input-sm staff-mobile-name"
                  value={staff.name}
                  aria-label="スタッフ名"
                  onChange={(e) =>
                    handleUpdateStaff(staff.id, { name: e.target.value })
                  }
                />
                <select
                  className="select select-sm staff-mobile-emp"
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
                <button
                  type="button"
                  className="icon-btn btn-danger-ghost"
                  disabled={staffList.length <= 1}
                  onClick={() => handleDeleteStaff(staff.id)}
                  aria-label={`${staff.name}を削除`}
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="staff-mobile-roles">
                <span className="staff-mobile-sub-label">担当：</span>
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
              </div>

              <div className="staff-mobile-limits">
                <label className="staff-limit-box">
                  <span>月間上限</span>
                  <div className="staff-limit-input">
                    <input
                      type="number"
                      min={1}
                      max={31}
                      className="input input-sm input-number"
                      value={staff.maxDaysPerMonth}
                      onChange={(e) =>
                        handleUpdateStaff(staff.id, {
                          maxDaysPerMonth: Math.max(
                            1,
                            Math.min(31, Number(e.target.value) || 1),
                          ),
                        })
                      }
                    />
                    <small>日</small>
                  </div>
                </label>

                <label className="staff-limit-box">
                  <span>最大連勤</span>
                  <div className="staff-limit-input">
                    <input
                      type="number"
                      min={1}
                      max={12}
                      className="input input-sm input-number"
                      value={staff.maxConsecutiveDays}
                      onChange={(e) =>
                        handleUpdateStaff(staff.id, {
                          maxConsecutiveDays: Math.max(
                            1,
                            Math.min(12, Number(e.target.value) || 1),
                          ),
                        })
                      }
                    />
                    <small>連</small>
                  </div>
                </label>

                <label className="staff-limit-box">
                  <span>1日上限</span>
                  <div className="staff-limit-input">
                    <input
                      type="number"
                      min={3}
                      max={12}
                      step={0.5}
                      className="input input-sm input-number"
                      value={staff.maxHoursPerDay}
                      onChange={(e) =>
                        handleUpdateStaff(staff.id, {
                          maxHoursPerDay: Math.max(
                            3,
                            Math.min(12, Number(e.target.value) || 6),
                          ),
                        })
                      }
                    />
                    <small>h</small>
                  </div>
                </label>
              </div>
            </div>
          ))}

          <button
            type="button"
            className="btn btn-secondary mobile-full-btn"
            onClick={handleAddStaff}
          >
            <Plus size={15} />
            スタッフを追加する
          </button>
        </div>
      </div>

      {/* 下部アクションバー（スマホ・長画面でもスクロール後にすぐ次へ進める） */}
      <div className="bottom-step-cta">
        <button
          id="btn-goto-preferences-bottom"
          type="button"
          className="btn btn-primary btn-lg mobile-full-btn"
          onClick={onProceedToPreferences}
        >
          設定完了！次へ：勤務希望を入力
          <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}
