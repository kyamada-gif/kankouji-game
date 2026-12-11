import { AnswerParts, Chips } from './AnswerParts';
import type { OvState } from './engine';
import { allCleared, endHowto, goHowto, goMission, goTest, isCleared, judge, nextLesson, seekClues, startAnswer, undo } from './engine';
import { LessonCard } from './LessonCard';
import { isRevealed } from './lines';
import { NODES, name } from './map';
import type { Act } from './OverviewView';

/** 問題文の下の、言葉の意味 → ヒント → 手がかり */
function Helps({ s, act }: { s: OvState; act: Act }) {
  const m = s.course.missions[s.mi];
  const words = s.course.words[m.no];
  const won = !!s.result?.ok;
  return (
    <div className="ov-helps">
      {words && (
        <button type="button" className="ov-link" aria-expanded={s.words} onClick={() => act((c) => ({ ...c, words: !c.words }))}>
          {s.words ? '言葉の意味を閉じる' : '言葉の意味を見る'}
        </button>
      )}
      {s.words &&
        words?.map(([word, meaning]) => (
          <p key={word}>
            <strong>{word}</strong>
            {'　'}
            {meaning}
          </p>
        ))}
      {m.no === s.course.lessonMission && (
        <button type="button" className="ov-link" onClick={() => act((c) => ({ ...c, lesson: 0 }))}>
          一括発注と分離発注の図を見る
        </button>
      )}
      {m.hints.slice(0, s.hints).map((h, i) => (
        <p key={h}>
          <strong className="ov-hint">ヒント{i + 1}</strong>
          {'　'}
          {h}
        </p>
      ))}
      {!won && (s.hints === 0 || (s.hints === 1 && s.tries > 0)) && (
        <button type="button" className="ov-link" onClick={() => act((c) => ({ ...c, hints: c.hints + 1 }))}>
          {s.hints === 0 ? 'ヒントを見る' : 'もう1つヒントを見る'}
        </button>
      )}
      {!won && s.hints === 1 && s.tries === 0 && <p className="ov-theme">次のヒントは、一度答えてみると開きます</p>}
      {!won && Object.keys(m.clues).length > 0 && (
        <button type="button" className="ov-link" onClick={() => act(seekClues)}>
          手がかりを探す
        </button>
      )}
      {!won && s.seek && !s.answering && <p role="status">マップの会社や人をクリックすると、話が聞けます。</p>}
    </div>
  );
}

/** 問題1の前の「使い方」。マップを1回押して、説明が出ることを知る */
function Howto({ s, act }: { s: OvState; act: Act }) {
  const tried = s.info !== null;
  return (
    <>
      <div>
        <h2>マップを押すと、説明や話が出ます</h2>
        <p className="ov-q">
          {tried
            ? `${name(s.info!)}の説明が、下に出ました。問題によっては、現場の人の話や書類も出てきます。答えに迷ったら、これを手がかりに考えましょう。`
            : 'まずは、マップの会社を1つ押してみましょう。'}
        </p>
      </div>
      {tried && (
        <button type="button" className="primary" onClick={() => act(endHowto)}>
          問題1へ
        </button>
      )}
    </>
  );
}

export function PracticePanel({ s, act }: { s: OvState; act: Act }) {
  const MISSIONS = s.course.missions;
  const m = MISSIONS[s.mi];
  const res = s.result;
  const won = !!res?.ok;
  const heard = s.progress.found[m.no] ?? [];
  const total = Object.keys(m.clues).length;
  return (
    <>
      <div className="ov-card">
        <Chips
          count={MISSIONS.length}
          current={s.mi}
          done={(i) => isCleared(s.progress, MISSIONS[i].no)}
          doneLabel="クリア"
          onPick={(i) => act((c) => goMission(c, i))}
          intro={
            s.course.howto
              ? {
                  current: s.howto,
                  done: s.progress.howto,
                  onPick: () => act(goHowto),
                }
              : undefined
          }
        />
        {s.howto ? (
          <Howto s={s} act={act} />
        ) : s.lesson !== null ? (
          <LessonCard index={s.lesson} onTab={(lesson) => act((c) => ({ ...c, lesson }))} onNext={() => act(nextLesson)} />
        ) : (
          <>
            <div>
              <h2>{m.title}</h2>
              <p className="ov-q">{m.q}</p>
            </div>
            <Helps s={s} act={act} />
            {!won && !s.answering && (
              <button type="button" className="primary" onClick={() => act(startAnswer)}>
                マップで回答する
              </button>
            )}
            {!won && s.answering && (
              <div className="ov-answer">
                <AnswerParts s={s} act={act} m={m} />
                <div className="ov-row">
                  <button type="button" className="primary" onClick={() => act(judge)}>
                    判定する
                  </button>
                  <button type="button" className="ov-btn" onClick={() => act(undo)}>
                    1つ戻す
                  </button>
                </div>
              </div>
            )}
            {res && (
              <div className="ov-verdict" role="status">
                <h3 className={won ? 'is-ok' : res.skip ? undefined : 'is-ng'}>{res.head}</h3>
                {isRevealed(s) && <p className="ov-theme">{m.no === 1 ? 'マップに答えの流れを表示しています' : 'マップに新しい線が加わりました'}</p>}
                <p>{res.text}</p>
                {won && s.mi < MISSIONS.length - 1 && (
                  <button type="button" className="primary" onClick={() => act((c) => goMission(c, c.mi + 1))}>
                    次の問題へ
                  </button>
                )}
                {won && allCleared(s.progress, s.course) && (
                  <>
                    <p>
                      <strong>演習は全問クリアです。確認テストを受けられます。</strong>
                    </p>
                    <button type="button" className={s.mi < MISSIONS.length - 1 ? 'ov-btn' : 'primary'} onClick={() => act(goTest)}>
                      確認テストを受ける
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {s.lesson === null && (s.info || total > 0) && (
        <div className="ov-clues" aria-live="polite">
          {s.info && (
            <p key={s.info} className={s.howto ? 'ov-info is-spot' : 'ov-info'}>
              <strong>{name(s.info)}</strong>
              {'　'}
              {NODES[s.info].i}
            </p>
          )}
          {total > 0 && (
            <p className="ov-theme">
              集めた手がかり {heard.length} / {total}
            </p>
          )}
          {heard.map((id) => (
            <div key={id} className="ov-clue">
              <span>{name(id)}</span>
              {m.clues[id]}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
