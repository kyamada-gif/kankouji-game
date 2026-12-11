import { Defs } from '../scene/Defs';
import { CHAPTERS } from './chapters';
import { THUMBS } from './chapterThumbs';
import { INTROS } from './intros';

interface Props {
  chapter: number;
  /** 下のボタンの文字（例：ガイドを始める） */
  startLabel: string;
  onStart: () => void;
  onHome: () => void;
}

/** 章に入る前の短い導入記事。読み終えたら、一番下のボタン1つで本編へ */
export function Intro({ chapter, startLabel, onStart, onHome }: Props) {
  const c = CHAPTERS[chapter];
  const a = INTROS[c.id];
  return (
    <div className="intro">
      <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true">
        <Defs />
      </svg>
      <article>
        <p className="eyebrow">
          {chapter + 1}章 ・ {c.title} ・ はじめに
        </p>
        <h2>{a.hook}</h2>
        <div className="intro-pic" aria-hidden="true">
          {THUMBS[c.id]}
        </div>
        <p className="intro-lead">{a.lead}</p>

        <h3>なぜ現場で役に立つか</h3>
        <p>{a.why}</p>

        <h3>つかむコツ</h3>
        <ol className="intro-tips">
          {a.tips.map((t) => (
            <li key={t.title}>
              <strong>{t.title}</strong>
              <span>{t.text}</span>
            </li>
          ))}
        </ol>

        <h3>この章でやること</h3>
        <ul className="intro-does">
          {a.does.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>

        <div className="intro-go">
          <button type="button" className="primary home-go" onClick={onStart}>
            {startLabel}
          </button>
          <button type="button" className="intro-back" onClick={onHome}>
            ホームに戻る
          </button>
        </div>
      </article>
    </div>
  );
}
