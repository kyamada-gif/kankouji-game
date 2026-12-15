import { useMemo, useState } from 'react';
import { Scene } from '../components/Scene';
import { Timeline } from '../components/Timeline';
import { ACTORS } from '../data/actors';
import { ROLES } from '../data/roles';
import { STAGES } from '../data/stages';
import { Helmet, Sparkles } from '../learn/Helmet';
import { CLEAR_PASSES, PASS } from '../overview/content';
import type { Progress } from '../overview/progress';
import type { StageId } from '../types';
import { spotById, spotText, spotsAt } from './spots';
import type { SceneGuideStep, SceneQ } from './types';

export type SceneMode = 'guide' | 'practice' | 'test' | 'result';

interface Lesson {
  chapter: number;
  title: string;
  guide: SceneGuideStep[];
  missions: SceneQ[];
  test: SceneQ[];
}

interface Props {
  lesson: Lesson;
  progress: Progress;
  onProgress: (p: Progress) => void;
  /** 開いたときの画面と、演習の問題 */
  start: { mode: SceneMode; mi?: number };
  onHome: () => void;
  /** 次の章。最後の章なら null */
  next: { title: string; go: () => void } | null;
  /** ヘッダーに出す「今どこか」 */
  onWhere: (where: { mode: SceneMode; count?: string }) => void;
}

interface Ans {
  spot: string | null;
  stage: StageId | null;
  reason: number | null;
}
const blank = (): Ans => ({ spot: null, stage: null, reason: null });

const shuffled = <T,>(xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** テーマごとに1問ずつ。理由の選択肢の順もまぜる */
function pickTests(pool: SceneQ[]): SceneQ[] {
  const themes = [...new Set(pool.map((t) => t.theme))];
  return themes.map((theme) => {
    const list = pool.filter((t) => t.theme === theme);
    const t = list[Math.floor(Math.random() * list.length)];
    if (!t.reasons) return t;
    const order = shuffled(t.reasons.map((_, i) => i));
    return { ...t, reasons: order.map((i) => t.reasons![i]), reasonAns: order.indexOf(t.reasonAns!) };
  });
}

const stageName = (s: StageId) => `${s}. ${STAGES[s - 1].name}`;
const mainOk = (q: SceneQ, a: Ans) => (q.kind === 'find' ? a.spot === q.ans : a.stage === q.ans);
function grade(q: SceneQ, a: Ans): 0 | 1 | 2 {
  const main = mainOk(q, a);
  const reason = !q.reasons || a.reason === q.reasonAns;
  if (main && reason) return 2;
  return main || (q.reasons && reason) ? 1 : 0;
}
const answered = (q: SceneQ, a: Ans) => (q.kind === 'find' ? !!a.spot : !!a.stage) && (!q.reasons || a.reason !== null);
function answerText(q: SceneQ, a: Ans) {
  const main = q.kind === 'find' ? (a.spot ? spotById(a.spot).name : '未回答') : a.stage ? stageName(a.stage) : '未回答';
  return q.reasons ? `${main}\n${q.reasonQ} ${a.reason === null ? '未回答' : q.reasons[a.reason]}` : main;
}
function rightText(q: SceneQ) {
  const main = q.kind === 'find' ? spotById(q.ans).name : stageName(q.ans);
  return q.reasons ? `${main}\n${q.reasonQ} ${q.reasons[q.reasonAns!]}` : main;
}

/** 文中の「手がかり」を目立たせる */
function ClueText({ text }: { text: string }) {
  const parts = text.split('手がかり');
  return (
    <>
      {parts.map((s, i) => (
        <span key={i}>
          {i > 0 && <mark className="clue-word">手がかり</mark>}
          {s}
        </span>
      ))}
    </>
  );
}

interface Clue {
  key: string;
  name: string;
  text: string;
  /** この問題の手がかり（答えにつながる気づき）か、ただの説明か */
  hit: boolean;
}

/** 手がかりのキー（「id」か「id@時期」）から、物か人の名前 */
function clueName(key: string) {
  const id = key.split('@')[0];
  const a = ACTORS.find((x) => x.id === id);
  return a ? ROLES[a.role].short : spotById(id).name;
}

const MARK = [
  { mark: '×', cls: 'is-ng', label: '不正解' },
  { mark: '△', cls: 'is-half', label: '一部正解' },
  { mark: '◎', cls: 'is-ok', label: '正解' },
];

/**
 * 現場の絵（断面図）の上で、ガイド・演習・確認テストを進める章。
 * 物を押すと説明が出て（演習まで）、答えは「物を押す」「時期を選ぶ」で答える
 */
export function SceneLessonView({ lesson, progress, onProgress, start, onHome, next, onWhere }: Props) {
  const [mode, setModeRaw] = useState<SceneMode>(start.mode);
  const [step, setStep] = useState(0);
  const [stepOk, setStepOk] = useState(false);
  const [mi, setMi] = useState(
    start.mi ??
      Math.max(
        0,
        lesson.missions.findIndex((m) => !progress.cleared.includes(m.no)),
      ),
  );
  const [ans, setAns] = useState<Ans>(blank);
  const [info, setInfo] = useState<{ kind: 'spot' | 'actor'; id: string } | null>(null);
  /** 演習で集めた手がかり。新しいものが上 */
  const [clues, setClues] = useState<Clue[]>([]);
  const [verdict, setVerdict] = useState<{ ok: boolean; text: string } | null>(null);
  const [hints, setHints] = useState(0);
  /** 判定で間違えた回数。ヒントは、間違えたあとにだけ出す */
  const [misses, setMisses] = useState(0);
  const [tests, setTests] = useState<SceneQ[]>(() => (start.mode === 'test' ? pickTests(lesson.test) : []));
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState<Ans[]>(() => tests.map(blank));
  const [focusKey, setFocusKey] = useState('start');

  const g = lesson.guide[step];
  const m = lesson.missions[mi];
  const tq = tests[qi];
  const q: SceneQ | null = mode === 'practice' ? m : mode === 'test' ? tq : null;
  const won = mode === 'practice' && !!verdict?.ok;

  // 時期：ガイドはステップの時期、問題は問題の時期から始め、when の問題だけ自分で動かす
  const [stage, setStage] = useState<StageId>(start.mode === 'guide' ? lesson.guide[0].stage : start.mode === 'practice' ? m.stage : (tests[0]?.stage ?? 1));
  const focus = mode === 'guide' ? (g.focus ?? null) : null;

  /** ヘッダーの「今どこか」。演習のクリア数はヘッダーの側で数える */
  const where = (md: SceneMode, extra?: { qi?: number; tests?: SceneQ[] }) => {
    const n = extra?.tests?.length ?? tests.length;
    onWhere({
      mode: md,
      count: md === 'test' ? `${(extra?.qi ?? qi) + 1} / ${n} 問目` : undefined,
    });
  };

  const goGuide = (i: number) => {
    const s = lesson.guide[i];
    setModeRaw('guide');
    setStep(i);
    setStepOk(false);
    setStage(s.stage);
    setInfo(null);
    setFocusKey(`g${i}-${Date.now()}`);
    if (s.last && !progress.seen) onProgress({ ...progress, seen: true });
    where('guide');
  };
  /** 演習の途中でガイドを開いたときの、戻り先（答えや手がかりはそのまま残す） */
  const [back, setBack] = useState<{ stage: StageId } | null>(null);
  const firstOpen = () =>
    Math.max(
      0,
      lesson.missions.findIndex((x) => !progress.cleared.includes(x.no)),
    );
  const openGuideFromPractice = () => {
    setBack({ stage });
    // 時期を当てる問題では答えが見えてしまうので、前に見ていたステップを開く。ほかは、その問題の時期のステップ
    const at = lesson.guide.findIndex((x) => x.stage === m.stage);
    goGuide(m.kind === 'which' || at < 0 ? step : at);
  };
  const backToPractice = () => {
    if (!back) return goMission(firstOpen());
    setModeRaw('practice');
    setStage(back.stage);
    setInfo(null);
    setBack(null);
    setFocusKey(`b-${Date.now()}`);
    where('practice');
  };
  const goMission = (i: number) => {
    setBack(null);
    setModeRaw('practice');
    setMi(i);
    setClues([]);
    setAns(blank());
    setInfo(null);
    setVerdict(null);
    setHints(0);
    setMisses(0);
    setStage(lesson.missions[i].stage);
    setFocusKey(`m${i}-${Date.now()}`);
    where('practice');
  };
  const goTest = () => {
    const picked = pickTests(lesson.test);
    setModeRaw('test');
    setTests(picked);
    setAnswers(picked.map(blank));
    setQi(0);
    setAns(blank());
    setInfo(null);
    setStage(picked[0].stage);
    setFocusKey(`t-${Date.now()}`);
    where('test', { qi: 0, tests: picked });
  };
  const keep = () => answers.map((a, i) => (i === qi ? ans : a));
  const goQuestion = (i: number) => {
    const all = keep();
    setAnswers(all);
    setQi(i);
    setAns(all[i]);
    setStage(all[i].stage && tests[i].kind === 'when' ? all[i].stage! : tests[i].stage);
    setFocusKey(`t${i}-${Date.now()}`);
    where('test', { qi: i });
  };
  const finish = () => {
    const all = keep();
    setAnswers(all);
    const score = scoreOf(tests, all);
    onProgress({ ...progress, best: Math.max(progress.best ?? 0, score), passes: progress.passes + (score >= PASS ? 1 : 0) });
    setModeRaw('result');
    where('result');
  };

  // ---------- 絵の操作 ----------
  const collect = (kind: 'spot' | 'actor', id: string) => {
    // この問題の手がかりがあれば、そちらを出す。なければ、物や人のふつうの説明
    const hitKey = m.clues?.[`${id}@${stage}`] !== undefined ? `${id}@${stage}` : m.clues?.[id] !== undefined ? id : null;
    const c: Clue = hitKey
      ? { key: hitKey, name: clueName(hitKey), text: m.clues![hitKey], hit: true }
      : kind === 'spot'
        ? { key: `${id}@${stage}`, name: spotById(id).name, text: spotText(spotById(id), stage), hit: false }
        : (() => {
            const a = ACTORS.find((x) => x.id === id)!;
            return { key: id, name: ROLES[a.role].short, text: a.doing, hit: false };
          })();
    setClues((cs) => [c, ...cs.filter((x) => x.key !== c.key)]);
  };
  const pickSpot = (id: string) => {
    if (mode === 'guide') {
      setInfo({ kind: 'spot', id });
      if (g.need && 'spot' in g.need && g.need.spot === id) setStepOk(true);
      return;
    }
    if (mode === 'practice') {
      setInfo({ kind: 'spot', id });
      collect('spot', id);
      if (won) return;
      if (m.kind === 'find') {
        setAns((a) => ({ ...a, spot: id }));
        setVerdict(null);
      }
      return;
    }
    if (mode === 'test' && tq.kind === 'find') setAns((a) => ({ ...a, spot: id }));
  };
  const pickActor = (id: string) => {
    if (mode === 'guide' || mode === 'practice') setInfo({ kind: 'actor', id });
    if (mode === 'practice') collect('actor', id);
  };
  const changeStage = (s: StageId) => {
    setStage(s);
    setInfo(null);
    if (mode === 'guide' && g.need && 'stage' in g.need && g.need.stage === s) setStepOk(true);
  };

  const miss = (v: { ok: false; text: string }) => {
    setMisses((n) => n + 1);
    setVerdict(v);
  };
  const judge = () => {
    if (!answered(m, ans))
      return setVerdict({
        ok: false,
        text:
          m.kind === 'find'
            ? '絵の中の物を押して、答えを選んでください。'
            : m.kind === 'which'
              ? '下から時期を1つ選んでください。'
              : '時期の列を動かして、「この時期で決める」を押してください。',
      });
    if (!mainOk(m, ans)) {
      const key = m.kind === 'find' ? ans.spot! : String(ans.stage);
      return miss({ ok: false, text: m.ng?.[key] ?? 'もう一度、絵をよく見てみよう。ヒントも使えます。' });
    }
    if (m.reasons && ans.reason !== m.reasonAns) return miss({ ok: false, text: `答えは合っています。「${m.reasonQ}」を、もう一度考えてみよう。` });
    if (!progress.cleared.includes(m.no)) onProgress({ ...progress, cleared: [...progress.cleared, m.no] });
    setVerdict({ ok: true, text: m.ok });
  };

  // ---------- 絵の上の丸印 ----------
  const here = useMemo(() => spotsAt(stage), [stage]);
  const at = (id: string) => here.find((s) => s.id === id);
  const marks: { id: string; x: number; y: number; r: number; look: 'need' | 'sel' | 'show'; label?: string }[] = [];
  const mark = (id: string, look: 'need' | 'sel' | 'show', label = true) => {
    const p = at(id);
    if (p && !marks.some((x) => x.id === id)) marks.push({ ...p, look, label: label ? spotById(id).name : undefined });
  };
  if (mode === 'guide') {
    if (info?.kind === 'spot') mark(info.id, 'sel');
    if (g.need && 'spot' in g.need && !stepOk) mark(g.need.spot, 'need', false);
    g.show?.forEach((id) => mark(id, 'show'));
  } else if (mode === 'practice') {
    if (won && m.kind === 'find') mark(m.ans, 'sel');
    if (ans.spot) mark(ans.spot, 'sel');
    if (info?.kind === 'spot') mark(info.id, 'sel');
  } else if (mode === 'test' && ans.spot) mark(ans.spot, 'sel', false);

  const actors = ACTORS.filter((a) => a.stage === stage);
  const showTimeline = mode === 'guide' || (q !== null && q.kind === 'when');

  if (mode === 'result') {
    const score = scoreOf(tests, answers);
    const passed = score >= PASS;
    const passes = progress.passes;
    const cleared = passes >= CLEAR_PASSES;
    const justCleared = passed && passes === CLEAR_PASSES;
    return (
      <main className="ov ov-result">
        {justCleared && (
          <section className="ov-clear" role="status">
            <span className="medal-big">
              <Helmet size={64} />
              <Sparkles />
            </span>
            <div>
              <h2>{lesson.chapter + 1}章クリア</h2>
              <p>
                確認テストに{CLEAR_PASSES}回合格しました。ホームの「{lesson.title}」にヘルメットがつきます。
              </p>
            </div>
          </section>
        )}
        <header>
          <h2>{passed ? '合格です' : 'もう少しです'}</h2>
          <strong>{score} 点</strong>
          <span className="ov-theme">合格は{PASS}点から（◎ 20点、△ 10点）</span>
          <span className="ov-passes" aria-label={`合格 ${Math.min(passes, CLEAR_PASSES)} / ${CLEAR_PASSES} 回`}>
            {Array.from({ length: CLEAR_PASSES }, (_, i) => (
              <i key={i} className={i < passes ? 'is-on' : undefined} />
            ))}
            <span>{cleared ? 'クリア済み' : `合格 ${passes} / ${CLEAR_PASSES} 回`}</span>
          </span>
        </header>
        {tests.map((t, i) => {
          const gr = grade(t, answers[i]);
          return (
            <section key={i} className="ov-card">
              <h3>
                <span className={MARK[gr].cls} role="img" aria-label={MARK[gr].label}>
                  {MARK[gr].mark}
                </span>
                {t.theme}
              </h3>
              <p className="ov-theme">
                {t.kind === 'which' ? `（${stageName(t.stage)}の絵）` : ''}
                {t.q}
              </p>
              <p className="ov-q">
                <strong>あなたの答え</strong>
                {'　'}
                {answerText(t, answers[i])}
              </p>
              {gr < 2 && (
                <p className="ov-q">
                  <strong>正しい答え</strong>
                  {'　'}
                  {rightText(t)}
                </p>
              )}
              <p>{t.ok}</p>
              {gr < 2 && (
                <button type="button" className="ov-btn" onClick={() => goMission(t.no)}>
                  演習 {lesson.missions[t.no].no} で見直す
                </button>
              )}
            </section>
          );
        })}
        <div className="ov-row">
          {cleared && next && (
            <button type="button" className="primary" onClick={next.go}>
              次の章へ：{next.title}
            </button>
          )}
          <button type="button" className={cleared ? 'ov-btn' : 'primary'} onClick={goTest}>
            {cleared ? 'もう一度受ける' : `次の5問を受ける（あと${CLEAR_PASSES - passes}回の合格でクリア）`}
          </button>
          <button type="button" className="ov-btn" onClick={onHome}>
            ホームに戻る
          </button>
        </div>
      </main>
    );
  }

  const infoBox =
    info && mode === 'guide' ? (
      <p key={info.id} className="ov-info">
        {info.kind === 'spot' ? (
          <>
            <strong>{spotById(info.id).name}</strong>
            {'　'}
            {spotText(spotById(info.id), stage)}
          </>
        ) : (
          <>
            <strong>{ROLES[ACTORS.find((a) => a.id === info.id)!.role].short}</strong>
            {'　'}
            {ACTORS.find((a) => a.id === info.id)!.doing}
          </>
        )}
      </p>
    ) : null;

  const reasons = q?.reasons && (
    <>
      <p className="ov-reason-q">{q.reasonQ}</p>
      {q.reasons.map((text, i) => (
        <button
          key={text}
          type="button"
          className="ov-reason"
          aria-pressed={ans.reason === i}
          onClick={() => {
            setAns((a) => ({ ...a, reason: i }));
            setVerdict(null);
          }}
        >
          {text}
        </button>
      ))}
    </>
  );

  const answerParts = q && (
    <div className="ov-answer">
      {q.kind === 'which' && (
        <div className="scene-stages" role="group" aria-label="時期">
          {STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              className="ov-reason"
              aria-pressed={ans.stage === s.id}
              onClick={() => {
                setAns((a) => ({ ...a, stage: s.id }));
                setVerdict(null);
              }}
            >
              {stageName(s.id)}
            </button>
          ))}
        </div>
      )}
      {q.kind === 'find' && (
        <p className="ov-answer-picks">
          {ans.spot ? `選んだ物：${mode === 'test' ? '絵の中の丸の所' : spotById(ans.spot).name}` : '絵の中の物を押して選んでください'}
        </p>
      )}
      {q.kind === 'when' && (
        <>
          <p className="ov-answer-picks">{ans.stage ? `決めた時期：${stageName(ans.stage)}` : '下の時期の列を動かして、決めてください'}</p>
          <button
            type="button"
            className="ov-btn"
            onClick={() => {
              setAns((a) => ({ ...a, stage }));
              setVerdict(null);
            }}
          >
            この時期（{stageName(stage)}）で決める
          </button>
        </>
      )}
      {reasons}
    </div>
  );

  // ガイドと演習の切り替え。演習から開いたガイドは、「演習」で元の問題に戻る
  const tabs = (
    <div className="scene-tabs" role="group" aria-label="ガイドと演習">
      <button type="button" aria-pressed={mode === 'guide'} onClick={() => mode !== 'guide' && openGuideFromPractice()}>
        ガイドで確かめる
      </button>
      <button type="button" aria-pressed={mode === 'practice'} onClick={() => mode !== 'practice' && backToPractice()}>
        {back ? `演習 ${mi + 1}` : '演習'}
      </button>
    </div>
  );

  let card;
  if (mode === 'guide') {
    const watch = !g.need;
    card = (
      <div className="ov-card">
        {(back || progress.seen) && tabs}
        <div className="ov-bars">
          {lesson.guide.map((x, i) => (
            <button
              key={x.title}
              type="button"
              aria-label={`ガイド ${i + 1}：${x.title}`}
              className={i <= step ? 'on' : undefined}
              onClick={() => goGuide(i)}
            />
          ))}
        </div>
        <div className="ov-guide-text" aria-live="polite">
          {g.need && !stepOk && <span className="ov-tag is-try">やってみよう</span>}
          {stepOk && <span className="ov-tag is-ok">できました</span>}
          <h2>{g.title}</h2>
          <p>
            <ClueText text={stepOk ? (g.done ?? '') : g.say} />
          </p>
        </div>
        {back ? (
          <button type="button" className="primary" onClick={backToPractice}>
            演習 {mi + 1} に戻る
          </button>
        ) : (
          g.last && (
            <button type="button" className="primary" onClick={() => goMission(firstOpen())}>
              演習を始める
            </button>
          )
        )}
        <div className="ov-row">
          <button type="button" className="ov-btn" disabled={step === 0} onClick={() => goGuide(step - 1)}>
            前へ
          </button>
          {!g.last && (stepOk || watch) && (
            <button type="button" className="primary ov-wide" onClick={() => goGuide(step + 1)}>
              次へ
            </button>
          )}
          {!g.last && !stepOk && !watch && (
            <button type="button" className="ov-link" onClick={() => goGuide(step + 1)}>
              とばす
            </button>
          )}
        </div>
      </div>
    );
  } else if (mode === 'practice') {
    const all = lesson.missions.every((x) => progress.cleared.includes(x.no));
    card = (
      <div className="ov-card">
        {tabs}
        <div className="ov-chips">
          {lesson.missions.map((x, i) => (
            <button
              key={x.no}
              type="button"
              aria-label={`問題${i + 1}`}
              aria-current={i === mi ? 'true' : undefined}
              className={progress.cleared.includes(x.no) ? 'is-done' : undefined}
              onClick={() => goMission(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div>
          <p className="ov-theme">{m.theme}</p>
          <h2>{m.title}</h2>
          <p className="ov-q">
            <ClueText text={m.q} />
          </p>
        </div>
        {hints > 0 && (
          <ol className="scene-hints">
            {m.hints.slice(0, hints).map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ol>
        )}
        {!won && misses > 0 && hints < m.hints.length && (
          <button type="button" className="ov-link" onClick={() => setHints((h) => h + 1)}>
            行き詰まったら、ヒントを見る
          </button>
        )}
        {!won && answerParts}
        {!won && (
          <button type="button" className="primary" onClick={judge}>
            判定する
          </button>
        )}
        {verdict && (
          <div className="ov-verdict" role="status">
            <h3 className={verdict.ok ? 'is-ok' : 'is-ng'}>{verdict.ok ? '◎ 正解' : '× もう一度'}</h3>
            <p>{verdict.text}</p>
            {won && m.clues && (
              <div className="scene-keys">
                <p className="scene-keys-title">決め手になった手がかり</p>
                {Object.entries(m.clues).map(([key, text]) => {
                  const got = clues.some((c) => c.key === key);
                  return (
                    <div key={key} className={got ? 'ov-clue is-hit' : 'ov-clue is-missed'}>
                      <span>
                        {clueName(key)}
                        {!got && '（見つけていなかった手がかり）'}
                      </span>
                      {text}
                    </div>
                  );
                })}
              </div>
            )}
            {won && mi < lesson.missions.length - 1 && (
              <button type="button" className="primary" onClick={() => goMission(mi + 1)}>
                次の問題へ
              </button>
            )}
            {won && all && (
              <>
                <p>
                  <strong>演習は全問クリアです。確認テストを受けられます。</strong>
                </p>
                <button type="button" className={mi < lesson.missions.length - 1 ? 'ov-btn' : 'primary'} onClick={goTest}>
                  確認テストを受ける
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  } else {
    const all = keep();
    const left = tests.filter((t, i) => !answered(t, all[i])).length;
    card = (
      <div className="ov-card">
        <div className="ov-chips">
          {tests.map((t, i) => (
            <button
              key={i}
              type="button"
              aria-label={`問題${i + 1}`}
              aria-current={i === qi ? 'true' : undefined}
              className={answered(t, all[i]) ? 'is-done' : undefined}
              onClick={() => goQuestion(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div>
          <h2>問題 {qi + 1}</h2>
          <p className="ov-q">{tq.q}</p>
        </div>
        {answerParts}
        <div className="ov-row">
          {qi < tests.length - 1 ? (
            <button type="button" className="primary" onClick={() => goQuestion(qi + 1)}>
              次の問題へ
            </button>
          ) : (
            <button type="button" className="primary" onClick={finish}>
              採点する
            </button>
          )}
          <span className="ov-theme">{left ? `未回答 ${left} 問` : '全問に回答しました'}</span>
        </div>
        <p className="ov-theme">正解かどうかは、最後にまとめて出ます。番号を押すと前の問題に戻れます。</p>
      </div>
    );
  }

  return (
    <>
      <main className="stage-area scene-lesson">
        <Scene
          mode="A"
          stage={STAGES[stage - 1]}
          actors={actors}
          trucks={[]}
          hazards={[]}
          found={EMPTY}
          reveal={false}
          editing={false}
          selectedId={info?.kind === 'actor' ? info.id : null}
          flow={null}
          focus={focus}
          focusKey={focusKey}
          quizTags={EMPTY}
          spots={here}
          spotMarks={marks}
          onSpot={pickSpot}
          onHit={() => {}}
          onPickActor={pickActor}
          onPickTruck={() => {}}
          onSelect={() => {}}
          onMove={() => {}}
          hint={mode === 'test' ? '絵の中の物を押して答えます。' : '絵の中の物や人を押すと、説明が出ます。'}
        />
        <div className="side">
          <div className="side-guide">{card}</div>
          {infoBox && <div className="ov-clues scene-info">{infoBox}</div>}
          {mode === 'practice' && (
            <div className="ov-clues scene-info scene-clues" aria-live="polite">
              <h3 className="scene-clues-title">
                <span aria-hidden="true">🔍</span> 集めた手がかり
                {m.clues && (
                  // 見つけた数は数字で出さず、丸の色だけで「まだありそう」を感じさせる
                  <span className="scene-clue-dots" aria-hidden="true">
                    {Object.keys(m.clues).map((key) => (
                      <i key={key} className={clues.some((c) => c.key === key) ? 'is-on' : undefined} />
                    ))}
                  </span>
                )}
              </h3>
              {clues.length === 0 ? (
                <p className="scene-clues-empty">絵の中の物や人を押して、手がかりを探そう。</p>
              ) : (
                <>
                  {clues
                    .filter((c) => c.hit)
                    .map((c) => (
                      <div key={c.key} className={c === clues[0] ? 'ov-clue is-hit is-new' : 'ov-clue is-hit'}>
                        <span>
                          <b className="scene-clue-tag">手がかり</b>
                          {c.name}
                        </span>
                        {c.text}
                      </div>
                    ))}
                  {clues
                    .filter((c) => !c.hit)
                    .map((c) => (
                      <div key={c.key} className={c === clues[0] ? 'ov-clue is-memo is-new' : 'ov-clue is-memo'}>
                        <span>{c.name}</span>
                        {c.text}
                      </div>
                    ))}
                </>
              )}
            </div>
          )}
        </div>
      </main>
      {showTimeline && <Timeline value={stage} onChange={changeStage} />}
    </>
  );
}

const EMPTY = new Set<string>();

function scoreOf(tests: SceneQ[], answers: Ans[]) {
  return Math.round((tests.reduce((n, t, i) => n + grade(t, answers[i]), 0) * 50) / tests.length);
}
