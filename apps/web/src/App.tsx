import { useCallback, useEffect, useState } from 'react';
import { Brand, Icon, Wordmark, type BrandName } from './components/Icon';
import { Logo } from './components/Logo';
import { Sathi } from './components/Sathi';
import { Aurora, CountUp, Device, Marquee, Reveal, SplitText, Spotlight, useScrollProgress } from './fx';
import type { IconName } from './icons';

const APK = '/downloads/kamsathi.apk';
const CONTACT = 'dhruvchaturvedi999@gmail.com';
const PORTAL = 'https://kamsathi-googlu-portal.web.app';
const GEMINI: [string, string, string] = ['#4285F4', '#9B72CB', '#D96570'];

const ApkButton = ({ dark }: { dark?: boolean }) =>
  <a className={`pill ${dark ? 'pill-light' : 'pill-dark'}`} href={APK} download><Icon name="download" /> Download for Android</a>;

const NAV = [['story', 'Overview'], ['watch', 'Film'], ['product', 'Features'], ['integrations', 'Integrations'], ['trust', 'Security'], ['faq', 'FAQ']];

const BUILT_ON: { brand?: BrandName; word?: 'salesforce' | 'servicenow'; label?: string }[] = [
  { brand: 'gemini', label: 'Google Gemini' }, { brand: 'cloud', label: 'Google Cloud' }, { brand: 'firebase', label: 'Firebase' },
  { brand: 'google', label: 'Google Workspace' }, { word: 'salesforce' }, { word: 'servicenow' },
  { brand: 'android', label: 'Android' }, { brand: 'apple', label: 'iOS' },
];

const STORY: { img: string; kicker: string; title: string; text: string }[] = [
  { img: '/assets/04-home.png', kicker: 'Open', title: '“Hi KamSathi.”', text: 'No app to learn. Say the wake phrase on the Home screen, or ask “Hey Google, open KamSathi”. Sathi is already listening.' },
  { img: '/assets/06-voice.png', kicker: 'Speak', title: 'Your words. Your language.', text: '“Line 2 phir band ho gayi” in Hinglish, Tamil or Marathi. KamSathi knows the worker, their machine and their shift.' },
  { img: '/assets/10-voice-complaint.png', kicker: 'Confirm', title: 'Nothing filed without a yes.', text: 'Sathi reads the details back. One “haan” and the ticket is created, assigned and written to Salesforce and ServiceNow.' },
  { img: '/assets/07-leave-salary.png', kicker: 'Done', title: 'Pay, leave and answers.', text: 'Leave balance, payslip explained, canteen timings from company documents. Every action ends with a receipt.' },
];

const STATS: [string, string][] = [['2.7B', 'deskless workers worldwide'], ['10.6%', 'of India speaks English'], ['29', 'languages KamSathi speaks'], ['0', 'forms to fill or screens to read']];

const FEATURES: [IconName, string, string, string?][] = [
  ['wrench', 'Machine breakdowns', 'Tickets with full history. Recurring faults are linked, priority set by the server, the right technician assigned. A repeat report raises the same ticket, never a duplicate.', 'wide'],
  ['wallet', 'Pay, explained', '“Why is my salary less?” Gross, PF, ESI, advances and absences, read from the payslip.'],
  ['calendar', 'Leave and attendance', 'Turns “parso aur uske agle din” into real dates and files the request.'],
  ['eyeoff', 'Anonymous complaints', 'Anonymity is enforced on the server. Not even the audit log knows who spoke.'],
  ['book', 'Company knowledge', 'Canteen, bus routes, PF rules and SOPs, answered only from your own documents.'],
  ['siren', 'SOS and safety', '“Aag lag gayi!” shows emergency steps at once and alerts the supervisor and Google Chat, in every language.', 'danger full'],
];

const LANGS = ['हिन्दी', 'Hinglish', 'मराठी', 'தமிழ்', 'తెలుగు', 'ગુજરાતી', 'বাংলা', 'ಕನ್ನಡ', 'മലയാളം', 'ਪੰਜਾਬੀ', 'ଓଡ଼ିଆ', 'اردو', 'অসমীয়া', 'नेपाली', 'English', 'Español', 'Português', 'Français', 'Deutsch', 'العربية', '中文', '日本語', '한국어', 'Bahasa'];

const WORKSPACE: [BrandName, string][] = [['chat', 'Google Chat alerts'], ['calendar', 'Calendar repair slots'], ['sheets', 'Sheets exports'], ['gmail', 'Gmail shift reports'], ['firebase', 'Firebase sign-in']];

const TRUST: [IconName, string, string][] = [
  ['shield', 'No false completion', 'The agent cannot announce a result until the backend has returned it.'],
  ['check', 'Confirm before write', 'Every change is read back and needs a clear yes. Unconfirmed writes are rejected.'],
  ['history', 'Full audit trail', 'Every tool step, outcome, language and latency, with secrets and anonymous identities redacted.'],
  ['lock', 'Least privilege', 'API-only integration users in each CRM, with only the fields KamSathi needs.'],
  ['book', 'Grounded answers', 'Company questions answered only from passages of your own documents.'],
  ['gauge', 'Resilient by design', 'Keys and models fail over; a CRM outage never fails a worker’s report.'],
];

const FAQ = [
  ['Which phones does it run on?', 'Any Android 7+ phone, including low-cost ones, and iPhone on iOS 16.4+. The Android app is tested and safe on real devices; on iOS it runs on the iPhone 17 Pro Simulator and a real iPhone 18 Pro. Google Play and App Store listings are coming soon.'],
  ['What happens if Salesforce or ServiceNow is down?', 'The report is saved in KamSathi first and confirmed. The CRM record is written as soon as the system is reachable.'],
  ['Can supervisors see who filed an anonymous complaint?', 'No. The identity is removed on the server before the complaint is stored, and the audit log redacts it too.'],
  ['Does KamSathi listen all the time?', 'Only for the wake phrase while the app is open on the Home screen, and on the phone where possible. Conversations start when the worker says “Hi KamSathi” or taps the mic.'],
  ['How is it priced?', 'We start with a pilot for one plant. Running KamSathi costs about $2.40 per worker per month on Google Cloud.'],
];

function Nav() {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const el = document.elementsFromPoint(innerWidth / 2, 60).find((e) => !e.closest('.nav'));
      setDark(!!el?.closest('.dark'));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(check); };
    check();
    addEventListener('scroll', on, { passive: true });
    return () => { removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  return (
    <header className={`nav ${open ? 'open' : ''} ${dark ? 'nav-dark' : ''}`}>
      <nav className="nav-in" aria-label="Main">
        <a className="brand" href="#top" aria-label="KamSathi home"><Logo size={26} /><span>KamSathi</span></a>
        <ul className="nav-links" id="nav-links" onClick={(e) => { if ((e.target as HTMLElement).tagName === 'A') setOpen(false); }}>
          {NAV.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
          <li className="nav-only-m"><a href={PORTAL} rel="noopener">Admin login</a></li>
        </ul>
        <div className="nav-cta">
          <a className="nav-admin" href={PORTAL} rel="noopener">Admin login</a>
          <a className="pill pill-blue pill-sm" href="#invest">Sponsor us</a>
          <button className="nav-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="nav-links" onClick={() => setOpen((v) => !v)}>
            <Icon name={open ? 'x' : 'menu'} />
          </button>
        </div>
      </nav>
    </header>
  );
}

/** Pinned hero: the headline gives way while an iPhone and a Pixel rise and turn to face the visitor. */
function Hero() {
  const ref = useScrollProgress<HTMLElement>();
  return (
    <section className="hero" ref={ref} id="top">
      <div className="hero-pin">
        <Aurora colors={GEMINI} bg="#FFFFFF" amount={0.5} />
        <div className="hero-copy">
          <span className="eyebrow"><Brand name="gemini" size={16} /> Built on Google Gemini Live</span>
          <SplitText as="h1" text={'Speak once.\nThe work gets done.'} className="display" />
          <p className="lead">The voice companion for frontline teams. Report a breakdown, apply for leave or raise a complaint by speaking, in your own language.</p>
          <div className="ctas">
            <ApkButton />
            <a className="link-arrow" href="#watch">Watch the film <Icon name="arrow" /></a>
          </div>
          <p className="fine">Android app available now · Coming soon on Google Play and the App Store</p>
        </div>
        <div className="hero-stage" aria-hidden="true">
          <Device kind="pixel" src="/assets/04-home.png" className="hp hp-pixel" />
          <Device kind="iphone" src="/assets/06-voice.png" className="hp hp-iphone" />
          <div className="chip-float cf-1"><span className="cf-ic ok"><Icon name="check" /></span><div><b>MT-1044 filed</b><small>Salesforce Case 00001018</small></div></div>
          <div className="chip-float cf-2"><span className="cf-ic"><Icon name="mic" /></span><div><b>“Line 2 ki motor kharab hai”</b><small>Hinglish · understood</small></div></div>
        </div>
      </div>
    </section>
  );
}

/** Pinned scroll story on black: one phone turns slowly while its screen walks through a conversation. */
function Story() {
  const [step, setStep] = useState(0);
  const onStep = useCallback((i: number) => setStep(i), []);
  const ref = useScrollProgress<HTMLElement>(STORY.length, onStep);
  return (
    <section className="story dark" id="story" ref={ref} style={{ height: `${STORY.length * 90 + 60}vh` }}>
      <div className="story-pin">
        <div className="story-copy">
          <span className="kicker">How it works</span>
          <ol>
            {STORY.map((s, i) => (
              <li key={s.kicker} className={i === step ? 'on' : ''}>
                <span className="story-k">{String(i + 1).padStart(2, '0')} · {s.kicker}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="story-bar"><span /></div>
        </div>
        <div className="story-device">
          <div className="glow" />
          <Device kind="iphone" className="story-phone">
            {STORY.map((s, i) => <img key={s.img} src={s.img} alt={i === step ? s.title : ''} className={i === step ? 'on' : ''} draggable={false} />)}
          </Device>
        </div>
      </div>
    </section>
  );
}

/** Two phones that swing in from the sides as the section crosses the screen. */
function Devices() {
  const ref = useScrollProgress<HTMLElement>(0, undefined, 'pass');
  return (
    <section className="devices light-2" ref={ref}>
      <div className="container center">
        <Reveal><span className="kicker">Android and iPhone</span></Reveal>
        <SplitText text={'Works on the phone\nalready in their pocket.'} className="h-xl" />
        <Reveal><p className="sub">Tested and safe on Android devices. Runs smoothly on iPhone 17 Pro (Simulator) and a real iPhone 18 Pro. Built for low-cost phones, gloves and noise.</p></Reveal>
      </div>
      <div className="duo">
        <div className="duo-item duo-l"><Device kind="pixel" src="/assets/07-leave-salary.png" alt="KamSathi on an Android phone: leave and salary" /><span className="duo-label"><Brand name="android" size={18} /> Android 7+ · available now</span></div>
        <div className="duo-item duo-r"><Device kind="iphone" src="/assets/10-voice-complaint.png" alt="KamSathi on iPhone: ticket filed by voice" /><span className="duo-label"><Brand name="apple" size={18} /> iOS 16.4+ · App Store soon</span></div>
      </div>
      <Reveal className="stores">
        <span className="store"><Brand name="android" size={20} /><span><small>Coming soon on</small>Google Play</span></span>
        <span className="store"><Brand name="apple" size={20} /><span><small>Coming soon on the</small>App Store</span></span>
      </Reveal>
    </section>
  );
}

/** Supervisor portal in a browser frame that tilts flat as it scrolls into view. */
function Portal() {
  const ref = useScrollProgress<HTMLElement>(0, undefined, 'pass');
  return (
    <section className="portal dark" ref={ref}>
      <Aurora colors={['#1A73E8', '#7B4DD6', '#0B0B0F']} bg="#000000" amount={0.6} className="dim" />
      <div className="container center rel">
        <Reveal><span className="kicker">Supervisor portal</span></Reveal>
        <SplitText text={'A live control room\nfor every shift.'} className="h-xl" />
        <Reveal><p className="sub">Open tickets, approvals, recurring faults, HR requests and complaints, updated as workers speak.</p></Reveal>
        <Reveal><a className="link-arrow light" href={PORTAL} rel="noopener">Admin login <Icon name="arrow" /></a></Reveal>
      </div>
      <figure className="browser">
        <div className="browser-bar"><span /><span /><span /><em>kamsathi-googlu-portal.web.app</em></div>
        <img src="/assets/portal-01-overview.png" alt="KamSathi supervisor portal overview" loading="lazy" />
      </figure>
    </section>
  );
}

function Invest() {
  const [sent, setSent] = useState(false);
  return (
    <section className="invest dark" id="invest">
      <Aurora colors={GEMINI} bg="#000000" amount={0.45} className="dim" />
      <div className="container invest-grid rel">
        <div>
          <span className="kicker">Sponsor or invest</span>
          <SplitText text={'Help every frontline\nworker get a voice.'} className="h-xl left" />
          <p className="sub left">We are piloting in Indian plants first. Sponsor a pilot, invest, or bring KamSathi to your factory floor.</p>
          <p className="fine light">Or write to <b>{CONTACT}</b></p>
        </div>
        <form className="invest-form" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const body = `Name: ${f.get('name')}\nCompany: ${f.get('company')}\nInterest: ${f.get('interest')}\n\n${f.get('message')}`;
          window.location.href = `mailto:${CONTACT}?subject=${encodeURIComponent('KamSathi: ' + f.get('interest'))}&body=${encodeURIComponent(body)}`;
          setSent(true);
        }}>
          <label><span>Name</span><input name="name" required autoComplete="name" /></label>
          <label><span>Company or fund</span><input name="company" autoComplete="organization" /></label>
          <label><span>Interest</span><select name="interest"><option>Sponsorship</option><option>Investment</option><option>Pilot at our plant</option></select></label>
          <label><span>Message</span><textarea name="message" rows={4} required /></label>
          <button className="pill pill-light" type="submit">Send</button>
          {sent && <p className="fine light">Your email app should open with the message ready. If it did not, write to {CONTACT}.</p>}
        </form>
      </div>
    </section>
  );
}

export function App() {
  useEffect(() => { document.documentElement.classList.add('js'); }, []);
  return (
    <>
      <Nav />
      <main>
        <Hero />

        <section className="logos-strip">
          <p className="fine">Built on Google. Works with the systems your company already runs.</p>
          <Marquee speed={36}>
            {BUILT_ON.map((b) => <span key={b.label ?? b.word} className="logo-item">{b.brand && <Brand name={b.brand} size={22} />}{b.word ? <Wordmark name={b.word} /> : b.label}</span>)}
          </Marquee>
        </section>

        <Story />

        <section className="film-sec dark" id="watch">
          <div className="container center">
            <Reveal><span className="kicker">The film · 1:43</span></Reveal>
            <SplitText text="See KamSathi at work." className="h-xl" />
            <Reveal className="film"><video src="/media/kamsathi-film.mp4" poster="/media/film-poster.jpg" controls playsInline preload="metadata" aria-label="KamSathi demo film" /></Reveal>
          </div>
        </section>

        <section className="stats-sec">
          <div className="container">
            <SplitText text={'The shop floor is locked out\nof its own software.'} className="h-xl" />
            <div className="stats">
              {STATS.map(([n, l], i) => <Reveal key={l} className="stat" delay={i * 90}><b className="grad"><CountUp value={n} /></b><span>{l}</span></Reveal>)}
            </div>
          </div>
        </section>

        <section className="features-sec light-2" id="product">
          <div className="container">
            <Reveal><span className="kicker">Features</span></Reveal>
            <SplitText text={'Everything a worker needs.\nOne sentence away.'} className="h-xl left" />
            <div className="bento">
              {FEATURES.map(([ic, h, p, cls], i) => (
                <Reveal key={h} delay={(i % 3) * 80} className={cls ?? ''}>
                  <Spotlight className="tile"><span className="tile-ic"><Icon name={ic} /></span><h3>{h}</h3><p>{p}</p></Spotlight>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <Devices />

        <Portal />

        <section className="int-sec" id="integrations">
          <div className="container">
            <Reveal><span className="kicker">Integrations</span></Reveal>
            <SplitText text={'One sentence.\nEvery system. In seconds.'} className="h-xl left" />
            <Reveal><p className="sub left">A breakdown becomes a Salesforce Case and a ServiceNow Incident, routed to the technician. A change in either system flows back to the worker.</p></Reveal>
            <div className="int-grid">
              <Reveal><Spotlight className="tile int"><Wordmark name="salesforce" /><p>Cases with machine, worker, language, recurring-fault links and owner.</p><img src="/assets/salesforce-cases.png" alt="Salesforce Cases created by KamSathi" loading="lazy" /></Spotlight></Reveal>
              <Reveal delay={90}><Spotlight className="tile int"><Wordmark name="servicenow" /><p>Incidents assigned to Plant Maintenance and closed back in KamSathi when resolved.</p><img src="/assets/servicenow-incidents.png" alt="ServiceNow Incidents created by KamSathi" loading="lazy" /></Spotlight></Reveal>
            </div>
            <Reveal as="ul" className="chips">{WORKSPACE.map(([b, l]) => <li key={l}><Brand name={b} size={18} />{l}</li>)}</Reveal>
          </div>
        </section>

        <section className="langs-sec dark">
          <div className="container center">
            <Reveal><span className="kicker">29 languages</span></Reveal>
            <SplitText text={'Speaks the way\nthe floor speaks.'} className="h-xl" />
          </div>
          <div className="lang-rows" lang="mul">
            <Marquee speed={50}>{LANGS.slice(0, 12).map((l) => <span key={l} className="lang">{l}</span>)}</Marquee>
            <Marquee speed={56} reverse>{LANGS.slice(12).map((l) => <span key={l} className="lang">{l}</span>)}</Marquee>
          </div>
        </section>

        <section className="trust-sec" id="trust">
          <div className="container">
            <Reveal><span className="kicker">Security and trust</span></Reveal>
            <SplitText text={'Trusted on the floor.\nAnd in the boardroom.'} className="h-xl left" />
            <div className="trust">
              {TRUST.map(([ic, h, p], i) => <Reveal key={h} delay={(i % 3) * 80}><Spotlight className="tile small"><span className="tile-ic"><Icon name={ic} /></span><h3>{h}</h3><p>{p}</p></Spotlight></Reveal>)}
            </div>
          </div>
        </section>

        <section className="faq-sec light-2" id="faq">
          <div className="container narrow">
            <SplitText text="Questions teams ask us." className="h-xl left" />
            <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}<Icon name="plus" /></summary><p>{a}</p></details>)}</div>
          </div>
        </section>

        <Invest />

        <section className="cta-sec">
          <Aurora colors={GEMINI} bg="#FFFFFF" amount={0.4} />
          <div className="container center rel">
            <Sathi size={120} />
            <SplitText text={'Give every worker a voice\nthat gets things done.'} className="h-xl" />
            <div className="ctas center"><ApkButton /><a className="link-arrow" href="#watch">Watch the film <Icon name="arrow" /></a></div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container foot-grid">
          <div className="foot-brand"><a className="brand" href="#top"><Logo size={26} /><span>KamSathi</span></a><p>The voice companion for every frontline worker.</p><p className="built-on"><Brand name="gemini" size={14} /> Built with Google Gemini</p></div>
          <div><h4>Product</h4><a href="#story">How it works</a><a href="#product">Features</a><a href="#integrations">Integrations</a><a href="#trust">Security</a></div>
          <div><h4>Company</h4><a href="#invest">Sponsor us</a><a href="#faq">FAQ</a><a href="/privacy.html">Privacy</a></div>
          <div><h4>Get started</h4><a href={PORTAL} rel="noopener">Admin login</a><a href={APK} download>Android app (APK)</a><a href="#watch">Watch the film</a></div>
        </div>
        <div className="container foot-base"><span>© 2026 KamSathi · Team Googlu</span><span>Made in India for frontline teams everywhere</span></div>
      </footer>
    </>
  );
}
