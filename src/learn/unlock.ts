import type { FlowType, Method } from '../industry/graph';
import type { Step } from './chapters';
import { CHAPTERS } from './chapters';

/** 構造図で、章が進むと使えるようになる操作 */
export type Feature = 'dispatch' | `flow:${FlowType}` | `method:${Method}` | 'rules' | 'building';

/** 'on' 使える / 'soon' この章の後のステップで使う（グレーで見せる） / 'off' まだ見せない */
export type Vis = 'on' | 'soon' | 'off';

export interface Access {
  vis: (f: Feature) => Vis;
  /** このステップで使う（光らせて目を向けさせる） */
  fresh: (f: Feature) => boolean;
}

/** ガイドのステップが画面に出すもの（＋ step.unlocks で足したもの） */
function stepFeatures(s: Step): Feature[] {
  const out: Feature[] = [...(s.unlocks ?? [])];
  const ind = s.apply.screen === 'industry' ? s.apply.ind : undefined;
  if (!ind) return out;
  if (ind.dispatchTo) out.push('dispatch');
  if (ind.flow && ind.flow !== 'none') out.push(`flow:${ind.flow}`);
  if (ind.method) out.push(`method:${ind.method}`);
  if (ind.panel?.type === 'rule') out.push('rules');
  if (ind.building) out.push('building');
  return out;
}

/** 章 chapter のステップ step まで（step が null なら章の終わりまで）に出た操作 */
function upTo(chapter: number, step: number | null): Set<Feature> {
  const got = new Set<Feature>();
  CHAPTERS.forEach((c, ci) => {
    if (ci > chapter) return;
    c.steps.forEach((s, si) => {
      if (ci < chapter || step === null || si <= step) stepFeatures(s).forEach((f) => got.add(f));
    });
  });
  return got;
}

/**
 * 章のガイド中（step あり）や、章の自由に見る（step が null）で使える操作。
 * 一度出た操作は、次の章以降も使えるまま。
 */
export function accessFor(chapter: number, step: number | null): Access {
  const on = upTo(chapter, step);
  const later = step === null ? new Set<Feature>() : upTo(chapter, null);
  return {
    vis: (f) => (on.has(f) ? 'on' : later.has(f) ? 'soon' : 'off'),
    fresh: (f) => step !== null && stepFeatures(CHAPTERS[chapter].steps[step]).includes(f),
  };
}
