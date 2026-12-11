import { Helmet } from '../learn/Helmet';
import { CLEAR_PASSES, PASS } from './content';
import type { OvState } from './engine';
import { answerText, grade, rightText, scoreOf } from './engine';

interface Props {
  s: OvState;
  onMission: (i: number) => void;
  onRetry: () => void;
  onHome: () => void;
  /** 次の章。最後の章なら null */
  next: { title: string; go: () => void } | null;
}

const MARK = [
  { mark: '×', cls: 'is-ng', label: '不正解' },
  { mark: '△', cls: 'is-half', label: '一部正解' },
  { mark: '◎', cls: 'is-ok', label: '正解' },
];

export function ResultView({ s, onMission, onRetry, onHome, next }: Props) {
  const score = scoreOf(s.tests, s.answers);
  const passed = score >= PASS;
  const passes = s.progress.passes;
  const cleared = passes >= CLEAR_PASSES;
  // ちょうど今回でクリアしたときだけ、ヘルメットを大きく見せる
  const justCleared = passed && passes === CLEAR_PASSES;
  return (
    <>
      {justCleared && (
        <section className="ov-clear" role="status">
          <Helmet size={72} />
          <div>
            <h2>{s.course.chapter + 1}章クリア</h2>
            <p>
              確認テストに{CLEAR_PASSES}回合格しました。ホームの「{s.course.title}」にヘルメットがつきます。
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
      {s.tests.map((t, i) => {
        const g = grade(t, s.answers[i]);
        return (
          <section key={t.q} className="ov-card">
            <h3>
              <span className={MARK[g].cls} role="img" aria-label={MARK[g].label}>
                {MARK[g].mark}
              </span>
              {t.theme}
            </h3>
            <p className="ov-theme">{t.q}</p>
            <p className="ov-q">
              <strong>あなたの答え</strong>
              {'　'}
              {answerText(t, s.answers[i])}
            </p>
            {g < 2 && (
              <p className="ov-q">
                <strong>正しい答え</strong>
                {'　'}
                {rightText(t)}
              </p>
            )}
            <p>{t.why}</p>
            {g < 2 && (
              <button type="button" className="ov-btn" onClick={() => onMission(t.back)}>
                演習 {s.course.missions[t.back].no} で見直す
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
        <button type="button" className={cleared ? 'ov-btn' : 'primary'} onClick={onRetry}>
          {cleared ? 'もう一度受ける' : `次の5問を受ける（あと${CLEAR_PASSES - passes}回の合格でクリア）`}
        </button>
        <button type="button" className="ov-btn" onClick={onHome}>
          ホームに戻る
        </button>
      </div>
    </>
  );
}
