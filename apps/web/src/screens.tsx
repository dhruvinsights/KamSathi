import { useEffect, useState } from 'react';
import { Icon } from './components/Icon';
import { Sathi } from './components/Sathi';

/** Splits text into user-perceived characters so Devanagari conjuncts type out whole. */
const graphemes = (s: string) => {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
  return Seg ? Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(s), (x) => x.segment) : Array.from(s);
};

const SCRIPT: { you: string; sathi: string; status: string }[] = [
  { you: 'Line 2 ki machine phir band ho gayi.', sathi: 'Packaging Line 2 ka ticket MT-1044 ban gaya. Supervisor ko bata diya.', status: 'Ticket filed' },
  { you: 'मेरी कितनी छुट्टी बाकी है?', sathi: 'आपकी 6 कैज़ुअल और 9 अर्न्ड छुट्टियाँ बाकी हैं।', status: 'HR answered' },
  { you: 'Canteen kab khulta hai?', sathi: 'Canteen 12:30 se 2 baje tak khula hai. Shift B ke liye 8 baje bhi.', status: 'From company documents' },
];

/** Types each line out, then holds, then moves to the next exchange. */
function useConversation() {
  const [i, setI] = useState(0);
  const [you, setYou] = useState(0);
  const [bot, setBot] = useState(0);
  const [phase, setPhase] = useState<'you' | 'think' | 'sathi' | 'hold'>('you');
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setYou(999); setBot(999); setPhase('hold'); return;
    }
    const line = SCRIPT[i];
    const yg = graphemes(line.you).length, bg = graphemes(line.sathi).length;
    let t: number;
    if (phase === 'you') t = you < yg ? window.setTimeout(() => setYou(you + 1), 45) : window.setTimeout(() => setPhase('think'), 300);
    else if (phase === 'think') t = window.setTimeout(() => setPhase('sathi'), 900);
    else if (phase === 'sathi') t = bot < bg ? window.setTimeout(() => setBot(bot + 1), 28) : window.setTimeout(() => setPhase('hold'), 200);
    else t = window.setTimeout(() => { setI((i + 1) % SCRIPT.length); setYou(0); setBot(0); setPhase('you'); }, 2600);
    return () => clearTimeout(t);
  }, [i, you, bot, phase]);
  const line = SCRIPT[i];
  return {
    you: graphemes(line.you).slice(0, you).join(''),
    sathi: graphemes(line.sathi).slice(0, bot).join(''),
    status: phase === 'you' ? 'सुन रहा हूँ… Listening' : phase === 'think' ? 'Soch raha hoon…' : line.status,
    talking: phase === 'sathi',
    listening: phase === 'you',
  };
}

/** The voice screen, live: Sathi listens, thinks and answers, with captions. */
export function LiveVoice() {
  const c = useConversation();
  return (
    <div className="ls ls-voice">
      <div className="ls-top"><span className="ls-round"><Icon name="arrow" /></span><span className="ls-pill">KamSathi · Hinglish</span><span className="ls-round ls-x"><Icon name="x" /></span></div>
      <div className={`ls-sathi ${c.talking ? 'talk' : ''}`}><Sathi size={200} /></div>
      <p className="ls-you">{c.you}<i className="caret" /></p>
      <p className="ls-bot">{c.sathi && <>“{c.sathi}”</>}</p>
      <p className="ls-status"><span className={`dot ${c.listening ? 'live' : ''}`} />{c.status}</p>
      <div className="ls-bar">
        <span className="ls-round"><Icon name="list" /></span>
        <span className={`ls-mic ${c.listening ? 'on' : ''}`}><Icon name="mic" /></span>
        <span className="ls-round"><Icon name="x" /></span>
      </div>
    </div>
  );
}

/** The home screen, live: greeting in Hindi, Sathi waving, the wake phrase hint and suggestions. */
export function LiveHome() {
  return (
    <div className="ls ls-home">
      <div className="ls-top"><span className="ls-avatar">R</span><span className="ls-pill">KamSathi सीखें</span><span className="ls-sos">SOS</span></div>
      <h4 className="ls-hello">नमस्ते Ramesh<br /><span>अपनी समस्या बोलिए, काम मैं करवा दूँगा।</span></h4>
      <div className="ls-sathi small"><Sathi size={160} /></div>
      <span className="ls-mic on"><Icon name="mic" /></span>
      <span className="ls-wake">Say “Hi KamSathi”</span>
      <div className="ls-chips"><span>लाइन 2 फिर बंद हो गई</span><span>मेरी कितनी छुट्टी बाकी है?</span><span>नाइट शिफ्ट की बस कब है?</span></div>
      <div className="ls-input">कुछ भी पूछें…<span className="ls-send"><Icon name="arrow" /></span></div>
    </div>
  );
}
