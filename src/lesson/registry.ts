import * as CH1 from './content/ch1';
import * as CH2 from './content/ch2';
import * as CH3 from './content/ch3';
import * as CH4 from './content/ch4';
import * as CH5 from './content/ch5';
import * as CH6 from './content/ch6';
import * as CH7 from './content/ch7';
import * as CH8 from './content/ch8';
import { industryBoard } from './industryBoard';
import { sceneBoard } from './sceneBoard';
import type { Board, LessonContent } from './types';

/**
 * 絵や図の上で学ぶ章（章の番号は0から）。
 * ここにある章は、ガイド・演習・確認テストを LessonView で進める
 */
export const LESSONS: Partial<Record<number, { content: LessonContent; board: Board }>> = {
  0: { content: CH1, board: industryBoard(['flow', 'method', 'dispatch']) },
  1: { content: CH2, board: industryBoard(['dispatch', 'flow', 'method']) },
  2: { content: CH3, board: sceneBoard('A') },
  3: { content: CH4, board: sceneBoard('A') },
  4: { content: CH5, board: sceneBoard('A') },
  5: { content: CH6, board: sceneBoard('C') },
  6: { content: CH7, board: sceneBoard('B') },
  7: { content: CH8, board: industryBoard(['flow', 'method']) },
};
