import { useEffect, useId, useRef } from 'react';

/** The art uses the logo's own 120×120 coordinates, scaled into a 200×220 canvas (same as the app). */
const ART = 'translate(4 18) scale(1.6)';
const rand = (min: number, max: number) => min + Math.random() * (max - min);

type Gesture = 'hop' | 'wiggle' | 'nod' | 'look' | 'tilt' | 'wave';
const GESTURES: Gesture[] = ['hop', 'wiggle', 'nod', 'look', 'tilt', 'wave'];

/**
 * Sathi, the KamSathi assistant, the mascot from the app icon. He floats, blinks and glances around,
 * and every few seconds does a little gesture picked at random (never the same twice in a row), so the
 * motion never loops. Nothing moves when the visitor prefers reduced motion.
 */
export type Mood = 'idle' | 'laugh' | 'sad' | 'surprised' | 'think' | 'love';

export function Sathi({ size = 180, className = '', mood = 'idle' }: { size?: number; className?: string; mood?: Mood }) {
  const id = useId().replace(/:/g, '');
  const root = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(fn, ms)); };
    const set = (name: string, value: string) => el.style.setProperty(name, value);

    // Float and sway drift to new random targets at random speeds.
    const drift = () => {
      const ms = rand(1200, 2600);
      set('--drift-ms', `${ms}ms`);
      set('--float', `${rand(-9, 0).toFixed(1)}px`);
      set('--sway', `${rand(-2.5, 2.5).toFixed(2)}deg`);
      later(drift, ms);
    };
    // Uneven blinks, sometimes double.
    const blink = () => {
      el.classList.add('blink');
      later(() => el.classList.remove('blink'), 160);
      if (Math.random() < 0.2) later(() => { el.classList.add('blink'); later(() => el.classList.remove('blink'), 160); }, 300);
      later(blink, rand(1800, 5600));
    };
    // Pupils glance around.
    // His eyes follow the pointer; random glances resume a few seconds after it stops moving.
    let followed = 0;
    const onPointer = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.45);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260);
      set('--look-x', `${((dx / d) * 2.6 * k).toFixed(2)}px`);
      set('--look-y', `${((dy / d) * 1.7 * k).toFixed(2)}px`);
      followed = Date.now();
    };
    addEventListener('pointermove', onPointer, { passive: true });
    const glance = () => {
      if (Date.now() - followed < 2500) { later(glance, 1200); return; }
      const x = Math.random() < 0.4 ? 0 : rand(-2.2, 2.2);
      set('--look-x', `${x.toFixed(2)}px`);
      set('--look-y', `${rand(-1.2, 1.2).toFixed(2)}px`);
      later(glance, rand(1200, 3800));
    };
    // One little gesture at a time, at random moments.
    let last: Gesture | null = null;
    const gesture = () => {
      const pool = GESTURES.filter((g) => g !== last);
      const g = pool[Math.floor(Math.random() * pool.length)];
      last = g;
      el.classList.add(`g-${g}`);
      later(() => el.classList.remove(`g-${g}`), 1400);
      later(gesture, rand(2800, 7500));
    };
    drift(); later(blink, rand(800, 2500)); later(glance, 1200); later(gesture, rand(1500, 3500));
    return () => { timers.forEach(clearTimeout); removeEventListener('pointermove', onPointer); };
  }, []);

  return (
    <svg ref={root} data-mood={mood} className={`sathi ${className}`} width={size} height={size * 1.1} viewBox="0 0 200 220" role="img" aria-label="Sathi, the KamSathi assistant">
      <defs>
        <linearGradient id={`${id}b`} x1="14" y1="30" x2="106" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4285F4" /><stop offset="0.55" stopColor="#9B72CB" /><stop offset="1" stopColor="#D96570" />
        </linearGradient>
        <radialGradient id={`${id}s`} cx="0.3" cy="0.25" r="0.6">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}d`} cx="0.75" cy="0.9" r="0.7">
          <stop offset="0" stopColor="#3A2470" stopOpacity="0.25" /><stop offset="1" stopColor="#3A2470" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}h`} x1="30" y1="12" x2="90" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFD54F" /><stop offset="1" stopColor="#FBBC04" />
        </linearGradient>
      </defs>

      <ellipse className="s-shadow" cx="100" cy="212" rx="50" ry="6" fill="#5B6280" opacity="0.14" />
      <g className="s-move">
        <g className="s-gesture">
          <g transform={ART}>
            <ellipse cx="15" cy="82" rx="6" ry="9.5" fill="#5F7FEA" transform="rotate(20 15 82)" />
            <path d="M27 96 L17 118 L47 109 Z" fill={`url(#${id}b)`} />
            <circle cx="60" cy="70" r="44" fill={`url(#${id}b)`} />
            <circle cx="60" cy="70" r="44" fill={`url(#${id}d)`} />
            <circle cx="60" cy="70" r="44" fill={`url(#${id}s)`} />
            <path d="M31 42 C31 15 89 15 89 42 Z" fill={`url(#${id}h)`} />
            <rect x="56" y="15" width="8" height="26" rx="4" fill="#FFE082" opacity="0.9" />
            <ellipse cx="44" cy="25" rx="7" ry="3" fill="#fff" opacity="0.35" transform="rotate(-25 44 25)" />
            <rect x="22" y="38" width="76" height="9" rx="4.5" fill="#F29900" />
            <path d="M100 50 C 106 62, 104 80, 92 88 L 78 92" stroke="#3B3460" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            <rect x="95" y="47" width="9" height="14" rx="4.5" fill="#3B3460" />
            <rect x="71" y="88.5" width="9" height="6.5" rx="3.2" fill="#3B3460" />
            <ellipse cx="34" cy="82" rx="6" ry="3.6" fill="#FFC1CC" opacity="0.8" />
            <ellipse cx="86" cy="82" rx="6" ry="3.6" fill="#FFC1CC" opacity="0.8" />
            <g className="s-eyes">
              <ellipse cx="45" cy="67" rx="8" ry="9.6" fill="#fff" /><ellipse cx="75" cy="67" rx="8" ry="9.6" fill="#fff" />
              <g className="s-pupils">
                <circle cx="46" cy="68.5" r="5" fill="#1B1830" /><circle cx="76" cy="68.5" r="5" fill="#1B1830" />
                <circle cx="48" cy="66" r="1.8" fill="#fff" /><circle cx="78" cy="66" r="1.8" fill="#fff" />
              </g>
            </g>
            <g className="s-closed"><path d="M38 68 Q45 73 52 68" stroke="#2B2540" strokeWidth="3" strokeLinecap="round" fill="none" /><path d="M68 68 Q75 73 82 68" stroke="#2B2540" strokeWidth="3" strokeLinecap="round" fill="none" /></g>
            <g className="s-happy"><path d="M38 69 Q45 61 52 69" stroke="#2B2540" strokeWidth="3.2" strokeLinecap="round" fill="none" /><path d="M68 69 Q75 61 82 69" stroke="#2B2540" strokeWidth="3.2" strokeLinecap="round" fill="none" /></g>
            <g className="s-hearts"><path d="M45 72 C37 66 38 59 42 59 C44 59 45 61 45 62 C45 61 46 59 48 59 C52 59 53 66 45 72 Z" fill="#FF4F6D" /><path d="M75 72 C67 66 68 59 72 59 C74 59 75 61 75 62 C75 61 76 59 78 59 C82 59 83 66 75 72 Z" fill="#FF4F6D" /></g>
            <g className="s-brows"><path className="b-l" d="M38 55 L51 53" stroke="#2B2540" strokeWidth="2.6" strokeLinecap="round" /><path className="b-r" d="M69 53 L82 55" stroke="#2B2540" strokeWidth="2.6" strokeLinecap="round" /></g>
            <ellipse className="s-tear" cx="39" cy="78" rx="2.2" ry="3.2" fill="#7FC8FF" />
            <path className="s-mouth m-smile" d="M51 83 Q60 92 69 83" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" fill="none" />
            <path className="s-mouth m-laugh" d="M49 82 Q60 82 71 82 Q69 96 60 96 Q51 96 49 82 Z" fill="#3B1F3A" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
            <path className="s-mouth m-sad" d="M51 90 Q60 82 69 90" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" fill="none" />
            <ellipse className="s-mouth m-o" cx="60" cy="88" rx="5" ry="6" fill="#3B1F3A" stroke="#fff" strokeWidth="2" />
            <path className="s-mouth m-think" d="M54 88 Q61 85 67 88" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" fill="none" />
            <g className="s-wave"><ellipse cx="105" cy="82" rx="6" ry="9.5" fill="#C86C93" transform="rotate(-20 105 82)" /></g>
          </g>
        </g>
      </g>
    </svg>
  );
}
