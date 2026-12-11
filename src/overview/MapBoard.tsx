import type { CSSProperties } from 'react';
import type { OvState } from './engine';
import type { GuideView } from './guide';
import type { Line } from './lines';
import { isScene } from './lines';
import type { NodeId } from './map';
import { BOX_W, MAP_W, NODES, name, ringPos } from './map';

interface Props {
  s: OvState;
  guide: GuideView | null;
  lines: Line[];
  onNode: (id: NodeId) => void;
  onLine: (k: string, added: boolean) => void;
}

/** マップの座標を、マップの幅に対する長さに直す */
const u = (v: number) => `${(v / MAP_W) * 100}cqw`;

interface Point {
  x: number;
  y: number;
}

/** 箱の中心から相手へ向かう線が、箱のふちに当たる点 */
function edgeOfBox(id: NodeId, a: Point, b: Point): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const hw = (NODES[id].w ?? BOX_W) / 2 + 4;
  const k = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? 29 / Math.abs(dy) : Infinity);
  return { x: a.x + dx * k, y: a.y + dy * k };
}

export function MapBoard({ s, guide, lines, onNode, onLine }: Props) {
  const test = s.mode === 'test';
  const scene = isScene(s);
  const ring = ringPos(s.course.ring);
  const at = (id: NodeId): Point => (test && ring[id]) || NODES[id];
  const flow = scene ? (s.course.missions[s.mi].kind === 'line' ? 'order' : 'money') : guide ? guide.flow : s.flow;
  const youToGc = lines.some((l) => l.k === 'you-gc' && l.look !== 'dim');

  const drawn = lines.map((l) => {
    const [from, to, text, width, kind] = l.e;
    const a = edgeOfBox(from, at(from), at(to));
    // ダクト材の線は、隣の電気工事会社と紛れないようにダクト工事会社の真下へ
    const b = !test && l.k === 'trader-ductco' ? { x: 690, y: 533 } : edgeOfBox(to, at(to), at(from));
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const red = kind === 'ng' || l.look === 'del';
    const blue = l.look === 'add' || l.look === 'sel' || l.look === 'trail';
    const color = `var(--ov-${red ? 'ng' : blue ? 'blue' : flow})`;
    const thick = l.look === 'sel' ? 6 : width;
    const head = Math.max(6, thick + 2);
    // ラベルは線の真ん中。重なる所だけ先の方へずらす
    const t = to === 'crDuct' || l.k === 'you-crPipe' ? 0.72 : 0.5;
    const nudge = len < 40 ? (youToGc ? 40 : -40) : 0;
    return {
      ...l,
      len,
      color,
      thick,
      head,
      red,
      angle: `rotate(${Math.atan2(dy, dx)}rad)`,
      a,
      label: l.look === 'dim' || test ? '' : l.look === 'del' ? '消す' : l.look === 'add' ? '新しい線' : text,
      lx: a.x + dx * t,
      ly: a.y + dy * t + nudge,
      aria: `${name(from)}から${name(to)}への線${text ? `：${text}` : ''}${l.look === 'del' ? '（消す）' : ''}`,
      pick: () => onLine(l.k, l.look === 'add'),
    };
  });

  const picks = guide ? guide.picks : s.picks;
  const start = guide ? guide.start : s.start;
  const info = guide ? guide.info : test || (s.mode === 'practice' && s.answering) ? null : s.info;
  const m = test ? s.tests[s.qi] : s.course.missions[s.mi];
  const check = !guide && (m.kind === 'set' || m.kind === 'point');
  const told = s.mode === 'practice' && m.kind === 'set' && 'told' in m ? m.told : undefined;
  const need = s.mode === 'guide' && !s.stepOk && !s.course.guide[s.step].quiet ? s.course.guide[s.step].need : undefined;

  return (
    <div className="ov-scroll">
      <div className="ov-map">
        {!test && (
          <>
            {s.course.bands.map(([label, y, h]) => (
              <div key={label} className="ov-band" style={{ top: u(y), height: u(h), width: s.course.side ? undefined : '100%' }}>
                <span>{label}</span>
              </div>
            ))}
            {s.course.side && (
              <div className="ov-side">
                <span>{s.course.side}</span>
              </div>
            )}
          </>
        )}

        {drawn.map((l) => (
          <div
            key={l.k}
            className={`ov-line is-${l.look}`}
            style={
              {
                left: u(l.a.x),
                top: u(l.a.y),
                width: u(l.len),
                transform: l.angle,
                '--c': l.color,
                '--w': `${l.thick}px`,
                '--head': `${l.head}px`,
              } as CSSProperties
            }
          >
            <i className={l.red ? 'is-dash' : undefined} />
            <b />
            {l.hit && <button type="button" aria-label={l.aria} onClick={l.pick} />}
          </div>
        ))}

        {(test ? s.course.ring : s.course.nodeIds).map((id) => {
          const n = NODES[id];
          const w = n.w ?? BOX_W;
          const moving = id === 'you' ? guide?.you : null;
          const p = moving ?? at(id);
          const nos = picks.flatMap((x, i) => (x === id ? [i + 1] : []));
          const picked = nos.length > 0 || start === id;
          const faded = moving ? !moving.shown : !!guide?.focus && !guide.focus.includes(id);
          const cls = ['ov-node', (id === 'you' || id.endsWith('_you')) && 'is-you', picked && 'is-picked', info === id && 'is-info', need === id && 'is-pulse', moving && 'is-glide'];
          return (
            <button
              key={id}
              type="button"
              className={cls.filter(Boolean).join(' ')}
              style={{
                left: u(p.x - w / 2),
                top: u(p.y - 25),
                width: u(w),
                opacity: faded ? (moving ? 0 : 0.3) : 1,
              }}
              onClick={() => onNode(id)}
            >
              <strong>{n.t}</strong>
              {!test && <small>{n.s}</small>}
              {told === id && <span className="ov-told">報告済み</span>}
              {nos.length > 0 && <span className="ov-badge">{check ? '✓' : nos.join('・')}</span>}
            </button>
          );
        })}

        {drawn.map(
          (l) =>
            l.label && (
              <span
                key={l.k}
                className={`ov-label is-${l.look}${l.hit ? ' is-hit' : ''}`}
                style={
                  {
                    left: u(l.lx),
                    top: u(l.ly),
                    '--c': l.color,
                  } as CSSProperties
                }
                onClick={l.hit ? l.pick : undefined}
              >
                {l.label}
              </span>
            ),
        )}

        {guide?.bubble && (
          <div
            className="ov-bubble"
            style={{
              left: u(guide.bubble.x),
              top: u(guide.bubble.y),
              opacity: guide.bubble.shown ? 1 : 0,
            }}
          >
            <span>{guide.bubble.text}</span>
          </div>
        )}
        {guide?.cursor && (
          <div className="ov-cursor" style={{ left: u(guide.cursor.x), top: u(guide.cursor.y) }} aria-hidden="true">
            {guide.press && <i />}
            <svg width="30" height="30" viewBox="0 0 24 24">
              <path d="M3 2 L3 18 L7.5 14 L10.5 21 L13.5 19.7 L10.6 13 L16.5 13 Z" fill="#1d2024" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
