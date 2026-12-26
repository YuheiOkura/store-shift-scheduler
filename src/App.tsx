import { useCallback, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Header, type ActiveStep } from './components/Header';
import { PreferenceGrid } from './components/PreferenceGrid';
import { ScheduleView } from './components/ScheduleView';
import { SetupPanel } from './components/SetupPanel';
import {
  createInitialSettings,
  createSamplePreferences,
  createSampleStaff,
} from './data/sampleData';
import type { AssignmentMap, PreferenceMap, Staff, StoreSettings } from './types/shift';
import { getMonthDays } from './utils/calendar';
import { exportDetailListCsv, exportMatrixCsv } from './utils/csv';
import { evaluateSchedule, generateAutoSchedule } from './utils/scheduler';

function getDefaultTargetMonth(): { year: number; month: number } {
  const now = new Date();
  // 来月のシフトを組むのが一般的なので翌月をデフォルトにする
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { year: next.getFullYear(), month: next.getMonth() + 1 };
}

export function App() {
  const initialTarget = useMemo(() => getDefaultTargetMonth(), []);
  const [year, setYear] = useState(initialTarget.year);
  const [month, setMonth] = useState(initialTarget.month);
  const [activeStep, setActiveStep] = useState<ActiveStep>('preferences');

  const days = useMemo(() => getMonthDays(year, month), [year, month]);

  const [settings, setSettings] = useState<StoreSettings>(() =>
    createInitialSettings(getMonthDays(initialTarget.year, initialTarget.month)),
  );
  const [staffList, setStaffList] = useState<Staff[]>(() => createSampleStaff());
  const [preferences, setPreferences] = useState<PreferenceMap>(() =>
    createSamplePreferences(
      getMonthDays(initialTarget.year, initialTarget.month),
      createSampleStaff(),
    ),
  );
  const [assignments, setAssignments] = useState<AssignmentMap>(() => {
    const initDays = getMonthDays(initialTarget.year, initialTarget.month);
    const initStaff = createSampleStaff();
    const initSettings = createInitialSettings(initDays);
    const initPrefs = createSamplePreferences(initDays, initStaff);
    return generateAutoSchedule(initDays, initStaff, initPrefs, initSettings);
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const evaluation = useMemo(
    () => evaluateSchedule(days, staffList, assignments, settings),
    [days, staffList, assignments, settings],
  );

  const switchMonth = (nextYear: number, nextMonth: number) => {
    const nextDays = getMonthDays(nextYear, nextMonth);
    setYear(nextYear);
    setMonth(nextMonth);
    const nextPrefs = createSamplePreferences(nextDays, staffList);
    const nextSettings: StoreSettings = {
      ...settings,
      busyDates: [],
    };
    setSettings(nextSettings);
    setPreferences(nextPrefs);
    setAssignments(generateAutoSchedule(nextDays, staffList, nextPrefs, nextSettings));
    showToast(`${nextYear}年${nextMonth}月に切り替えました`);
  };

  const handlePrevMonth = () => {
    if (month === 1) {
      switchMonth(year - 1, 12);
    } else {
      switchMonth(year, month - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      switchMonth(year + 1, 1);
    } else {
      switchMonth(year, month + 1);
    }
  };

  const handleLoadSample = () => {
    const sampleStaff = createSampleStaff();
    const sampleSettings = createInitialSettings(days);
    const samplePrefs = createSamplePreferences(days, sampleStaff);
    const auto = generateAutoSchedule(days, sampleStaff, samplePrefs, sampleSettings);
    setStaffList(sampleStaff);
    setSettings(sampleSettings);
    setPreferences(samplePrefs);
    setAssignments(auto);
    showToast('サンプル店舗データと勤務希望を再読込しました');
  };

  const handleGenerateSchedule = () => {
    const generated = generateAutoSchedule(days, staffList, preferences, settings);
    setAssignments(generated);
    setActiveStep('schedule');
    const ev = evaluateSchedule(days, staffList, generated, settings);
    showToast(
      `シフトを自動生成しました（充足 ${ev.satisfiedDays}/${ev.totalDays}日・計 ${ev.totalShifts}枠）`,
    );
  };

  const handleExportMatrixCsv = () => {
    exportMatrixCsv(year, month, days, staffList, assignments, evaluation, settings);
    showToast('月間シフト表（マトリクスCSV）をダウンロードしました');
  };

  const handleExportDetailCsv = () => {
    exportDetailListCsv(year, month, days, staffList, assignments, settings);
    showToast('日別シフト明細（リストCSV）をダウンロードしました');
  };

  return (
    <div className="app-shell">
      <Header
        year={year}
        month={month}
        activeStep={activeStep}
        onStepChange={setActiveStep}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onLoadSample={handleLoadSample}
        hasSchedule={Object.keys(assignments).length > 0}
      />

      <main className="main-content">
        {activeStep === 'setup' && (
          <SetupPanel
            days={days}
            settings={settings}
            staffList={staffList}
            onUpdateSettings={setSettings}
            onUpdateStaffList={setStaffList}
            onProceedToPreferences={() => setActiveStep('preferences')}
          />
        )}

        {activeStep === 'preferences' && (
          <PreferenceGrid
            days={days}
            staffList={staffList}
            preferences={preferences}
            settings={settings}
            onUpdatePreferences={setPreferences}
            onGenerateSchedule={handleGenerateSchedule}
          />
        )}

        {activeStep === 'schedule' && (
          <ScheduleView
            year={year}
            month={month}
            days={days}
            staffList={staffList}
            preferences={preferences}
            assignments={assignments}
            evaluation={evaluation}
            settings={settings}
            onRegenerate={handleGenerateSchedule}
            onUpdateAssignments={setAssignments}
            onExportMatrixCsv={handleExportMatrixCsv}
            onExportDetailCsv={handleExportDetailCsv}
          />
        )}
      </main>

      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={16} color="#7fe0be" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default App;
