import { Helmet, Sparkles } from '../learn/Helmet';
import { PASS, passesOf } from './content';
import type { OvState } from './engine';
import { answerText, grade, rightText, scoreOf } from './engine';

interface Props {
  s: OvState;
  /** 間違えた問題を演習で見直す。chapter はその問題が出た章 */
  onMission: (chapter: number, i: number) => void;
  onRetry: () => void;
  onHome: () => void;
  /** 次の章。最後の章なら null */
  next: { title: string; label?: string; go: () => void } | null;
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
  const need = passesOf(s.course);
  const cleared = passes >= need;
  const final = s.course.id === 'final';
  // ちょうど今回でクリアしたときだけ、ヘルメットを大きく見せる
  const justCleared = passed && passes === need;
  const point = Math.round(100 / s.tests.length);
  return (
    <>
      {justCleared && (
        <section className="ov-clear" role="status">
          <span className="medal-big">
            <Helmet size={64} />
            <Sparkles />
          </span>
          <div>
            <h2>{final ? '総合テスト合格' : `${s.course.chapter + 1}章クリア`}</h2>
            <p>
              {final
                ? 'すべての章を修了しました。ホームの「総合テスト」にヘルメットがつきます。'
                : `確認テストに${need}回合格しました。ホームの「${s.course.title}」にヘルメットがつきます。`}
            </p>
          </div>
        </section>
      )}
      <header>
        <h2>{passed ? '合格です' : 'もう少しです'}</h2>
        <strong>{score} 点</strong>
        <span className="ov-theme">合格は{PASS}点から（◎ {point}点、△ {point / 2}点）</span>
        {final ? (
          cleared && <span className="ov-passes">修了済み</span>
        ) : (
          <span className="ov-passes" aria-label={`合格 ${Math.min(passes, need)} / ${need} 回`}>
            {Array.from({ length: need }, (_, i) => (
              <i key={i} className={i < passes ? 'is-on' : undefined} />
            ))}
            <span>{cleared ? 'クリア済み' : `合格 ${passes} / ${need} 回`}</span>
          </span>
        )}
      </header>
      {s.tests.map((t, i) => {
        const g = grade(t, s.answers[i]);
        const from = t.from ?? s.course;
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
              <button type="button" className="ov-btn" onClick={() => onMission(from.chapter, t.back)}>
                {t.from ? `${from.chapter + 1}章の` : ''}演習 {from.missions[t.back].no} で見直す
              </button>
            )}
          </section>
        );
      })}
      <div className="ov-row">
        {cleared && next && (
          <button type="button" className="primary" onClick={next.go}>
            {next.label ?? `次の章へ：${next.title}`}
          </button>
        )}
        <button type="button" className={cleared ? 'ov-btn' : 'primary'} onClick={onRetry}>
          {cleared || final ? 'もう一度受ける' : `次の${s.tests.length}問を受ける（あと${need - passes}回の合格でクリア）`}
        </button>
        <button type="button" className="ov-btn" onClick={onHome}>
          ホームに戻る
        </button>
      </div>
    </>
  );
}
