import { useMemo } from 'react';
import { Scene } from '../components/Scene';
import { Timeline } from '../components/Timeline';
import { ACTORS } from '../data/actors';
import { HAZARDS } from '../data/hazards';
import { ROLES } from '../data/roles';
import { STAGES } from '../data/stages';
import { TRUCKS } from '../data/trucks';
import { actorBox } from '../scene/actorGeom';
import { GROUND } from '../scene/geometry';
import { TRUCK_LEN } from '../scene/truckGeom';
import type { StageId } from '../types';
import { SPOTS, spotsAt, spotText } from './spots';
import type { Board, BoardViewProps } from './types';

/**
 * 現場の絵（断面図）の舞台。軸は時期（'1'〜'7'）。
 * 押せる物：spots.ts の物と、人（A）・トラック（C）・危険（B）のうち、章で使うもの
 */
type SceneMode = 'A' | 'B' | 'C';

const stageOf = (a: string) => Math.min(7, Math.max(1, Number(a) || 1)) as StageId;
export const stageName = (s: StageId) => `${s}. ${STAGES[s - 1].name}`;

function nameOf(id: string, a: string) {
  const spot = SPOTS.find((s) => s.id === id);
  if (spot) return spot.name;
  const actor = ACTORS.find((x) => x.id === id);
  if (actor) return ROLES[actor.role].short;
  const truck = TRUCKS.find((t) => t.id === id);
  if (truck) return truck.vehicle;
  const hz = HAZARDS.find((h) => h.id === id);
  if (hz) return hz.title;
  return `${id}（${a}）`;
}

function textOf(id: string, a: string) {
  const spot = SPOTS.find((s) => s.id === id);
  if (spot) return spotText(spot, stageOf(a));
  const actor = ACTORS.find((x) => x.id === id);
  if (actor) return actor.doing;
  const truck = TRUCKS.find((t) => t.id === id);
  if (truck) return `${truck.dir}：${truck.load}`;
  const hz = HAZARDS.find((h) => h.id === id);
  if (hz) return hz.danger;
  return '';
}

/** 丸印を置く場所（シーン座標の中心と半径） */
export function posOf(id: string, s: StageId): { x: number; y: number; r: number } | null {
  const spot = spotsAt(s).find((x) => x.id === id);
  if (spot) return spot;
  const actor = ACTORS.find((x) => x.id === id && x.stage === s);
  if (actor) {
    const b = actorBox(actor);
    return { x: b.cx, y: b.cy, r: Math.max(26, (b.y1 - b.y0) / 2 + 6) };
  }
  const truck = TRUCKS.find((t) => t.id === id && t.stage === s);
  if (truck) return { x: truck.x + TRUCK_LEN[truck.kind] / 2, y: GROUND - 45, r: TRUCK_LEN[truck.kind] / 2 + 8 };
  const hz = HAZARDS.find((h) => h.id === id && h.stage === s);
  if (hz) return { x: hz.x, y: hz.y, r: hz.r + 6 };
  return null;
}

export function sceneBoard(mode: SceneMode = 'A'): Board {
  function View({ axis, setAxis, axisOpen, marks, onPick, focus, focusKey, hint, side }: BoardViewProps) {
    const s = stageOf(axis);
    const stage = STAGES[s - 1];
    const actors = useMemo(() => ACTORS.filter((a) => a.stage === s), [s]);
    const trucks = useMemo(() => (mode === 'C' ? TRUCKS.filter((t) => t.stage === s) : []), [s]);
    const hazards = useMemo(() => (mode === 'B' ? HAZARDS.filter((h) => h.stage === s) : []), [s]);
    const here = useMemo(() => spotsAt(s), [s]);
    const spotMarks = marks.flatMap((mk) => {
      const p = posOf(mk.id, s);
      return p ? [{ id: mk.id, ...p, look: mk.look, label: mk.label ? nameOf(mk.id, axis) : undefined }] : [];
    });
    // 危険は、押した物だけ見つけた印を出す
    const found = useMemo(() => new Set(marks.filter((mk) => mk.look === 'sel' && hazards.some((h) => h.id === mk.id)).map((mk) => mk.id)), [marks, hazards]);
    const selected = marks.find((mk) => mk.look === 'sel' && (actors.some((a) => a.id === mk.id) || trucks.some((t) => t.id === mk.id)))?.id ?? null;
    return (
      <>
        <main className="stage-area scene-lesson">
          <Scene
            mode={mode}
            stage={stage}
            actors={actors}
            trucks={trucks}
            hazards={hazards}
            found={found}
            reveal={false}
            editing={false}
            selectedId={selected}
            flow={null}
            focus={focus}
            focusKey={focusKey}
            quizTags={EMPTY}
            spots={here}
            spotMarks={spotMarks}
            onSpot={onPick}
            onHit={onPick}
            onPickActor={onPick}
            onPickTruck={onPick}
            onSelect={() => {}}
            onMove={() => {}}
            hint={hint}
          />
          <div className="side">{side}</div>
        </main>
        {axisOpen && <Timeline value={s} onChange={(v) => setAxis(String(v))} />}
      </>
    );
  }
  return {
    axisWord: '時期',
    place: '絵',
    thingWord: '物や人',
    axes: STAGES.map((st) => ({ key: String(st.id), label: stageName(st.id) })),
    axisLabel: (a) => stageName(stageOf(a)),
    match: (a, p) => p === '*' || a === p,
    name: nameOf,
    text: textOf,
    View,
  };
}

const EMPTY = new Set<string>();
