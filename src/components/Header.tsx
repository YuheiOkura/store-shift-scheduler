import { CalendarClock, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';

export type ActiveStep = 'setup' | 'preferences' | 'schedule';

interface HeaderProps {
  year: number;
  month: number;
  activeStep: ActiveStep;
  onStepChange: (step: ActiveStep) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onLoadSample: () => void;
  hasSchedule: boolean;
}

export function Header({
  year,
  month,
  activeStep,
  onStepChange,
  onPrevMonth,
  onNextMonth,
  onLoadSample,
  hasSchedule,
}: HeaderProps) {
  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <CalendarClock size={20} strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="brand-title">ストアシフト</h1>
            <p className="brand-subtitle">店舗向け 自動シフト作成・CSV出力</p>
          </div>
        </div>

        <nav className="step-nav" aria-label="シフト作成手順">
          <button
            id="nav-step-setup"
            type="button"
            className={`step-tab ${activeStep === 'setup' ? 'active' : ''}`}
            onClick={() => onStepChange('setup')}
          >
            <span className="step-num">1</span>
            店舗・スタッフ設定
          </button>
          <button
            id="nav-step-preferences"
            type="button"
            className={`step-tab ${activeStep === 'preferences' ? 'active' : ''}`}
            onClick={() => onStepChange('preferences')}
          >
            <span className="step-num">2</span>
            勤務希望入力
          </button>
          <button
            id="nav-step-schedule"
            type="button"
            className={`step-tab ${activeStep === 'schedule' ? 'active' : ''}`}
            onClick={() => onStepChange('schedule')}
          >
            <span className="step-num">3</span>
            自動シフト・CSV出力
            {hasSchedule && (
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: 'var(--accent-sage)',
                }}
                aria-label="シフト生成済み"
              />
            )}
          </button>
        </nav>

        <div className="header-controls">
          <div className="month-picker" role="group" aria-label="対象月の選択">
            <button
              id="btn-prev-month"
              type="button"
              className="icon-btn"
              onClick={onPrevMonth}
              title="前の月"
              aria-label="前の月へ"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="month-picker-label">
              {year}年 {month}月
            </span>
            <button
              id="btn-next-month"
              type="button"
              className="icon-btn"
              onClick={onNextMonth}
              title="次の月"
              aria-label="次の月へ"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            id="btn-reset-sample"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onLoadSample}
            title="サンプルの店舗データ・スタッフ希望を再読込"
          >
            <RotateCcw size={14} />
            サンプル読込
          </button>
        </div>
      </div>
    </header>
  );
}
