import type { Course } from './content';
import { OVERVIEW } from './content';
import { INDUSTRY } from './industryContent';
import { GOODS_COURSE } from './goodsContent';
import { ME_COURSE } from './meContent';
import { PEOPLE_COURSE } from './peopleContent';
import { RULES_COURSE } from './rulesContent';
import { SAFETY_COURSE } from './safetyContent';
import { STAGES_COURSE } from './stagesContent';

/** 演習と確認テストがある章。章の番号の順に並べる（番号が飛ばないようにする） */
export const COURSES: Course[] = [OVERVIEW, INDUSTRY, STAGES_COURSE, PEOPLE_COURSE, ME_COURSE, GOODS_COURSE, SAFETY_COURSE, RULES_COURSE];
