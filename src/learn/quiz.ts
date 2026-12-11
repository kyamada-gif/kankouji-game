import type { StageId } from '../types';
import { ACTORS } from '../data/actors';
import type { RoleId } from '../data/roles';

/** 問題にする職種：その時期に姿が見える人（運転席の人と自分は除く） */
export function quizRoles(stage: StageId): RoleId[] {
  const out: RoleId[] = [];
  for (const a of ACTORS) {
    if (a.stage !== stage || !a.worker || a.role === 'me') continue;
    if (!out.includes(a.role)) out.push(a.role);
  }
  return out;
}

export const quizKey = (stage: StageId, role: RoleId) => `${stage}:${role}`;

export type QuizResult = { ok: true; actorId: string } | { ok: false; actorId: string } | null;
