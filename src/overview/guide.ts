import type { Flow, NodeId } from './map';
import { NODES } from './map';

/**
 * 使い方ガイド。知ることは動きで見せ（walk / move）、操作は自分でやる（need）。
 * 時間では進まず、自分で操作するか「次へ」を押すと進む。例は演習に出ない「物の流れ」。
 */

interface GuideMap {
  flow?: Flow;
  info?: NodeId | null;
  picks?: NodeId[];
  start?: NodeId | null;
  del?: string | null;
}

export interface GuideStep {
  title: string;
  say: string;
  /** 吹き出しが箱から箱へ移る */
  walk?: [NodeId, string][];
  /** 吹き出しの間に線を引かない（つながりではなく、並べて見せるとき） */
  noTrail?: boolean;
  /** 「あなた」が派遣先へ移る */
  move?: boolean;
  /** 押すもの（箱、`flow:` ボタン、`line:` 線）。配列は順に押す */
  need?: string | NodeId[];
  focus?: NodeId[];
  base?: GuideMap;
  after?: GuideMap;
  /** 押した後の説明 */
  done?: string;
  /** 違う所を押したときの案内 */
  miss?: string;
  /** 続きの操作なので、押したらそのまま次へ */
  chain?: boolean;
  /** 見本なしで自分で考える */
  quiet?: boolean;
  last?: boolean;
}

/** ガイドの中で聞ける話 */
export type GuideTalk = Partial<Record<NodeId, string>>;
export const GUIDE_TALK: GuideTalk = { maker: '「ポンプも配管材も、注文を受けてから工場でつくる物があります」' };

export const GUIDE: GuideStep[] = [
  { title: '「建てたい」が、上から下へ渡っていく', say: 'このマップには、1つの建物に関わる会社と人が並んでいます。発注者の「建てたい」は、仕事の形を変えながら下へ渡ります。上は頼む側、下は手を動かす側です。',
    walk: [['owner', 'この建物を建てたい'], ['gc', '工事全体をまとめよう'], ['mech', '空調と水まわりを受け持とう'], ['piping', '配管工事を受け持とう'], ['crPipe', '配管をつなごう']] },
  { title: 'あなたは、派遣されてここにいる', say: '青い枠があなたです。人材派遣会社に雇われ、空調衛生サブコンに派遣されて、管工事の施工管理をします。', move: true },
  { title: '物は、横から入ってくる', say: '右の列は、人や物を送り出す会社です。例えば配管材は、メーカーがつくり、商社がまとめて、使う会社に届けます。',
    walk: [['maker', '配管材をつくる'], ['trader', 'まとめて届ける'], ['piping', '現場で使う']] },
  { title: '会社や人を押すと、話が聞ける', say: '「メーカー」を押して、話を聞いてみましょう。', need: 'maker', focus: ['maker'], after: { info: 'maker' }, done: 'この下に、メーカーの話が出ました。演習では、こうした話が答えの手がかりになります。' },
  { title: '線で、つながりを見る', say: 'マップの左上にある「物」を押してみましょう。', need: 'flow:goods', after: { flow: 'goods' }, done: '物が届く流れが、線で出ました。' },
  { title: '順にたどって答える', say: 'ここで1問です。配管材がつくられてから、使う会社に届くまでを、会社を順番に押して答えてください。', need: ['maker', 'trader', 'piping'], quiet: true, base: { flow: 'goods' }, after: { picks: ['maker', 'trader', 'piping'] }, done: '正解です。演習でも、このように会社を順番に押して答えます。', miss: '線の矢印を見てみましょう。配管材をつくるのは？ その次に渡す相手は？' },
  { title: '線を消す', say: '線を引き直す問題もあります。「配管材」の線を押してみましょう。', need: 'line:trader-piping', base: { flow: 'goods' }, after: { del: 'trader-piping' }, done: '赤い点線になりました。これが「この線を消す」という印です。' },
  { title: '線を引く（1 / 2）', say: '今度は、消した線を引き直します。まず、線の出発点になる「商社」を押します。', need: 'trader', base: { flow: 'goods', del: 'trader-piping' }, after: { start: 'trader' }, chain: true },
  { title: '線を引く（2 / 2）', say: '商社が青くなり、出発点が決まりました。次に、線の行き先の「配管工事会社」を押します。', need: 'piping', base: { flow: 'goods', del: 'trader-piping', start: 'trader' }, after: { del: null, start: null }, done: '線が引けました。「出発点 → 行き先」の順に会社を2つ押す、と覚えてください。' },
  { title: '準備ができました', say: '演習では、手がかりを集めて考えます。困ったらヒントも使えます。確認テストでは、線も手がかりもヒントも出ません。', last: true }
];

interface Point {
  x: number;
  y: number;
}

export interface GuideView extends Required<GuideMap> {
  /** はっきり見せる箱（null は全部） */
  focus: NodeId[] | null;
  trail: NodeId[];
  bubble: (Point & { text: string; shown: boolean }) | null;
  you: (Point & { shown: boolean }) | null;
  cursor: Point | null;
  press: boolean;
}

const STOP = 2200;
const REST = 1000;

function spot(need: GuideStep['need']): Point | null {
  if (typeof need !== 'string' || need.startsWith('flow:')) return null;
  if (need.startsWith('line:')) return { x: 650, y: 553 };
  const n = NODES[need as NodeId];
  return { x: n.x + 30, y: n.y + 10 };
}

/** ステップ i を始めてから t ミリ秒後のマップ。動きは繰り返す */
export function guideView(steps: GuideStep[], i: number, t: number, ok: boolean, count: number): GuideView {
  const s = steps[i];
  const v: GuideView = {
    flow: 'none', info: null, picks: [], start: null, del: null,
    focus: null, trail: [], bubble: null, you: null, cursor: null, press: false,
  };
  if (s.walk) {
    const u = t % (REST + STOP * s.walk.length + 2500);
    const k = Math.max(0, Math.min(s.walk.length - 1, Math.floor((u - REST) / STOP)));
    const [id, text] = s.walk[k];
    const walked = u < REST ? [] : s.walk.slice(0, k + 1).map((p) => p[0]);
    v.trail = s.noTrail ? [] : walked;
    v.focus = walked;
    v.bubble = { x: NODES[id].x, y: NODES[id].y - 41, text, shown: u >= REST };
    return v;
  }
  if (s.move) {
    const u = t % 10500;
    const there = u >= 4000;
    v.focus = ['dispatch', 'mech', 'you'];
    v.you = there ? { x: NODES.you.x, y: NODES.you.y, shown: true } : { x: 1000, y: 275, shown: u >= 1600 };
    if (there && u >= 5600) v.bubble = { x: 585, y: 349, text: 'ここで施工管理をする', shown: true };
    else if (!there && u >= 1600) v.bubble = { x: 1000, y: 169, text: 'ここに雇われている', shown: true };
    return v;
  }
  Object.assign(v, s.base, Array.isArray(s.need) && count ? { picks: s.need.slice(0, count) } : null, ok ? s.after : null);
  if (ok) return v;
  v.focus = s.focus ?? null;
  const to = s.quiet ? null : spot(s.need);
  if (to) {
    const from = (i > 0 && spot(steps[i - 1].need)) || { x: 540, y: 330 };
    v.cursor = t < 450 ? from : to;
    v.press = t >= 1500 && (t - 1500) % 2400 < 450;
  }
  return v;
}
