/** マップの箱と線。1・2章は会社のマップ、3章からは章ごとの箱を addNodes で足す */

export interface NodeInfo {
  x: number;
  y: number;
  w?: number;
  /** 名前 */
  t: string;
  /** 補足 */
  s: string;
  /** 説明 */
  i: string;
}

const RAW = {
  owner: { x: 500, y: 55, t: '発注者', s: 'デベロッパー・国など', i: '建物を建てたい人・会社。工事のお金を出す。' },
  designer: { x: 760, y: 165, t: '設計事務所', s: '設計・監理', i: '設計図をつくり、図面どおりに工事が進んでいるかを確認する。' },
  gc: { x: 360, y: 278, t: 'ゼネコン', s: '総合建設会社', i: '建物全体の工事をまとめる会社。' },
  arch: { x: 200, y: 390, t: '建築の専門工事会社', s: '鳶・鉄筋・内装など', i: '足場、鉄筋、内装などの建築工事をする会社。' },
  mech: { x: 440, y: 390, t: '空調衛生サブコン', s: '管工事', i: '空調、給排水などの管工事をまとめる会社。' },
  you: { x: 585, y: 390, w: 140, t: '施工管理（あなた）', s: '派遣・管工事', i: '空調衛生サブコンに派遣され、管工事の施工管理をしている。' },
  elec: { x: 830, y: 390, t: '電気サブコン', s: '電気工事', i: '受変電、照明、コンセントなどの電気工事をまとめる会社。' },
  piping: { x: 300, y: 502, t: '配管工事会社', s: '専門工事会社', i: '配管をつなぐ工事を専門にする会社。' },
  ductco: { x: 690, y: 502, t: 'ダクト工事会社', s: '専門工事会社', i: 'ダクトの取付けや保温を専門にする会社。' },
  elecSub: { x: 830, y: 502, t: '電気工事会社', s: '専門工事会社', i: '配線や器具の取付けを専門にする会社。' },
  foreman: { x: 280, y: 620, t: '配管の職長', s: '配管工事会社の社員', i: '配管工たちと一緒に現場に入っている。' },
  crPipe: { x: 440, y: 620, t: '配管工', s: '職人', i: '実際に配管をつなぐ職人。' },
  crDuct: { x: 610, y: 620, t: 'ダクト工', s: '職人', i: 'ダクトを取り付ける職人。' },
  crElec: { x: 830, y: 620, t: '電工', s: '職人', i: '配線や照明を取り付ける職人。' },
  dispatch: { x: 1000, y: 210, t: '人材派遣会社', s: '技術者の派遣', i: '施工管理などの技術者を派遣する会社。' },
  maker: { x: 1000, y: 470, t: 'メーカー', s: '機器・資材', i: '空調機、ポンプ、配管材などをつくる会社。' },
  trader: { x: 1000, y: 600, t: '商社', s: '資材を届ける', i: '配管材やダクト材を仕入れて届ける会社。' }
} satisfies Record<string, NodeInfo>;

/** 箱の id。章をまたいで重ならないようにする（3章からは章ごとの接頭辞をつける） */
export type NodeId = string;
export const NODES: Record<NodeId, NodeInfo> = { ...RAW };
/** 1・2章の会社のマップに出す箱 */
export const NODE_IDS: NodeId[] = Object.keys(RAW);

/** 章の箱を登録する。返り値はその章の箱の id（並び順どおり） */
export function addNodes(nodes: Record<NodeId, NodeInfo>): NodeId[] {
  Object.assign(NODES, nodes);
  return Object.keys(nodes);
}

/** マップの座標の大きさ */
export const MAP_W = 1080;
export const MAP_H = 690;
export const BOX_W = 134;

export type Flow = 'none' | 'goods' | 'money' | 'talk' | 'order';
export type Method = 'lump' | 'separate';
/** [から, へ, ラベル, 太さ, 種類] */
export type Edge = [NodeId, NodeId, string, number, 'ng'?];

export const key = (a: NodeId, b: NodeId) => `${a}-${b}`;
export const ends = (k: string) => k.split('-') as [NodeId, NodeId];
export const name = (id: NodeId) => NODES[id].t;
export const pairText = (k: string) => ends(k).map(name).join(' → ');

export const BANDS: [label: string, y: number, h: number][] = [
  ['発注者', 0, 110],
  ['設計者・監理者', 110, 112],
  ['ゼネコン', 222, 112],
  ['サブコンなど', 334, 112],
  ['専門工事会社', 446, 114],
  ['職人', 560, 130],
];

/** お金の線。数字は、発注者の支払いを100としたときの目安 */
export function moneyEdges(method: Method, withDispatch: boolean): Edge[] {
  const lump = method === 'lump';
  const top: Edge[] = lump
    ? [['owner', 'gc', '100', 9], ['gc', 'mech', '85', 7], ['gc', 'elec', '', 3]]
    : [['owner', 'gc', '建築工事', 5], ['owner', 'mech', '直接契約', 7], ['owner', 'elec', '直接契約', 5]];
  const rest: Edge[] = [
    ['gc', 'arch', '', 3],
    ['owner', 'designer', '設計・監理料', 3],
    ['mech', 'piping', lump ? '70' : '', 5],
    ['piping', 'crPipe', lump ? '55（賃金）' : '', 4],
    ['piping', 'foreman', '', 2],
    ['mech', 'ductco', '', 3],
    ['ductco', 'crDuct', '', 2],
    ['elec', 'elecSub', '', 3],
    ['elecSub', 'crElec', '', 2],
  ];
  const dispatch: Edge[] = withDispatch ? [['mech', 'dispatch', '派遣料', 3], ['dispatch', 'you', '給料', 3]] : [];
  return [...top, ...rest, ...dispatch];
}

export const ORDER: Edge[] = [
  ['mech', 'you', '仕事の指示', 3],
  ['you', 'foreman', '伝える', 3],
  ['foreman', 'crPipe', '職長から指示', 3],
  ['you', 'crPipe', '直接の割り振りはNG', 2, 'ng'],
  ['you', 'crDuct', '危険なときはOK', 3],
  ['gc', 'mech', '', 2],
  ['gc', 'arch', '', 2],
  ['gc', 'elec', '', 2],
  ['mech', 'piping', '', 2],
  ['mech', 'ductco', '', 2],
  ['elec', 'elecSub', '', 2],
];

export const GOODS: Edge[] = [
  ['maker', 'trader', '機器・資材', 4],
  ['trader', 'piping', '配管材', 4],
  ['trader', 'ductco', 'ダクト材', 3],
];

/** 問題2：一括発注の図（数字なし） */
export const SCENE_REWIRE: Edge[] = moneyEdges('lump', false).map(([a, b]) => [a, b, '', 3]);

/** 問題8：ある1日の指示 */
export const SCENE_DAY: Edge[] = [
  ['mech', 'you', '今日の仕事を頼む', 3],
  ['you', 'foreman', 'やり直しを伝える', 3],
  ['foreman', 'crPipe', '手順を決める', 3],
  ['you', 'crPipe', '作業を割り振る', 3],
  ['you', 'crDuct', '作業を止める', 3],
];

/** テストの箱は、上下関係が分からないように輪に並べる */
export const RING: NodeId[] = ['owner', 'you', 'arch', 'piping', 'designer', 'elec', 'gc', 'crPipe', 'trader', 'mech', 'foreman', 'crDuct', 'dispatch', 'ductco', 'maker'];

export type Positions = Partial<Record<NodeId, { x: number; y: number }>>;
/** 会社を輪に並べた位置（確認テスト用） */
export function ringPos(ids: NodeId[]): Positions {
  return Object.fromEntries(
    ids.map((id, i) => {
      const a = ((i + 5.5) / ids.length) * Math.PI * 2;
      return [id, { x: 540 + 452 * Math.cos(a), y: 345 + 295 * Math.sin(a) }];
    }),
  );
}
