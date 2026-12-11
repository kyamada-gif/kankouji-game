import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './overview/overview.css'
import App from './App.tsx'

// 見た目の確認用の ?demo=…（開発サーバーだけ。公開版には入らない）
if (import.meta.env.DEV) await import('./dev/demo')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
