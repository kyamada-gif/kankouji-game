import { CHAPTERS, tourLabel, tourOf } from './chapters';

/** ガイドの後に演習がある章 */
const PRACTICE_CHAPTERS = [1];

interface Props {
  chapter: number;
  step: number;
  onStep: (step: number) => void;
  onFinish: () => void;
}

/**
 * 右の列の一番上に置くガイドのカード（1章の使い方ガイドと同じ見た目）。
 * 右側だけ見ればよいように、説明パネルはこのカードの下に続く。
 */
export function SideCoach({ chapter, step, onStep, onFinish }: Props) {
  const tour = tourOf(chapter);
  const s = tour.steps[step];
  const last = step === tour.steps.length - 1;
  return (
    <div className="side-guide">
      <div className="ov-card">
        <div className="ov-bars">
          {tour.steps.map((x, i) => (
            <button
              key={x.title}
              type="button"
              aria-label={`ガイド ${i + 1}：${x.title}`}
              aria-current={i === step ? 'step' : undefined}
              className={i <= step ? 'on' : undefined}
              onClick={() => onStep(i)}
            />
          ))}
        </div>
        <div className="side-guide-text" aria-live="polite">
          <h2>{s.title}</h2>
          <p>{s.text}</p>
        </div>
        <div className="ov-row">
          <button type="button" className="ov-btn" disabled={step === 0} onClick={() => onStep(step - 1)}>
            前へ
          </button>
          <button type="button" className="primary ov-wide" onClick={() => (last ? onFinish() : onStep(step + 1))}>
            {!last
              ? '次へ'
              : chapter < 0
                ? '使い方ガイドを終える'
                : PRACTICE_CHAPTERS.includes(chapter)
                  ? '演習へ進む'
                  : chapter < CHAPTERS.length - 1
                    ? `次の章へ：${CHAPTERS[chapter + 1].title}`
                    : 'ホームに戻る'}
          </button>
          <span className="ov-count">
            {step + 1} / {tour.steps.length}
          </span>
        </div>
      </div>
    </div>
  );
}

/** ガイドなしで見ているときの、右の列の一番上のカード */
export function SideFree({ chapter, onGuide }: { chapter: number; onGuide: () => void }) {
  return (
    <div className="side-guide">
      <div className="ov-card side-free">
        <p>
          <strong>{tourLabel(chapter)}</strong>を自由に見ています。
        </p>
        <button type="button" className="ov-btn" onClick={onGuide}>
          ガイドで見る
        </button>
      </div>
    </div>
  );
}
