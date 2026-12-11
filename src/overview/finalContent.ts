import type { Course } from './content';
import { COURSES } from './courses';

/**
 * 総合テスト。全部の章の確認テストの問題から、章ごとに1問ずつと、ほかに2問を出す。
 * マップは、その問題が出た章のマップを出す。ヒント・手がかりは出さない。1回の合格で修了
 */
export const FINAL: Course = {
  id: 'final',
  chapter: COURSES.length,
  title: '総合テスト',
  missions: [],
  test: COURSES.flatMap((c) => c.test.map((t) => ({ ...t, theme: `${c.chapter + 1}章 ${c.title}`, from: c }))),
  words: {},
  lessonMission: null,
  howto: false,
  guide: [],
  guideText: '',
  guideTalk: {},
  guideFlows: ['none'],
  nodeIds: [],
  side: null,
  bands: [],
  ring: [],
  storageKey: 'kankouji:final',
  testCount: COURSES.length + 2,
  clearPasses: 1,
};
