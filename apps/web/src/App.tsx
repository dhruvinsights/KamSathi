import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Brand, Icon, Wordmark, type BrandName } from './components/Icon';
import { Logo } from './components/Logo';
import { Sathi } from './components/Sathi';
import type { IconName } from './icons';

const APK = '/downloads/kamsathi.apk';
const CONTACT = 'dhruvchaturvedi999@gmail.com';
const PORTAL = 'https://kamsathi-googlu-portal.web.app';
/** Flip to true once the release APK (built against the Cloud Run backend) is in public/downloads/. */
const APK_READY = true;
const ApkButton = ({ ghost }: { ghost?: boolean }) => APK_READY
  ? <a className={`btn ${ghost ? 'btn-glass' : 'btn-primary'}`} href={APK} download><Icon name="download" /> Download the Android app</a>
  : <span className="btn btn-glass btn-soon" aria-disabled="true"><Icon name="download" /> Android app · coming soon</span>;

const NAV = [['watch', 'Demo'], ['how', 'How it works'], ['product', 'Product'], ['integrations', 'Integrations'], ['trust', 'Security'], ['invest', 'Invest'], ['faq', 'FAQ']];

const BUILT_ON: { brand?: BrandName; word?: 'salesforce' | 'servicenow'; label?: string }[] = [
  { brand: 'gemini', label: 'Google Gemini' }, { brand: 'cloud', label: 'Google Cloud' }, { brand: 'firebase', label: 'Firebase' },
  { brand: 'google', label: 'Google Workspace' }, { word: 'salesforce' }, { word: 'servicenow' },
  { brand: 'android', label: 'Android' }, { brand: 'apple', label: 'iOS' },
];

const STATS = [['2.7 B', 'deskless workers worldwide'], ['10.6%', 'of India speaks English'], ['29', 'languages KamSathi speaks'], ['0', 'forms, taps or screens to read']];

const STEPS: [IconName, string, string][] = [
  ['mic', '"Hey Google, open KamSathi"', 'The phone\'s own assistant opens KamSathi, already listening. On iPhone, "Hey Siri, KamSathi".'],
  ['languages', 'Speak naturally', '"Line 2 phir band ho gayi" in Hinglish, Tamil or Marathi. KamSathi knows the worker, their machine and their shift.'],
  ['check', 'Confirm with a yes', 'It reads the details back. Nothing is filed without the worker\'s confirmation, and nothing is ever announced before the backend has done it.'],
  ['plug', 'Done, everywhere', 'The ticket is assigned, the supervisor alerted and the record created in Salesforce and ServiceNow. "Bye KamSathi" closes the app.'],
];

const FEATURES: [IconName, string, string, boolean?][] = [
  ['wrench', 'Machine breakdowns', 'Tickets with full history. Recurring faults are linked to earlier incidents, priority is set by the server and the right technician is assigned.'],
  ['wallet', 'Pay, explained', '"Why is my salary less this month?" KamSathi reads the payslip: gross, PF, ESI, advances and days marked absent, and raises a correction when something is wrong.'],
  ['calendar', 'Leave and attendance', 'Turns "parso aur uske agle din" into real dates, checks the balance and files the request for approval. Missed punches too.'],
  ['eyeoff', 'Anonymous complaints', 'Raise a grievance without a name. Anonymity is enforced on the server, so not even the supervisor or the audit log can see who spoke.'],
  ['book', 'Company knowledge', 'Canteen timings, bus routes, PF rules and safety SOPs, answered only from your own documents. If it is not there, KamSathi says so.'],
  ['siren', 'SOS and safety', '"Aag lag gayi!" shows emergency steps at once and alerts the supervisor and the Google Chat space, in every supported language.', true],
];

const TICKS = ['Sathi, an assistant who listens, thinks and smiles back', 'Live captions, interrupt any time', 'First-run tour spoken by the phone itself, offline', 'Receipts for every action, with the system\'s reference'];

const WORKSPACE: [BrandName, string][] = [['chat', 'Google Chat alerts'], ['calendar', 'Google Calendar repair slots'], ['sheets', 'Google Sheets exports'], ['gmail', 'Gmail shift reports'], ['firebase', 'Firebase sign-in']];

const LANGS = ['हिन्दी', 'Hinglish', 'मराठी', 'தமிழ்', 'తెలుగు', 'ગુજરાતી', 'বাংলা', 'ಕನ್ನಡ', 'മലയാളം', 'ਪੰਜਾਬੀ', 'ଓଡ଼ିଆ', 'اردو', 'অসমীয়া', 'नेपाली', 'English', 'Español', 'Português', 'Français', 'Deutsch', 'العربية', '中文', '日本語', '한국어', 'Bahasa'];

const INDUSTRIES: [IconName, string, string][] = [
  ['factory', 'Manufacturing', 'Breakdowns, recurring faults, machine reassignment, shift handover.'],
  ['truck', 'Warehousing & logistics', 'Dock issues, equipment faults, attendance and overtime questions.'],
  ['store', 'Retail & QSR', 'Store SOPs, payslips, leave and anonymous feedback from the counter.'],
  ['hospital', 'Facilities & healthcare', 'Maintenance requests, safety incidents and staff HR in one voice.'],
  ['hardhat', 'Construction & field', 'Site safety, SOS and equipment downtime reported hands-free.'],
];

const TRUST: [IconName, string, string][] = [
  ['shield', 'No false completion', 'Action tools are blocking: the agent cannot announce a result until the backend has returned it.'],
  ['check', 'Confirm before write', 'Every change is read back and needs a clear yes. Unconfirmed writes are rejected and audited.'],
  ['history', 'Full audit trail', 'Every tool step, outcome, language and latency is logged, with secrets and anonymous identities redacted.'],
  ['lock', 'Least privilege', 'Dedicated API-only integration users in each CRM, with only the objects and fields KamSathi needs.'],
  ['book', 'Grounded answers', 'Company questions are answered only from retrieved passages of your own documents.'],
  ['gauge', 'Resilient by design', 'Keys and models fail over, a CRM outage never fails a worker\'s report, and if the AI is busy the phone itself says so.'],
];

const FAQ = [
  ['Do workers need a smartphone or an account of their own?', 'Any Android 7+ or iOS 16.4+ phone works, including low-cost ones. Workers sign in with the login the company gives them or with Google; new workers sign up and a supervisor approves them.'],
  ['What happens if Salesforce or ServiceNow is down?', 'The worker\'s report is saved in KamSathi first and confirmed. The CRM record is written as soon as the system is reachable, and its status is read back from then on.'],
  ['Can supervisors see who filed an anonymous complaint?', 'No. The identity is removed on the server before the complaint is stored, and the audit log redacts it too.'],
  ['Does KamSathi listen all the time?', 'No. The microphone is on only during a conversation. Hands-free start uses the phone\'s own assistant ("Hey Google" or Siri) to open KamSathi.'],
  ['How is it priced?', 'We start with a pilot for one plant. Running KamSathi costs about $2.40 per worker per month on Google Cloud, so it stays affordable at frontline scale.'],
];

/** Fades a block in the first time it scrolls into view (instantly when the visitor prefers reduced motion). */
function Reveal({ as: Tag = 'div', className = '', children, ...rest }: { as?: 'div' | 'li' | 'article' | 'figure' | 'ul'; className?: string; children: ReactNode; [k: string]: unknown }) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const El = Tag as 'div';
  return <El ref={ref as React.Ref<HTMLDivElement>} className={`reveal ${shown ? 'in' : ''} ${className}`} {...rest}>{children}</El>;
}

function Head({ kicker, title, text }: { kicker: string; title: string; text?: string }) {
  return (
    <Reveal className="section-head">
      <span className="kicker">{kicker}</span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </Reveal>
  );
}

function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(scrollY > 8);
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  return (
    <header className="nav-wrap">
      <nav className={`nav glass ${scrolled ? 'scrolled' : ''}`} aria-label="Main">
        <a className="brand" href="#top" aria-label="KamSathi home"><Logo size={32} /><span>KamSathi</span></a>
        <ul className={`nav-links ${open ? 'open' : ''}`} id="nav-links" onClick={(e) => { if ((e.target as HTMLElement).tagName === 'A') setOpen(false); }}>
          {NAV.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
        </ul>
        <div className="nav-cta">
          <a className="btn btn-ghost btn-sm" href={PORTAL} rel="noopener">Admin login</a>
          <a className="btn btn-primary btn-sm" href="#demo">Book a demo</a>
        </div>
        <button className="nav-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="nav-links" onClick={() => setOpen((v) => !v)}>
          <Icon name={open ? 'x' : 'menu'} />
        </button>
      </nav>
    </header>
  );
}

export function App() {
  return (
    <>
      <Nav />
      <main id="top">
        <section className="hero">
          <div className="aurora" aria-hidden="true"><span /><span /><span /></div>
          <div className="container hero-grid">
            <Reveal className="hero-copy">
              <span className="eyebrow"><Brand name="gemini" size={16} /> Built on Google Gemini Live</span>
              <h1>Speak once.<br /><span className="grad">The work gets done.</span></h1>
              <p className="lead">KamSathi is the voice companion for frontline teams. Workers report breakdowns, apply for leave, check their pay and raise complaints by speaking, in their own language. Every request is confirmed, filed in your systems and followed through.</p>
              <div className="hero-ctas">
                <a className="btn btn-primary" href="#demo"><Icon name="mic" /> Book a demo</a>
                <a className="btn btn-glass" href="#watch"><Icon name="play" /> Watch the demo</a>
              </div>
              <ul className="hero-proof">
                <li><Icon name="check" /> 29 languages, Indian languages first</li>
                <li><Icon name="check" /> No taps: open with "Hey Google"</li>
                <li><Icon name="check" /> Salesforce &amp; ServiceNow in seconds</li>
              </ul>
            </Reveal>
            <Reveal className="hero-visual" aria-hidden="true">
              <div className="halo" />
              <figure className="phone phone-back"><img src="/assets/07-leave-salary.png" alt="" /></figure>
              <figure className="phone phone-front"><img src="/assets/06-voice.png" alt="" /></figure>
              <div className="float-card fc-1 glass">
                <span className="fc-ic ok"><Icon name="check" /></span>
                <div><b>MT-1044 filed</b><small>Salesforce Case 00001018 · ServiceNow INC0010017</small></div>
              </div>
              <div className="float-card fc-2 glass">
                <span className="fc-ic"><Icon name="mic" /></span>
                <div><b>"Line 2 ki motor kharab hai"</b><small>Line 2's motor is faulty</small></div>
              </div>
              <div className="hero-sathi"><Sathi size={150} /></div>
            </Reveal>
          </div>
        </section>

        <section className="strip">
          <div className="container">
            <p className="strip-title">Built on Google, works with the systems your company already runs</p>
            <ul className="logos">
              {BUILT_ON.map((b) => (
                <li key={b.label ?? b.word}>{b.brand && <Brand name={b.brand} />}{b.word ? <Wordmark name={b.word} /> : b.label}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section alt" id="watch">
          <div className="container">
            <Head kicker="Demo · 1:43" title="See KamSathi at work"
              text="A real worker, a real phone, real systems: a breakdown reported by voice in Hinglish, filed as a Salesforce case in seconds, a leave question answered from HR, and every feature in the app." />
            <Reveal className="film">
              <video src="/media/kamsathi-film.mp4" poster="/media/film-poster.jpg" controls playsInline preload="metadata" aria-label="KamSathi demo film" />
            </Reveal>
            <Reveal className="film-actions">
              <ApkButton />
              <span className="apk-note">APK for Android 7 and later. Your company gives you the login.</span>
            </Reveal>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <Head kicker="The problem" title="The shop floor is locked out of its own software"
              text="Most frontline workers never use a keyboard at work. Forms, portals and English-only apps mean breakdowns go unreported, leave is chased in person and small problems turn into lost shifts." />
            <div className="stats">
              {STATS.map(([n, l]) => <Reveal key={l} className="stat card"><b>{n}</b><span>{l}</span></Reveal>)}
            </div>
          </div>
        </section>

        <section className="section alt" id="how">
          <div className="container">
            <Head kicker="How it works" title="Open it by voice. Close it by voice."
              text="Nothing to learn and nothing to type. KamSathi reads the request back, files it only after a clear yes, and tells the worker the reference number the system issued." />
            <ol className="steps">
              {STEPS.map(([ic, h, p], i) => (
                <Reveal as="li" key={h} className="step card">
                  <span className="step-n">{i + 1}</span>
                  <span className="step-ic"><Icon name={ic} /></span>
                  <h3>{h}</h3><p>{p}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        <section className="section" id="product">
          <div className="container">
            <Head kicker="Product" title="Everything a worker needs, one sentence away" />
            <div className="features">
              {FEATURES.map(([ic, h, p, danger]) => (
                <Reveal as="article" key={h} className="feature card">
                  <span className={`f-ic ${danger ? 'danger' : ''}`}><Icon name={ic} /></span>
                  <h3>{h}</h3><p>{p}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="section alt">
          <div className="container split">
            <Reveal className="split-copy">
              <span className="kicker">Worker app · iOS and Android</span>
              <h2>Built for gloves, noise and busy hands</h2>
              <p>Big targets, few words and a voice that answers back. Workers can also type, in the same conversation, with the same receipts. It runs smoothly on low-cost phones.</p>
              <ul className="ticks">{TICKS.map((t) => <li key={t}><Icon name="check" /> {t}</li>)}</ul>
            </Reveal>
            <Reveal className="gallery" aria-label="Worker app screens">
              <figure className="phone sm"><img src="/assets/04-home.png" alt="KamSathi home screen in Hindi" loading="lazy" /></figure>
              <figure className="phone sm raise"><img src="/assets/10-voice-complaint.png" alt="Ticket MT-1048 filed by voice" loading="lazy" /></figure>
              <figure className="phone sm"><img src="/assets/07-leave-salary.png" alt="Leave balance and payslip" loading="lazy" /></figure>
            </Reveal>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <Head kicker="Supervisor portal" title="A live control room for every shift"
              text="Open tickets, approvals, recurring faults, HR requests and complaints, updated as workers speak. Every tool step is logged with its outcome, language and latency." />
            <Reveal as="figure" className="browser">
              <div className="browser-bar"><span /><span /><span /><em>KamSathi · Supervisor portal</em></div>
              <img src="/assets/portal-01-overview.png" alt="KamSathi supervisor portal overview" loading="lazy" />
            </Reveal>
          </div>
        </section>

        <section className="section alt" id="integrations">
          <div className="container">
            <Head kicker="Integrations" title="One sentence, every system, in seconds"
              text="KamSathi writes to the tools your teams already use. A breakdown becomes a Salesforce Case and a ServiceNow Incident, routed to the technician, and a change in either system flows back to the worker." />
            <div className="integrations">
              <Reveal className="int card">
                <header><Wordmark name="salesforce" /></header>
                <p>Cases with machine, worker, language, recurring-fault links and owner. Voice search across accounts, contacts, deals and assets.</p>
                <img src="/assets/salesforce-cases.png" alt="Salesforce Cases created by KamSathi" loading="lazy" />
              </Reveal>
              <Reveal className="int card">
                <header><Wordmark name="servicenow" /></header>
                <p>Incidents assigned to the Plant Maintenance group and the technician, closed back in KamSathi when they are resolved.</p>
                <img src="/assets/servicenow-incidents.png" alt="ServiceNow Incidents created by KamSathi" loading="lazy" />
              </Reveal>
            </div>
            <Reveal as="ul" className="chips">
              {WORKSPACE.map(([b, l]) => <li key={l}><Brand name={b} size={18} />{l}</li>)}
              <li><span className="dot" style={{ ['--c' as string]: '#7A8094' }} />HRMS and CMMS adapters</li>
            </Reveal>
          </div>
        </section>

        <section className="section">
          <div className="container split rev">
            <Reveal className="split-copy">
              <span className="kicker">Languages</span>
              <h2>Speaks the way the floor speaks</h2>
              <p>All 22 scheduled Indian languages, Hinglish, English and global languages for multinational plants. The worker switches language mid-sentence, KamSathi follows.</p>
            </Reveal>
            <Reveal as="ul" className="langs" lang="mul">{LANGS.map((l) => <li key={l}>{l}</li>)}</Reveal>
          </div>
        </section>

        <section className="section alt" id="industries">
          <div className="container">
            <Head kicker="Who it is for" title="From one plant to every frontline team" />
            <div className="industries">
              {INDUSTRIES.map(([ic, h, p]) => (
                <Reveal key={h} className="ind card"><span className="f-ic"><Icon name={ic} /></span><h3>{h}</h3><p>{p}</p></Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="trust">
          <div className="container">
            <Head kicker="Security and trust" title="Built to be trusted on the floor and in the boardroom" />
            <div className="trust">
              {TRUST.map(([ic, h, p]) => <Reveal key={h} className="t card"><Icon name={ic} /><h3>{h}</h3><p>{p}</p></Reveal>)}
            </div>
          </div>
        </section>

        <section className="section alt" id="faq">
          <div className="container narrow">
            <Head kicker="FAQ" title="Questions teams ask us" />
            <div className="faq">
              {FAQ.map(([q, a]) => <details key={q} className="card"><summary>{q}<Icon name="plus" /></summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>

        <section className="section alt" id="invest">
          <div className="container narrow">
            <Head kicker="Sponsor or invest" title="Help every frontline worker get a voice"
              text="Coming soon on Google Play and the App Store. Tested and safe on Android devices; runs smoothly on iPhone 17 Pro (Simulator) and a real iPhone 18 Pro." />
            <form className="invest card" onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const body = `Name: ${f.get('name')}\nCompany: ${f.get('company')}\nInterest: ${f.get('interest')}\n\n${f.get('message')}`;
              window.location.href = `mailto:${CONTACT}?subject=${encodeURIComponent('KamSathi: ' + f.get('interest'))}&body=${encodeURIComponent(body)}`;
            }}>
              <input name="name" placeholder="Your name" required />
              <input name="company" placeholder="Company or fund" />
              <select name="interest"><option>Sponsorship</option><option>Investment</option><option>Pilot at our plant</option></select>
              <textarea name="message" rows={4} placeholder="A short note" required />
              <button className="btn btn-primary" type="submit">Send</button>
              <p className="apk-note">Or write to <b>{CONTACT}</b></p>
            </form>
          </div>
        </section>

        <section className="section" id="demo">
          <div className="container">
            <Reveal className="cta glass">
              <Sathi size={150} className="cta-mascot" />
              <div>
                <h2>Give every worker a voice that gets things done</h2>
                <p>Start with one plant. We connect your CRM and HR systems, load your company documents and train your supervisors in a week.</p>
              </div>
              <div className="cta-actions">
                <a className="btn btn-primary" href="#watch"><Icon name="play" /> Watch the demo</a>
                <ApkButton ghost />
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container foot-grid">
          <div className="foot-brand">
            <a className="brand" href="#top"><Logo size={32} /><span>KamSathi</span></a>
            <p>The voice companion for every frontline worker.</p>
            <p className="built-on"><Brand name="gemini" size={16} /> Built with Google Gemini</p>
          </div>
          <div><h4>Product</h4><a href="#how">How it works</a><a href="#product">Features</a><a href="#integrations">Integrations</a><a href="#trust">Security</a></div>
          <div><h4>Company</h4><a href="#industries">Industries</a><a href="#faq">FAQ</a><a href="#demo">Contact</a></div>
          <div><h4>Get started</h4><a href={PORTAL} rel="noopener">Admin login</a><a href="#demo">Book a demo</a>{APK_READY && <a href={APK} download>Android app (APK)</a>}<a href="#watch">Watch the demo</a></div>
        </div>
        <div className="container foot-base"><span>© 2026 KamSathi · Team Googlu</span><span>Made in India for frontline teams everywhere</span></div>
      </footer>
    </>
  );
}
