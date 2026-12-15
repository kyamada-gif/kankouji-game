import * as CH2 from './content/ch2';
import * as CH3 from './content/ch3';
import { industryBoard } from './industryBoard';
import { sceneBoard } from './sceneBoard';
import type { Board, LessonContent } from './types';

/**
 * 絵や図の上で学ぶ章（章の番号は0から）。
 * ここにある章は、ガイド・演習・確認テストを LessonView で進める
 */
export const LESSONS: Partial<Record<number, { content: LessonContent; board: Board }>> = {
  1: { content: CH2, board: industryBoard(['dispatch', 'flow', 'method']) },
  2: { content: CH3, board: sceneBoard('A') },
};
