/// <reference types="vite/client" />
import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
const Deck = lazy(() => import('./deck').then((m) => ({ default: m.Deck })));
import { Brand, Icon } from './components/Icon';
import { Sathi, type Mood } from './components/Sathi';
import { Reveal } from './fx';
import type { IconName } from './icons';

const APK = '/downloads/kamsathi.apk';
const PORTAL = 'https://kamsathi-googlu-portal.web.app';
const CONTACT = 'dhruvchaturvedi999@gmail.com';

/** Judge logins come from a git-ignored file generated on the build machine, so passwords never enter the repository. */
type Judge = { id: string; email: string; password: string; name: string };
const found = import.meta.glob<{ default: Judge[] }>('./judges.local.json', { eager: true });
const JUDGES: Judge[] = Object.values(found)[0]?.default ?? [];
const onGuide = () => location.pathname.startsWith('/judges-');

function PageNav() {
  return (
    <header className="nav pg-nav">
      <nav className="nav-in">
        <a className="brand" href="/"><img className="logo-mark" src="/visuals/sathi-3d.webp" width={40} height={40} alt="" /><span>KamSathi</span></a>
        <ul className="pg-links">
          {onGuide() && <li><a href={location.pathname}>Guide</a></li>}<li><a href="/journey">Our journey</a></li><li><a href="/">Home</a></li>
        </ul>
        <a className="pill pill-primary pill-sm" href={APK} download><Icon name="download" /> Android app</a>
      </nav>
    </header>
  );
}

/** Sathi with a speech bubble: the narrator of every chapter. */
function Says({ children, flip }: { children: ReactNode; flip?: boolean }) {
  return (
    <div className={`says ${flip ? 'flip' : ''}`}>
      <Sathi size={110} className="sathi-pop" />
      <p className="says-bubble">{children}</p>
    </div>
  );
}

function Copy({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="copy" onClick={() => { navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => {}); }}>
      {ok ? 'Copied' : 'Copy'}
    </button>
  );
}

const Chapter = ({ n, title, children, id }: { n: number; title: string; children: ReactNode; id?: string }) => (
  <section className="chapter" id={id}>
    <Reveal><span className="ch-n">Chapter {n}</span><h2 className="ch-h">{title}</h2></Reveal>
    {children}
  </section>
);

const TEST: [string, string, string][] = [
  ['On Home, without touching', '“Hi KamSathi”', 'The voice screen opens and Sathi greets you by name.'],
  ['Report a breakdown', '“Line 2 ki machine phir band ho gayi”', 'Sathi checks the machine, reads the ticket back and asks you to confirm.'],
  ['Confirm', '“Haan”', 'A receipt with the ticket number (MT-…) and the Salesforce case.'],
  ['Say the same fault again', 'repeat the line', 'No duplicate: the open ticket is raised again and its report count goes up.'],
  ['Leave', '“Meri kitni chhutti baaki hai?”', 'Your leave balance, read from HR data.'],
  ['Company question', '“Canteen kab khulta hai?”', 'Answered only from the company’s own documents.'],
  ['Emergency', '“Aag lag gayi!”', 'Emergency steps at once; the supervisor is alerted.'],
  ['Another language', 'tap the language, pick Tamil or Marathi', 'Sathi answers in that language and its own script.'],
  ['Finish', '“Bye KamSathi”', 'Sathi says goodbye; the app waits for the next “Hi KamSathi”.'],
];

const FEATURES: [IconName, string, string][] = [
  ['mic', 'Wake phrase', '“Hi KamSathi” opens a conversation hands-free on the Home screen.'],
  ['wrench', 'Machine tickets', 'Created, prioritised, assigned; repeats raise the same ticket.'],
  ['calendar', 'Leave and attendance', 'Balance, applications in plain words, missed punches.'],
  ['wallet', 'Salary explained', 'Gross, PF, ESI, advances and deductions, read out simply.'],
  ['eyeoff', 'Anonymous complaints', 'Identity removed on the server before storing.'],
  ['book', 'Company answers', 'From your own SOPs and documents only.'],
  ['siren', 'SOS', 'Emergency steps and an instant alert to the supervisor.'],
  ['languages', '29 languages', 'Each in its own script; switch any time.'],
  ['plug', 'Salesforce and ServiceNow', 'Every ticket becomes a case and an incident.'],
  ['gauge', 'Supervisor portal', 'Live tickets, approvals, HR, complaints and voice activity.'],
];

/** Everything a judge may want to look at quickly: the film, the deck and the three papers, previewed page by page. */
const FILES = '/judges-b925c3-files';
const DOCS = [
  { id: 'pitch-deck', label: 'Pitch deck', pages: 0, note: '19 slides, official template · click, swipe or use ← → · press F or Present for fullscreen', pdf: true, pptx: true },
  { id: 'film', label: 'Demo film', pages: 0, note: '1:43 walkthrough of the app and portal' },
  { id: 'technical', label: 'Technical', pages: 6, note: 'Architecture, voice and noise handling, scale to 1M users', pdf: true, docx: true },
  { id: 'marketing', label: 'Marketing', pages: 6, note: 'Market evidence, personas, positioning, channels', pdf: true, docx: true },
  { id: 'gtm', label: 'Go-to-market', pages: 5, note: 'Market size, pricing, sales motion, launch plan', pdf: true, docx: true },
];

function Preview() {
  const [doc, setDoc] = useState(DOCS[0]);
  const [page, setPage] = useState(1);
  const pick = (d: typeof DOCS[number]) => { setDoc(d); setPage(1); };
  const go = (n: number) => setPage((p) => Math.min(doc.pages, Math.max(1, p + n)));
  return (
    <section className="pv" id="preview">
      <div className="container">
        <span className="ch-n">Quick preview</span>
        <h2 className="ch-h">Film, deck and papers, right here.</h2>
        <div className="pv-tabs" role="tablist">
          {DOCS.map((d) => <button key={d.id} role="tab" aria-selected={doc.id === d.id} className={doc.id === d.id ? 'on' : ''} onClick={() => pick(d)}>{d.label}</button>)}
        </div>
        <div className={`pv-stage ${doc.id === 'pitch-deck' ? 'deck' : doc.id === 'film' ? 'wide' : 'paper'}`}>
          {doc.id === 'pitch-deck' ? (
            <Suspense fallback={null}><Deck /></Suspense>
          ) : doc.id === 'film' ? (
            <video src="/media/kamsathi-film.mp4" poster="/media/film-poster.jpg" controls playsInline preload="auto" aria-label="KamSathi demo film" />
          ) : (
            <>
              <img key={doc.id + page} src={`${FILES}/${doc.id}/${page}.jpg`} alt={`${doc.label}, page ${page} of ${doc.pages}`} onClick={() => go(1)} />
              {page < doc.pages && <link rel="prefetch" href={`${FILES}/${doc.id}/${page + 1}.jpg`} />}
              <button className="pv-arrow l" onClick={() => go(-1)} disabled={page === 1} aria-label="Previous page">‹</button>
              <button className="pv-arrow r" onClick={() => go(1)} disabled={page === doc.pages} aria-label="Next page">›</button>
            </>
          )}
        </div>
        <div className="pv-bar">
          <span className="muted">{doc.note}{doc.pages ? ` · page ${page} of ${doc.pages}` : ''}</span>
          <span className="pv-links">
            {doc.pdf && <a href={`${FILES}/${doc.id}.pdf`} target="_blank" rel="noopener">Open PDF</a>}
            {doc.docx && <a href={`${FILES}/${doc.id}.docx`} download>Download Word</a>}
            {'pptx' in doc && <a href={`${FILES}/${doc.id}.pptx`} download>Download PowerPoint</a>}
            {doc.id === 'pitch-deck' && <a href={`${location.pathname.replace(/\/$/, '')}/deck`} target="_blank" rel="noopener">Open deck alone</a>}
          </span>
        </div>
        {doc.pages > 0 && (
          <div className="pv-thumbs">
            {Array.from({ length: doc.pages }, (_, i) => (
              <button key={i} className={page === i + 1 ? 'on' : ''} onClick={() => setPage(i + 1)} aria-label={`Page ${i + 1}`}>
                <img src={`${FILES}/${doc.id}/${i + 1}.jpg`} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function Guide() {
  const worker = JUDGES.filter((j) => j.id.startsWith('W'));
  const sup = JUDGES.find((j) => j.id.startsWith('S'));
  return (
    <div className="page">
      <PageNav />
      <main>
        <div className="judge-note" role="note">
          <Icon name="shield" /> <span><b>For hackathon judges only.</b> These logins are for testing. Please do not share this page or post it publicly. The page is unlisted and will be removed after the hackathon.</span>
        </div>
        <section className="pg-hero">
          <div className="container pg-hero-in">
            <div>
              <span className="kicker"><i />KamSathi guide · 3 minutes</span>
              <h1 className="h-xl left">Namaste! Let me<br />show you around.</h1>
              <p className="sub left">Install the app, sign in with the judge login, talk to me, and watch your requests land in the supervisor portal live. Everything you need is on this page.</p>
              <div className="ctas left"><a className="pill pill-primary" href={APK} download><Icon name="download" /> Download for Android</a><a className="link-arrow" href="#logins">Get the logins <Icon name="arrow" /></a><a className="link-arrow" href="#preview">Film, deck and papers <Icon name="arrow" /></a></div>
            </div>
            <div className="pg-hero-sathi"><Sathi size={300} className="sathi-pop" /></div>
          </div>
        </section>

        <Preview />

        <div className="container book">
          <Chapter n={1} title="Your logins" id="logins">
            <Says>These are just for you. Use a worker login in the app and the supervisor login in the portal, side by side.</Says>
            <div className="logins">
              {worker.map((j) => (
                <div key={j.id} className="login-card">
                  <span className="lc-tag"><Icon name="mic" /> App · worker</span>
                  <b>{j.name}</b>
                  <div className="lc-row"><small>Email</small><code>{j.email}</code><Copy text={j.email} /></div>
                  <div className="lc-row"><small>Password</small><code>{j.password}</code><Copy text={j.password} /></div>
                </div>
              ))}
              {sup && (
                <div className="login-card dark">
                  <span className="lc-tag"><Icon name="gauge" /> Portal · supervisor</span>
                  <b>{sup.name}</b>
                  <p className="lc-note">No password needed. One click signs you in to the supervisor portal.</p>
                  <a className="pill pill-primary" href={`${PORTAL}/#judge`} target="_blank" rel="noopener">Open portal as judge <Icon name="arrow" /></a>
                </div>
              )}
              {!JUDGES.length && <p className="sub left">Ask the KamSathi team for your judge login: {CONTACT}</p>}
            </div>
          </Chapter>

          <Chapter n={2} title="Install on Android, safely">
            <Says flip>Android asks before installing apps from outside the Play Store. That is good! You allow it for your browser once, then switch it off again.</Says>
            <ol className="steps-pic">
              {[
                ['download', 'Download', 'Open kamsathi.web.app on the phone and tap Download for Android. The file is kamsathi.apk (about 57 MB).'],
                ['check', 'Open the file', 'Tap the download notification, or open Files → Downloads → kamsathi.apk.'],
                ['shield', 'Allow once', 'If Android says “For your security…”, tap Settings and turn on Allow from this source for your browser only. Go back.'],
                ['play', 'Install', 'Tap Install. If Play Protect offers a scan, let it scan; then Install.'],
                ['lock', 'Switch it off again', 'Settings → Apps → Special app access → Install unknown apps → your browser → off. Your phone stays protected.'],
              ].map(([ic, h, p], i) => (
                <Reveal as="li" key={h} delay={i * 60}><span className="sp-n">{i + 1}</span><span className="tile-ic"><Icon name={ic as IconName} /></span><div><b>{h}</b><p>{p}</p></div></Reveal>
              ))}
            </ol>
            <p className="fine">Android 7 or later. On iPhone the App Store version is coming soon; you can still try the supervisor portal and watch the film on the website.</p>
          </Chapter>

          <Chapter n={3} title="First open: language, tour, sign in">
            <Says>First pick your language, I will remember it. Then “Get started” shows a one-minute tour, or tap “I already have an account” and sign in with your judge login.</Says>
            <div className="shots">
              <figure><img src="/assets/04-home.png" alt="Home screen" loading="lazy" /><figcaption>Home: say “Hi KamSathi” or tap the mic</figcaption></figure>
              <figure><img src="/assets/06-voice.png" alt="Voice screen" loading="lazy" /><figcaption>Talk: captions, interrupt any time</figcaption></figure>
              <figure><img src="/assets/10-voice-complaint.png" alt="Receipt" loading="lazy" /><figcaption>Receipt: every action has a number</figcaption></figure>
            </div>
          </Chapter>

          <Chapter n={4} title="The 3-minute test">
            <Says flip>Allow the microphone, then try these in order. A normal room is fine, I am tuned for noisy factory floors.</Says>
            <div className="test">
              {TEST.map(([what, say, see], i) => (
                <Reveal key={what} className="test-row" delay={i * 40}>
                  <span className="t-n">{i + 1}</span>
                  <div><small>{what}</small><b>{say}</b></div>
                  <p>{see}</p>
                </Reveal>
              ))}
            </div>
          </Chapter>

          <Chapter n={5} title="Watch it land in the portal">
            <Says>Open the portal on a laptop with the supervisor login while you talk to me on the phone. Your ticket appears live, no refresh.</Says>
            <ul className="portal-list">
              <li><b>Overview</b> live tickets, voice activity and tickets by spoken language.</li>
              <li><b>Tickets</b> move a ticket to In progress or Resolved; the worker hears the new status.</li>
              <li><b>Approvals and HR</b> approve the leave you applied for by voice.</li>
              <li><b>Complaints</b> anonymous ones show no name, by design.</li>
              <li><b>Voice activity</b> every step Sathi took, with outcome and latency.</li>
            </ul>
            <a className="pill pill-primary" href={`${PORTAL}/#judge`} target="_blank" rel="noopener">Open the supervisor portal <Icon name="arrow" /></a>
          </Chapter>

          <Chapter n={6} title="Everything KamSathi does">
            <div className="feat-grid">
              {FEATURES.map(([ic, h, p]) => <Reveal key={h} className="feat"><span className="tile-ic"><Icon name={ic} /></span><b>{h}</b><p>{p}</p></Reveal>)}
            </div>
          </Chapter>

          <Chapter n={7} title="Quick tips">
            <Says flip>Speak like you speak to a colleague. Mix languages if you like. You can interrupt me, or type instead. Nothing is filed until you say yes.</Says>
            <p className="fine">Judge logins have a limited number of replies to protect the shared AI budget. Questions or trouble: {CONTACT}</p>
          </Chapter>
        </div>
      </main>
      <PageFoot />
    </div>
  );
}

const DAYS: { date: string; title: string; text: string; tags: string[] }[] = [
  { date: '28 Nov', title: 'Day one: the whole skeleton in 41 commits', text: 'Operations API with tickets, reassignment rules and SOP search; a live voice agent on Gemini with a typed tool gateway; the worker app; Firestore; the first supervisor portal with a knowledge base, HR requests and complaints.', tags: ['Ops API', 'ADK agent', 'Expo app', 'Portal'] },
  { date: '29 Nov', title: 'Day two: real systems', text: 'Salesforce and ServiceNow records with full ticket context, Google sign-in and multilingual worker profiles, distributed tracing and semantic search, Cloud Run deployment.', tags: ['CRM', 'Google sign-in', 'Tracing', 'Cloud Run'] },
  { date: '5 Dec', title: 'Sathi gets a face and a voice', text: 'An animated assistant who blinks, glances and gestures; a softer voice; the “Hi KamSathi” wake phrase; duplicate-free tickets; language and script locks for 29 languages.', tags: ['Sathi', 'Wake phrase', 'Languages'] },
  { date: '6 Dec', title: 'Ready for people', text: 'A spoken tour before sign-up, the release APK, the film, this website with a crane you can play with, a portal anyone can explore, research papers and benchmarks.', tags: ['Tour', 'APK', 'Website', 'Film'] },
];

const CHALLENGES: [string, string, string][] = [
  ['Sathi went silent', 'Android quietly disconnected the speaker stream after the mic opened.', 'Open the speaker after the mic and rebuild it the moment it drops.'],
  ['“Hi KamSathi” kept restarting', 'A brief “inactive” app state was treated like going to the background.', 'Only true background stops the listener; permission is asked once.'],
  ['Hindi in English letters', 'The model sometimes answered Hindi in Roman script.', 'A per-language script rule and a language lock for every session.'],
  ['The same fault, five tickets', 'Workers repeat themselves when a machine stays down.', 'A repeat within 24 hours raises the open ticket instead of a new one.'],
  ['The tour read its stage directions', 'Recorded narration included the style prompt out loud.', 'Trimmed every clip with word timestamps; the generator now sends only the line.'],
  ['AI quotas on demo day', 'Free tiers run out exactly when you need them.', 'Key and model failover, and a spoken “busy” message instead of silence.'],
];

const STATS: [string, string][] = [['104', 'commits'], ['4', 'build days'], ['35k', 'lines of code'], ['1,203', 'file changes'], ['29', 'languages'], ['5', 'live services']];
const PER_DAY: [string, number][] = [['28 Nov', 41], ['29 Nov', 23], ['5 Dec', 14], ['6 Dec', 26]];
const PHOTOS: { src: string; cap: string; cls?: string }[] = [
  { src: 'meet-website-hero', cap: 'Online review: walking Kunal through the new website on Meet.' },
  { src: 'meet-website-features', cap: 'Feature check on a call: every phone shows the real app.' },
  { src: 'office', cap: 'Team Googlu, laptops open, the day KamSathi got its first voice.' },
  { src: 'heads-down', cap: 'Heads down: wiring the agent to real tickets.', cls: 'tall' },
  { src: 'selfie-peace', cap: 'Evening walk after the first end-to-end voice ticket worked.' },
  { src: 'late-night-call', cap: 'Late-night pairing: code on one side, Kunal on Meet on the other.', cls: 'wide' },
  { src: 'window-desk', cap: 'Testing Sathi\'s voice by the window.' },
  { src: 'meet-kamsathi-bg', cap: 'Even our Meet background became KamSathi.', cls: 'wide' },
  { src: 'selfie-cafe', cap: 'Chai, a plan, and the next fix.' },
  { src: 'meet-call', cap: '7 PM stand-up: what broke today, what ships tonight.', cls: 'wide' },
  { src: 'office-2', cap: 'Demo prep: one more run-through.' },
  { src: 'selfie-evening', cap: 'Two builders, one idea.' },
];
const UI: { src: string; when: string; title: string; text: string; doodle: string }[] = [
  { src: 'ui-1-cards', when: '28 Nov · v1', title: 'Cards and menus', text: 'A tidy grid of buttons. It worked, but a worker still had to read and tap.', doodle: 'too many taps!' },
  { src: 'ui-2-orb', when: '28 Nov · v2', title: 'Voice first', text: 'One glossy orb: press and speak. Example phrases in Hindi teach by showing.', doodle: 'shiny… but no face' },
  { src: 'ui-2-language', when: '29 Nov · v3', title: 'Your language first', text: 'Language chosen before anything else, written in its own script.', doodle: 'हिंदी first!' },
  { src: 'ui-4-sathi', when: '5 Dec · v4', title: 'Sathi arrives', text: 'A friendly face in a hard hat with a headset. Blinks, listens, answers. No typing needed.', doodle: 'that\'s me now! ★' },
];

/** Sathi walks visitors through the journey: he reads the section in view and reacts to it. */
function SathiGuide() {
  const [say, setSay] = useState<{ text: string; mood: Mood }>({ text: 'Hi! I am Sathi. Let me show you how I was built.', mood: 'laugh' });
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-sathi]'));
    const io = new IntersectionObserver((es) => {
      const hit = es.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!hit) return;
      const [mood, text] = (hit.target as HTMLElement).dataset.sathi!.split('|');
      setSay({ mood: mood as Mood, text });
    }, { threshold: [0.25, 0.5], rootMargin: '-20% 0px -30% 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return (
    <div className="sg" aria-live="polite">
      <div className="sg-bubble" key={say.text}>{say.text}</div>
      <Sathi size={104} mood={say.mood} className="sathi-pop" />
    </div>
  );
}

const MOODS: { mood: Mood; label: string; line: string }[] = [
  { mood: 'laugh', label: 'Laugh', line: 'Haha! Ticket filed in three seconds!' },
  { mood: 'sad', label: 'Sad', line: 'Oh no… Line 2 has stopped again.' },
  { mood: 'surprised', label: 'Surprised', line: 'Whoa, you speak Tamil too?' },
  { mood: 'think', label: 'Think', line: 'Hmm, let me check the company SOP…' },
  { mood: 'love', label: 'Love', line: 'Aww, thank you for using me!' },
  { mood: 'idle', label: 'Just me', line: 'I float, blink, look at you and wave on my own.' },
];

function MeetSathi() {
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => { if (held) return; const t = setInterval(() => setI((v) => (v + 1) % MOODS.length), 2600); return () => clearInterval(t); }, [held]);
  const m = MOODS[i];
  return (
    <section className="ms" data-sathi="laugh|See? I can laugh, cry, think and even fall in love. Try the buttons!">
      <div className="ms-in">
        <div>
          <span className="kicker"><i />Meet Sathi · made by hand</span>
          <h2 className="h-xl left">I can move, see, laugh, cry and think.</h2>
          <p className="sub left">No heavy 3D model. We drew Sathi as vector layers and wrote every reaction ourselves: eyes that follow your cursor, real blinks, brows, tears and hearts, so he reacts the way a person would. It all runs smoothly on a budget phone.</p>
          <div className="ms-btns">
            {MOODS.map((x, k) => <button key={x.mood} className={k === i ? 'on' : ''} onClick={() => { setI(k); setHeld(true); }}>{x.label}</button>)}
          </div>
        </div>
        <div className="ms-stage">
          <div className="ms-say" key={m.line}>{m.line}</div>
          <Sathi size={300} mood={m.mood} className="sathi-pop" />
          <span className="doodle d-ms">that's me! ↙</span>
        </div>
      </div>
    </section>
  );
}

export function Journey() {
  const max = Math.max(...PER_DAY.map(([, n]) => n));
  return (
    <div className="page">
      <PageNav />
      <main>
        <SathiGuide />
        <section className="jr-hero3" data-sathi="laugh|Hi! I am Sathi. Let me show you how I was built.">
          <div className="container jr-hero3-in">
            <div>
              <span className="kicker"><i />Dev journey · Team Googlu</span>
              <h1 className="h-xl left">How two people built a voice for every frontline worker.</h1>
              <p className="sub left">A factory worker should get work done just by speaking, in their own language. Here is everything it took: the late nights, the rewrites, and every screen that got thrown away on the way.</p>
            </div>
            <div className="jr-stack" aria-hidden="true">
              <img className="st st1" src="/journey/selfie-peace.jpg" alt="" />
              <img className="st st2" src="/journey/late-night-call.jpg" alt="" />
              <img className="st st3" src="/journey/office.jpg" alt="" />
            </div>
          </div>
        </section>

        <section className="jr-stats container">
          {STATS.map(([n, l], i) => <Reveal key={l} className="jr-stat" delay={i * 60}><b>{n}</b><span>{l}</span></Reveal>)}
        </section>

        <div className="container">
          <section className="jr-film" data-sathi="laugh|This is me at work. Press play!">
            <Reveal><span className="kicker"><i />The demo film</span><h2 className="h-xl left">Watch me work, end to end.</h2></Reveal>
            <Reveal className="jr-yt">
              <iframe src="https://www.youtube-nocookie.com/embed/82uAuXLTNyE?rel=0" title="KamSathi demo film" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
            </Reveal>
            <p className="muted">Also on YouTube: <a href="https://youtu.be/82uAuXLTNyE" target="_blank" rel="noopener">youtu.be/82uAuXLTNyE</a></p>
          </section>

          <section className="jr-people" data-sathi="love|These two built me. Dhruv leads, Kunal keeps everything running.">
            <Reveal className="person lead">
              <img className="round" src="/team/dhruv.png" alt="Dhruv Chaturvedi" />
              <div>
                <span className="kicker"><i />Team leader · product and engineering · 95 commits</span>
                <h2>Dhruv Chaturvedi</h2>
                <p>Took KamSathi from idea to a working product: the voice agent on Gemini Live, the operations API, the worker app and Sathi, the supervisor portal, the Salesforce and ServiceNow integrations, Google Cloud deployment, the film and this website.</p>
                <ul className="chips">{['Voice agent', 'Ops API', 'Mobile app', 'Portal', 'Cloud', 'Design', 'Film'].map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            </Reveal>
            <Reveal className="person">
              <img className="round" src="/team/team-kunal.png" alt="Kunal Gola" />
              <div>
                <span className="kicker"><i />Co-builder · backend and deployment · 9 commits</span>
                <h2>Kunal Gola</h2>
                <p>Added Google sign-in and multilingual worker profiles, distributed tracing and semantic search, iOS simulator and sign-in fixes, and kept careful test and handoff notes.</p>
                <ul className="chips">{['Google sign-in', 'Tracing', 'Testing', 'Docs'].map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            </Reveal>
          </section>

          <section className="jr-wall" data-sathi="laugh|Late nights, chai and a lot of Meet calls!">
            <Reveal><span className="kicker"><i />Behind the build</span><h2 className="h-xl left">The part nobody sees.</h2></Reveal>
            <div className="wall">
              {PHOTOS.map((p, i) => (
                <Reveal key={p.src} className="wall-item" delay={(i % 3) * 70}>
                  <img src={`/journey/${p.src}.jpg`} alt={p.cap} loading="lazy" />
                  <span>{p.cap}</span>
                </Reveal>
              ))}
            </div>
          </section>

          <section className="jr-commits" data-sathi="surprised|104 commits in 4 days? Phew!">
            <Reveal><span className="kicker"><i />The effort, in commits</span><h2 className="h-xl left">104 commits. Every one shipped something.</h2></Reveal>
            <div className="bars">
              {PER_DAY.map(([d, n], i) => (
                <Reveal key={d} className="bar" delay={i * 90}>
                  <b>{n}</b><i style={{ height: `${(n / max) * 100}%` }} /><span>{d}</span>
                </Reveal>
              ))}
            </div>
            <p className="muted">Commits per build day from our Git history: 51,133 lines added and 5,694 removed across 1,203 file changes. Dhruv: 95 commits · Kunal: 9 commits.</p>
          </section>

          <section className="jr-ui" data-sathi="think|Look how I changed. I used to be just a shiny ball!">
            <Reveal><span className="kicker"><i />How the app changed</span><h2 className="h-xl left">Four versions of one screen.</h2></Reveal>
            <div className="evo">
              {UI.map((u, i) => (
                <Reveal key={u.src} className="evo-step" delay={i * 90}>
                  <div className="evo-phone"><img src={`/journey/${u.src}.jpg`} alt={u.title} loading="lazy" /></div>
                  <span className={`doodle d-evo d${i}`}>{u.doodle}</span>
                  <span className="evo-when">{u.when}</span><b>{u.title}</b><p>{u.text}</p>
                </Reveal>
              ))}
            </div>
            <Reveal className="evo-web">
              <div><span className="evo-when">29 Nov · first website</span><img src="/journey/web-v1.jpg" alt="The first KamSathi website" loading="lazy" /></div>
              <p>The first website was one long page of text and screenshots. The one you are reading has a crane you can swing, a Sathi that follows your cursor, and real app screens in every phone.</p>
            </Reveal>
          </section>

          <MeetSathi />

          <section className="jr-days" data-sathi="idle|Here is how the four days went.">
            <Reveal><span className="kicker"><i />Timeline</span><h2 className="h-xl left">Four days that mattered.</h2></Reveal>
            <ol className="timeline">
              {DAYS.map((d, i) => (
                <Reveal as="li" key={d.date} delay={i * 80}>
                  <span className="tl-date">{d.date}</span>
                  <div className="tl-card"><h3>{d.title}</h3><p>{d.text}</p><ul className="chips">{d.tags.map((t) => <li key={t}>{t}</li>)}</ul></div>
                </Reveal>
              ))}
            </ol>
          </section>

          <section className="jr-challenges" data-sathi="sad|These broke along the way… but we fixed every one.">
            <Reveal><span className="kicker"><i />Things that broke</span><h2 className="h-xl left">Challenges we hit, and fixed.</h2></Reveal>
            <div className="ch-grid">
              {CHALLENGES.map(([h, problem, fix], i) => (
                <Reveal key={h} className="ch-card" delay={(i % 3) * 70}><b>{h}</b><p><span>Problem</span>{problem}</p><p><span>Fix</span>{fix}</p></Reveal>
              ))}
            </div>
          </section>

          <section className="jr-gallery">
            <Says>And we are not done. Next stop: a real production line.</Says>
          </section>
        </div>
      </main>
      <PageFoot />
    </div>
  );
}

function PageFoot() {
  return (
    <footer className="footer">
      <div className="container foot-base" style={{ borderTop: 0, marginTop: 0 }}>
        <span><Brand name="gemini" size={14} /> KamSathi · Team Googlu · Built with Google Gemini</span>
        <span><a href="/">Home</a>{onGuide() && <> · <a href={location.pathname}>Guide</a></>} · <a href="/journey">Journey</a> · <a href="/privacy.html">Privacy</a></span>
      </div>
    </footer>
  );
}
