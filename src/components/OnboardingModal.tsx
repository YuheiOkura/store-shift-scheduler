import { useState } from 'react';
import {
  CalendarCheck2,
  Compass,
  FileSpreadsheet,
  HelpCircle,
  Play,
  Sliders,
  Sparkles,
  Store,
  X,
} from 'lucide-react';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartTour: () => void;
  onStartWithSample: () => void;
  onStartFromScratch: () => void;
}

type GuideTab = 'flow' | 'tips';

export function OnboardingModal({
  isOpen,
  onClose,
  onStartTour,
  onStartWithSample,
  onStartFromScratch,
}: OnboardingModalProps) {
  const [tab, setTab] = useState<GuideTab>('flow');

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-modal-title"
    >
      <div
        className="modal-panel onboarding-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="onboarding-hero">
          <div className="onboarding-hero-top">
            <span className="onboarding-pill">
              <Sparkles size={13} />
              はじめての方へ・使い方ガイド
            </span>
            <button
              id="btn-close-onboarding"
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="ガイドを閉じる"
            >
              <X size={18} />
            </button>
          </div>
          <h2 id="onboarding-modal-title" className="onboarding-title">
            3ステップで毎月のシフトを自動作成
          </h2>
          <p className="onboarding-lead">
            ログインや外部サーバーへの保存は不要です。スマホでもPCでも、その場で勤務希望を入力してシフト表を作成・CSV出力できます。
          </p>

          <div className="onboarding-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'flow'}
              className={`onboarding-tab ${tab === 'flow' ? 'active' : ''}`}
              onClick={() => setTab('flow')}
            >
              <Compass size={14} />
              基本の3ステップ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'tips'}
              className={`onboarding-tab ${tab === 'tips' ? 'active' : ''}`}
              onClick={() => setTab('tips')}
            >
              <HelpCircle size={14} />
              便利な使い方のコツ
            </button>
          </div>
        </div>

        <div className="modal-body onboarding-body">
          {tab === 'flow' ? (
            <div className="guide-steps-list">
              <div className="guide-step-card">
                <div className="guide-step-badge">1</div>
                <div className="guide-step-content">
                  <div className="guide-step-heading">
                    <Sliders size={15} />
                    店舗ルールとスタッフを設定
                  </div>
                  <p>
                    営業時間、平日・土日祝の必要人数、スタッフの名前と担当ポジション（リーダー・接客など）を設定します。
                  </p>
                </div>
              </div>

              <div className="guide-step-card">
                <div className="guide-step-badge">2</div>
                <div className="guide-step-content">
                  <div className="guide-step-heading">
                    <CalendarCheck2 size={15} />
                    スタンプで勤務希望をタップ入力
                  </div>
                  <p>
                    「終日OK」「早番」「休み希望」などのスタンプを選んでカレンダーの日付をタップするだけ。曜日ごとの一括入力も可能です。
                  </p>
                </div>
              </div>

              <div className="guide-step-card">
                <div className="guide-step-badge">3</div>
                <div className="guide-step-content">
                  <div className="guide-step-heading">
                    <FileSpreadsheet size={15} />
                    自動作成・手直し・Excel用CSV出力
                  </div>
                  <p>
                    「自動生成」を押すと必要人数・連勤上限・公平性を計算してシフトを作成。気になるところはタップで微調整し、CSVで保存できます。
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="guide-tips-list">
              <div className="guide-tip-item">
                <strong>スマホでは「スタッフ別カレンダー」が快適</strong>
                <p>
                  スマホ画面では横スクロール不要のカレンダー形式で1人ずつサクサク入力・確認できます。ボタン1つで全体一覧表にも切り替えられます。
                </p>
              </div>
              <div className="guide-tip-item">
                <strong>固定シフトの人は「曜日一括」で一瞬</strong>
                <p>
                  「毎週月・水・金は9:30〜15:00」「毎週火曜は定休」といった希望は、曜日一括ボタンからまとめて反映できます。
                </p>
              </div>
              <div className="guide-tip-item">
                <strong>人手不足の日もひと目でわかる</strong>
                <p>
                  シフト生成後、人数や担当が足りない時間帯はオレンジ色で表示され、その日に出勤可能な待機スタッフをワンタップで追加できます。
                </p>
              </div>
            </div>
          )}

          <div className="onboarding-actions">
            <button
              id="btn-start-interactive-tour"
              type="button"
              className="btn btn-primary btn-lg onboarding-btn-full"
              onClick={onStartTour}
            >
              <Play size={16} />
              実際の画面で操作ツアーを見る（約1分）
            </button>

            <div className="onboarding-sub-actions">
              <button
                id="btn-start-with-sample"
                type="button"
                className="btn btn-secondary onboarding-btn-half"
                onClick={onStartWithSample}
              >
                <Sparkles size={15} />
                サンプルで試す
              </button>
              <button
                id="btn-start-from-scratch"
                type="button"
                className="btn btn-secondary onboarding-btn-half"
                onClick={onStartFromScratch}
              >
                <Store size={15} />
                自分の店舗で作る
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
