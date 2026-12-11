import type { OvState } from './engine';
import { isCleared, wiresOf } from './engine';
import type { GuideView } from './guide';
import type { Edge } from './map';
import { GOODS, ORDER, SCENE_DAY, SCENE_REWIRE, ends, key, moneyEdges } from './map';

export interface Line {
  e: Edge;
  k: string;
  look: 'plain' | 'dim' | 'del' | 'add' | 'sel' | 'trail';
  /** クリックできるか */
  hit: boolean;
}

/** 問題そのものが線の図になっている（線の切り替えは出さない） */
export function isScene(s: OvState) {
  const kind = s.course.missions[s.mi].kind;
  return s.mode === 'practice' && !s.result?.ok && (kind === 'rewire' || kind === 'line');
}

/** 正解の線を表示しているか */
export function isRevealed(s: OvState) {
  const { show } = s.course.missions[s.mi];
  return s.mode === 'practice' && !!s.result?.ok && s.flow === show.flow && s.method === show.method;
}

/** 今マップに出す線 */
export function linesOf(s: OvState, guide: GuideView | null): Line[] {
  const line = (e: Edge, look: Line['look'], hit = false): Line => ({ e, k: key(e[0], e[1]), look, hit });
  const drawn = (k: string, look: Line['look'], hit: boolean) => line([...ends(k), '', 4], look, hit);
  const w = wiresOf(s.ops);

  if (guide) {
    const need = s.stepOk ? null : s.course.guide[s.step].need;
    const own = s.course.edges?.[guide.flow];
    const base = own ?? (guide.flow === 'goods' ? GOODS : guide.flow === 'order' ? ORDER : null);
    if (base)
      return base.map((e) => {
        const k = key(e[0], e[1]);
        return line(e, guide.del === k ? 'del' : 'plain', need === `line:${k}`);
      });
    return guide.trail.slice(1).map((id, i) => line([guide.trail[i], id, '', 4], 'trail'));
  }
  if (s.mode === 'test') return s.tests[s.qi].kind === 'draw' ? w.add.map((k) => drawn(k, 'add', true)) : [];
  if (isScene(s)) {
    if (s.course.missions[s.mi].kind === 'line') return SCENE_DAY.map((e) => line(e, s.line === key(e[0], e[1]) ? 'sel' : 'plain', true));
    return [...SCENE_REWIRE.map((e) => line(e, w.del.includes(key(e[0], e[1])) ? 'del' : 'plain', true)), ...w.add.map((k) => drawn(k, 'add', true))];
  }

  const { show } = s.course.missions[s.mi];
  const revealed = isRevealed(s);
  if (s.flow === 'talk') {
    const list = revealed ? (show.lines ?? []).map((e) => line(e, 'plain')) : [];
    for (const no of s.progress.cleared)
      for (const e of s.course.missions.find((m) => m.no === no)?.show.lines ?? [])
        if (!list.some((l) => l.k === key(e[0], e[1]))) list.push(line(e, revealed ? 'dim' : 'plain'));
    return list;
  }
  const base = s.course.edges
    ? (s.course.edges[s.flow] ?? [])
    : s.flow === 'money'
      ? moneyEdges(s.method, s.course.id !== 'overview' || isCleared(s.progress, 3))
      : s.flow === 'order'
        ? ORDER
        : s.flow === 'goods'
          ? GOODS
          : [];
  return base.map((e) => line(e, revealed && !show.hl?.includes(key(e[0], e[1])) ? 'dim' : 'plain'));
}
