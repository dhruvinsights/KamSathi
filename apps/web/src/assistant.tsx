import { useEffect, useRef, useState } from 'react';
import { Icon } from './components/Icon';
import { Sathi } from './components/Sathi';

const CONTACT = 'dhruvchaturvedi999@gmail.com';

/** Questions visitors ask, with Sathi's answers. Matched by keywords, so it runs without any server. */
const KB: { q: string; keys: string[]; a: string }[] = [
  { q: 'What is KamSathi?', keys: ['what', 'kamsathi', 'about', 'kya hai'], a: 'I am Sathi, a voice companion for frontline workers. Workers speak in their own language to report a breakdown, ask about leave or pay, or raise a complaint, and I file it in your systems after a clear yes.' },
  { q: 'Which languages?', keys: ['language', 'languages', 'bhasha', 'hindi', 'tamil', 'marathi'], a: '29 languages, Indian languages first: Hindi, Hinglish, Marathi, Tamil, Telugu, Gujarati, Bengali, Kannada, Malayalam, Punjabi, Odia, Urdu and more. Each one in its own script.' },
  { q: 'How does a company start?', keys: ['company', 'start', 'pilot', 'onboard', 'rollout', 'b2b', 'setup'], a: 'An admin registers the company, connects Salesforce, ServiceNow or HR, uploads company documents and invites workers with a company code. Most plants are live within a week.' },
  { q: 'How much does it cost?', keys: ['price', 'cost', 'pricing', 'plan', 'kitna', 'paisa'], a: 'We start with a pilot for one plant. Running KamSathi costs about $2.40 per worker per month on Google Cloud.' },
  { q: 'Which phones work?', keys: ['phone', 'android', 'iphone', 'ios', 'download', 'apk', 'install'], a: 'Any Android 7+ phone, including low-cost ones; download the app from the top of this page. iPhone (iOS 16.4+) and Google Play listings are coming soon.' },
  { q: 'Is worker data safe?', keys: ['safe', 'security', 'privacy', 'data', 'anonymous'], a: 'Nothing is filed without the worker\'s yes, every action is audited, anonymous complaints have the identity removed on the server, and voice is not stored as audio.' },
  { q: 'Can I sponsor or invest?', keys: ['sponsor', 'invest', 'funding', 'contact', 'email'], a: `Yes, thank you! Use the Sponsor us form on this page, or write to ${CONTACT}.` },
];

type Msg = { from: 'sathi' | 'you'; text: string };
const HELLO: Msg = { from: 'sathi', text: 'Namaste! I am Sathi. Ask me anything about KamSathi.' };

function answer(text: string) {
  const t = text.toLowerCase();
  let best = -1, score = 0;
  KB.forEach((k, i) => {
    const s = k.keys.reduce((n, key) => n + (t.includes(key) ? key.length : 0), 0);
    if (s > score) { score = s; best = i; }
  });
  return best >= 0 ? KB[best].a : `Good question. I will pass it to the team: write to ${CONTACT} and they will reply.`;
}

/** Sathi, floating at the bottom right: opens a small chat that answers common questions, and can read answers aloud. */
export function Assistant() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [input, setInput] = useState('');
  const [voice, setVoice] = useState(false);
  const [talking, setTalking] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' }); }, [msgs, open]);
  useEffect(() => () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); }, []);

  const speak = (text: string) => {
    if (!voice || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN'; u.rate = 1;
    u.onstart = () => setTalking(true); u.onend = () => setTalking(false); u.onerror = () => setTalking(false);
    speechSynthesis.speak(u);
  };
  const ask = (text: string) => {
    const q = text.trim();
    if (!q) return;
    const a = answer(q);
    setMsgs((m) => [...m, { from: 'you', text: q }]);
    setInput('');
    window.setTimeout(() => { setMsgs((m) => [...m, { from: 'sathi', text: a }]); speak(a); }, 450);
  };

  return (
    <div className={`assist ${open ? 'open' : ''}`}>
      {open && (
        <section className="assist-panel" role="dialog" aria-label="Chat with Sathi">
          <header>
            <span className={`assist-face ${talking ? 'talk' : ''}`}><Sathi size={46} className="sathi-pop" /></span>
            <div><b>Sathi</b><small>KamSathi assistant · replies instantly</small></div>
            <button type="button" className={`assist-voice ${voice ? 'on' : ''}`} onClick={() => { setVoice((v) => !v); if (voice) speechSynthesis.cancel(); }} aria-pressed={voice} title={voice ? 'Voice on' : 'Voice off'}>
              <Icon name="headset" />
            </button>
            <button type="button" className="assist-x" onClick={() => setOpen(false)} aria-label="Close chat"><Icon name="x" /></button>
          </header>
          <div className="assist-list" ref={list} aria-live="polite">
            {msgs.map((m, i) => <p key={i} className={`bubble ${m.from}`}>{m.text}</p>)}
            {msgs.length < 3 && <div className="assist-chips">{KB.slice(0, 5).map((k) => <button type="button" key={k.q} onClick={() => ask(k.q)}>{k.q}</button>)}</div>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(input); }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about KamSathi…" aria-label="Your question" />
            <button type="submit" aria-label="Send"><Icon name="arrow" /></button>
          </form>
        </section>
      )}
      <button type="button" className="assist-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? 'Close chat with Sathi' : 'Chat with Sathi'}>
        <Sathi size={104} className="sathi-pop" />
        {!open && <span className="assist-tip">Ask Sathi</span>}
      </button>
    </div>
  );
}
