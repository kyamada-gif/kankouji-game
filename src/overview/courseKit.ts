import type { Course } from './content';
import { MAP_H } from './map';

/** 3章からのマップづくりの道具。段（横の帯）を同じ高さで並べ、箱の位置を段と横の位置で決める */

/** 段の名前から、同じ高さの段をつくる */
export function bandsOf(labels: string[]): Course['bands'] {
  const h = MAP_H / labels.length;
  return labels.map((label, i) => [label, Math.round(i * h), Math.round(h)]);
}

/** 段 row（0から）の中ほどの y。段の名前の下に箱が来るよう、少し下げる */
export function rowY(rows: number, row: number) {
  const h = MAP_H / rows;
  return Math.round(row * h + h / 2 + 8);
}

/**
 * 確認テストの輪の並び。マップの順のまま輪にすると、順番の答えが見えてしまうので、決まった飛ばし方でまぜる
 * （毎回同じ並びになる。step は箱の数と公約数をもたない数にする）
 */
export function scramble<T>(ids: T[], step = 5): T[] {
  const n = ids.length;
  const s = [5, 7, 3, 11, 13].find((k) => gcd(k, n) === 1 && k % n !== 1) ?? step;
  return ids.map((_, i) => ids[(i * s) % n]);
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}
