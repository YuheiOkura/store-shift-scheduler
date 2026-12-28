import { useCallback, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Header, type ActiveStep } from './components/Header';
import { OnboardingModal } from './components/OnboardingModal';
import { PreferenceGrid } from './components/PreferenceGrid';
import { ScheduleView } from './components/ScheduleView';
import { SetupPanel } from './components/SetupPanel';
import { TourOverlay } from './components/TourOverlay';
import {
  createBlankStoreTemplate,
  createInitialSettings,
  createSamplePreferences,
  createSampleStaff,
} from './data/sampleData';
import type { AssignmentMap, PreferenceMap, Staff, StoreSettings } from './types/shift';
import { getMonthDays } from './utils/calendar';
import { exportDetailListCsv, exportMatrixCsv } from './utils/csv';
import { evaluateSchedule, generateAutoSchedule } from './utils/scheduler';

const GUIDE_SEEN_KEY = 'store-shift-guide-seen-v1';

function hasSeenOnboarding(): boolean {
  try {
    return window.localStorage.getItem(GUIDE_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markOnboardingSeen(): void {
  try {
    window.localStorage.setItem(GUIDE_SEEN_KEY, '1');
  } catch {
    // storage unavailable (private mode etc.)
  }
}

function getDefaultTargetMonth(): { year: number; month: number } {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { year: next.getFullYear(), month: next.getMonth() + 1 };
}

export function App() {
  const initialTarget = useMemo(() => getDefaultTargetMonth(), []);
  const [year, setYear] = useState(initialTarget.year);
  const [month, setMonth] = useState(initialTarget.month);
  const [activeStep, setActiveStep] = useState<ActiveStep>('setup');

  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(() => !hasSeenOnboarding());
  const [isTourActive, setIsTourActive] = useState<boolean>(false);
  const [tourStepIndex, setTourStepIndex] = useState<number>(0);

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

  const handleStepChange = useCallback((nextStep: ActiveStep) => {
    setActiveStep(nextStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    showToast('サンプル店舗データ（10名体制）を読込ました');
  };

  const handleInitBlankStore = () => {
    const blank = createBlankStoreTemplate(days);
    setSettings(blank.settings);
    setStaffList(blank.staffList);
    setPreferences(blank.preferences);
    setAssignments(
      generateAutoSchedule(days, blank.staffList, blank.preferences, blank.settings),
    );
    handleStepChange('setup');
    showToast('新規店舗の初期テンプレートに切り替えました');
  };

  const handleGenerateSchedule = () => {
    const generated = generateAutoSchedule(days, staffList, preferences, settings);
    setAssignments(generated);
    handleStepChange('schedule');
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

  const handleCloseGuide = () => {
    markOnboardingSeen();
    setIsGuideOpen(false);
  };

  const handleStartTour = () => {
    markOnboardingSeen();
    setIsGuideOpen(false);
    setTourStepIndex(0);
    setActiveStep('setup');
    setIsTourActive(true);
  };

  return (
    <div className="app-shell">
      <Header
        year={year}
        month={month}
        activeStep={activeStep}
        onStepChange={handleStepChange}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onLoadSample={handleLoadSample}
        onInitBlankStore={handleInitBlankStore}
        onOpenGuide={() => {
          setIsTourActive(false);
          setIsGuideOpen(true);
        }}
        onStartTour={handleStartTour}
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
            onProceedToPreferences={() => handleStepChange('preferences')}
            onOpenGuide={() => setIsGuideOpen(true)}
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
            onOpenGuide={() => setIsGuideOpen(true)}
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
            onOpenGuide={() => setIsGuideOpen(true)}
          />
        )}
      </main>

      <OnboardingModal
        isOpen={isGuideOpen}
        onClose={handleCloseGuide}
        onStartTour={handleStartTour}
        onStartWithSample={() => {
          markOnboardingSeen();
          setIsGuideOpen(false);
        }}
        onStartFromScratch={() => {
          markOnboardingSeen();
          setIsGuideOpen(false);
          handleInitBlankStore();
        }}
      />

      <TourOverlay
        isActive={isTourActive}
        currentStepIndex={tourStepIndex}
        activeScreen={activeStep}
        onSelectStepIndex={setTourStepIndex}
        onNavigateScreen={setActiveStep}
        onClose={() => setIsTourActive(false)}
      />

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
