import { useEffect, useState } from 'react';

const KEY = 'kankouji:gauge';

/** 前にホームで見せたときの進み具合（章ごと、0〜1） */
function loadShown(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

/**
 * 今の章の進み具合を、1本の棒で見せる。数字や区切りは出さない（埋めたくなる、ふわっとした目安）。
 * 前にホームで見たときの長さから、今の長さまで、ゆっくり伸びる
 */
export function Gauge({ id, value }: { id: string; value: number }) {
  const [shown, setShown] = useState(() => Math.min(loadShown()[id] ?? 0, value));
  useEffect(() => {
    const t = setTimeout(() => setShown(value), 250);
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...loadShown(), [id]: value }));
    } catch {
      /* 保存できなくても表示は続ける */
    }
    return () => clearTimeout(t);
  }, [id, value]);
  return (
    <div className="gauge" aria-hidden="true">
      <i style={{ width: `${Math.max(shown, 0.02) * 100}%` }} />
    </div>
  );
}
