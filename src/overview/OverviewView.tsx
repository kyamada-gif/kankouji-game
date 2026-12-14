import { useEffect, useRef, useState } from 'react';
import type { OvState } from './engine';
import { goFree, goGuide, goMission, goPractice, goTest, guideHit, isCleared, pickLine, pickNode } from './engine';
import { FreePanel } from './FreePanel';
import { guideView } from './guide';
import { GuidePanel } from './GuidePanel';
import { isScene, linesOf } from './lines';
import { MapBoard } from './MapBoard';
import type { Flow, Method } from './map';
import { PracticePanel } from './PracticePanel';
import { ResultView } from './ResultView';
import { TestPanel } from './TestPanel';

export type Act = (f: (s: OvState) => OvState) => void;

interface Props {
  s: OvState;
  act: Act;
  onHome: () => void;
  /** ガイドの最後に進む先。なければ演習 */
  afterGuide?: { label: string; go: () => void };
  /** 間違えた問題を、その問題が出た章の演習で見直す */
  onReview: (chapter: number, mi: number) => void;
  /** 次の章。最後の章なら null */
  next: { title: string; label?: string; go: () => void } | null;
}

/** 見本の動きの時計。ステップが変わると 0 に戻る */
function useClock(running: boolean, step: number) {
  const [clock, setClock] = useState({ step, t: 0 });
  useEffect(() => {
    if (!running) return;
    const from = performance.now();
    setClock({ step, t: 0 });
    const id = setInterval(() => setClock({ step, t: performance.now() - from }), 150);
    return () => clearInterval(id);
  }, [running, step]);
  return clock.step === step ? clock.t : 0;
}

const FLOWS: [Flow, string][] = [
  ['none', 'なし'],
  ['goods', '物'],
  ['money', 'お金'],
  ['talk', '相談'],
  ['order', '指示'],
];
const METHODS: [Method, string][] = [
  ['lump', '一括'],
  ['separate', '分離'],
];

function MapControls({ s, act }: { s: OvState; act: Act }) {
  if (s.mode === 'test') return <p>線のないマップです。並び順に意味はありません。</p>;
  if (isScene(s)) return <strong>{s.course.missions[s.mi].kind === 'rewire' ? '今の図：一括発注のお金の流れ' : 'ある1日に出された指示'}</strong>;

  if (s.mode === 'guide') {
    const g = s.course.guide[s.step];
    const flow = guideView(s.course.guide, s.step, 0, s.stepOk, s.stepCount).flow;
    return (
      <div className="ov-seg" role="group" aria-label="線">
        <span>線</span>
        {FLOWS.filter(([id]) => s.course.guideFlows.includes(id)).map(([id, fallback]) => {
          const label = s.course.flowLabels?.[id] ?? fallback;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={flow === id}
              className={g.need === `flow:${id}` && !s.stepOk ? 'is-pulse' : undefined}
              onClick={() => act((c) => guideHit(c, `flow:${id}`))}
            >
              {label}
            </button>
          );
        })}
      </div>
    );
  }

  const { progress, course } = s;
  const solved = course.missions.filter((m) => isCleared(progress, m.no));
  // 1章は順に線を開ける。ほかの章は、解いた問題で見た線を開ける
  const open: Record<Flow, boolean> =
    course.id === 'overview'
      ? {
          none: true,
          goods: true,
          money: true,
          talk: solved.some((m) => m.show.lines),
          order: isCleared(progress, 8),
        }
      : course.edges
        ? {
            none: true,
            goods: !!course.edges.goods,
            money: !!course.edges.money,
            talk: solved.some((m) => m.show.lines),
            order: !!course.edges.order,
          }
        : {
            none: true,
            goods: solved.some((m) => m.show.flow === 'goods'),
            money: solved.some((m) => m.show.flow === 'money'),
            talk: solved.some((m) => m.show.lines),
            order: solved.some((m) => m.show.flow === 'order'),
          };
  return (
    <>
      <div className="ov-seg" role="group" aria-label="線">
        <span>線</span>
        {FLOWS.filter(([id]) => !course.edges || id === 'none' || id === 'talk' || course.edges[id]).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={s.flow === id} disabled={!open[id]} onClick={() => act((c) => ({ ...c, flow: id, method: 'lump' }))}>
            {course.flowLabels?.[id] ?? label}
            {!open[id] && <small>未解放</small>}
          </button>
        ))}
      </div>
      {course.id === 'overview' && (
        <div className="ov-seg" role="group" aria-label="発注">
          <span>発注</span>
          {METHODS.map(([id, label]) => {
            const ok = id === 'lump' || isCleared(progress, 2);
            return (
              <button key={id} type="button" aria-pressed={s.method === id} disabled={!ok} onClick={() => act((c) => ({ ...c, flow: 'money', method: id }))}>
                {label}
                {!ok && <small>未解放</small>}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

/** 章のマップ：使い方ガイド・自由に触る（1章のみ）・演習・確認テスト */
export function OverviewView({ s, act, onHome, onReview, afterGuide, next }: Props) {
  const t = useClock(s.mode === 'guide' && !s.stepOk && !s.course.guide[s.step].last, s.step);
  const guide = s.mode === 'guide' ? guideView(s.course.guide, s.step, t, s.stepOk, s.stepCount) : null;
  const top = useRef<HTMLElement>(null);

  // 問題や画面が変わったら、上から読めるように戻す
  useEffect(() => {
    top.current?.scrollTo(0, 0);
  }, [s.mode, s.mi, s.qi]);

  if (s.mode === 'result')
    return (
      <main className="ov ov-result" ref={top}>
        <ResultView s={s} onMission={(ch, i) => (ch === s.course.chapter ? act((c) => goMission(c, i)) : onReview(ch, i))} onRetry={() => act(goTest)} onHome={onHome} next={next} />
      </main>
    );

  // 総合テストは、問題が出た章のマップを出す
  const from = s.mode === 'test' ? s.tests[s.qi].from : undefined;
  const map = from ? { ...s, course: from } : s;
  const lines = linesOf(map, guide);
  return (
    <main className="ov" ref={top}>
      <section className="ov-main" aria-label="会社のマップ">
        <div className="ov-controls">
          <MapControls s={s} act={act} />
        </div>
        <MapBoard s={map} guide={guide} lines={lines} onNode={(id) => act((c) => pickNode(c, id))} onLine={(k, added) => act((c) => pickLine(c, k, added))} />
      </section>
      <aside className="ov-aside">
        {s.mode === 'guide' && guide && <GuidePanel
            s={s}
            act={act}
            view={guide}
            nextLabel={afterGuide?.label}
            onPractice={afterGuide?.go ?? (() => act(goPractice))}
            onFree={() => act(goFree)}
          />}
        {s.mode === 'free' && <FreePanel s={s} lines={lines} onPractice={() => act(goPractice)} onGuide={() => act((c) => goGuide(c, 0))} />}
        {s.mode === 'practice' && <PracticePanel s={s} act={act} />}
        {s.mode === 'test' && <TestPanel s={s} act={act} item={s.tests[s.qi]} />}
      </aside>
    </main>
  );
}
