import { AnswerParts, Chips } from './AnswerParts';
import type { TestItem } from './content';
import type { OvState } from './engine';
import { finishTest, goQuestion, isAnswered, keptAnswers, undo } from './engine';
import type { Act } from './OverviewView';

export function TestPanel({ s, act, item }: { s: OvState; act: Act; item: TestItem }) {
  const answers = keptAnswers(s);
  const done = (i: number) => isAnswered(s.tests[i], answers[i]);
  const left = s.tests.filter((_, i) => !done(i)).length;
  return (
    <div className="ov-card">
      <Chips count={s.tests.length} current={s.qi} done={done} doneLabel="回答済み" onPick={(i) => act((c) => goQuestion(c, i))} />
      <div>
        <h2>問題 {s.qi + 1}</h2>
        {item.from && (
          <p className="ov-theme">
            {item.from.chapter + 1}章 {item.from.title}のマップ
          </p>
        )}
        <p className="ov-q">{item.q}</p>
      </div>
      <div className="ov-answer">
        <AnswerParts s={s} act={act} m={item} />
        <button type="button" className="ov-link" onClick={() => act(undo)}>
          1つ戻す
        </button>
      </div>
      <div className="ov-row">
        {s.qi < s.tests.length - 1 ? (
          <button type="button" className="primary" onClick={() => act((c) => goQuestion(c, c.qi + 1))}>
            次の問題へ
          </button>
        ) : (
          <button type="button" className="primary" onClick={() => act(finishTest)}>
            採点する
          </button>
        )}
        <span className="ov-theme">{left ? `未回答 ${left} 問` : '全問に回答しました'}</span>
      </div>
      <p className="ov-theme">正解かどうかは、最後にまとめて出ます。番号を押すと前の問題に戻れます。</p>
    </div>
  );
}
