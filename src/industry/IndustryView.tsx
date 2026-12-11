import type { DispatchTo, FlowType, LayerId, Method } from './graph';
import { FLOWS, METHODS } from './graph';
import { RULES } from './rules';
import { Diagram } from './Diagram';
import { BuildingTree } from './BuildingTree';
import { IndustryPanel } from './IndustryPanel';
import { RuleMenu } from './RuleMenu';
import type { PanelState } from './IndustryPanel';
import type { IndState } from './indState';
import type { ReactNode } from 'react';
import type { Access, Feature, Vis } from '../learn/unlock';

export function IndustryView({
  state,
  onChange,
  onUsage,
  access = null,
  guide = null,
}: {
  /** 右の列の一番上に置くガイドのカード */
  guide?: ReactNode;
  state: IndState;
  /** 章のガイド中は、そこまでに習った操作だけを出す。null なら全部 */
  access?: Access | null;
  onChange: (patch: Partial<IndState>) => void;
  /** 使い方ガイドを始める */
  onUsage: () => void;
}) {
  const { method, flow, dispatchTo, building, panel } = state;
  const setMethod = (method: Method) => onChange({ method });
  const setFlow = (flow: FlowType) => onChange({ flow });
  const setDispatchTo = (dispatchTo: DispatchTo) => onChange({ dispatchTo });
  const setBuilding = (building: boolean) => onChange({ building });
  const setPanel = (panel: PanelState) => onChange({ panel });

  const rule = panel.type === 'rule' ? RULES.find((r) => r.id === panel.id)! : null;
  const highlight = rule ? rule.highlight(method, dispatchTo) : null;
  const selectedLayer = panel.type === 'layer' ? panel.id : panel.type === 'company' ? panel.from : null;
  const pickLayer = (id: LayerId) => setPanel({ type: 'layer', id });

  const vis = (f: Feature): Vis => (access ? access.vis(f) : 'on');
  const best = (fs: Feature[]): Vis => (fs.some((f) => vis(f) === 'on') ? 'on' : fs.some((f) => vis(f) === 'soon') ? 'soon' : 'off');
  const cls = (f: Feature) => (access?.fresh(f) ? 'is-new' : undefined);
  const flowVis = (id: FlowType): Vis => (id === 'none' ? best(FLOWS.filter((x) => x.id !== 'none').map((x) => `flow:${x.id}` as const)) : vis(`flow:${id}`));
  const methodVis = (id: Method): Vis => vis(`method:${id}`);
  const flowsShown = FLOWS.filter((f) => flowVis(f.id) !== 'off');
  const methodsShown = METHODS.filter((m) => methodVis(m.id) !== 'off');
  const soon = <small className="soon">未解放</small>;

  return (
    <div className="industry">
      <div className="ind-toolbar">
        {!access && (
          <button type="button" className="usage-btn" onClick={onUsage}>
            ？ 使い方ガイド
          </button>
        )}
        <p className="ind-step-hint">
          <Num n={1} />
          図の層や会社を押す
        </p>
        {vis('dispatch') !== 'off' && (
          <div className={['seg', cls('dispatch')].join(' ')} role="group" aria-label="あなたの派遣先">
            <span className="seg-label">
              <Num n={2} />
              あなたの派遣先
            </span>
            {(
              [
                ['gc', 'ゼネコン'],
                ['mech', 'サブコン'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={dispatchTo === id}
                disabled={vis('dispatch') !== 'on'}
                onClick={() => setDispatchTo(id)}
              >
                {label}
                {vis('dispatch') === 'soon' && dispatchTo !== id && soon}
              </button>
            ))}
          </div>
        )}
        {flowsShown.length > 0 && (
          <div className="seg" role="group" aria-label="流れ">
            <span className="seg-label">
              <Num n={3} />
              流れ
            </span>
            {flowsShown.map((f) => (
              <button
                key={f.id}
                type="button"
                className={f.id === 'none' ? undefined : cls(`flow:${f.id}`)}
                aria-pressed={flow === f.id}
                onClick={() => setFlow(f.id)}
                disabled={building || flowVis(f.id) !== 'on'}
              >
                {f.id !== 'none' && <i style={{ background: f.color }} />}
                {f.label}
                {flowVis(f.id) === 'soon' && flow !== f.id && soon}
              </button>
            ))}
          </div>
        )}
        {methodsShown.length > 0 && (
          <div className="seg" role="group" aria-label="発注方式">
            <span className="seg-label">
              <Num n={4} />
              発注方式
            </span>
            {methodsShown.map((m) => (
              <button
                key={m.id}
                type="button"
                className={cls(`method:${m.id}`)}
                aria-pressed={method === m.id}
                onClick={() => setMethod(m.id)}
                disabled={building || methodVis(m.id) !== 'on'}
              >
                {m.label}
                {methodVis(m.id) === 'soon' && method !== m.id && soon}
              </button>
            ))}
          </div>
        )}
        {vis('rules') !== 'off' && (
          <RuleMenu
            selected={rule?.id ?? null}
            disabled={vis('rules') !== 'on'}
            className={cls('rules')}
            onPick={(id) => onChange({ building: false, panel: id ? { type: 'rule', id } : { type: 'intro' } })}
          />
        )}
        {vis('building') !== 'off' && (
          <button
            type="button"
            className={['building-btn', cls('building')].join(' ')}
            aria-pressed={building}
            disabled={vis('building') !== 'on'}
            onClick={() => setBuilding(!building)}
          >
            {building ? (
              '← 構造図に戻る'
            ) : (
              <>
                <Num n={6} />
                このビルの施工体系図
                {vis('building') === 'soon' && soon}
              </>
            )}
          </button>
        )}
      </div>

      <div className="ind-canvas">
        {building ? (
          <BuildingTree dispatchTo={dispatchTo} onPickLayer={pickLayer} />
        ) : (
          <Diagram
            method={method}
            flow={flow}
            dispatchTo={dispatchTo}
            highlight={highlight}
            selectedLayer={selectedLayer}
            onPickLayer={pickLayer}
          />
        )}
      </div>

      <div className="side">
        {guide}
        <IndustryPanel state={panel} method={method} onChange={setPanel} onUsage={onUsage} simple={!!access} />
      </div>
    </div>
  );
}

function Num({ n }: { n: number }) {
  return <span className="num-badge">{n}</span>;
}
