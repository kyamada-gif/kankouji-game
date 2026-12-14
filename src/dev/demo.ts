// 見た目の確認用（開発サーバーだけ）：URL に ?demo=… を付けると、決まった進み具合で開く。
// 本当の進み具合は読まず、書きかえもしない（ブラウザの保存の代わりに、その場だけのメモリを使う）。
//   ?demo=helmet&ch=N … 1〜N章をクリアした状態（N を省くと1章）
//   ?demo=last&ch=N   … N章の確認テストにあと1回合格すればクリアの状態
//   ?demo=site&ch=N   … N章のガイドを見終えて、次が「現場で見る」の状態
const IDS = ['overview', 'industry', 'stages', 'people', 'me', 'goods', 'safety', 'rules'];

function memoryStorage(seed: Record<string, string>): Storage {
  const m = new Map(Object.entries(seed));
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

const q = new URLSearchParams(window.location.search);
const demo = q.get('demo');
if (demo === 'helmet' || demo === 'last' || demo === 'site') {
  const ch = Math.min(Math.max(Number(q.get('ch')) || 1, 1), IDS.length);
  const progress = (passes: number) =>
    JSON.stringify({ cleared: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], found: {}, best: 100, passes, seen: true, learned: true, howto: true, site: true });
  const seed: Record<string, string> = {};
  IDS.slice(0, ch).forEach((id, i) => (seed[`kankouji:${id}`] = progress(demo === 'last' && i === ch - 1 ? 2 : 3)));
  if (demo === 'site')
    seed[`kankouji:${IDS[ch - 1]}`] = JSON.stringify({ cleared: [], found: {}, best: null, passes: 0, seen: true, learned: false, howto: false, site: false });
  seed['kankouji:done'] = JSON.stringify(IDS.slice(0, ch));
  seed['kankouji:intro'] = JSON.stringify(IDS.slice(0, ch + 1));
  Object.defineProperty(window, 'localStorage', { value: memoryStorage(seed), configurable: true });
}
