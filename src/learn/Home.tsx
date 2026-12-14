import { Defs } from '../scene/Defs';
import type { ScreenName } from './chapters';
import { CHAPTERS } from './chapters';
import { THUMBS } from './chapterThumbs';
import { passesOf } from '../overview/content';
import { Gauge } from './Gauge';
import { Helmet, Sparkles } from './Helmet';
import type { OverviewEntry } from './OverviewActions';
import { overviewNext, overviewSteps } from './OverviewActions';

interface Props {
  done: Set<string>;
  /** 演習と確認テストがある章の、進み具合と入口（章の番号ごと） */
  entries: (OverviewEntry | undefined)[];
  onStart: (chapter: number) => void;
  /** 章の入口。まず「はじめに」を出す */
  onIntro: (chapter: number) => void;
  onScreen: (name: ScreenName) => void;
  /** 総合テスト。open は全部の章をクリアしたか */
  final: { open: boolean; passed: boolean; best: number | null; count: number; go: () => void };
}

interface StepLink {
  label: string;
  state: string;
  go?: () => void;
}

/** 行の右の「ガイド → 演習 → 確認テスト」 */
function StepLinks({ title, links }: { title: string; links: StepLink[] }) {
  return (
    <div className="path-links" aria-label={`${title}の進め方`}>
      {links.map((l, k) => (
        <button key={l.label} type="button" className={`pl is-${l.state}`} disabled={!l.go} onClick={l.go}>
          <span className="pl-mark" aria-hidden="true">
            {l.state === 'done' ? '✓' : k + 1}
          </span>
          <span className="pl-label">{l.label}</span>
        </button>
      ))}
    </div>
  );
}

const SCREENS: { name: ScreenName; desc: string }[] = [
  { name: '構造図', desc: '業界のしくみ' },
  { name: '職種マップ', desc: '現場の人と仕事' },
  { name: '危険探し', desc: '現場の危険を探す' },
  { name: '搬入・搬出', desc: 'トラックと荷物の流れ' },
];

/**
 * ホーム。上に「次にやること」を1つだけ大きく出し、その下に全体の道のりを順番どおり並べる。
 * 黄色のボタンは画面に1つだけ。ほかの入口は小さなリンクにする。
 */
export function Home({ done, entries, onStart, onIntro, onScreen, final }: Props) {
  const next = CHAPTERS.findIndex((c) => !done.has(c.id));
  const firstVisit = done.size === 0 && !!entries[0] && overviewSteps(entries[0])[0].state === 'now';

  // 章ごとの段階（ガイド → 演習 → 確認テスト）。演習・確認テストがまだない章は、ガイドだけ
  const rows = CHAPTERS.map((c, i) => {
    const isDone = done.has(c.id);
    const entry = entries[i];
    const links: StepLink[] = entry
      ? overviewSteps(entry).map((s) => ({
          label: s.label === '使い方ガイド' ? 'ガイド' : s.label === '確認テスト' && s.count ? `確認テスト ${s.count}` : s.label,
          state: s.state,
          go: s.state === 'locked' ? undefined : s.go,
        }))
      : [
          { label: 'ガイド', state: isDone ? 'done' : i === next ? 'now' : 'todo', go: () => onStart(i) },
          { label: '演習', state: 'locked' },
          { label: '確認テスト', state: 'locked' },
        ];
    // 確認テストをクリアしたら、番号の代わりにヘルメット（「現場で見る」をとばしていても）
    return { c, i, isDone, links, mastered: links[links.length - 1].state === 'done' };
  });

  // 続きから：今の章の、次にやる段階へ直接行く。全部の章を終えたら総合テスト
  const finalNow = final.open && !final.passed;
  const lead =
    next >= 0 && entries[next]
      ? { head: `${next + 1}. ${CHAPTERS[next].title}`, ...overviewNext(entries[next]) }
      : next > 0
        ? {
            head: `${next + 1}. ${CHAPTERS[next].title}`,
            what: 'ガイド',
            label: `ガイドで見る（${CHAPTERS[next].steps.length}ステップ ・ 約${CHAPTERS[next].minutes}分）`,
            go: () => onStart(next),
          }
        : finalNow
          ? { head: '総合テスト', what: `全部の章から${final.count}問`, label: final.best === null ? '総合テストを受ける' : '総合テストをもう一度受ける', go: final.go }
          : null;
  // 今の章の進み具合。ガイド・現場で見る・演習1問・確認テストの合格1回を、同じ重さで数える
  const gauge =
    next >= 0 && entries[next] && !firstVisit
      ? (() => {
          const e = entries[next]!;
          const need = passesOf(e.course);
          const steps = overviewSteps(e);
          const one = (key: string) => (steps.find((s) => s.key === key)?.state === 'done' ? 1 : 0);
          const site = steps.some((s) => s.key === 'site');
          const done = one('guide') + one('site') + e.progress.cleared.length + Math.min(e.progress.passes, need);
          return { id: e.course.id, value: done / (1 + (site ? 1 : 0) + e.course.missions.length + need) };
        })()
      : null;
  const finalMark = final.passed ? (
    <>
      <Helmet />
      <Sparkles />
    </>
  ) : (
    '★'
  );
  const finalDesc = final.open
    ? `全部の章から${final.count}問。ヒントなしで、80点で合格です。`
    : '全部の章をクリアすると受けられます。章をまたいで、全部の章から出題します。';

  return (
    <div className="home">
      <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true">
        <Defs />
      </svg>

      <section className="home-now" aria-labelledby="home-now-title">
        <h2 id="home-now-title" className="home-now-title">
          現在地
        </h2>
        {/* 8つの章と総合テストの道のり。今いる章を黄色で示す */}
        <ol className="home-track">
          {rows.map(({ c, i, mastered }) => (
            <li key={c.id} className={[mastered ? 'is-done is-mastered' : '', i === next ? 'is-now' : ''].join(' ')}>
              <button type="button" onClick={() => onIntro(i)} title={`${i + 1}. ${c.title}`} aria-current={i === next ? 'step' : undefined}>
                <span className="home-track-mark" aria-hidden="true">
                  {mastered ? (
                    <>
                      <Helmet />
                      <Sparkles />
                    </>
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="home-track-label">{c.title}</span>
              </button>
            </li>
          ))}
          {final.open ? (
            <li className={[final.passed ? 'is-done is-mastered' : '', finalNow ? 'is-now' : ''].join(' ')}>
              <button type="button" onClick={final.go} title="総合テスト" aria-current={finalNow ? 'step' : undefined}>
                <span className="home-track-mark" aria-hidden="true">
                  {finalMark}
                </span>
                <span className="home-track-label">総合テスト</span>
              </button>
            </li>
          ) : (
            <li className="is-later">
              <span className="home-track-mark" aria-hidden="true">
                ★
              </span>
              <span className="home-track-label">総合テスト</span>
            </li>
          )}
        </ol>

        <div className="home-continue">
          {lead ? (
            <>
              <div>
                <p className="eyebrow">{firstVisit ? 'まずはここから' : '続きから'}</p>
                <p className="home-continue-what">
                  <strong>{lead.head}</strong>
                  <span>{firstVisit ? 'はじめに・使い方ガイド' : lead.what}</span>
                </p>
              </div>
              <button type="button" className="primary home-go" onClick={firstVisit ? () => onIntro(0) : lead.go}>
                {firstVisit ? 'はじめる' : lead.label}
              </button>
              {gauge && <Gauge key={gauge.id} id={gauge.id} value={gauge.value} />}
            </>
          ) : (
            <div>
              <p className="eyebrow">ぜんぶ終わりました</p>
              <p className="home-continue-what">
                <strong>お疲れさまでした</strong>
                <span>見直したい章や、総合テストを、下の一覧から選べます。</span>
              </p>
            </div>
          )}
        </div>
      </section>

      <h3 className="path-title">8つの章</h3>
      <ol className="path">
        {rows.map(({ c, i, links, mastered }) => {
          return (
            <li
              key={c.id}
              aria-current={i === next ? 'step' : undefined}
              className={[mastered ? 'is-done is-mastered' : '', i === next ? 'is-next' : ''].join(' ')}
            >
              <button type="button" className="path-main" onClick={() => onIntro(i)}>
                <span className="path-thumb" aria-hidden="true">
                  {THUMBS[c.id]}
                </span>
                <span className="path-no" aria-hidden="true" title={mastered ? `${c.title}をクリア` : undefined}>
                  {mastered ? (
                    <>
                      <Helmet />
                      <Sparkles />
                    </>
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="path-body">
                  <strong>
                    {c.title}
                    {mastered && <span className="sr-only">（クリア）</span>}
                  </strong>
                  <span>{c.summary}</span>
                </span>
              </button>
              <StepLinks title={c.title} links={links} />
            </li>
          );
        })}
        {final.open ? (
          <li aria-current={finalNow ? 'step' : undefined} className={[final.passed ? 'is-done is-mastered' : '', finalNow ? 'is-next' : ''].join(' ')}>
            <button type="button" className="path-main" onClick={final.go}>
              <span className="path-thumb" aria-hidden="true" />
              <span className="path-no" aria-hidden="true" title={final.passed ? '総合テストに合格' : undefined}>
                {finalMark}
              </span>
              <span className="path-body">
                <strong>
                  総合テスト
                  {final.passed && <span className="sr-only">（合格）</span>}
                </strong>
                <span>{finalDesc}</span>
              </span>
            </button>
            <StepLinks
              title="総合テスト"
              links={[{ label: final.best === null ? '総合テスト' : `総合テスト 最高 ${final.best}点`, state: final.passed ? 'done' : 'now', go: final.go }]}
            />
          </li>
        ) : (
          <li className="is-later">
            <div className="path-main">
              <span className="path-thumb" aria-hidden="true" />
              <span className="path-no" aria-hidden="true">
                ★
              </span>
              <span className="path-body">
                <strong>総合テスト</strong>
                <span>{finalDesc}</span>
              </span>
            </div>
          </li>
        )}
      </ol>

      <details className="screen-pick">
        <summary>章を通さず、画面を直接ひらく</summary>
        <ul>
          {SCREENS.map((sc) => (
            <li key={sc.name}>
              <button type="button" onClick={() => onScreen(sc.name)}>
                <span className="screen-tag">{sc.name}</span>
                <span className="screen-pick-desc">{sc.desc}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>
      <p className="home-note">※ 安全ルール・法令の数値、説明の文言は、専門家の確認前の仮の内容です。</p>
    </div>
  );
}
