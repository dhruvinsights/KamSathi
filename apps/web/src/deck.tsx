import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Sathi } from './components/Sathi';

/**
 * The prototype pitch, built as a live web deck: 1920×1080 slides scaled to fit, animated on entry,
 * presentable fullscreen with the keyboard. `?slide=n&static=1` renders one still slide for export.
 */

const d = (n: number) => ({ '--d': n } as CSSProperties);
const A = ({ n = 0, className = '', children }: { n?: number; className?: string; children: ReactNode }) => <div className={`a ${className}`} style={d(n)}>{children}</div>;

const NOISE: { env: string; vals: [number, number, number] | [number]; note: string }[] = [
  { env: 'Quiet room', vals: [100], note: 'baseline' },
  { env: 'Machine drone + press', vals: [100, 95, 96], note: 'motor hum, stamping bursts' },
  { env: 'People talking', vals: [100, 99, 95], note: 'three voices in Hindi and English' },
  { env: 'Metal impacts', vals: [100, 100, 100], note: 'random clangs over floor noise' },
  { env: 'Industrial fan', vals: [80, 56, 52], note: 'steady 50 Hz hum: our next fix' },
];

function Bars() {
  return (
    <div className="dk-noise">
      <div className="dk-legend"><span><i className="l1" />Noise 10 dB below voice</span><span><i className="l2" />5 dB below</span><span><i className="l3" />As loud as the voice</span></div>
      {NOISE.map((r, i) => (
        <div className="dk-nrow" key={r.env}>
          <div className="dk-nlab"><b>{r.env}</b><small>{r.note}</small></div>
          <div className="dk-nbars">
            {r.vals.map((v, k) => (
              <div className="dk-nbar" key={k}>
                <span className={`fill l${r.vals.length === 1 ? 0 : k + 1}`} style={{ '--w': `${v}%`, '--d': i * 2 + k } as CSSProperties} />
                <em>{v}%</em>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const SLIDES: { id: string; dark?: boolean; render: () => ReactNode }[] = [
  {
    id: 'title', dark: true,
    render: () => (
      <div className="dk-title">
        <div>
          <A n={0}><span className="dk-kick">Built with Gemini · Prototype build · Team Googlu</span></A>
          <A n={1}><h1>Speak once.<br /><span className="hl">Work done.</span></h1></A>
          <A n={2}><p className="dk-lead">KamSathi is a voice companion for factory workers. Report a breakdown, take leave, check salary or raise a complaint, just by speaking, in 29 languages. No touching. No typing.</p></A>
          <A n={3} className="dk-chips"><span>Android app</span><span>Supervisor portal</span><span>Gemini Live agent</span><span>Salesforce + ServiceNow</span><span>Live on Google Cloud</span></A>
        </div>
        <A n={2} className="dk-title-sathi"><Sathi size={520} className="sathi-pop" /></A>
      </div>
    ),
  },
  {
    id: 'problem',
    render: () => (
      <div className="dk-pad">
        <A><span className="dk-kick">The problem</span></A>
        <A n={1}><h2>Workplace software assumes a desk,<br />a keyboard and English. The shop floor has none.</h2></A>
        <div className="dk-big3">
          <A n={2}><b>2.7 B</b><span>people work away from a desk, about 80% of the world's workforce</span><small>Emergence, 2020</small></A>
          <A n={3}><b>10.6%</b><span>of Indians speak English at all. Most workers can't use English-first apps</span><small>Census of India, 2011</small></A>
          <A n={4}><b>11%</b><span>of revenue lost to unplanned downtime at the world's 500 biggest companies</span><small>Siemens, 2024</small></A>
        </div>
        <A n={5}><p className="dk-foot">A fault that is not reported in time becomes a lost shift. KamSathi turns one sentence into a ticket, in seconds.</p></A>
      </div>
    ),
  },
  {
    id: 'built',
    render: () => (
      <div className="dk-pad dk-built">
        <div>
          <A><span className="dk-kick">Prototype status</span></A>
          <A n={1}><h2>Not a mock-up.<br />It's built, deployed and live.</h2></A>
          <div className="dk-stats">
            {[['3', 'products live: app, portal, website'], ['20', 'actions the agent can take'], ['29', 'languages, each in its own script'], ['65/65', 'automated tests passing'], ['101', 'commits in 4 build days'], ['2', 'enterprise systems: Salesforce, ServiceNow']].map(([n, l], i) => (
              <A key={l} n={2 + i} className="dk-stat"><b>{n}</b><span>{l}</span></A>
            ))}
          </div>
        </div>
        <div className="dk-shots">
          <A n={3} className="dk-browser"><img src="/deck/web-hero.jpg" alt="KamSathi website" /></A>
          <A n={5} className="dk-browser dk-b2"><img src="/deck/portal.jpg" alt="Supervisor portal" /></A>
          <A n={7} className="dk-phone dk-p1"><img src="/deck/app-home.jpg" alt="KamSathi app home" /></A>
        </div>
      </div>
    ),
  },
  {
    id: 'zero-touch', dark: true,
    render: () => (
      <div className="dk-pad">
        <A><span className="dk-kick">Zero touch</span></A>
        <A n={1}><h2>Hands busy? Gloves on? <span className="hl">Just speak.</span></h2></A>
        <div className="dk-flow">
          {[
            ['“Hey Google, open KamSathi”', 'The phone opens the app by voice'],
            ['“Hi KamSathi”', 'Wake phrase. Sathi starts listening'],
            ['“Line 2 phir band ho gayi, sealing jam hai”', 'Speak in any of 29 languages'],
            ['“Ticket bana doon?” … “Haan”', 'Read back. Nothing is filed without a yes'],
            ['MT-1051 · Salesforce case · ServiceNow incident', 'Filed in real systems, receipt on screen'],
            ['“Bye KamSathi”', 'Closes the conversation by voice'],
          ].map(([say, what], i) => (
            <A key={say} n={2 + i} className="dk-step"><i>{i + 1}</i><b>{say}</b><span>{what}</span></A>
          ))}
        </div>
        <A n={9} className="dk-zero"><div><b>0</b><span>taps</span></div><div><b>0</b><span>typing</span></div><div><b>1</b><span>sentence</span></div></A>
      </div>
    ),
  },
  {
    id: 'agent',
    render: () => (
      <div className="dk-pad dk-agent">
        <div>
          <A><span className="dk-kick">A live, actionable assistant</span></A>
          <A n={1}><h2>It doesn't just answer.<br />It gets the work done.</h2></A>
          <div className="dk-tools">
            {[
              ['Maintenance', 'Machine status, past incidents, new ticket, ticket status, machine reassignment, alert supervisor'],
              ['HR', 'Leave, salary and payslip, HR requests, my requests'],
              ['Complaints', 'Anonymous or named, identity removed on the server'],
              ['CRM', 'Search, account overview, list, create, update, add note'],
              ['Knowledge', 'Answers only from the company\'s own SOPs and policies'],
            ].map(([h, t], i) => <A key={h} n={2 + i} className="dk-tool"><b>{h}</b><span>{t}</span></A>)}
          </div>
          <A n={8}><p className="dk-foot">Every write is read back and confirmed. Duplicate faults are linked, not refiled. Every step is traced and auditable.</p></A>
        </div>
        <div className="dk-agent-shots">
          <A n={3} className="dk-phone"><img src="/deck/app-voice.jpg" alt="Voice conversation" /></A>
          <A n={5} className="dk-crm"><img src="/deck/salesforce.jpg" alt="Salesforce cases created by voice" /><img src="/deck/servicenow.jpg" alt="ServiceNow incidents created by voice" /></A>
        </div>
      </div>
    ),
  },
  {
    id: 'sathi',
    render: () => (
      <div className="dk-pad dk-sathi">
        <div>
          <A><span className="dk-kick">Meet Sathi</span></A>
          <A n={1}><h2>A face workers trust,<br />built to run on budget phones.</h2></A>
          <A n={2}><p className="dk-lead ink">We designed Sathi ourselves: a speech bubble in a hard hat with a headset. No heavy 3D (VRM) model. Sathi is drawn once as vector layers and every move runs on the phone's native animation thread.</p></A>
          <div className="dk-sathi-facts">
            {[['6', 'moods: idle, listening, thinking, speaking, happy, worried'], ['6', 'gestures: hop, wiggle, nod, look around, tilt, wave'], ['0', '3D engines needed. Smooth on low-end Android'], ['∞', 'never repeats: blinks and glances are picked at random']].map(([n, l], i) => (
              <A key={l} n={3 + i} className="dk-stat"><b>{n}</b><span>{l}</span></A>
            ))}
          </div>
        </div>
        <div className="dk-sathi-stage">
          <A n={1} className="s1"><Sathi size={420} className="sathi-pop" /></A>
          <A n={4} className="s2"><Sathi size={170} className="sathi-pop" /></A>
          <A n={6} className="s3"><Sathi size={120} className="sathi-pop" /></A>
        </div>
      </div>
    ),
  },
  {
    id: 'voice', dark: true,
    render: () => (
      <div className="dk-pad">
        <A><span className="dk-kick">How we made the voice fast and robust</span></A>
        <A n={1}><h2>From a whisper on a noisy floor to a filed ticket.</h2></A>
        <div className="dk-pipe">
          {[
            ['Mic', '16 kHz mono stream, sent in small frames as you speak'],
            ['Speech booster', 'Learns the noise floor, lifts only speech up to 4×, soft-clips peaks'],
            ['Gemini Live', 'Hears speech early, waits 0.85 s of silence before replying'],
            ['Agent + tools', '20 typed actions, confirm before write, policy checks'],
            ['Reply', '24 kHz natural voice, in the worker\'s language and script'],
          ].map(([h, t], i) => <A key={h} n={2 + i} className="dk-pipe-step"><b>{h}</b><span>{t}</span>{i < 4 && <em>→</em>}</A>)}
        </div>
        <div className="dk-big3 small">
          <A n={7}><b>300 ms</b><span>of audio kept before speech starts, so the first word is never cut</span></A>
          <A n={8}><b>3 keys + backup model</b><span>if one key is busy the call moves to the next, without dropping</span></A>
          <A n={9}><b>Long calls</b><span>session resumption and context compression keep calls going</span></A>
        </div>
      </div>
    ),
  },
  {
    id: 'noise',
    render: () => (
      <div className="dk-pad dk-bench">
        <div>
          <A><span className="dk-kick">Benchmark · tested in different environments</span></A>
          <A n={1}><h2>Speech caught,<br />even when the floor is loud.</h2></A>
          <A n={2}><p className="dk-lead ink">Share of speech the app's audio pipeline detected and boosted, by environment and noise level.</p></A>
          <A n={3} className="dk-method">
            <b>How we tested</b>
            <span>4 voice commands in Hindi and English × 5 environments × 3 noise levels = 52 recordings</span>
            <span>Each one run through the exact speech booster code from the app, frame by frame</span>
            <span>Voices and noise generated on a computer, so every run is repeatable. A factory-floor test comes with the first pilot</span>
          </A>
        </div>
        <A n={2}><Bars /></A>
      </div>
    ),
  },
  {
    id: 'speed', dark: true,
    render: () => (
      <div className="dk-pad dk-speed">
        <div>
          <A><span className="dk-kick">Benchmark · speed and scale</span></A>
          <A n={1}><h2>Fast today.<br />Designed for a million workers.</h2></A>
          <div className="dk-lat">
            {[['Ops API', 268, 320], ['Database read', 305, 357], ['Agent service', 267, 317], ['Website', 485, 617]].map(([n, p50, p95], i) => (
              <A key={n as string} n={2 + i} className="dk-lat-row">
                <span>{n}</span>
                <div><i style={{ '--w': `${((p50 as number) / 650) * 100}%` } as CSSProperties} /><i className="p95" style={{ '--w': `${((p95 as number) / 650) * 100}%` } as CSSProperties} /></div>
                <b>{p50} ms</b>
              </A>
            ))}
            <A n={6}><small>Median (dark) and 95th percentile (light) of 20 to 30 live requests from Pune to our Cloud Run services in Mumbai, each including a fresh secure connection.</small></A>
          </div>
        </div>
        <div className="dk-scale">
          <A n={3} className="dk-stat"><b>~8,300</b><span>voice calls at the busiest minute for 1 million workers</span></A>
          <A n={4} className="dk-stat"><b>5,000</b><span>live calls per Google project, so companies are spread across several projects</span></A>
          <A n={5} className="dk-stat"><b>1,000</b><span>requests at once per Cloud Run instance, scaling out automatically</span></A>
          <A n={6} className="dk-stat"><b>Per company</b><span>data, rules, documents and limits kept separate for each company</span></A>
        </div>
      </div>
    ),
  },
  {
    id: 'credit',
    render: () => (
      <div className="dk-pad dk-credit">
        <A><span className="dk-kick">Our Google Cloud credit</span></A>
        <A n={1}><h2>We were lucky to receive $100.<br /><span className="hl dark">This is how we use it.</span></h2></A>
        <div className="dk-credit-grid">
          <A n={2} className="dk-credit-big"><b>₹0.03</b><span>spent so far, of ₹9,244</span><small>The whole stack runs in Google's free tiers today, because every service scales to zero when idle.</small></A>
          <div className="dk-credit-list">
            {[
              ['Running now', 'Cloud Run for the agent and API, Cloud Build, Artifact Registry, Firestore, Firebase Hosting and Auth'],
              ['Guard rails', 'Budget alert at ₹9,000 with warnings at 50%, 90% and 100%, so spend is always visible'],
              ['Next: judging and pilots', 'Move Gemini onto this project so judges never hit free-tier limits, then run the first pilot plants'],
              ['Then: prove the scale', 'Load-test the million-worker design before the first enterprise rollout'],
            ].map(([h, t], i) => <A key={h} n={3 + i} className="dk-tool"><b>{h}</b><span>{t}</span></A>)}
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'plans', dark: true,
    render: () => (
      <div className="dk-pad dk-plans">
        <A><span className="dk-kick">Plans · India pricing</span></A>
        <A n={1}><h2>Start free on one line. Grow plant by plant.</h2></A>
        <div className="dk-cards">
          {[['Pilot', 'Free', '30 days · up to 25 workers'], ['Factory', '₹299', 'per worker / month · 25–250 workers'], ['Growth', '₹249', 'per worker / month · 250+ workers, connectors, SSO'], ['Enterprise', 'Custom', 'multi-plant · private cloud · 99.9% SLA']].map(([n, p, t], i) => (
            <A key={n} n={2 + i} className={`dk-card ${n === 'Factory' ? 'best' : ''}`}><span>{n}</span><b>{p}</b><small>{t}</small></A>
          ))}
        </div>
        <div className="dk-end">
          <A n={6}><p className="dk-lead">Try it now: the Android app, the supervisor portal in one click, and the film, all on the judges' page.</p><p className="dk-kick">kamsathi.web.app · Team Googlu · Dhruv Chaturvedi and Kunal Gola</p></A>
          <A n={5}><Sathi size={260} className="sathi-pop" /></A>
        </div>
      </div>
    ),
  },
];

export const DECK_LENGTH = SLIDES.length;

export function Deck({ start = 0, still = false }: { start?: number; still?: boolean }) {
  const [i, setI] = useState(start);
  const [scale, setScale] = useState(0.5);
  const box = useRef<HTMLDivElement>(null);
  const go = useCallback((n: number) => setI((v) => Math.max(0, Math.min(SLIDES.length - 1, v + n))), []);

  useEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / 1920, (document.fullscreenElement === el ? el.clientHeight : Infinity) / 1080));
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    document.addEventListener('fullscreenchange', fit);
    return () => { ro.disconnect(); document.removeEventListener('fullscreenchange', fit); };
  }, []);

  useEffect(() => {
    if (still) return;
    const key = (e: KeyboardEvent) => {
      const el = box.current; if (!el) return;
      const r = el.getBoundingClientRect();
      if (!document.fullscreenElement && (r.bottom < 0 || r.top > innerHeight)) return;
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(1); }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
      if (e.key === 'f' || e.key === 'F') full();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [go, still]);

  const full = () => { const el = box.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.(); };

  return (
    <div className={`dk ${still ? 'still' : ''}`} ref={box} >
      <div className="dk-frame" style={{ transform: `translate(-50%, -50%) scale(${still ? 1 : scale})` }}>
        {SLIDES.map((s, k) => (
          <section key={s.id} className={`dk-slide ${s.dark ? 'dark' : ''} ${k === i ? 'on' : ''}`} aria-hidden={k !== i} onClick={() => !still && go(1)}>
            {Math.abs(k - i) <= 1 && s.render()}
            <span className="dk-num">{k + 1} / {SLIDES.length}</span>
          </section>
        ))}
      </div>
      {!still && (
        <div className="dk-ctl">
          <button onClick={() => go(-1)} disabled={i === 0} aria-label="Previous slide">‹</button>
          <span>{i + 1} / {SLIDES.length}</span>
          <button onClick={() => go(1)} disabled={i === SLIDES.length - 1} aria-label="Next slide">›</button>
          <button className="dk-full" onClick={full}>Present ⛶</button>
        </div>
      )}
      {!still && <div className="dk-prog"><i style={{ width: `${((i + 1) / SLIDES.length) * 100}%` }} /></div>}
    </div>
  );
}
