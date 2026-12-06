import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The prototype deck (official Build with Gemini template), presented on the web: slides glide in with a
 * soft zoom, and the deck can go fullscreen and be driven with the keyboard, a click or a swipe.
 */
const COUNT = 18;
const src = (n: number) => `/judges-b925c3-files/pitch-deck/${n}.jpg`;

export function Deck({ start = 0 }: { start?: number; still?: boolean }) {
  const [i, setI] = useState(Math.min(start, COUNT - 1));
  const [dir, setDir] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const x0 = useRef(0);
  const go = useCallback((n: number) => { setDir(n); setI((v) => Math.max(0, Math.min(COUNT - 1, v + n))); }, []);
  const full = () => { const el = box.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.(); };

  useEffect(() => {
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
  }, [go]);

  useEffect(() => { [i + 1, i + 2].filter((n) => n < COUNT).forEach((n) => { const im = new Image(); im.src = src(n + 1); }); }, [i]);

  return (
    <div className="dk2" ref={box}
      onPointerDown={(e) => { x0.current = e.clientX; }}
      onPointerUp={(e) => { const dx = e.clientX - x0.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); else if ((e.target as HTMLElement).tagName === 'IMG') go(1); }}>
      <img key={i} className={`dk2-slide ${dir > 0 ? 'fwd' : 'back'}`} src={src(i + 1)} alt={`Slide ${i + 1} of ${COUNT}`} draggable={false} />
      <div className="dk2-ctl" onPointerUp={(e) => e.stopPropagation()}>
        <button onClick={() => go(-1)} disabled={i === 0} aria-label="Previous slide">‹</button>
        <span>{i + 1} / {COUNT}</span>
        <button onClick={() => go(1)} disabled={i === COUNT - 1} aria-label="Next slide">›</button>
        <button className="dk2-full" onClick={full}>Present ⛶</button>
      </div>
      <div className="dk2-prog"><i style={{ width: `${((i + 1) / COUNT) * 100}%` }} /></div>
    </div>
  );
}
