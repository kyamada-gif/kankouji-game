import type { Course, Mission, TestItem } from './content';
import { PASS, passesOf } from './content';
import type { Edge, Flow, Method, NodeId } from './map';
import { SCENE_REWIRE, ends, key, name, pairText } from './map';
import type { Progress } from './progress';

/** 章の演習と確認テストの状態と、操作・判定。画面には依存しない（State を受け取り、新しい State を返す） */

export type OvMode = 'guide' | 'free' | 'practice' | 'test' | 'result';

type Op = { t: 'add' | 'del'; k: string };

export interface Answer {
  picks: NodeId[];
  /** 線を消す・引く操作の記録 */
  ops: Op[];
  /** 線を引くときの出発点 */
  start: NodeId | null;
  line: string | null;
  reason: number | null;
}

export interface Result {
  ok: boolean;
  /** まだ途中（間違いに数えない） */
  skip?: boolean;
  head: string;
  text: string;
}

export interface OvState extends Answer {
  /** どの章の問題か */
  course: Course;
  mode: OvMode;
  progress: Progress;
  flow: Flow;
  method: Method;
  info: NodeId | null;
  // 演習
  mi: number;
  answering: boolean;
  result: Result | null;
  hints: number;
  tries: number;
  words: boolean;
  seek: boolean;
  /** 問題の前の図（null は出していない） */
  lesson: number | null;
  /** 問題1の前の「使い方」を出しているか */
  howto: boolean;
  // 確認テスト
  /** 今回出す問題（テーマごとに1問。選択肢の順もまぜてある） */
  tests: TestItem[];
  qi: number;
  answers: Answer[];
  // ガイド
  step: number;
  stepOk: boolean;
  stepMiss: boolean;
  stepCount: number;
}

const blank = (): Answer => ({ picks: [], ops: [], start: null, line: null, reason: null });

export const initState = (progress: Progress, course: Course): OvState => ({
  ...blank(),
  course,
  mode: 'guide',
  progress,
  flow: 'none',
  method: 'lump',
  info: null,
  mi: 0,
  answering: false,
  result: null,
  hints: 0,
  tries: 0,
  words: false,
  seek: false,
  lesson: null,
  howto: false,
  tests: [],
  qi: 0,
  answers: [],
  step: 0,
  stepOk: false,
  stepMiss: false,
  stepCount: 0,
});

export const isCleared = (p: Progress, no: number) => p.cleared.includes(no);
export const allCleared = (p: Progress, c: Course) => c.missions.every((m) => isCleared(p, m.no));
export const isPassed = (p: Progress, c: Course) => p.passes >= passesOf(c);

/** 消した線と引いた線。同じ操作を2回すると元に戻る */
export function wiresOf(ops: Op[]) {
  const del: string[] = [];
  const add: string[] = [];
  for (const o of ops) {
    const list = o.t === 'del' ? del : add;
    const i = list.indexOf(o.k);
    if (i >= 0) list.splice(i, 1);
    else list.push(o.k);
  }
  return { del, add };
}

// ---------- 画面の切り替え ----------

export function goGuide(s: OvState, step: number): OvState {
  const progress = s.course.guide[step].last ? { ...s.progress, seen: true } : s.progress;
  return { ...s, mode: 'guide', progress, step, stepOk: false, stepMiss: false, stepCount: 0, info: null, result: null };
}

export function goFree(s: OvState): OvState {
  return { ...s, ...blank(), mode: 'free', flow: 'none', method: 'lump', info: null, result: null, answering: false };
}

export function goMission(s: OvState, mi: number): OvState {
  return {
    ...s,
    ...blank(),
    mode: 'practice',
    mi,
    flow: 'none',
    method: 'lump',
    info: null,
    answering: false,
    result: null,
    hints: 0,
    tries: 0,
    words: false,
    seek: false,
    lesson: s.course.missions[mi].no === s.course.lessonMission && !s.progress.learned ? 0 : null,
    howto: false,
  };
}

/** 問題1の前の「使い方」：マップを押すと説明や話が出ることを、1回押して知る */
export function goHowto(s: OvState): OvState {
  return { ...goMission(s, 0), howto: true };
}

/** 「使い方」を終えて問題1へ */
export function endHowto(s: OvState): OvState {
  return goMission({ ...s, progress: { ...s.progress, howto: true } }, 0);
}

/** まだ解いていない最初の問題へ */
export function goPractice(s: OvState): OvState {
  if (s.course.howto && !s.progress.howto && !s.progress.cleared.length) return goHowto(s);
  return goMission(
    s,
    Math.max(
      0,
      s.course.missions.findIndex((m) => !isCleared(s.progress, m.no)),
    ),
  );
}

function shuffled<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const anyOf = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];

/**
 * テーマごとに1問ずつ選び、理由の選択肢の順をまぜる。
 * count がテーマの数より多いときは、別々のテーマから1問ずつ足す。並びはもとの問題の順
 */
export function pickTests(pool: TestItem[], count?: number): TestItem[] {
  const themes = [...new Set(pool.map((t) => t.theme))];
  const picked = themes.map((theme) => anyOf(pool.filter((t) => t.theme === theme)));
  for (const theme of shuffled(themes).slice(0, Math.max(0, (count ?? 0) - themes.length))) {
    const rest = pool.filter((t) => t.theme === theme && !picked.includes(t));
    if (rest.length) picked.push(anyOf(rest));
  }
  picked.sort((a, b) => pool.indexOf(a) - pool.indexOf(b));
  return picked.map((t) => {
    if (!t.reasons) return t;
    const order = shuffled(t.reasons.map((_, i) => i));
    return { ...t, reasons: order.map((i) => t.reasons![i]), reasonAns: order.indexOf(t.reasonAns!) };
  });
}

export function goTest(s: OvState): OvState {
  const tests = pickTests(s.course.test, s.course.testCount);
  return { ...s, ...blank(), mode: 'test', tests, qi: 0, answers: tests.map(blank), result: null, info: null };
}

// ---------- ガイド ----------

/** what：箱の id、`flow:` ボタン、`line:` 線 */
export function guideHit(s: OvState, what: string): OvState {
  const g = s.course.guide[s.step];
  if (!g.need || s.stepOk) return s;
  if (Array.isArray(g.need)) {
    if (g.need[s.stepCount] !== what) return { ...s, stepMiss: true };
    const stepCount = s.stepCount + 1;
    return { ...s, stepCount, stepMiss: false, stepOk: stepCount === g.need.length };
  }
  if (g.need !== what) return { ...s, stepMiss: true };
  return g.chain ? goGuide(s, s.step + 1) : { ...s, stepOk: true, stepMiss: false };
}

// ---------- マップの操作 ----------

const current = (s: OvState): Mission | TestItem => (s.mode === 'test' ? s.tests[s.qi] : s.course.missions[s.mi]);

const notYet = (head: string, text: string): Result => ({ ok: false, skip: true, head, text });

function addWire(s: OvState, id: NodeId, base: Edge[]): OvState {
  if (!s.start) return { ...s, start: id, result: null };
  if (s.start === id) return { ...s, start: null };
  const w = wiresOf(s.ops);
  const k = key(s.start, id);
  const back = key(id, s.start);
  const exists =
    w.add.includes(k) ||
    w.add.includes(back) ||
    base.some((e) => {
      const b = key(e[0], e[1]);
      return (b === k || b === back) && !w.del.includes(b);
    });
  if (exists) return { ...s, start: null };
  // 消した線と同じ線を引いたら、消したのを取り消す
  return { ...s, ops: [...s.ops, { t: w.del.includes(k) ? 'del' : 'add', k }], start: null, result: null };
}

export function pickNode(s: OvState, id: NodeId): OvState {
  if (s.mode === 'guide') return guideHit(s, id);
  if (s.mode === 'free') return { ...s, info: id };
  const test = s.mode === 'test';
  const m = current(s);
  const won = !test && !!s.result?.ok;
  if ((test || s.answering) && !won && m.kind !== 'line') {
    const picked = (picks: NodeId[]): OvState => ({ ...s, picks, result: null });
    switch (m.kind) {
      case 'rewire':
        return addWire(s, id, SCENE_REWIRE);
      case 'draw': {
        const next = addWire(s, id, []);
        // 順にたどる問題は、引いた線の行き先を次の出発点にする（同じ会社を2回押さなくてよい）
        const drew = wiresOf(next.ops).add.length > wiresOf(s.ops).add.length;
        return m.chain && drew ? { ...next, start: id } : next;
      }
      case 'slots':
        return picked(s.picks.length >= m.slots.length ? [id] : [...s.picks, id]);
      case 'point':
        return picked([id]);
      case 'set': {
        const n = m.req.length;
        if ('told' in m && id === m.told) return { ...s, result: notYet('ここは報告済みです', `${name(id)}のほかに、${n}つ選んでください。`) };
        if (s.picks.includes(id)) return picked(s.picks.filter((x) => x !== id));
        if (!test && s.picks.length >= n)
          return { ...s, result: notYet(`もう${n}つ選んでいます`, '選び直すときは、外したい会社をもう一度クリックしてください。') };
        return picked([...s.picks, id]);
      }
      case 'path':
        return picked(s.picks[s.picks.length - 1] === id ? s.picks : [...s.picks, id]);
    }
  }
  if (!('clues' in m) || !m.clues[id]) return { ...s, info: id };
  const heard = [...(s.progress.found[m.no] ?? []).filter((x) => x !== id), id];
  return { ...s, info: id, progress: { ...s.progress, found: { ...s.progress.found, [m.no]: heard } } };
}

/** added：自分で引いた線か */
export function pickLine(s: OvState, k: string, added: boolean): OvState {
  if (s.mode === 'guide') return guideHit(s, `line:${k}`);
  if (current(s).kind === 'line') return { ...s, answering: true, line: k, result: null };
  return { ...s, answering: true, start: null, ops: [...s.ops, { t: added ? 'add' : 'del', k }], result: null };
}

export function undo(s: OvState): OvState {
  const m = current(s);
  if (m.reasons && s.reason !== null) return { ...s, reason: null, result: null };
  if (m.kind === 'draw' && m.chain && s.ops.length) {
    // 最後の線を消し、その線の出発点から引き直せるようにする
    const add = wiresOf(s.ops).add;
    const last = add[add.length - 1];
    return { ...s, ops: s.ops.slice(0, -1), start: last ? ends(last)[0] : null, result: null };
  }
  if (m.kind === 'rewire' || m.kind === 'draw') return s.start ? { ...s, start: null } : { ...s, ops: s.ops.slice(0, -1), result: null };
  if (m.kind === 'line') return { ...s, line: null, result: null };
  return { ...s, picks: s.picks.slice(0, -1), result: null };
}

export const pickReason = (s: OvState, reason: number): OvState => ({ ...s, reason, result: null });
export const startAnswer = (s: OvState): OvState => ({ ...s, answering: true, result: null });
/** 手がかり探しに戻る。選んだ答えは残す */
export const seekClues = (s: OvState): OvState => ({ ...s, seek: true, answering: false, start: null, result: null });

/** 問題の前の図を進める。見終わったら問題へ */
export function nextLesson(s: OvState): OvState {
  return s.lesson === 0 ? { ...s, lesson: 1 } : { ...s, lesson: null, progress: { ...s.progress, learned: true } };
}

// ---------- 演習の判定 ----------

/** まだ答えがそろっていないときの案内。そろっていれば null */
function incomplete(m: Mission, s: OvState): string | null {
  const n = s.picks.length;
  if (m.kind === 'line') {
    if (!s.line) return '線を1本選んでください。';
  } else if (m.kind === 'rewire') {
    const w = wiresOf(s.ops);
    if (!w.del.length && !w.add.length) return '線を消すか、会社を2つ押して線を引いてください。';
  } else if (m.kind === 'slots') {
    if (n < m.slots.length) return `${m.slots.length}つとも選んでください。`;
  } else if (!n) return 'マップの会社をクリックして答えてください。';
  else if (m.kind === 'set' && n < m.req.length) return `あと ${m.req.length - n} つ選んでください。`;
  else if (m.kind === 'path' && m.ans[0] === 'you' && s.picks[0] !== 'you') return '「施工管理（あなた）」から始めてください。';
  if (m.reasons && s.reason === null) return '下の問いにも答えてください。';
  return null;
}

function rewireMistake(s: OvState): string | null {
  const needDel = ['gc-mech', 'gc-elec'];
  const needAdd = ['owner-mech', 'owner-elec'];
  const without = (a: string[], b: string[]) => a.filter((x) => !b.includes(x));
  const w = wiresOf(s.ops);
  const wrongDel = without(w.del, needDel);
  const wrongAdd = without(w.add, needAdd);
  const leftDel = without(needDel, w.del);
  const leftAdd = without(needAdd, w.add);
  if (wrongDel.includes('owner-gc')) return '発注者からゼネコンへの線が消えています。建物本体の工事は、誰が引き受けるのでしょう？';
  if (wrongDel.length) return `「${pairText(wrongDel[0])}」の線が消えています。発注のしかたが変わると、ここも変わるでしょうか？`;
  if (wrongAdd.length)
    return needAdd.includes(wrongAdd[0].split('-').reverse().join('-'))
      ? 'つなぐ相手は良さそうです。お金は、どちらからどちらへ流れるでしょう？'
      : `「${pairText(wrongAdd[0])}」の線は、必要でしょうか？ 契約のしかたを変えたいのは誰でしょう？`;
  if (!leftDel.length && !leftAdd.length) return null;
  if (!leftAdd.length) return '新しい線は引けています。ただ、このままだと同じ工事の代金を二重に払うことになります。';
  if (!leftDel.length) return '消す線は合っています。このままだと、代金を受け取れない会社があります。';
  return 'ここまでは合っています。「設備工事」に入る仕事を、もう一度確かめてみよう。';
}

/** 間違いへの問いかけ。マップの答えが合っていれば null */
function mistake(m: Mission, s: OvState): string | null {
  const p = s.picks;
  switch (m.kind) {
    case 'path': {
      let at = 0;
      while (at < p.length && p[at] === m.ans[at]) at++;
      if (at < p.length) return `${at + 1}番目の「${name(p[at])}」で順番が違っています。`;
      return at < m.ans.length ? '途中までは合っています。まだ先があります。' : null;
    }
    case 'point':
      return p[0] === m.ans[0] ? null : (m.ng[p[0]] ?? `「${name(p[0])}」は、これを決められる立場でしょうか？`);
    case 'slots': {
      const bad = m.slots.flatMap((slot, i) =>
        p[i] === m.ans[i] ? [] : [`「${slot}」：${m.ng[i][p[i]] ?? `「${name(p[i])}」は、このことに関わっているでしょうか？`}`],
      );
      return bad.length ? bad.join('\n') : null;
    }
    case 'set': {
      const bad = p.filter((x) => !m.req.includes(x));
      return bad.length ? bad.map((x) => `「${name(x)}」：${m.ng[x] ?? 'この件に関わっているでしょうか？'}`).join('\n') : null;
    }
    case 'rewire':
      return rewireMistake(s);
    case 'line':
      return s.line === m.ans ? null : m.ng[s.line!];
  }
}

export function judge(s: OvState): OvState {
  const m = s.course.missions[s.mi];
  const wait = incomplete(m, s);
  if (wait) return { ...s, start: null, result: notYet('まだ途中です', wait) };
  let text = mistake(m, s);
  if (!text && m.reasons && s.reason !== m.reasonAns) text = `マップの答えは合っています。「${m.reasonQ}」を、集めた手がかりからもう一度考えてみよう。`;
  if (text) {
    const left = Object.keys(m.clues).length - (s.progress.found[m.no] ?? []).length;
    if (left > 0) text += `\n\nまだ聞いていない話が ${left} つあります。「手がかりを探す」を押してから、マップの会社や人をクリックすると聞けます。`;
    return { ...s, start: null, tries: s.tries + 1, result: { ok: false, head: '× もう一度', text } };
  }
  const cleared = isCleared(s.progress, m.no) ? s.progress.cleared : [...s.progress.cleared, m.no];
  return {
    ...s,
    start: null,
    result: { ok: true, head: '◎ 正解', text: m.ok },
    progress: { ...s.progress, cleared },
    flow: m.show.flow,
    method: m.show.method,
  };
}

// ---------- 確認テスト ----------

/** 今の問題の答えを控えた、全問の答え */
export function keptAnswers(s: OvState): Answer[] {
  return s.answers.map((a, i) => (i === s.qi ? { picks: s.picks, ops: s.ops, start: null, line: null, reason: s.reason } : a));
}

export function goQuestion(s: OvState, qi: number): OvState {
  const answers = keptAnswers(s);
  return { ...s, ...answers[qi], answers, qi };
}

export function isAnswered(t: TestItem, a: Answer) {
  return t.kind === 'draw' ? wiresOf(a.ops).add.length > 0 : a.picks.length > 0 && (!t.reasons || a.reason !== null);
}

/** 2 は ◎、1 は △、0 は × */
export function grade(t: TestItem, a: Answer): 0 | 1 | 2 {
  if (t.kind === 'draw') {
    const add = wiresOf(a.ops).add;
    // 問いが線ごとに分かれているときは、その順番の線で答え合わせする
    const hit = t.labels ? t.want.filter((k, i) => add[i] === k).length : add.filter((k) => t.want.includes(k)).length;
    const wrong = add.length - hit;
    if (hit === t.want.length && !wrong) return 2;
    return hit >= t.want.length - 1 && wrong <= 1 ? 1 : 0;
  }
  const want = t.kind === 'set' ? t.req : t.ans;
  const main = a.picks.length === want.length && a.picks.every((x) => want.includes(x));
  const reason = !t.reasons || a.reason === t.reasonAns;
  if (main && reason) return 2;
  return main || (t.reasons && reason) ? 1 : 0;
}

/** 100点満点。◎ は 100 / 問題数、△ はその半分 */
export const scoreOf = (tests: TestItem[], answers: Answer[]) => Math.round((tests.reduce((n, t, i) => n + grade(t, answers[i]), 0) * 50) / tests.length);

export function finishTest(s: OvState): OvState {
  const answers = keptAnswers(s);
  const score = scoreOf(s.tests, answers);
  const best = Math.max(s.progress.best ?? 0, score);
  const passes = s.progress.passes + (score >= PASS ? 1 : 0);
  return { ...s, ...blank(), answers, mode: 'result', progress: { ...s.progress, best, passes } };
}

const withReason = (t: TestItem, boxes: string, reason: string) => (t.reasons ? `${boxes}\n${t.reasonQ} ${reason}` : boxes);

export function answerText(t: TestItem, a: Answer) {
  if (t.kind === 'draw') {
    const add = wiresOf(a.ops).add;
    if (t.labels) return t.labels.map((l, i) => `${l.split('　')[0]}：${add[i] ? pairText(add[i]) : '未回答'}`).join('\n');
    return add.map(pairText).join('、') || '未回答';
  }
  return withReason(t, a.picks.map(name).join('、') || '会社は未回答', a.reason === null ? '未回答' : t.reasons![a.reason]);
}

export function rightText(t: TestItem) {
  if (t.kind === 'draw') return t.labels ? t.labels.map((l, i) => `${l.split('　')[0]}：${pairText(t.want[i])}`).join('\n') : t.want.map(pairText).join('、');
  return withReason(t, (t.kind === 'set' ? t.req : t.ans).map(name).join('、'), t.reasons?.[t.reasonAns!] ?? '');
}
