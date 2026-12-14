import type { Course } from '../overview/content';
import { passesOf } from '../overview/content';
import { allCleared, isPassed } from '../overview/engine';
import type { Progress } from '../overview/progress';

/** 演習と確認テストがある章の、進み具合と入口 */
export interface OverviewEntry {
  course: Course;
  progress: Progress;
  /** ガイドを見終わったか */
  guideDone: boolean;
  /** ガイドの名前と、大きさ（例：9ステップ） */
  guideLabel: string;
  guideNote: string;
  /** ガイドを始めるときの説明とボタン */
  guideText: string;
  guideButton: string;
  onGuide: () => void;
  /** 「現場で見る」がある章だけ */
  onSite?: () => void;
  onPractice: () => void;
  onTest: () => void;
}

type StepState = 'done' | 'now' | 'todo' | 'locked';

export interface OverviewStep {
  key: 'guide' | 'site' | 'practice' | 'test';
  label: string;
  note: string;
  state: StepState;
  /** 確認テストの合格回数（例：1/3）。まだ合格していなければ空 */
  count?: string;
  go: () => void;
}

/** 章の段階（ガイド →（現場で見る）→ 演習 → 確認テスト）と、それぞれの状態 */
export function overviewSteps(e: OverviewEntry): OverviewStep[] {
  const { progress: p, course } = e;
  const total = course.missions.length;
  const n = p.cleared.length;
  const all = allCleared(p, course);
  const passed = isPassed(p, course);
  const need = passesOf(course);
  const guideDone = e.guideDone || n > 0;
  // 「現場で見る」がある章は、それを終えてから演習
  const siteDone = !e.onSite || p.site || n > 0;
  const site: OverviewStep[] = e.onSite
    ? [{ key: 'site', label: '現場で見る', note: '', state: p.site ? 'done' : guideDone && !n ? 'now' : 'todo', go: e.onSite }]
    : [];
  return [
    { key: 'guide', label: e.guideLabel, note: e.guideNote, state: guideDone ? 'done' : 'now', go: e.onGuide },
    ...site,
    {
      key: 'practice',
      label: '演習',
      note: all ? `${total}問すべてクリア` : `${n} / ${total} 問`,
      state: all ? 'done' : guideDone && siteDone ? 'now' : 'todo',
      go: e.onPractice,
    },
    {
      key: 'test',
      label: '確認テスト',
      note: `合格 ${p.passes} / ${need} 回`,
      count: p.passes && !passed ? `${p.passes}/${need}` : undefined,
      state: passed ? 'done' : all ? 'now' : 'locked',
      go: e.onTest,
    },
  ];
}

/** 次にやることの文と、押すボタン */
export function overviewNext(e: OverviewEntry) {
  const p = e.progress;
  const total = e.course.missions.length;
  const n = p.cleared.length;
  const now = overviewSteps(e).find((s) => s.state === 'now')?.key ?? 'test';
  const need = passesOf(e.course);
  if (now === 'guide') return { what: e.guideLabel, text: e.guideText, label: e.guideButton, go: e.onGuide };
  if (now === 'site') return { what: '現場で見る', text: '現場の絵の上で、短い課題をやります。', label: '現場で見る', go: e.onSite! };
  if (now === 'practice')
    return n
      ? { what: '演習の続き', text: `${n} / ${total} 問クリア。残りの問題を解きます。`, label: '演習の続きへ', go: e.onPractice }
      : { what: '演習', text: `手がかりを集めながら、${total}問を解きます。`, label: '演習を始める', go: e.onPractice };
  return {
    what: '確認テスト',
    text: `ヒントなしで5問。80点で合格、${need}回合格でクリアです。`,
    label: p.passes ? `確認テストを受ける（合格 ${p.passes}/${need}）` : '確認テストを受ける',
    go: e.onTest,
  };
}
