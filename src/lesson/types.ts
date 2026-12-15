import type { ComponentType, ReactNode } from 'react';

/**
 * 答えの「軸」。現場の絵なら時期（'1'〜'7'）、業界の図なら表示の切り替え（'lump.money.mech' など）。
 * 問題やガイドでは、ボードの match で「この軸に合うか」を見る（業界の図では '*' で何でもよい）
 */
export type Axis = string;

/** ガイドの1ステップ */
export interface GuideStep {
  title: string;
  say: string;
  /** このステップで見せる軸（時期・表示） */
  axis: Axis;
  /** 拡大する場所（現場の絵だけ。シーン座標の中心と幅） */
  focus?: { cx: number; cy: number; w: number };
  /** 名前つきの丸で見せる物 */
  show?: string[];
  /** 自分でやること：物を押す、または軸を合わせる */
  need?: { thing: string } | { axis: Axis };
  /** できたときの一言 */
  done?: string;
  last?: boolean;
}

interface QBase {
  no: number;
  theme: string;
  title: string;
  q: string;
  /** 問題を開いたときの軸 */
  axis: Axis;
  /** 「どこ？」の問題でも、軸（時期の列・切り替え）を動かしてよい */
  open?: boolean;
  /** 「ガイドで確かめる」で開くステップ（0から）。なければ、同じ軸のステップ */
  guide?: number;
  /**
   * 演習の手がかり。答えにつながる物を押すと出る、この問題だけの気づき。
   * キーは物の id。軸ごとに変えるときは「id@軸」（軸はボードの match で比べる）
   */
  clues?: Record<string, string>;
  /** 演習のヒント。間違えたあとにだけ出す（確認テストでは出さない） */
  hints: string[];
  /** 正解の解説 */
  ok: string;
  reasonQ?: string;
  reasons?: string[];
  reasonAns?: number;
  /** 間違えたときの問いかけ（物の id、または選んだ答えのキーごと） */
  ng?: Record<string, string>;
}

/**
 * which：選択肢から選ぶ（options がなければ、ボードの軸の一覧）。軸は隠す
 * find：絵や図の中の物を押して答える（alt も正解）
 * when：軸を動かして、「この〜で決める」を押す
 */
export type LessonQ = QBase &
  ({ kind: 'which'; ans: string; options?: { key: string; label: string }[] } | { kind: 'find'; ans: string; alt?: string[] } | { kind: 'when'; ans: Axis });

export interface LessonContent {
  GUIDE: GuideStep[];
  MISSIONS: LessonQ[];
  /** no は「見直す」演習の番号（0から） */
  TEST: LessonQ[];
}

export type MarkLook = 'need' | 'sel' | 'show';
export interface Mark {
  id: string;
  look: MarkLook;
  /** 名前を出すか */
  label: boolean;
}

export interface BoardViewProps {
  axis: Axis;
  setAxis: (a: Axis) => void;
  /** 軸（時期の列・切り替え）を出すか */
  axisOpen: boolean;
  marks: Mark[];
  onPick: (id: string) => void;
  focus: { cx: number; cy: number; w: number } | null;
  focusKey: string;
  hint: string;
  /** 右の列（カードと手がかり） */
  side: ReactNode;
}

/** 章の舞台（現場の絵・業界の図）。ガイド・演習・確認テストの仕組みは共通で、ここだけを替える */
export interface Board {
  /** 「時期」「表示」など、軸の呼び名 */
  axisWord: string;
  /** 「絵」「図」 */
  place: string;
  /** 押せる物の呼び名（「物や人」「箱」） */
  thingWord: string;
  /** which の問題の、ふだんの選択肢 */
  axes: { key: string; label: string }[];
  axisLabel: (a: Axis) => string;
  match: (a: Axis, pattern: Axis) => boolean;
  name: (id: string, a: Axis) => string;
  text: (id: string, a: Axis) => string;
  View: ComponentType<BoardViewProps>;
}
