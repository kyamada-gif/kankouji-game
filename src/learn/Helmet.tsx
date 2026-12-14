/** 章をクリアしたときの称号：ヘルメット */
export function Helmet({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M4 16.5a8 8 0 0 1 16 0z" fill="#f2b705" stroke="#5c4300" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M10.6 8.6h2.8v7.9h-2.8z" fill="#ffd34d" stroke="#5c4300" strokeWidth="1" />
      <path
        d="M2.5 16.5h19a.5.5 0 0 1 .5.5v1.4a.6.6 0 0 1-.6.6H2.6a.6.6 0 0 1-.6-.6V17a.5.5 0 0 1 .5-.5z"
        fill="#f2b705"
        stroke="#5c4300"
        strokeWidth="1.2"
      />
    </svg>
  );
}

/** メダルのまわりのキラキラ */
export function Sparkles() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <i key={i} className={`spark spark-${i}`} aria-hidden="true" />
      ))}
    </>
  );
}
