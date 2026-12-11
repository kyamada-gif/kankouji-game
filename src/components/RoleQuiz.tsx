import type { Stage } from '../types';
import type { Actor } from '../data/actors';
import type { RoleId } from '../data/roles';
import { ROLES } from '../data/roles';
import type { QuizResult } from '../learn/quiz';
import { quizKey, quizRoles } from '../learn/quiz';

interface Props {
  stage: Stage;
  actors: Actor[];
  solved: Set<string>;
  /** 今の問題（null なら全部正解） */
  current: RoleId | null;
  result: QuizResult;
  hints: number;
  onHint: () => void;
  onNext: () => void;
  onSkip: () => void;
  onNextStage: (() => void) | null;
  onFree: () => void;
}

/** A. 職種マップの問題：「この人はどこ？」を断面図から探す */
export function RoleQuiz({ stage, actors, solved, current, result, hints, onHint, onNext, onSkip, onNextStage, onFree }: Props) {
  const roles = quizRoles(stage.id);
  const count = roles.filter((r) => solved.has(quizKey(stage.id, r))).length;
  const done = count === roles.length;
  const picked = result ? actors.find((a) => a.id === result.actorId) : undefined;

  return (
    <aside className="panel">
      <p className="eyebrow">A. 職種マップ ・ 問題</p>
      <h2>{stage.name}</h2>

      <div className={done ? 'progress is-done' : 'progress'}>
        <strong>
          {count} / {roles.length}
        </strong>
        <span>{done ? 'この時期の人をすべて見つけました' : '見つけた職種の数'}</span>
      </div>

      {result?.ok && picked ? (
        <section className="quiz-card is-ok">
          <p className="quiz-verdict">○ 正解！</p>
          <h3>{ROLES[picked.role].name}</h3>
          <p className="quiz-doing">{picked.doing}</p>
          <dl className="quiz-spot">
            <div>
              <dt>服装・装備</dt>
              <dd>{ROLES[picked.role].spot.gear}</dd>
            </div>
            <div>
              <dt>持っている道具</dt>
              <dd>{ROLES[picked.role].spot.tools}</dd>
            </div>
          </dl>
          {!done && (
            <button type="button" className="primary" onClick={onNext}>
              次の問題へ →
            </button>
          )}
        </section>
      ) : current ? (
        <section className="quiz-card">
          <p className="quiz-q">
            <strong>「{ROLES[current].name}」</strong>はどこ？
          </p>
          <p className="howto">断面図の中から、この人を押してください。名札は正解すると出ます。</p>
          {result && !result.ok && picked && (
            <p className="quiz-verdict is-ng">× それは「{picked.role === 'me' ? '管工事の施工管理（あなた）' : ROLES[picked.role].name}」です。</p>
          )}
          {hints > 0 && (
            <dl className="quiz-spot">
              <div>
                <dt>ヒント1：服装・装備</dt>
                <dd>{ROLES[current].spot.gear}</dd>
              </div>
              {hints > 1 && (
                <div>
                  <dt>ヒント2：持っている道具</dt>
                  <dd>{ROLES[current].spot.tools}</dd>
                </div>
              )}
              {hints > 2 && (
                <div>
                  <dt>ヒント3：作業の様子</dt>
                  <dd>{ROLES[current].spot.work}</dd>
                </div>
              )}
            </dl>
          )}
          <div className="quiz-actions">
            {hints < 3 && (
              <button type="button" onClick={onHint}>
                ヒントを見る（{hints + 1}/3）
              </button>
            )}
            <button type="button" onClick={onSkip}>
              あとで解く
            </button>
          </div>
        </section>
      ) : null}

      {done && (
        <section className="quiz-card is-ok">
          <p className="quiz-verdict">この時期はクリア！</p>
          {onNextStage ? (
            <button type="button" className="primary" onClick={onNextStage}>
              次の時期へ →
            </button>
          ) : (
            <p className="howto">全部の時期を見ました。おつかれさまでした。</p>
          )}
        </section>
      )}

      <p className="quiz-free">
        <button type="button" onClick={onFree}>
          名札を出して自由に見る
        </button>
      </p>
    </aside>
  );
}
