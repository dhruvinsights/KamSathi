import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

/** The judges' guide lives at an unlisted address: nothing links to it and search engines are told to skip it. */
export const GUIDE_PATH = '/judges-b925c3';
const Guide = lazy(() => import('./pages').then((m) => ({ default: m.Guide })));
const Journey = lazy(() => import('./pages').then((m) => ({ default: m.Journey })));

const path = location.pathname.replace(/\/+$/, '');
const Page = path === GUIDE_PATH ? Guide : path === '/journey' ? Journey : App;
if (path === GUIDE_PATH) {
  document.title = 'KamSathi guide · try it in 3 minutes';
  const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex, nofollow'; document.head.appendChild(m);
}
if (path === '/journey') document.title = 'How we built KamSathi · Team Googlu';

createRoot(document.getElementById('root')!).render(<StrictMode><Suspense fallback={null}><Page /></Suspense></StrictMode>);
