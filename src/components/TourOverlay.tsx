import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Compass, X } from 'lucide-react';
import type { ActiveStep } from './Header';

interface TourStepDef {
  id: string;
  stepScreen: ActiveStep;
  targetId: string;
  title: string;
  description: string;
}

const TOUR_STEPS: TourStepDef[] = [
  {
    id: 'store-rules',
    stepScreen: 'setup',
    targetId: 'tour-store-hours',
    title: '① 営業時間と必要人数を設定',
    description:
      'まずは店舗名・営業時間・ピーク時間帯（コアタイム）と、平日・土日祝ごとの必要人数をお店に合わせて設定します。',
  },
  {
    id: 'staff-setup',
    stepScreen: 'setup',
    targetId: 'tour-staff-list',
    title: '② スタッフと担当業務を登録',
    description:
      'スタッフの名前、社員/パート区分、担当できるポジション、月の最大出勤日数や連勤上限を設定します。',
  },
  {
    id: 'pref-stamps',
    stepScreen: 'preferences',
    targetId: 'tour-stamp-bar',
    title: '③ スタンプを選んで希望をタップ入力',
    description:
      '「終日OK」「早番」「休み希望」などのスタンプを選び、カレンダーの日付をタップするだけで希望時間を素早く入力できます。',
  },
  {
    id: 'auto-generate',
    stepScreen: 'preferences',
    targetId: 'tour-generate-btn',
    title: '④ ワンタップでシフトを自動生成',
    description:
      'スタッフの希望を入力したら「シフトを自動生成」ボタンを押します。必要人数・連勤制限・公平性を考慮して自動で組みます。',
  },
  {
    id: 'review-export',
    stepScreen: 'schedule',
    targetId: 'tour-export-actions',
    title: '⑤ 手直し＆Excel用CSVをダウンロード',
    description:
      '作成されたシフトはタップでいつでも微調整できます。完成したら「月間シフト表CSV」または「日別明細CSV」で出力しましょう！',
  },
];

interface TourOverlayProps {
  isActive: boolean;
  currentStepIndex: number;
  activeScreen: ActiveStep;
  onSelectStepIndex: (index: number) => void;
  onNavigateScreen: (screen: ActiveStep) => void;
  onClose: () => void;
}

export function TourOverlay({
  isActive,
  currentStepIndex,
  activeScreen,
  onSelectStepIndex,
  onNavigateScreen,
  onClose,
}: TourOverlayProps) {
  const [targetFound, setTargetFound] = useState(false);

  const currentTourStep = TOUR_STEPS[currentStepIndex] ?? TOUR_STEPS[0];

  useEffect(() => {
    if (!isActive) {
      document.body.classList.remove('tour-active-padding');
      return;
    }

    document.body.classList.add('tour-active-padding');

    if (activeScreen !== currentTourStep.stepScreen) {
      onNavigateScreen(currentTourStep.stepScreen);
    }

    let highlightedEl: HTMLElement | null = null;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(currentTourStep.targetId);
      if (el) {
        highlightedEl = el;
        el.classList.add('tour-highlight-target');
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTargetFound(true);
      } else {
        setTargetFound(false);
      }
    }, 100);

    return () => {
      window.clearTimeout(timer);
      if (highlightedEl) {
        highlightedEl.classList.remove('tour-highlight-target');
      }
      document
        .querySelectorAll('.tour-highlight-target')
        .forEach((node) => node.classList.remove('tour-highlight-target'));
    };
  }, [isActive, currentStepIndex, currentTourStep, activeScreen, onNavigateScreen]);

  useEffect(() => {
    return () => {
      document.body.classList.remove('tour-active-padding');
    };
  }, []);

  if (!isActive) return null;

  const isFirst = currentStepIndex === 0;
  const isLast = currentStepIndex === TOUR_STEPS.length - 1;

  const handlePrev = () => {
    if (!isFirst) {
      onSelectStepIndex(currentStepIndex - 1);
    }
  };

  const handleNext = () => {
    if (isLast) {
      onClose();
    } else {
      onSelectStepIndex(currentStepIndex + 1);
    }
  };

  return (
    <aside
      className="tour-dock no-print"
      role="dialog"
      aria-label="操作ガイドツアー"
      aria-live="polite"
    >
      <div className="tour-dock-card">
        <div className="tour-dock-header">
          <div className="tour-badge-row">
            <span className="tour-step-pill">
              <Compass size={13} />
              操作ツアー {currentStepIndex + 1} / {TOUR_STEPS.length}
            </span>
            <div className="tour-dots" aria-hidden="true">
              {TOUR_STEPS.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  className={`tour-dot ${idx === currentStepIndex ? 'active' : ''}`}
                  onClick={() => onSelectStepIndex(idx)}
                  aria-label={`ツアー ${idx + 1}へ移動`}
                />
              ))}
            </div>
          </div>
          <button
            id="btn-tour-close"
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="ツアーを終了"
            title="ツアーを終了"
          >
            <X size={16} />
          </button>
        </div>

        <h3 className="tour-title">{currentTourStep.title}</h3>
        <p className="tour-desc">
          {currentTourStep.description}
          {!targetFound && ''}
        </p>

        <div className="tour-dock-footer">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
          >
            スキップ
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              id="btn-tour-prev"
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={isFirst}
              onClick={handlePrev}
            >
              <ArrowLeft size={14} />
              前へ
            </button>
            <button
              id="btn-tour-next"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleNext}
            >
              {isLast ? (
                <>
                  <Check size={14} />
                  完了して始める
                </>
              ) : (
                <>
                  次へ
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
