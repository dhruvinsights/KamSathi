import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { Brand, Icon, Wordmark, type BrandName } from './components/Icon';
import { CountUp, Device, Marquee, Reveal, SplitText, Spotlight, useScrollProgress } from './fx';
/** A real app screenshot, fitted inside the phone screen. */
const shot = (src: string) => () => <img src={src} alt="" draggable={false} />;
const [LiveHome, LiveVoice, LiveTicket, LiveLeave] = ['04-home', '06-voice', '10-voice-complaint', '07-leave-salary'].map((n) => shot(`/assets/${n}.png`));
import { Assistant } from './assistant';
import { Sathi } from './components/Sathi';
import type { IconName } from './icons';

const APK = '/downloads/kamsathi.apk';
const CONTACT = 'dhruvchaturvedi999@gmail.com';
const PORTAL = 'https://kamsathi-googlu-portal.web.app';

const ApkButton = () => <a className="pill pill-primary" href={APK} download><Icon name="download" /> Download for Android</a>;
const Kicker = ({ children }: { children: string }) => <span className="kicker"><i />{children}</span>;
const LogoMark = ({ size = 40 }: { size?: number }) => <img className="logo-mark" src="/visuals/sathi-3d.webp" width={size} height={size} alt="" />;

/** Start the demo film from any "Live demo" link; the click counts as the gesture that lets it play with sound. */
function playFilm() {
  const v = document.querySelector<HTMLVideoElement>('#watch video');
  if (!v) return;
  v.preload = 'auto';
  setTimeout(() => { v.play().catch(() => {}); }, 600);
}

/** Begin buffering the film well before it scrolls into view, so it plays at once. */
function useFilmPreload() {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current; if (!v) return;
    const warm = () => { v.preload = 'auto'; v.load(); io.disconnect(); };
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) warm(); }, { rootMargin: '2500px 0px' });
    io.observe(v);
    const t = setTimeout(warm, 4000);
    return () => { io.disconnect(); clearTimeout(t); };
  }, []);
  return ref;
}

const NAV = [['watch', 'Live demo'], ['story', 'How it works'], ['journey', 'Rollout'], ['product', 'Features'], ['integrations', 'Integrations'], ['trust', 'Security'], ['faq', 'FAQ']];

const BUILT_ON: { brand?: BrandName; word?: 'salesforce' | 'servicenow'; label?: string }[] = [
  { brand: 'gemini', label: 'Google Gemini' }, { brand: 'cloud', label: 'Google Cloud' }, { brand: 'firebase', label: 'Firebase' },
  { brand: 'google', label: 'Google Workspace' }, { word: 'salesforce' }, { word: 'servicenow' },
  { brand: 'android', label: 'Android' }, { brand: 'apple', label: 'iOS' },
];

/** Feature cards that fly in and settle around the two phones in the hero. */
const ORBIT: [IconName, string, string][] = [
  ['wrench', 'Machine tickets', 'MT-1044 · technician assigned'],
  ['wallet', 'Payslip explained', 'PF, ESI, advances, absences'],
  ['calendar', 'Leave in one line', '“parso aur uske agle din”'],
  ['eyeoff', 'Anonymous complaints', 'Identity removed on the server'],
  ['siren', 'SOS in a second', 'Supervisor and Chat alerted'],
  ['book', 'Company answers', 'Only from your documents'],
  ['languages', '29 languages', 'हिन्दी · தமிழ் · मराठी · English'],
  ['plug', 'Salesforce + ServiceNow', 'Case 00001018 · INC0010017'],
];

const STORY: { screen: () => ReactElement; kicker: string; title: string; text: string }[] = [
  { screen: LiveHome, kicker: 'Open', title: '“Hi KamSathi.”', text: 'No app to learn. Say the wake phrase on the Home screen, or “Hey Google, open KamSathi”. Sathi is already listening.' },
  { screen: LiveVoice, kicker: 'Speak', title: 'Your words. Your language.', text: '“Line 2 phir band ho gayi” in Hinglish, Tamil or Marathi. KamSathi knows the worker, the machine and the shift.' },
  { screen: LiveTicket, kicker: 'Confirm', title: 'Nothing filed without a yes.', text: 'Sathi reads the details back. One “haan” and the ticket is created, assigned and written to Salesforce and ServiceNow.' },
  { screen: LiveLeave, kicker: 'Done', title: 'Pay, leave and answers.', text: 'Leave balance, payslip explained, canteen timings from company documents. Every action ends with a receipt.' },
];

/** What the worker in the photo says, in four of the languages he could use. */
const SAYS: [string, string][] = [
  ['Hinglish', 'Line 2 ki machine phir band ho gayi.'],
  ['Hindi', 'लाइन 2 की मशीन फिर बंद हो गई।'],
  ['Tamil', 'லைன் 2 மெஷின் மீண்டும் நின்றுவிட்டது.'],
  ['Marathi', 'लाइन 2 चे मशीन पुन्हा बंद पडले.'],
];

/** The B2B journey: what the company does, and what each worker does. */
const JOURNEY: [string, [IconName, string, string][]][] = [
  ['For the company', [
    ['layout', 'Register the company', 'An admin signs up on the web with a company email and picks a plan. A 14-day trial needs no card.'],
    ['plug', 'Connect your systems', 'Link Salesforce, ServiceNow and HR, and upload company documents: SOPs, canteen, bus routes, PF rules.'],
    ['check', 'Invite and approve workers', 'Share the company code, or let workers join with the company email domain. Supervisors approve in one tap.'],
    ['gauge', 'Run the shift live', 'The portal shows tickets, approvals, complaints and every voice action as it happens. Export to Sheets anytime.'],
  ]],
  ['For every worker', [
    ['download', 'Download and pick a language', 'Install the app. The first screen asks for the language, once, in that language.'],
    ['play', 'Learn in one minute', 'Sathi walks through the app by voice before any form. Skip anytime.'],
    ['mic', 'Say “Hi KamSathi”', 'Report a breakdown, ask about leave or pay, raise a complaint. Sathi reads it back and files it on a yes.'],
    ['history', 'Get a receipt, follow it up', 'Every action ends with a reference number. Ask again later and Sathi tells the status.'],
  ]],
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
  ['Does KamSathi listen all the time?', 'Only for the wake phrase while the app is open on the Home screen, on the phone where possible. Conversations start when the worker says “Hi KamSathi” or taps the mic.'],
  ['How is it priced?', 'We start with a pilot for one plant. Running KamSathi costs about $2.40 per worker per month on Google Cloud.'],
];

function Nav() {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const el = document.elementsFromPoint(innerWidth / 2, 64).find((e) => !e.closest('.nav'));
      setDark(!!el?.closest('.dark'));
      const max = document.documentElement.scrollHeight - innerHeight;
      document.documentElement.style.setProperty('--sp', String(max > 0 ? scrollY / max : 0));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(check); };
    check();
    addEventListener('scroll', on, { passive: true });
    addEventListener('resize', on);
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, []);
  return (
    <header className={`nav ${open ? 'open' : ''} ${dark ? 'nav-dark' : ''}`}>
      <nav className="nav-in" aria-label="Main">
        <a className="brand" href="#top" aria-label="KamSathi home"><LogoMark /><span>KamSathi</span></a>
        <ul className="nav-links" id="nav-links" onClick={(e) => { const a = e.target as HTMLElement; if (a.tagName !== 'A') return; setOpen(false); if (a.getAttribute('href') === '#watch') playFilm(); }}>
          {NAV.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
          <li className="nav-only-m"><a href={PORTAL} rel="noopener">Admin login</a></li>
        </ul>
        <div className="nav-cta">
          <a className="nav-admin" href={PORTAL} rel="noopener">Admin login</a>
          <a className="pill pill-primary pill-sm" href="#invest">Sponsor us</a>
          <button className="nav-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="nav-links" onClick={() => setOpen((v) => !v)}>
            <Icon name={open ? 'x' : 'menu'} />
          </button>
        </div>
      </nav>
      <span className="scroll-line" aria-hidden="true" />
    </header>
  );
}

/** Tilts its children toward the pointer (sets --mx and --my from -1 to 1). */
function useTilt<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const on = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--mx', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
        el.style.setProperty('--my', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
      });
    };
    addEventListener('pointermove', on, { passive: true });
    return () => { removeEventListener('pointermove', on); cancelAnimationFrame(raf); };
  }, []);
  return ref;
}

/**
 * Pinned hero. A hard hat with a headset swings from a crane over the headline; scrolling hoists it away, the
 * headline splits, a Pixel and an iPhone rise and turn in 3D, and feature cards fly in and settle around them.
 */
/**
 * Lets the visitor grab Sathi: dragging swings him on the cable (angle around the hook's pivot) and pulling
 * stretches the cable. On release a damped spring brings him back, then the idle swing takes over again.
 */
function useCrane() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0, dragging = false, start = { ang: 0, len: 0 }, ang = 0, len = 0, va = 0, vl = 0, pivot = { x: 0, y: 0 };
    const apply = () => { el.style.transform = `rotate(${ang.toFixed(2)}deg)`; el.style.setProperty('--st', `${len.toFixed(1)}px`); };
    const polar = (e: PointerEvent) => {
      const dx = e.clientX - pivot.x, dy = e.clientY - pivot.y;
      return { ang: (Math.atan2(-dx, dy) * 180) / Math.PI, len: Math.hypot(dx, dy) };
    };
    const down = (e: PointerEvent) => {
      if (e.button > 0) return;
      cancelAnimationFrame(raf);
      const r = el.getBoundingClientRect();
      pivot = { x: r.left + r.width / 2, y: r.top };
      const p = polar(e);
      start = { ang: p.ang - ang, len: p.len - len };
      dragging = true;
      el.classList.add('dragging');
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const p = polar(e);
      ang = Math.max(-38, Math.min(38, p.ang - start.ang));
      len = Math.max(-30, Math.min(170, (p.len - start.len) * 0.85));
      apply();
    };
    const spring = () => {
      va += -0.06 * ang - 0.06 * va; ang += va;
      vl += -0.12 * len - 0.1 * vl; len += vl;
      apply();
      if (Math.abs(ang) + Math.abs(va) + Math.abs(len) + Math.abs(vl) > 0.08) raf = requestAnimationFrame(spring);
      else { ang = len = va = vl = 0; el.style.transform = ''; el.style.removeProperty('--st'); el.classList.remove('dragging'); }
    };
    const up = () => { if (!dragging) return; dragging = false; va = vl = 0; raf = requestAnimationFrame(spring); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
  }, []);
  return ref;
}

function Hero() {
  const ref = useScrollProgress<HTMLElement>();
  const tilt = useTilt<HTMLDivElement>();
  const crane = useCrane();
  return (
    <section className="hero" ref={ref} id="top">
      <div className="hero-pin" ref={tilt}>
        <h1 className="hero-type" aria-label="Speak once. Work done.">
          <span className="ht-1" aria-hidden="true">Speak once.</span>
          <span className="ht-2" aria-hidden="true">Work done.</span>
        </h1>
        <div className="hat-rig" aria-hidden="true">
          <div className="hat-swing" ref={crane} title="Grab Sathi and give him a swing">
            <span className="cable c1" /><span className="cable c2" />
            <img className="hat" src="/visuals/sathi-hanging.webp" alt="" draggable={false} />
          </div>
        </div>
        <span className="hat-shadow" aria-hidden="true" />
        <div className="hero-foot">
          <p className="lead">The voice companion for frontline teams. Workers report breakdowns, apply for leave and raise complaints by speaking, in their own language.</p>
          <div className="ctas"><ApkButton /><a className="link-arrow" href="#watch" onClick={playFilm}>Watch the film <Icon name="arrow" /></a></div>
        </div>
        <p className="hero-meta"><Brand name="gemini" size={16} /> Built on Gemini Live<span>Android now · Google Play and App Store soon</span></p>
        <div className="hero-stage" aria-hidden="true">
          <Device kind="pixel" className="hp hp-pixel" src="/assets/04-home.png" alt="KamSathi home screen" />
          <Device kind="iphone" className="hp hp-iphone" src="/assets/06-voice.png" alt="KamSathi voice screen" />
          {ORBIT.map(([ic, h, s], i) => (
            <div key={h} className={`orbit o${i}`} style={{ ['--d' as string]: (i % 4) * 0.035 + (i > 3 ? 0.02 : 0) } as CSSProperties}>
              <span className="tile-ic"><Icon name={ic} /></span><div><b>{h}</b><small>{s}</small></div>
            </div>
          ))}
        </div>
        <span className="scroll-hint" aria-hidden="true">Scroll</span>
      </div>
    </section>
  );
}

/** The worker, with his request appearing in one language after another as you scroll. */
function FloorPanel() {
  const ref = useScrollProgress<HTMLDivElement>(0, undefined, 'pass');
  return (
    <div className="floor-panel" ref={ref}>
      <img src="/visuals/worker-cut.webp" alt="A factory worker in a hard hat speaking to KamSathi on his phone" loading="lazy" />
      {SAYS.map(([tag, line], i) => <span key={tag} className="say" style={{ ['--t' as string]: 0.22 + i * 0.07 } as CSSProperties}><small>{tag}</small>{line}</span>)}
    </div>
  );
}

function Story() {
  const [step, setStep] = useState(0);
  const onStep = useCallback((i: number) => setStep(i), []);
  const ref = useScrollProgress<HTMLElement>(STORY.length, onStep);
  return (
    <section className="story dark" id="story" ref={ref} style={{ ['--n' as string]: STORY.length } as CSSProperties}>
      <div className="story-pin">
        <div className="story-copy">
          <Kicker>How it works</Kicker>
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
            {STORY.map((s, i) => <div key={s.kicker} className={`ls-layer ${i === step ? 'on' : ''}`} aria-hidden={i !== step}><s.screen /></div>)}
          </Device>
        </div>
      </div>
    </section>
  );
}

function Devices() {
  const ref = useScrollProgress<HTMLElement>(0, undefined, 'pass');
  return (
    <section className="devices" ref={ref}>
      <div className="container center">
        <Reveal><Kicker>Android and iPhone</Kicker></Reveal>
        <SplitText text={'Works on the phone\nalready in their pocket.'} className="h-xl" />
        <Reveal><p className="sub">Tested and safe on Android devices. Runs smoothly on iPhone 17 Pro (Simulator) and a real iPhone 18 Pro. Built for low-cost phones, gloves and noise.</p></Reveal>
      </div>
      <div className="duo">
        <div className="duo-item duo-l"><Device kind="pixel" src="/assets/07-leave-salary.png" alt="Leave and salary screen" /><span className="duo-label"><Brand name="android" size={20} /> Android 7+ · available now</span></div>
        <div className="duo-item duo-r"><Device kind="iphone" src="/assets/10-voice-complaint.png" alt="Ticket filed by voice" /><span className="duo-label"><Brand name="apple" size={20} /> iOS 16.4+ · App Store soon</span></div>
      </div>
      <Reveal className="stores">
        <span className="store"><Brand name="android" size={22} mono="#fff" /><span><small>Coming soon on</small>Google Play</span></span>
        <span className="store"><Brand name="apple" size={22} mono="#fff" /><span><small>Coming soon on the</small>App Store</span></span>
      </Reveal>
    </section>
  );
}

function Portal() {
  const ref = useScrollProgress<HTMLElement>(0, undefined, 'pass');
  return (
    <section className="portal dark" ref={ref}>
      <div className="container center rel">
        <Reveal><Kicker>Supervisor portal</Kicker></Reveal>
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
      <div className="container invest-grid rel">
        <div>
          <Kicker>Sponsor or invest</Kicker>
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
          <button className="pill pill-primary" type="submit">Send</button>
          {sent && <p className="fine light">Your email app should open with the message ready. If it did not, write to {CONTACT}.</p>}
        </form>
      </div>
    </section>
  );
}

function Closing() {
  const tilt = useTilt<HTMLElement>();
  return (
    <section className="cta-sec" ref={tilt}>
      <div className="container cta-grid">
        <div>
          <SplitText text={'Give every worker a voice\nthat gets things done.'} className="h-xl left" />
          <div className="ctas left"><ApkButton /><a className="link-arrow" href="#invest">Sponsor us <Icon name="arrow" /></a></div>
        </div>
        <div className="sathi-3d" aria-hidden="true"><Sathi size={320} className="sathi-pop" /><span /></div>
      </div>
    </section>
  );
}

/**
 * Custom cursor for mouse users: an indigo dot that tracks exactly, and a soft ring that follows with a little lag,
 * grows over anything clickable and says "Drag" over Sathi on the crane.
 */
function Cursor() {
  const dot = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.documentElement.classList.add('has-cursor');
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY;
      dot.current!.style.transform = `translate(${x}px, ${y}px)`;
      const t = e.target as HTMLElement;
      const r = ring.current!;
      r.classList.toggle('hover', !!t.closest('a, button, summary, select, label, .assist-btn'));
      r.classList.toggle('drag', !!t.closest('.hat'));
      r.classList.toggle('text', !!t.closest('input, textarea'));
    };
    const tick = () => {
      rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
      ring.current!.style.transform = `translate(${rx.toFixed(1)}px, ${ry.toFixed(1)}px)`;
      raf = requestAnimationFrame(tick);
    };
    const down = () => ring.current!.classList.add('press'), up = () => ring.current!.classList.remove('press');
    const leave = () => document.documentElement.classList.add('cursor-out'), enter = () => document.documentElement.classList.remove('cursor-out');
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', down); addEventListener('pointerup', up);
    document.addEventListener('mouseleave', leave); document.addEventListener('mouseenter', enter);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf); document.documentElement.classList.remove('has-cursor');
      removeEventListener('pointermove', move); removeEventListener('pointerdown', down); removeEventListener('pointerup', up);
      document.removeEventListener('mouseleave', leave); document.removeEventListener('mouseenter', enter);
    };
  }, []);
  return <><div className="cur-dot" ref={dot} aria-hidden="true" /><div className="cur-ring" ref={ring} aria-hidden="true"><span>Drag</span></div></>;
}

/** Intro: "Kam" and "Sathi" slide in from both sides, meet, then the curtain lifts. */
function Loader() {
  const [gone, setGone] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setGone(true), 2300); return () => clearTimeout(t); }, []);
  if (gone) return null;
  return <div className="loader" aria-hidden="true"><span className="ld-kam">Kam</span><span className="ld-sathi">Sathi</span><i className="ld-bar" /></div>;
}

export function App() {
  const filmRef = useFilmPreload();
  return (
    <>
      <Loader />
      <Cursor />
      <Nav />
      <main>
        <Hero />

        <section className="logos-strip">
          <p className="fine">Built on Google. Works with the systems your company already runs.</p>
          <Marquee speed={36}>
            {BUILT_ON.map((b) => <span key={b.label ?? b.word} className="logo-item">{b.brand && <Brand name={b.brand} size={24} />}{b.word ? <Wordmark name={b.word} /> : b.label}</span>)}
          </Marquee>
        </section>

        <Story />

        <section className="floor dark">
          <div className="container floor-grid">
            <FloorPanel />
            <div>
              <Kicker>Built for the floor</Kicker>
              <SplitText text={'Gloves on. Noise on.\nStill heard.'} className="h-xl left" />
              <Reveal><p className="sub left">The same request, in whatever language comes naturally. Speech detection and gain are tuned for loud factory floors. No typing, no English, no training.</p></Reveal>
              <div className="floor-stats">
                <Reveal><b><CountUp value="850ms" /></b><span>of silence and Sathi answers</span></Reveal>
                <Reveal delay={90}><b><CountUp value="29" /></b><span>languages, each in its own script</span></Reveal>
                <Reveal delay={180}><b><CountUp value="1" /></b><span>yes to file anything</span></Reveal>
              </div>
            </div>
          </div>
        </section>

        <section className="journey" id="journey">
          <div className="container">
            <Reveal><Kicker>How companies roll it out</Kicker></Reveal>
            <SplitText text={'From sign-up to the frontline\nin a week.'} className="h-xl left" />
            <div className="journey-tracks">
              {JOURNEY.map(([who, steps]) => (
                <div key={who} className="track">
                  <h3 className="track-h">{who}</h3>
                  <ol>{steps.map(([ic, h, p], i) => <Reveal as="li" key={h} delay={i * 70}><span className="j-n">{i + 1}</span><span className="tile-ic"><Icon name={ic} /></span><div><b>{h}</b><p>{p}</p></div></Reveal>)}</ol>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="stats-sec">
          <div className="container">
            <Reveal><Kicker>Why now</Kicker></Reveal>
            <SplitText text={'Frontline workers are locked out\nof their own software.'} className="h-xl left" />
            <div className="stats">
              {STATS.map(([n, l], i) => <Reveal key={l} className="stat" delay={i * 90}><b><CountUp value={n} /></b><span>{l}</span></Reveal>)}
            </div>
          </div>
        </section>

        <section className="features-sec" id="product">
          <div className="container">
            <Reveal><Kicker>Features</Kicker></Reveal>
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

        <section className="film-sec dark" id="watch">
          <div className="container center">
            <Reveal><Kicker>The film · 1:43</Kicker></Reveal>
            <SplitText text="See KamSathi at work." className="h-xl" />
            <Reveal className="film"><video ref={filmRef} src="/media/kamsathi-film.mp4" poster="/media/film-poster.jpg" controls playsInline preload="metadata" aria-label="KamSathi demo film" /></Reveal>
          </div>
        </section>

        <Devices />
        <Portal />

        <section className="int-sec" id="integrations">
          <div className="container">
            <Reveal><Kicker>Integrations</Kicker></Reveal>
            <SplitText text={'One sentence.\nEvery system. In seconds.'} className="h-xl left" />
            <Reveal><p className="sub left">A breakdown becomes a Salesforce Case and a ServiceNow Incident, routed to the technician. A change in either system flows back to the worker.</p></Reveal>
            <div className="int-grid">
              <Reveal><Spotlight className="tile int"><Wordmark name="salesforce" /><p>Cases with machine, worker, language, recurring-fault links and owner.</p><img src="/assets/salesforce-cases.png" alt="Salesforce Cases created by KamSathi" loading="lazy" /></Spotlight></Reveal>
              <Reveal delay={90}><Spotlight className="tile int"><Wordmark name="servicenow" /><p>Incidents assigned to Plant Maintenance and closed back in KamSathi when resolved.</p><img src="/assets/servicenow-incidents.png" alt="ServiceNow Incidents created by KamSathi" loading="lazy" /></Spotlight></Reveal>
            </div>
            <Reveal as="ul" className="chips">{WORKSPACE.map(([b, l]) => <li key={l}><Brand name={b} size={20} />{l}</li>)}</Reveal>
          </div>
        </section>

        <section className="langs-sec dark">
          <div className="container center">
            <Reveal><Kicker>29 languages</Kicker></Reveal>
            <SplitText text={'Speaks the way\nthe floor speaks.'} className="h-xl" />
          </div>
          <div className="lang-rows" lang="mul">
            <Marquee speed={50}>{LANGS.slice(0, 12).map((l) => <span key={l} className="lang">{l}</span>)}</Marquee>
            <Marquee speed={56} reverse>{LANGS.slice(12).map((l) => <span key={l} className="lang">{l}</span>)}</Marquee>
          </div>
        </section>

        <section className="trust-sec" id="trust">
          <div className="container">
            <Reveal><Kicker>Security and trust</Kicker></Reveal>
            <SplitText text={'Trusted on the floor.\nAnd in the boardroom.'} className="h-xl left" />
            <div className="trust">
              {TRUST.map(([ic, h, p], i) => <Reveal key={h} delay={(i % 3) * 80}><Spotlight className="tile small"><span className="tile-ic"><Icon name={ic} /></span><h3>{h}</h3><p>{p}</p></Spotlight></Reveal>)}
            </div>
          </div>
        </section>

        <section className="faq-sec" id="faq">
          <div className="container narrow">
            <Reveal><Kicker>FAQ</Kicker></Reveal>
            <SplitText text="Questions teams ask us." className="h-xl left" />
            <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}<Icon name="plus" /></summary><p>{a}</p></details>)}</div>
          </div>
        </section>

        <Invest />
        <Closing />
      </main>
      <Assistant />

      <footer className="footer">
        <div className="container foot-grid">
          <div className="foot-brand"><a className="brand" href="#top"><LogoMark size={28} /><span>KamSathi</span></a><p>The voice companion for every frontline worker.</p><p className="built-on"><Brand name="gemini" size={14} /> Built with Google Gemini</p></div>
          <div><h4>Product</h4><a href="#story">How it works</a><a href="#product">Features</a><a href="#integrations">Integrations</a><a href="#trust">Security</a></div>
          <div><h4>Company</h4><a href="/journey">Our journey</a><a href="#invest">Sponsor us</a><a href="#faq">FAQ</a><a href="/privacy.html">Privacy</a></div>
          <div><h4>Get started</h4><a href={PORTAL} rel="noopener">Admin login</a><a href={APK} download>Android app (APK)</a><a href="#watch">Watch the film</a></div>
        </div>
        <div className="container foot-base"><span>© 2026 KamSathi · Team Googlu</span><span>Made in India for frontline teams everywhere</span></div>
      </footer>
    </>
  );
}
