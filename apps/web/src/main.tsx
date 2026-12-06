import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Guide, Journey } from './pages';
import './styles.css';

const path = location.pathname.replace(/\/+$/, '');
const Page = path === '/guide' ? Guide : path === '/journey' ? Journey : App;
if (path === '/guide') document.title = 'KamSathi guide · try it in 3 minutes';
if (path === '/journey') document.title = 'How we built KamSathi · Team Googlu';

createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>);
