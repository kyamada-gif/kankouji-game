import type { SiteTask } from './siteTasks';

interface Props {
  task: SiteTask;
  /** ここまでに数えた数 */
  count: number;
  onPractice: () => void;
}

/** 「現場で見る」の課題カード。右の列の一番上に置き、下の説明パネルと一緒に使う */
export function SiteCard({ task, count, onPractice }: Props) {
  const done = count >= task.goal;
  return (
    <div className="side-guide">
      <div className="ov-card site-card">
        <div className="side-guide-text" aria-live="polite">
          <span className={done ? 'ov-tag is-ok' : 'ov-tag is-try'}>{done ? 'できました' : '現場で見る'}</span>
          <h2>{task.title}</h2>
          <p>{done ? task.done : task.say}</p>
        </div>
        <div className="site-dots" role="img" aria-label={`${Math.min(count, task.goal)} / ${task.goal}`}>
          {Array.from({ length: task.goal }, (_, i) => (
            <i key={i} className={i < count ? 'is-on' : undefined} />
          ))}
        </div>
        <div className="ov-row">
          {done ? (
            <button type="button" className="primary ov-wide" onClick={onPractice}>
              演習を始める
            </button>
          ) : (
            <button type="button" className="ov-link" onClick={onPractice}>
              とばして演習へ
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
