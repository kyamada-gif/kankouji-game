import type { StageId } from '../types';
import { B1_FLOOR, EXC_BOTTOM, GROUND, PIT_BOTTOM, ceilingY, floorY, plenumTop } from '../scene/geometry';

/** 現場の絵の中で押せる物。時期ごとに、出ている場所が変わる。※文言は専門家の確認前の仮の内容 */
export interface SpotDef {
  id: string;
  name: string;
  /** 押したときの説明（時期ごとに変えるときは時期の番号で） */
  text: string | Partial<Record<StageId, string>>;
  /** 時期ごとの場所 [x, y, 半径] */
  at: Partial<Record<StageId, [number, number, number]>>;
}

const all = <T>(v: T, stages: StageId[] = [1, 2, 3, 4, 5, 6, 7]) => Object.fromEntries(stages.map((s) => [s, v])) as Partial<Record<StageId, T>>;
const plenumY = (n: number) => (plenumTop(n) + ceilingY(n)) / 2;

export const SPOTS: SpotDef[] = [
  { id: 'gate', name: 'ゲート', text: '工事の車と人が出入りする口。着工のときにつくり、出入りはすべてここを通ります。', at: all([292, GROUND - 50, 50]) },
  {
    id: 'fence',
    name: '仮囲い',
    text: { 1: '現場の周りを囲う塀。着工のときに、まず立てます。', 7: '引渡しの前に、仮囲いを外して片付けます。左側はもう外れています。' },
    at: all([1405, GROUND - 40, 28]),
  },
  {
    id: 'office',
    name: '現場事務所',
    text: { 1: '元請と各社の担当が集まる仮設の事務所。打合せも図面の確認もここでします。', 7: '工事が終わるので、現場事務所を解体しています。' },
    at: all([1844, GROUND - 90, 80]),
  },
  { id: 'survey', name: '測量', text: '建物を建てる位置と高さの基準を、地面に出しています。', at: { 1: [1170, GROUND - 22, 26] } },
  { id: 'tempWater', name: '仮設の水道', text: '工事中に使う水道。散水やトイレに使います。管工事の最初の仕事の一つです。', at: { 1: [1619, GROUND - 16, 22] } },
  {
    id: 'excavator',
    name: 'バックホウ',
    text: { 1: '地面をならしています。このあと、地下を掘り始めます。', 2: '地下を掘っています。掘った土（残土）は、ダンプで運び出します。' },
    at: { 1: [850, GROUND - 40, 60], 2: [690, EXC_BOTTOM - 45, 60] },
  },
  {
    id: 'yamadome',
    name: '山留め',
    text: '掘った穴の周りの土が崩れないように押さえる壁。地下を掘る時期に必要です。',
    at: { 2: [480, (GROUND + EXC_BOTTOM) / 2, 30], 3: [480, (GROUND + EXC_BOTTOM) / 2, 30] },
  },
  { id: 'piles', name: '杭', text: '建物の重さを、地面の深い所の固い地盤まで伝える柱。掘った底から打ち込みます。', at: { 2: [820, EXC_BOTTOM + 50, 45] } },
  {
    id: 'mobileCrane',
    name: 'クレーン車',
    text: '鉄骨や資材を吊り上げるクレーン車。タワークレーンが立つ前は、これで吊ります。',
    at: { 2: [1660, GROUND - 50, 60] },
  },
  {
    id: 'towerCrane',
    name: 'タワークレーン',
    text: {
      3: '基礎の時期に立ちました。上の階をつくるための資材を吊り上げます。',
      5: '屋上に置く大きな機器（冷凍機）を吊り上げています。このあと解体されます。',
    },
    at: all<[number, number, number]>([1451, 640, 40], [3, 4, 5]),
  },
  {
    id: 'pit',
    name: 'ピット',
    text: '地下の水槽。雨水や排水をためる所です。埋めて見えなくなる前に、管工事は配管やスリーブを確かめます。',
    at: all<[number, number, number]>([820, (B1_FLOOR + PIT_BOTTOM) / 2, 34], [3, 4, 5, 6, 7]),
  },
  {
    id: 'scaffold',
    name: '外部足場',
    text: { 4: '建物の外側の足場。1フロアずつ打つたびに、一緒に上へ伸びていきます。', 5: '外壁と窓の工事のための足場。外装が終わると外します。' },
    at: { 4: [500, floorY(4), 30], 5: [500, floorY(6), 30] },
  },
  {
    id: 'deck',
    name: 'コンクリートを打つ床',
    text: '今いちばん上の階の床。型枠と鉄筋を組み、コンクリートを打つ前です。打つ前に、管工事はスリーブとインサートの数と位置を確かめます。',
    at: { 4: [960, floorY(7) - 6, 55] },
  },
  {
    id: 'lift',
    name: '工事用エレベーター',
    text: '工事中に、人と資材を上の階へ運ぶ仮設のエレベーター。本設のエレベーターが使えるようになると外します。',
    at: { 5: [425, GROUND - 45, 42] },
  },
  {
    id: 'chiller',
    name: '冷凍機',
    text: {
      5: '空調の冷たい水をつくる大きな機器。タワークレーンで屋上へ吊り上げています。',
      6: '屋上に据え付けた冷凍機。引渡しの前に試運転調整をします。',
      7: '試運転調整で、温度と圧力を測って調整します。',
    },
    at: { 5: [700, 125, 50], 6: [706, floorY(11) - 35, 70], 7: [706, floorY(11) - 35, 70] },
  },
  {
    id: 'plenum',
    name: '天井裏の配管・ダクト',
    text: {
      5: '天井裏に、配管・ダクト・ケーブルを通しています。',
      6: 'まだ天井を張っていない階。天井を張る前に、配管の水圧試験と保温を終わらせておきます。',
    },
    at: { 5: [800, plenumY(3), 26], 6: [800, plenumY(7), 26] },
  },
  {
    id: 'ceiling',
    name: '天井',
    text: { 6: '天井を張り終えた階。張ったあとは、天井裏の配管には手が届きにくくなります。', 7: '天井を張り終えています。' },
    at: { 6: [800, ceilingY(3), 24], 7: [800, ceilingY(3), 24] },
  },
  {
    id: 'elevator',
    name: '本設のエレベーター',
    text: { 6: '建物のエレベーター。取り付けて動くようになると、工事用エレベーターに代わって使います。', 7: '建物のエレベーター。もう動いています。' },
    at: { 6: [1251, floorY(3) - 30, 34], 7: [1251, floorY(1) - 30, 34] },
  },
  { id: 'trees', name: '植栽', text: '外構の木。引渡しの前に、建物の周りを仕上げています。', at: { 7: [410, GROUND - 55, 60] } },
  { id: 'desks', name: '家具', text: '机が運び込まれています。引渡しの直前です。', at: { 7: [800, floorY(5) - 14, 70] } },
];

export const spotById = (id: string) => SPOTS.find((s) => s.id === id)!;

/** その時期に出ている物 */
export function spotsAt(stage: StageId) {
  return SPOTS.flatMap((s) => {
    const p = s.at[stage];
    return p ? [{ id: s.id, x: p[0], y: p[1], r: p[2] }] : [];
  });
}

export function spotText(s: SpotDef, stage: StageId) {
  if (typeof s.text === 'string') return s.text;
  const keys = Object.keys(s.text)
    .map(Number)
    .filter((k) => k <= stage);
  return s.text[(keys.length ? Math.max(...keys) : Math.min(...Object.keys(s.text).map(Number))) as StageId] ?? '';
}
