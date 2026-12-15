import type { StageId } from '../types';

/** 現場の絵で学ぶ章：ガイドの1ステップ */
export interface SceneGuideStep {
  title: string;
  say: string;
  /** このステップで見せる時期 */
  stage: StageId;
  /** 拡大する場所（シーン座標の中心と幅）。なければ全体 */
  focus?: { cx: number; cy: number; w: number };
  /** 名前つきの丸で見せる物 */
  show?: string[];
  /** 自分でやること：物を押す、または時期を選ぶ */
  need?: { spot: string } | { stage: StageId };
  /** できたときの一言 */
  done?: string;
  last?: boolean;
}

interface QBase {
  no: number;
  theme: string;
  title: string;
  q: string;
  /** 問題を開いたときの時期 */
  stage: StageId;
  /**
   * 演習の手がかり。答えにつながる物や人を押すと出る、この問題だけの気づき。
   * キーは物の id か人の id。時期ごとに変えるときは「id@時期」
   */
  clues?: Record<string, string>;
  /** 演習のヒント。間違えたあとにだけ出す（確認テストでは出さない） */
  hints: string[];
  /** 正解の解説 */
  ok: string;
  reasonQ?: string;
  reasons?: string[];
  reasonAns?: number;
  /** 間違えたときの問いかけ（物の id、または時期の番号ごと） */
  ng?: Record<string, string>;
}

/**
 * which：絵を見て時期を答える（下の時期の列は隠す）
 * find：絵の中の物を押して答える（時期は固定）
 * when：時期の列を動かして、その時期で決める
 */
export type SceneQ = QBase & ({ kind: 'which'; ans: StageId } | { kind: 'find'; ans: string } | { kind: 'when'; ans: StageId });
