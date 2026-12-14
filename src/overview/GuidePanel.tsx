import type { OvState } from './engine';
import { goGuide } from './engine';
import type { GuideView } from './guide';
import { name } from './map';
import type { Act } from './OverviewView';

interface Props {
  s: OvState;
  act: Act;
  view: GuideView;
  onPractice: () => void;
  /** 最後のステップのボタン。なければ「演習を始める」 */
  nextLabel?: string;
  onFree: () => void;
}

function missText(need: unknown) {
  const n = String(need);
  if (n.startsWith('flow:')) return 'マップの左上で光っているボタンを押してみましょう。';
  if (n.startsWith('line:')) return 'カーソルが指している線を押してみましょう。';
  return '光っているところを押してみましょう。';
}

export function GuidePanel({ s, act, view, onPractice, nextLabel, onFree }: Props) {
  const GUIDE = s.course.guide;
  const talk = s.course.guideTalk;
  const g = GUIDE[s.step];
  const go = (i: number) => act((c) => goGuide(c, i));
  const watch = !g.need && !g.last;
  return (
    <>
      <div className="ov-card">
        <div className="ov-bars">
          {GUIDE.map((x, i) => (
            <button
              key={x.title}
              type="button"
              aria-label={`ガイド ${i + 1}：${x.title}`}
              aria-current={i === s.step ? 'step' : undefined}
              className={i < s.step || (i === s.step && (s.stepOk || g.last)) ? 'on' : undefined}
              onClick={() => go(i)}
            />
          ))}
        </div>
        <div className="ov-guide-text" aria-live="polite">
          {watch && <span className="ov-tag">マップの動きを見てみよう</span>}
          {g.need && !s.stepOk && <span className="ov-tag is-try">やってみよう</span>}
          {s.stepOk && <span className="ov-tag is-ok">できました</span>}
          <h2>{g.title}</h2>
          <p>{s.stepOk ? g.done : g.say}</p>
          {view.picks.length > 0 && <p className="ov-guide-picks">答え：{view.picks.map(name).join(' → ')}</p>}
          {s.stepMiss && <p className="ov-guide-miss">{g.miss ?? missText(g.need)}</p>}
        </div>
        {g.last && (
          <div className="ov-stack">
            <button type="button" className="primary" onClick={onPractice}>
              {nextLabel ?? '演習を始める'}
            </button>
            <button type="button" className="ov-btn" onClick={onFree}>
              先に自由に触ってみる
            </button>
          </div>
        )}
        <div className="ov-row">
          <button type="button" className="ov-btn" disabled={s.step === 0} onClick={() => go(s.step - 1)}>
            前へ
          </button>
          {(s.stepOk || watch) && (
            <button type="button" className="primary ov-wide" onClick={() => go(s.step + 1)}>
              次へ
            </button>
          )}
          {g.need && !s.stepOk && (
            <button type="button" className="ov-link" onClick={() => go(s.step + 1)}>
              とばす
            </button>
          )}
          <span className="ov-count">
            {s.step + 1} / {GUIDE.length}
          </span>
        </div>
      </div>
      {view.info && talk[view.info] && (
        <div className="ov-clue">
          <span>{name(view.info)}</span>
          {talk[view.info]}
        </div>
      )}
    </>
  );
}
