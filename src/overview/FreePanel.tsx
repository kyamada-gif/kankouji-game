import { MISSIONS } from './content';
import type { OvState } from './engine';
import { isCleared } from './engine';
import type { Line } from './lines';
import { NODES, name } from './map';

interface Props {
  s: OvState;
  lines: Line[];
  onPractice: () => void;
  onGuide: () => void;
}

export function FreePanel({ s, lines, onPractice, onGuide }: Props) {
  const id = s.info;
  const links = id ? lines.filter((l) => l.e[0] === id || l.e[1] === id) : [];
  const heard = id ? MISSIONS.filter((m) => m.clues[id] && isCleared(s.progress, m.no)) : [];
  return (
    <>
      <div className="ov-card" aria-live="polite">
        {!id ? (
          <>
            <h2>自由に触ってみる</h2>
            <p>気になる会社を押したり、線を切り替えたりしてみてください。正解も間違いもありません。</p>
          </>
        ) : (
          <>
            <h2>{name(id)}</h2>
            <p>{NODES[id].i}</p>
            {links.length > 0 && (
              <div className="ov-list">
                <h3>今見えている線のつながり</h3>
                {links.map(({ k, e: [a, b, text] }) => (
                  <p key={k}>
                    {name(a)} → {name(b)}
                    {text && `（${text}）`}
                  </p>
                ))}
              </div>
            )}
            {heard.length > 0 && (
              <div className="ov-list">
                <h3>演習で聞いた話</h3>
                {heard.map((m) => (
                  <p key={m.no}>{m.clues[id]}</p>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      <div className="ov-row">
        <button type="button" className="primary" onClick={onPractice}>
          演習へ進む
        </button>
        <button type="button" className="ov-btn" onClick={onGuide}>
          ガイドを見る
        </button>
      </div>
    </>
  );
}
