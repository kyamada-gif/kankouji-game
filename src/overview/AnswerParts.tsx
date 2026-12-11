import type { Mission, TestItem } from './content';
import type { OvState } from './engine';
import { pickReason, wiresOf } from './engine';
import { ends, name, pairText } from './map';
import type { Act } from './OverviewView';

function picksText(s: OvState, m: Mission | TestItem) {
  const w = wiresOf(s.ops);
  const names = s.picks.map(name);
  if (s.start) return `「${name(s.start)}」から → どこへ？`;
  switch (m.kind) {
    case 'slots':
      return m.slots.map((slot, i) => `${slot}：${names[i] ?? '—'}`).join('\n');
    case 'rewire':
      return `消した線 ${w.del.length} 本 ・ 引いた線 ${w.add.length} 本`;
    case 'draw':
      return w.add.map(pairText).join('\n') || 'まだ線がありません';
    case 'line':
      return s.line ? pairText(s.line) : '線を選んでください';
    case 'path':
      return names.join(' → ') || '—';
    case 'set':
      return `選んだ数 ${names.length} / ${m.req.length}\n${names.join('、') || '—'}`;
    case 'point':
      return names[0] ?? '—';
  }
}

/** 線を1本ずつ引く問題：問いを番号つきで並べ、今引く線を目立たせる */
function DrawSlots({ s, labels }: { s: OvState; labels: string[] }) {
  const add = wiresOf(s.ops).add;
  const now = Math.min(add.length, labels.length);
  return (
    <ol className="ov-slots" aria-live="polite">
      {labels.map((l, i) => {
        const [what, ask] = l.split('　');
        return (
          <li key={l} className={i === now ? 'is-now' : add[i] ? 'is-filled' : undefined}>
            <span className="ov-slot-q">
              <strong>
                {'①②③④⑤'[i]} {what}
              </strong>
              {ask}
            </span>
            <span className="ov-slot-a">{add[i] ? pairText(add[i]) : i === now && s.start ? `${name(s.start)} → ？` : '—'}</span>
          </li>
        );
      })}
      {add.slice(labels.length).map((k) => (
        <li key={k} className="is-extra">
          <span className="ov-slot-q">余分な線</span>
          <span className="ov-slot-a">{pairText(k)}</span>
        </li>
      ))}
    </ol>
  );
}

/** 前の線の行き先から次を引く問題：引いた線と、次に引く線の出発点 */
function chainText(s: OvState) {
  const add = wiresOf(s.ops).add;
  const lines = add.map((k, i) => `${i + 1}本目：${pairText(k)}`);
  const from = s.start ? name(s.start) : add.length ? name(ends(add[add.length - 1])[1]) : null;
  const next = add.length + 1;
  lines.push(from ? `${next}本目：${from} → ？` : `${next}本目：？ → ？`);
  return lines.join('\n');
}

/** 今の答えと、理由の選択肢 */
export function AnswerParts({ s, act, m }: { s: OvState; act: Act; m: Mission | TestItem }) {
  const labels = m.kind === 'draw' ? m.labels : undefined;
  return (
    <>
      <p className="ov-answer-guide">{m.guide}</p>
      {labels ? (
        <DrawSlots s={s} labels={labels} />
      ) : (
        <p className="ov-answer-picks" aria-live="polite">
          {m.kind === 'draw' && m.chain ? chainText(s) : picksText(s, m)}
        </p>
      )}
      {m.reasons && (
        <>
          <p className="ov-reason-q">{m.reasonQ}</p>
          {m.reasons.map((text, i) => (
            <button key={text} type="button" className="ov-reason" aria-pressed={s.reason === i} onClick={() => act((c) => pickReason(c, i))}>
              {text}
            </button>
          ))}
        </>
      )}
    </>
  );
}

interface ChipsProps {
  count: number;
  current: number;
  done: (i: number) => boolean;
  doneLabel: string;
  onPick: (i: number) => void;
  /** 番号の前に置く「使い方」 */
  intro?: { current: boolean; done: boolean; onPick: () => void };
}

/** 問題番号 */
export function Chips({ count, current, done, doneLabel, onPick, intro }: ChipsProps) {
  return (
    <div className="ov-chips">
      {intro && (
        <button
          type="button"
          className={['ov-chip-intro', intro.done ? 'is-done' : ''].join(' ')}
          aria-current={intro.current ? 'true' : undefined}
          onClick={intro.onPick}
        >
          使い方
        </button>
      )}
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          aria-label={`問題${i + 1}${done(i) ? `（${doneLabel}）` : ''}`}
          aria-current={i === current && !intro?.current ? 'true' : undefined}
          className={done(i) ? 'is-done' : undefined}
          onClick={() => onPick(i)}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
}
