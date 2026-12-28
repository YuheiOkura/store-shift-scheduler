import { useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Play,
  RotateCcw,
  Store,
} from 'lucide-react';

export type ActiveStep = 'setup' | 'preferences' | 'schedule';

interface HeaderProps {
  year: number;
  month: number;
  activeStep: ActiveStep;
  onStepChange: (step: ActiveStep) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onLoadSample: () => void;
  onInitBlankStore: () => void;
  onOpenGuide: () => void;
  onStartTour: () => void;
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
  onInitBlankStore,
  onOpenGuide,
  onStartTour,
  hasSchedule,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="header-top-bar">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              <CalendarClock size={19} strokeWidth={2.2} />
            </div>
            <div className="brand-text-wrap">
              <h1 className="brand-title">ストアシフト</h1>
              <p className="brand-subtitle">店舗向け 自動シフト作成・CSV出力</p>
            </div>
          </div>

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
                {year}年{month}月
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
              id="btn-open-guide"
              type="button"
              className="btn btn-guide btn-sm header-guide-btn"
              onClick={onOpenGuide}
              title="使い方ガイド・操作ツアーを開く"
              aria-label="使い方ガイドを開く"
            >
              <HelpCircle size={15} />
              <span className="guide-btn-label">使い方</span>
            </button>

            <div className="dropdown-wrap" ref={menuRef}>
              <button
                id="btn-data-menu"
                type="button"
                className="btn btn-secondary btn-sm header-data-btn"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((prev) => !prev)}
                title="サンプル読込・新規店舗データの初期化"
                aria-label="サンプル読込・データ切替メニュー"
              >
                <RotateCcw size={14} />
                <span className="hide-xs-text">データ切替</span>
                <ChevronDown size={13} className="hide-xs-text" />
              </button>

              {menuOpen && (
                <div className="dropdown-menu" role="menu">
                  <button
                    id="btn-reset-sample"
                    type="button"
                    role="menuitem"
                    className="dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onLoadSample();
                    }}
                  >
                    <RotateCcw size={15} />
                    <div>
                      <div className="dropdown-item-title">サンプル店舗を読込</div>
                      <div className="dropdown-item-sub">10名体制のお試しデータに戻す</div>
                    </div>
                  </button>

                  <button
                    id="btn-init-blank-store"
                    type="button"
                    role="menuitem"
                    className="dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onInitBlankStore();
                    }}
                  >
                    <Store size={15} />
                    <div>
                      <div className="dropdown-item-title">自分の店舗を最初から作成</div>
                      <div className="dropdown-item-sub">3名の初期テンプレートにリセット</div>
                    </div>
                  </button>

                  <div className="dropdown-divider" />

                  <button
                    id="btn-menu-start-tour"
                    type="button"
                    role="menuitem"
                    className="dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onStartTour();
                    }}
                  >
                    <Play size={15} />
                    <div>
                      <div className="dropdown-item-title">画面の操作ツアーを開始</div>
                      <div className="dropdown-item-sub">1分でわかるステップ案内</div>
                    </div>
                  </button>
                </div>
              )}
            </div>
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
            <span className="step-label-full">店舗・スタッフ設定</span>
            <span className="step-label-short">店舗・スタッフ</span>
          </button>
          <button
            id="nav-step-preferences"
            type="button"
            className={`step-tab ${activeStep === 'preferences' ? 'active' : ''}`}
            onClick={() => onStepChange('preferences')}
          >
            <span className="step-num">2</span>
            <span className="step-label-full">勤務希望入力</span>
            <span className="step-label-short">希望入力</span>
          </button>
          <button
            id="nav-step-schedule"
            type="button"
            className={`step-tab ${activeStep === 'schedule' ? 'active' : ''}`}
            onClick={() => onStepChange('schedule')}
          >
            <span className="step-num">3</span>
            <span className="step-label-full">自動シフト・CSV出力</span>
            <span className="step-label-short">シフト・CSV</span>
            {hasSchedule && (
              <span
                className="step-ready-dot"
                aria-label="シフト生成済み"
              />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
