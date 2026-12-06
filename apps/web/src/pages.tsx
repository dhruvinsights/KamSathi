/// <reference types="vite/client" />
import { useState, type ReactNode } from 'react';
import { Brand, Icon } from './components/Icon';
import { Sathi } from './components/Sathi';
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

export function Guide() {
  const worker = JUDGES.filter((j) => j.id.startsWith('W'));
  const sup = JUDGES.find((j) => j.id.startsWith('S'));
  return (
    <div className="page">
      <PageNav />
      <main>
        <section className="pg-hero">
          <div className="container pg-hero-in">
            <div>
              <span className="kicker"><i />KamSathi guide · 3 minutes</span>
              <h1 className="h-xl left">Namaste! Let me<br />show you around.</h1>
              <p className="sub left">Install the app, sign in with the judge login, talk to me, and watch your requests land in the supervisor portal live. Everything you need is on this page.</p>
              <div className="ctas left"><a className="pill pill-primary" href={APK} download><Icon name="download" /> Download for Android</a><a className="link-arrow" href="#logins">Get the logins <Icon name="arrow" /></a></div>
            </div>
            <div className="pg-hero-sathi"><Sathi size={300} className="sathi-pop" /></div>
          </div>
        </section>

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
                  <div className="lc-row"><small>Email</small><code>{sup.email}</code><Copy text={sup.email} /></div>
                  <div className="lc-row"><small>Password</small><code>{sup.password}</code><Copy text={sup.password} /></div>
                  <a className="link-arrow light" href={PORTAL} target="_blank" rel="noopener">Open the portal <Icon name="arrow" /></a>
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
            <a className="pill pill-primary" href={PORTAL} target="_blank" rel="noopener">Open the supervisor portal <Icon name="arrow" /></a>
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
  { date: '6 Dec', title: 'Ready for people', text: 'A spoken tour before sign-up, the release APK, the film, and this website with a crane you can play with.', tags: ['Tour', 'APK', 'Website', 'Film'] },
];

const CHALLENGES: [string, string, string][] = [
  ['Sathi went silent', 'Android quietly disconnected the speaker stream after the mic opened.', 'Open the speaker after the mic and rebuild it the moment it drops.'],
  ['“Hi KamSathi” kept restarting', 'A brief “inactive” app state was treated like going to the background.', 'Only true background stops the listener; permission is asked once.'],
  ['Hindi in English letters', 'The model sometimes answered Hindi in Roman script.', 'A per-language script rule and a language lock for every session.'],
  ['The same fault, five tickets', 'Workers repeat themselves when a machine stays down.', 'A repeat within 24 hours raises the open ticket instead of a new one.'],
  ['The tour read its stage directions', 'Recorded narration included the style prompt out loud.', 'Trimmed every clip with word timestamps; the generator now sends only the line.'],
  ['AI quotas on demo day', 'Free tiers run out exactly when you need them.', 'Key and model failover, and a spoken “busy” message instead of silence.'],
];

export function Journey() {
  return (
    <div className="page">
      <PageNav />
      <main>
        <section className="pg-hero jr-hero">
          <div className="container center">
            <span className="kicker"><i />Dev journey · Team Googlu</span>
            <h1 className="h-xl">How we built KamSathi.</h1>
            <p className="sub">Two people, one idea: a factory worker should be able to get work done just by speaking, in their own language. 95 commits, four build days, a lot of chai.</p>
            <img className="jr-team" src="/team/team-googlu.png" alt="Team Googlu" />
          </div>
        </section>

        <div className="container">
          <section className="jr-people">
            <Reveal className="person lead">
              <img src="/team/team-dhruv.jpg" alt="Dhruv Chaturvedi" />
              <div>
                <span className="kicker"><i />Founder · product and engineering</span>
                <h2>Dhruv Chaturvedi</h2>
                <p>Took KamSathi from idea to a working product: the voice agent on Gemini Live, the operations API, the worker app and Sathi, the supervisor portal, the Salesforce and ServiceNow integrations, Google Cloud deployment, the film and this website.</p>
                <ul className="chips">{['Voice agent', 'Ops API', 'Mobile app', 'Portal', 'Cloud', 'Design', 'Film'].map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            </Reveal>
            <Reveal className="person">
              <img src="/team/team-kunal.png" alt="Kunal Gola" />
              <div>
                <span className="kicker"><i />Co-builder</span>
                <h2>Kunal Gola</h2>
                <p>Added Google sign-in and multilingual worker profiles, distributed tracing and semantic search, iOS simulator and sign-in fixes, and kept careful test and handoff notes.</p>
                <ul className="chips">{['Google sign-in', 'Tracing', 'Testing', 'Docs'].map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            </Reveal>
          </section>

          <section className="jr-days">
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

          <section className="jr-challenges">
            <Reveal><span className="kicker"><i />Things that broke</span><h2 className="h-xl left">Challenges we hit, and fixed.</h2></Reveal>
            <div className="ch-grid">
              {CHALLENGES.map(([h, problem, fix], i) => (
                <Reveal key={h} className="ch-card" delay={(i % 3) * 70}><b>{h}</b><p><span>Problem</span>{problem}</p><p><span>Fix</span>{fix}</p></Reveal>
              ))}
            </div>
          </section>

          <section className="jr-gallery">
            <Says>More photos from the build are coming soon!</Says>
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
