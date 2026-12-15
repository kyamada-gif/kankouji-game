import { useState } from 'react';
import { Helmet, Sparkles } from '../learn/Helmet';
import { CLEAR_PASSES, PASS } from '../overview/content';
import type { Progress } from '../overview/progress';
import type { Axis, Board, LessonContent, LessonQ, Mark, MarkLook } from './types';

export type LessonMode = 'guide' | 'practice' | 'test' | 'result';

interface Props {
  chapter: number;
  title: string;
  content: LessonContent;
  board: Board;
  progress: Progress;
  onProgress: (p: Progress) => void;
  /** 開いたときの画面と、演習の問題 */
  start: { mode: LessonMode; mi?: number };
  onHome: () => void;
  /** 次の章。最後の章なら null */
  next: { title: string; go: () => void } | null;
  /** ヘッダーに出す「今どこか」 */
  onWhere: (where: { mode: LessonMode; count?: string }) => void;
}

interface Ans {
  /** find：押した物 */
  thing: string | null;
  /** which：選んだ選択肢、when：決めた軸 */
  pick: string | null;
  reason: number | null;
}
const blank = (): Ans => ({ thing: null, pick: null, reason: null });

const shuffled = <T,>(xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** テーマごとに1問ずつ。理由の選択肢の順もまぜる */
function pickTests(pool: LessonQ[]): LessonQ[] {
  const themes = [...new Set(pool.map((t) => t.theme))];
  return themes.map((theme) => {
    const list = pool.filter((t) => t.theme === theme);
    const t = list[Math.floor(Math.random() * list.length)];
    if (!t.reasons) return t;
    const order = shuffled(t.reasons.map((_, i) => i));
    return { ...t, reasons: order.map((i) => t.reasons![i]), reasonAns: order.indexOf(t.reasonAns!) };
  });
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

const MARK = [
  { mark: '×', cls: 'is-ng', label: '不正解' },
  { mark: '△', cls: 'is-half', label: '一部正解' },
  { mark: '◎', cls: 'is-ok', label: '正解' },
];

/**
 * 絵や図の上で、ガイド・演習・確認テストを進める章。
 * 物を押すと説明や手がかりが出て（演習まで）、答えは「物を押す」「選ぶ」「軸を合わせる」で答える
 */
export function LessonView({ chapter, title, content, board, progress, onProgress, start, onHome, next, onWhere }: Props) {
  const { GUIDE: guide, MISSIONS: missions, TEST: pool } = content;
  const firstOpen = () =>
    Math.max(
      0,
      missions.findIndex((x) => !progress.cleared.includes(x.no)),
    );

  const [mode, setModeRaw] = useState<LessonMode>(start.mode);
  const [step, setStep] = useState(0);
  const [stepOk, setStepOk] = useState(false);
  const [mi, setMi] = useState(start.mi ?? firstOpen());
  const [ans, setAns] = useState<Ans>(blank);
  const [info, setInfo] = useState<string | null>(null);
  /** 演習で集めた手がかり。新しいものが上 */
  const [clues, setClues] = useState<Clue[]>([]);
  const [verdict, setVerdict] = useState<{ ok: boolean; text: string } | null>(null);
  const [hints, setHints] = useState(0);
  /** 判定で間違えた回数。ヒントは、間違えたあとにだけ出す */
  const [misses, setMisses] = useState(0);
  const [tests, setTests] = useState<LessonQ[]>(() => (start.mode === 'test' ? pickTests(pool) : []));
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState<Ans[]>(() => tests.map(blank));
  const [focusKey, setFocusKey] = useState('start');
  /** 演習の途中でガイドを開いたときの、戻り先（答えや手がかりはそのまま残す） */
  const [back, setBack] = useState<{ axis: Axis } | null>(null);

  const g = guide[step];
  const m = missions[mi];
  const tq = tests[qi];
  const q: LessonQ | null = mode === 'practice' ? m : mode === 'test' ? tq : null;
  const won = mode === 'practice' && !!verdict?.ok;

  const [axis, setAxisRaw] = useState<Axis>(
    start.mode === 'guide' ? guide[0].axis : start.mode === 'practice' ? m.axis : (tests[0]?.axis ?? board.axes[0].key),
  );
  const focus = mode === 'guide' ? (g.focus ?? null) : null;

  // ---------- 答えの判定 ----------
  const optionsOf = (x: LessonQ) => (x.kind === 'which' ? (x.options ?? board.axes) : []);
  const mainOk = (x: LessonQ, a: Ans) =>
    x.kind === 'find'
      ? !!a.thing && (a.thing === x.ans || !!x.alt?.includes(a.thing))
      : x.kind === 'which'
        ? a.pick === x.ans
        : !!a.pick && board.match(a.pick, x.ans);
  const grade = (x: LessonQ, a: Ans): 0 | 1 | 2 => {
    const main = mainOk(x, a);
    const reason = !x.reasons || a.reason === x.reasonAns;
    if (main && reason) return 2;
    return main || (x.reasons && reason) ? 1 : 0;
  };
  const answered = (x: LessonQ, a: Ans) => (x.kind === 'find' ? !!a.thing : !!a.pick) && (!x.reasons || a.reason !== null);
  const mainText = (x: LessonQ, key: string | null) => {
    if (!key) return '未回答';
    if (x.kind === 'find') return board.name(key, x.axis);
    if (x.kind === 'which') return optionsOf(x).find((o) => o.key === key)?.label ?? key;
    return board.axisLabel(key);
  };
  const answerText = (x: LessonQ, a: Ans) => {
    const main = mainText(x, x.kind === 'find' ? a.thing : a.pick);
    return x.reasons ? `${main}\n${x.reasonQ} ${a.reason === null ? '未回答' : x.reasons[a.reason]}` : main;
  };
  const rightText = (x: LessonQ) => {
    const main = mainText(x, x.ans);
    return x.reasons ? `${main}\n${x.reasonQ} ${x.reasons[x.reasonAns!]}` : main;
  };
  const scoreOf = (ts: LessonQ[], as: Ans[]) => Math.round((ts.reduce((n, t, i) => n + grade(t, as[i]), 0) * 50) / ts.length);

  /** ヘッダーの「今どこか」。演習のクリア数はヘッダーの側で数える */
  const where = (md: LessonMode, extra?: { qi?: number; tests?: LessonQ[] }) => {
    const n = extra?.tests?.length ?? tests.length;
    onWhere({ mode: md, count: md === 'test' ? `${(extra?.qi ?? qi) + 1} / ${n} 問目` : undefined });
  };

  // ---------- 画面の行き来 ----------
  const goGuide = (i: number) => {
    const s = guide[i];
    setModeRaw('guide');
    setStep(i);
    setStepOk(false);
    setAxisRaw(s.axis);
    setInfo(null);
    setFocusKey(`g${i}-${Date.now()}`);
    if (s.last && !progress.seen) onProgress({ ...progress, seen: true });
    where('guide');
  };
  const openGuideFromPractice = () => {
    setBack({ axis });
    // 選ぶ問題（which）では答えが見えてしまうので、前に見ていたステップを開く。ほかは、その問題に合うステップ
    const at = m.guide ?? guide.findIndex((x) => x.axis === m.axis);
    goGuide(m.kind === 'which' || at < 0 ? step : at);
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
    setAxisRaw(missions[i].axis);
    setFocusKey(`m${i}-${Date.now()}`);
    where('practice');
  };
  const backToPractice = () => {
    if (!back) return goMission(firstOpen());
    setModeRaw('practice');
    setAxisRaw(back.axis);
    setInfo(null);
    setBack(null);
    setFocusKey(`b-${Date.now()}`);
    where('practice');
  };
  const goTest = () => {
    const picked = pickTests(pool);
    setModeRaw('test');
    setTests(picked);
    setAnswers(picked.map(blank));
    setQi(0);
    setAns(blank());
    setInfo(null);
    setAxisRaw(picked[0].axis);
    setFocusKey(`t-${Date.now()}`);
    where('test', { qi: 0, tests: picked });
  };
  const keep = () => answers.map((a, i) => (i === qi ? ans : a));
  const goQuestion = (i: number) => {
    const all = keep();
    setAnswers(all);
    setQi(i);
    setAns(all[i]);
    setAxisRaw(tests[i].kind === 'when' && all[i].pick ? all[i].pick! : tests[i].axis);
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

  // ---------- 絵や図の操作 ----------
  /** この問題の手がかりのうち、今の軸でこの物に当たるもの */
  const clueKey = (id: string) =>
    // 「id@軸」の手がかりを、軸のない手がかりより先に見る
    Object.keys(m.clues ?? {})
      .sort((x, y) => Number(y.includes('@')) - Number(x.includes('@')))
      .find((k) => {
        const [kid, pat] = k.split('@');
        return kid === id && (!pat || board.match(axis, pat));
      }) ?? null;
  const clueName = (key: string) => {
    const [id, pat] = key.split('@');
    return board.name(id, pat ?? m.axis);
  };
  const collect = (id: string) => {
    // この問題の手がかりがあれば、そちらを出す。なければ、物のふつうの説明
    const hk = clueKey(id);
    const c: Clue = hk
      ? { key: hk, name: clueName(hk), text: m.clues![hk], hit: true }
      : { key: `${id}@${axis}`, name: board.name(id, axis), text: board.text(id, axis), hit: false };
    setClues((cs) => [c, ...cs.filter((x) => x.key !== c.key)]);
  };
  const pick = (id: string) => {
    if (mode === 'guide') {
      setInfo(id);
      if (g.need && 'thing' in g.need && g.need.thing === id) setStepOk(true);
      return;
    }
    if (mode === 'practice') {
      setInfo(id);
      collect(id);
      if (won) return;
      if (m.kind === 'find') {
        setAns((a) => ({ ...a, thing: id }));
        setVerdict(null);
      }
      return;
    }
    if (mode === 'test' && tq.kind === 'find') setAns((a) => ({ ...a, thing: id }));
  };
  const setAxis = (a: Axis) => {
    setAxisRaw(a);
    setInfo(null);
    if (mode === 'guide' && g.need && 'axis' in g.need && board.match(a, g.need.axis)) setStepOk(true);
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
            ? `${board.place}の中の${board.thingWord}を押して、答えを選んでください。`
            : m.kind === 'which'
              ? '選択肢から1つ選んでください。'
              : `${board.axisWord}を合わせて、「この${board.axisWord}で決める」を押してください。`,
      });
    if (!mainOk(m, ans)) {
      const key = m.kind === 'find' ? ans.thing! : ans.pick!;
      const ng = m.ng?.[key] ?? (m.kind === 'when' ? Object.entries(m.ng ?? {}).find(([k]) => board.match(key, k))?.[1] : undefined);
      return miss({ ok: false, text: ng ?? `もう一度、${board.place}をよく見て、手がかりを探してみよう。` });
    }
    if (m.reasons && ans.reason !== m.reasonAns) return miss({ ok: false, text: `答えは合っています。「${m.reasonQ}」を、もう一度考えてみよう。` });
    if (!progress.cleared.includes(m.no)) onProgress({ ...progress, cleared: [...progress.cleared, m.no] });
    setVerdict({ ok: true, text: m.ok });
  };

  // ---------- 丸印 ----------
  const marks: Mark[] = [];
  const mark = (id: string | null | undefined, look: MarkLook, label = true) => {
    if (id && !marks.some((x) => x.id === id)) marks.push({ id, look, label });
  };
  if (mode === 'guide') {
    mark(info, 'sel');
    if (g.need && 'thing' in g.need && !stepOk) mark(g.need.thing, 'need', false);
    g.show?.forEach((id) => mark(id, 'show'));
  } else if (mode === 'practice') {
    if (won && m.kind === 'find') mark(m.ans, 'sel');
    mark(ans.thing, 'sel');
    mark(info, 'sel');
  } else if (mode === 'test') mark(ans.thing, 'sel', false);

  const axisOpen = mode === 'guide' || (q !== null && (q.kind === 'when' || (q.kind === 'find' && !!q.open)));

  if (mode === 'result') {
    const score = scoreOf(tests, answers);
    const passed = score >= PASS;
    const passes = progress.passes;
    const cleared = passes >= CLEAR_PASSES;
    const justCleared = passed && passes === CLEAR_PASSES;
    const per = Math.round(100 / tests.length);
    return (
      <main className="ov ov-result">
        {justCleared && (
          <section className="ov-clear" role="status">
            <span className="medal-big">
              <Helmet size={64} />
              <Sparkles />
            </span>
            <div>
              <h2>{chapter + 1}章クリア</h2>
              <p>
                確認テストに{CLEAR_PASSES}回合格しました。ホームの「{title}」にヘルメットがつきます。
              </p>
            </div>
          </section>
        )}
        <header>
          <h2>{passed ? '合格です' : 'もう少しです'}</h2>
          <strong>{score} 点</strong>
          <span className="ov-theme">
            合格は{PASS}点から（◎ {per}点、△ {Math.round(per / 2)}点）
          </span>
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
                {t.kind === 'which' && board.axes === (t.options ?? board.axes) ? `（${board.axisLabel(t.axis)}の${board.place}）` : ''}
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
              {gr < 2 && missions[t.no] && (
                <button type="button" className="ov-btn" onClick={() => goMission(t.no)}>
                  演習 {missions[t.no].no} で見直す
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
            {cleared ? 'もう一度受ける' : `次の${tests.length}問を受ける（あと${CLEAR_PASSES - passes}回の合格でクリア）`}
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
      <p key={info} className="ov-info">
        <strong>{board.name(info, axis)}</strong>
        {'　'}
        {board.text(info, axis)}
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
        <div className="scene-stages" role="group" aria-label="選択肢">
          {optionsOf(q).map((o) => (
            <button
              key={o.key}
              type="button"
              className="ov-reason"
              aria-pressed={ans.pick === o.key}
              onClick={() => {
                setAns((a) => ({ ...a, pick: o.key }));
                setVerdict(null);
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      {q.kind === 'find' && (
        <p className="ov-answer-picks">
          {ans.thing
            ? `選んだ物：${mode === 'test' ? `${board.place}の中の丸の所` : board.name(ans.thing, axis)}`
            : `${board.place}の中の${board.thingWord}を押して選んでください`}
        </p>
      )}
      {q.kind === 'when' && (
        <>
          <p className="ov-answer-picks">
            {ans.pick ? `決めた${board.axisWord}：${board.axisLabel(ans.pick)}` : `${board.axisWord}を合わせて、決めてください`}
          </p>
          <button
            type="button"
            className="ov-btn"
            onClick={() => {
              setAns((a) => ({ ...a, pick: axis }));
              setVerdict(null);
            }}
          >
            この{board.axisWord}（{board.axisLabel(axis)}）で決める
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
          {guide.map((x, i) => (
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
    const all = missions.every((x) => progress.cleared.includes(x.no));
    card = (
      <div className="ov-card">
        {tabs}
        <div className="ov-chips">
          {missions.map((x, i) => (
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
            {won && mi < missions.length - 1 && (
              <button type="button" className="primary" onClick={() => goMission(mi + 1)}>
                次の問題へ
              </button>
            )}
            {won && all && (
              <>
                <p>
                  <strong>演習は全問クリアです。確認テストを受けられます。</strong>
                </p>
                <button type="button" className={mi < missions.length - 1 ? 'ov-btn' : 'primary'} onClick={goTest}>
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

  const side = (
    <>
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
            <p className="scene-clues-empty">{board.place}の中の{board.thingWord}を押して、手がかりを探そう。</p>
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
    </>
  );

  const View = board.View;
  return (
    <View
      axis={axis}
      setAxis={setAxis}
      axisOpen={axisOpen}
      marks={marks}
      onPick={pick}
      focus={focus}
      focusKey={focusKey}
      hint={mode === 'test' ? `${board.place}の中の${board.thingWord}を押して答えます。` : `${board.place}の中の${board.thingWord}を押すと、説明が出ます。`}
      side={side}
    />
  );
}
