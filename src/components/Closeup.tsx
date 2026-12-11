interface Props {
  /** 見せたい範囲（シーン座標） */
  bounds: { x0: number; y0: number; x1: number; y1: number };
  marks: { x: number; y: number; text: string }[];
  label: string;
}

const RATIO = 0.62;

/** 断面図の一部を拡大して、引き出し線で説明する */
export function Closeup({ bounds, marks, label }: Props) {
  const pts = [...marks.map((m) => [m.x, m.y]), [bounds.x0, bounds.y0], [bounds.x1, bounds.y1]];
  const minX = Math.min(...pts.map((p) => p[0]));
  const maxX = Math.max(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1]));
  const maxY = Math.max(...pts.map((p) => p[1]));
  const w = Math.max(130, (maxX - minX) * 1.9, ((maxY - minY) * 1.7) / RATIO);
  const h = w * RATIO;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2 + h * 0.08;
  const vx = cx - w / 2;
  const vy = cy - h / 2;
  const fs = w / 22;

  // 1文字あたりの幅の目安と、1行に入る文字数
  const cw = fs * 1.02;
  const maxChars = Math.max(6, Math.floor((w * 0.9) / cw));
  const lineH = fs * 1.3;

  // ラベルは左右に寄せつつ、1つずつ別の行に積む（重ならない）
  let cursor = vy + fs * 1.5;
  const labels = marks.map((m, i) => {
    const side: 'l' | 'r' = m.x < cx ? 'l' : 'r';
    const lines = wrap(m.text, maxChars);
    const y0 = cursor;
    cursor += lines.length * lineH + fs * 0.55;
    const tw = Math.max(...lines.map((l) => l.length)) * cw;
    const lx = side === 'l' ? vx + w * 0.03 : vx + w * 0.97;
    const bx = side === 'l' ? lx - fs * 0.3 : lx - tw - fs * 0.3;
    const bw = tw + fs * 0.6;
    const bh = (lines.length - 1) * lineH + fs * 1.4;
    const by = y0 - fs * 1.05;
    const sx = side === 'l' ? bx + bw : bx;
    const sy = by + bh / 2;
    return (
      <g key={i}>
        <path d={`M${sx} ${sy} L${m.x} ${m.y}`} stroke="#f2b705" strokeWidth={fs * 0.12} fill="none" />
        <circle cx={m.x} cy={m.y} r={fs * 0.45} fill="none" stroke="#f2b705" strokeWidth={fs * 0.15} />
        <rect x={bx} y={by} width={bw} height={bh} rx={fs * 0.25} fill="#14171a" fillOpacity={0.88} />
        <text
          x={lx}
          y={y0}
          fontSize={fs}
          fill="#fff"
          textAnchor={side === 'l' ? 'start' : 'end'}
          fontWeight={700}
          fontFamily="'Hiragino Sans','Noto Sans JP',sans-serif"
        >
          {lines.map((l, j) => (
            <tspan key={j} x={lx} dy={j === 0 ? 0 : lineH}>
              {l}
            </tspan>
          ))}
        </text>
      </g>
    );
  });

  return (
    <figure className="closeup">
      <svg viewBox={`${vx} ${vy} ${w} ${h}`} role="img" aria-label={label}>
        <use href="#scene-root" />
        {labels}
      </svg>
    </figure>
  );
}

/** 長い文を行に分ける。「（」の手前で切れるならそこで切る */
function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const p = rest.lastIndexOf('（', max);
    const cut = p > 0 ? p : max;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  out.push(rest);
  return out;
}
