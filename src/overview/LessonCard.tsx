import { LESSON, LESSON_BOXES } from './content';

interface Props {
  index: number;
  onTab: (i: number) => void;
  onNext: () => void;
}

/** 問題の前に、一括発注と分離発注を動く図で知る */
export function LessonCard({ index, onTab, onNext }: Props) {
  const l = LESSON[index];
  return (
    <>
      <p className="ov-theme">問題の前に ・ 言葉を知る</p>
      <div className="ov-seg" role="group" aria-label="頼み方">
        {LESSON.map((x, i) => (
          <button key={x.tab} type="button" aria-pressed={i === index} onClick={() => onTab(i)}>
            {x.tab}
          </button>
        ))}
      </div>
      <div className="ov-lesson" aria-hidden="true">
        {l.lines.map(([from, to], i) => {
          const a = LESSON_BOXES[from];
          const b = LESSON_BOXES[to];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          return (
            // key を番号にして、切り替えたときに同じ線がつなぎ替わって見えるようにする
            <div
              key={i}
              className={index === 1 && i === 2 ? 'ov-lesson-line is-new' : 'ov-lesson-line'}
              style={{
                left: a.x,
                top: a.y,
                width: Math.hypot(dx, dy),
                transform: `rotate(${Math.atan2(dy, dx)}rad)`,
              }}
            >
              <i />
            </div>
          );
        })}
        {Object.values(LESSON_BOXES).map((b) => (
          <span key={b.label} style={{ left: b.x, top: b.y }}>
            {b.label}
          </span>
        ))}
      </div>
      <p className="ov-theme">黄色い丸は、お金の動きです</p>
      <div className="ov-lesson-text" aria-live="polite">
        <h2>{l.title}</h2>
        <p>{l.say}</p>
        <p>
          <strong>工事では</strong>
          {'　'}
          {l.work}
        </p>
      </div>
      <button type="button" className="primary" onClick={onNext}>
        {l.go}
      </button>
    </>
  );
}
