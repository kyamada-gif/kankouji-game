import { Diagram } from '../industry/Diagram';
import type { DispatchTo, FlowType, Method, NodeId } from '../industry/graph';
import { FLOWS, METHODS, nodeLabel } from '../industry/graph';
import type { Board, BoardViewProps } from './types';

/**
 * 業界の図（多重下請けの構造図）の舞台。
 * 軸は「発注方式.流れ.派遣先」（例 'lump.money.mech'）。問題やガイドでは '*' で「何でもよい」
 * 押せる物は図の箱（NodeId）
 */
export type IndControl = 'flow' | 'method' | 'dispatch';

const NODE_TEXT: Record<NodeId, string> = {
  owner: '建物を建てたい人・会社。お金を出し、どんな建物にするかを決める。現場の職人に直接は指示しない。',
  designer: '設計図をつくり、工事が始まると「監理者」として、図面どおりかを発注者の側で確かめる。施工の会社とは契約しない。',
  gc: '発注者から工事をまとめて請け負う元請。工程・品質・安全・予算の全体に責任を持ち、各社に仕事を出して管理する。',
  gc2: 'JVで、代表のゼネコンと組んで一緒に請け負うゼネコン。取りまとめは代表者がする。',
  arch: '元請から、建物の躯体や内装を請け負う一次下請。鳶・鉄筋・型枠・内装などの会社。',
  mech: '空調・給排水の工事を請け負う一次下請。施工管理の社員が多く、配管やダクトの会社に仕事を出す。管工事の中心。',
  elec: '電気の工事を請け負う一次下請。照明・コンセント・幹線などを受け持つ。',
  archSub: '建築の一次下請から、さらに内装などを請け負う会社。',
  piping: '空調衛生サブコンから、配管を請け負う専門工事会社。配管工を雇っている。',
  ductco: '空調衛生サブコンから、ダクトや保温を請け負う専門工事会社。',
  elecSub: '電気サブコンから、電気の配線などを請け負う専門工事会社。電工を雇っている。',
  crArch: '内装などを実際につくる職人。まとめ役は職長。',
  crPipe: '配管を実際に組む職人（配管工）。作業の指示は、職長を通して届く。',
  crDuct: 'ダクトや保温を実際につくる職人（ダクト工・保温工）。',
  crElec: '電気の配線をする職人（電工）。',
  maker: '空調機やポンプ、配管材などの機器・資材をつくる会社。工事の段には入らない。',
  trader: '資材を仕入れて現場に届ける会社（問屋）。工事の段には入らない。',
  dispatch: '施工管理者を雇い、ゼネコンやサブコンに派遣する会社。あなたの雇い主はここで、仕事の指示は派遣先から受ける。',
};

const FLOW_WORD: Record<FlowType, string> = {
  none: '流れなし',
  money: 'お金の流れ',
  contract: '契約の流れ',
  order: '指示の流れ',
  goods: '物の流れ',
  people: '人の流れ',
};
const DISPATCH_WORD: Record<DispatchTo, string> = { gc: '派遣先：ゼネコン', mech: '派遣先：サブコン' };

const parse = (a: string) => {
  const [method = 'lump', flow = 'none', dispatchTo = 'mech'] = a.split('.');
  return { method: method as Method, flow: flow as FlowType, dispatchTo: dispatchTo as DispatchTo };
};
/** 軸の文字列をつくる（問題やガイドで使う。省いた所は '*'） */
export const ind = (p: { method?: Method; flow?: FlowType; dispatchTo?: DispatchTo }, fill = '*') =>
  `${p.method ?? fill}.${p.flow ?? fill}.${p.dispatchTo ?? fill}`;

const nameOf = (id: string, a: string) => {
  const m = parse(a).method;
  const known = (id in NODE_TEXT ? id : 'gc') as NodeId;
  const { title, sub } = nodeLabel(known, m === ('*' as Method) ? 'lump' : m);
  return title === '職長・職人' && sub ? `職長・職人（${sub}）` : title;
};

export function industryBoard(controls: IndControl[], flows: FlowType[] = ['none', 'money', 'contract', 'order', 'goods', 'people']): Board {
  function View({ axis, setAxis, axisOpen, marks, onPick, side }: BoardViewProps) {
    const { method, flow, dispatchTo } = parse(axis);
    const set = (p: Partial<ReturnType<typeof parse>>) => setAxis(ind({ method, flow, dispatchTo, ...p }));
    return (
      <div className="industry scene-lesson">
        <div className="ind-toolbar">
          {axisOpen ? (
            <>
              {controls.includes('dispatch') && (
                <div className="seg" role="group" aria-label="あなたの派遣先">
                  <span className="seg-label">あなたの派遣先</span>
                  {(['gc', 'mech'] as const).map((id) => (
                    <button key={id} type="button" aria-pressed={dispatchTo === id} onClick={() => set({ dispatchTo: id })}>
                      {id === 'gc' ? 'ゼネコン' : 'サブコン'}
                    </button>
                  ))}
                </div>
              )}
              {controls.includes('flow') && (
                <div className="seg" role="group" aria-label="流れ">
                  <span className="seg-label">流れ</span>
                  {FLOWS.filter((f) => flows.includes(f.id)).map((f) => (
                    <button key={f.id} type="button" aria-pressed={flow === f.id} onClick={() => set({ flow: f.id })}>
                      {f.id !== 'none' && <i style={{ background: f.color }} />}
                      {f.label}
                    </button>
                  ))}
                </div>
              )}
              {controls.includes('method') && (
                <div className="seg" role="group" aria-label="発注方式">
                  <span className="seg-label">発注方式</span>
                  {METHODS.map((mm) => (
                    <button key={mm.id} type="button" aria-pressed={method === mm.id} onClick={() => set({ method: mm.id })}>
                      {mm.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="ind-step-hint">図の箱を押すと、説明や手がかりが出ます。</p>
          )}
        </div>
        <div className="ind-canvas">
          <Diagram
            method={method}
            flow={flow}
            dispatchTo={dispatchTo}
            highlight={null}
            selectedLayer={null}
            onPickLayer={() => {}}
            onPickNode={onPick}
            marks={marks}
          />
        </div>
        <div className="side">{side}</div>
      </div>
    );
  }

  const label = (a: string) => {
    const [mt, fl, dp] = a.split('.');
    const parts: string[] = [];
    if (controls.includes('method') && mt && mt !== '*') parts.push(METHODS.find((x) => x.id === mt)?.label ?? mt);
    if (controls.includes('flow') && fl && fl !== '*') parts.push(FLOW_WORD[fl as FlowType] ?? fl);
    if (controls.includes('dispatch') && dp && dp !== '*') parts.push(DISPATCH_WORD[dp as DispatchTo] ?? dp);
    return parts.join('・') || '構造図';
  };

  return {
    axisWord: '表示',
    place: '図',
    thingWord: '箱',
    axes: flows.filter((f) => f !== 'none').map((f) => ({ key: ind({ flow: f }), label: FLOW_WORD[f] })),
    axisLabel: label,
    match: (a, p) => {
      const as = a.split('.');
      return p.split('.').every((x, i) => x === '*' || as[i] === '*' || x === as[i]);
    },
    name: nameOf,
    text: (id) => NODE_TEXT[id as NodeId] ?? '',
    View,
  };
}
