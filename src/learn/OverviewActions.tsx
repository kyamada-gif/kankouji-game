import { CLEAR_PASSES, MISSIONS } from '../overview/content';
import { allCleared, isPassed } from '../overview/engine';
import { GUIDE } from '../overview/guide';
import type { Progress } from '../overview/progress';

export interface OverviewEntry {
  progress: Progress;
  /** 演習の前でも確認テストを開けるか（開発用） */
  unlocked: boolean;
  onGuide: () => void;
  onFree: () => void;
  onPractice: () => void;
  onTest: () => void;
}

type StepState = 'done' | 'now' | 'todo' | 'locked';

export interface OverviewStep {
  label: string;
  note: string;
  state: StepState;
  /** 確認テストの合格回数（例：1/3）。まだ合格していなければ空 */
  count?: string;
  go: () => void;
}

/** 「1. 全体像」の3段階（ガイド → 演習 → 確認テスト）と、それぞれの状態 */
export function overviewSteps({ progress: p, unlocked, onGuide, onPractice, onTest }: OverviewEntry): OverviewStep[] {
  const n = p.cleared.length;
  const all = allCleared(p);
  const passed = isPassed(p);
  const guideDone = p.seen || n > 0;
  return [
    {
      label: '使い方ガイド',
      note: `${GUIDE.length - 1}ステップ`,
      state: guideDone ? 'done' : 'now',
      go: onGuide,
    },
    {
      label: '演習',
      note: all ? `${MISSIONS.length}問すべてクリア` : `${n} / ${MISSIONS.length} 問`,
      state: all ? 'done' : guideDone ? 'now' : 'todo',
      go: onPractice,
    },
    {
      label: '確認テスト',
      note: `合格 ${p.passes} / ${CLEAR_PASSES} 回`,
      count: p.passes && !passed ? `${p.passes}/${CLEAR_PASSES}` : undefined,
      state: passed ? 'done' : all ? 'now' : unlocked ? 'todo' : 'locked',
      go: onTest,
    },
  ];
}

/** 次にやることの文と、押すボタン */
export function overviewNext(e: OverviewEntry) {
  const p = e.progress;
  const n = p.cleared.length;
  const now = overviewSteps(e).findIndex((s) => s.state === 'now');
  if (now === 0) return { what: '使い方ガイド', text: 'マップの見方と操作を、動きを見ながら覚えます。', label: 'ガイドを始める', go: e.onGuide };
  if (now === 1)
    return n
      ? { what: '演習の続き', text: `${n} / ${MISSIONS.length} 問クリア。残りの問題を解きます。`, label: '演習の続きへ', go: e.onPractice }
      : { what: '演習', text: '手がかりを集めながら、10問を解きます。', label: '演習を始める', go: e.onPractice };
  return {
    what: '確認テスト',
    text: `ヒントなしで5問。80点で合格、${CLEAR_PASSES}回合格でクリアです。`,
    label: p.passes ? `確認テストを受ける（合格 ${p.passes}/${CLEAR_PASSES}）` : '確認テストを受ける',
    go: e.onTest,
  };
}
