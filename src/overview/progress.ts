import type { NodeId } from './map';
import { NODES } from './map';

/** 章の演習と確認テストの進み具合。この端末のブラウザに、章ごとに保存する */
export interface Progress {
  /** 解けた問題の番号 */
  cleared: number[];
  /** 問題ごとに聞いた話 */
  found: Record<number, NodeId[]>;
  /** 確認テストの最高点 */
  best: number | null;
  /** 確認テストに合格した回数 */
  passes: number;
  /** 使い方ガイドを最後まで見たか */
  seen: boolean;
  /** 一括発注と分離発注の図を見たか */
  learned: boolean;
  /** 演習の「使い方」を見たか */
  howto: boolean;
  /** 「現場で見る」を終えたか */
  site: boolean;
}

export function parseProgress(json: string | null): Progress {
  const p: Progress = { cleared: [], found: {}, best: null, passes: 0, seen: false, learned: false, howto: false, site: false };
  try {
    const raw = JSON.parse(json ?? 'null');
    if (!raw || typeof raw !== 'object') return p;
    if (Array.isArray(raw.cleared)) p.cleared = raw.cleared.filter((n: unknown) => typeof n === 'number');
    for (const [no, ids] of Object.entries(raw.found ?? {}))
      if (Array.isArray(ids)) p.found[Number(no)] = ids.filter((id) => typeof id === 'string' && id in NODES);
    if (typeof raw.best === 'number') p.best = raw.best;
    // 前の版は1回の合格で終わりだったので、合格していれば1回と数える
    p.passes = typeof raw.passes === 'number' ? raw.passes : p.best !== null && p.best >= 80 ? 1 : 0;
    p.seen = raw.seen === true;
    p.learned = raw.learned === true;
    p.howto = raw.howto === true;
    p.site = raw.site === true;
  } catch {
    /* 壊れていたら最初から */
  }
  return p;
}

export function loadProgress(key: string): Progress {
  try {
    return parseProgress(localStorage.getItem(key));
  } catch {
    return parseProgress(null);
  }
}

export function saveProgress(key: string, p: Progress) {
  try {
    localStorage.setItem(key, JSON.stringify(p));
  } catch {
    /* 保存できなくても動作は続ける */
  }
}
