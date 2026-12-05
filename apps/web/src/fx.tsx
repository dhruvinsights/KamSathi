import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True once the element has scrolled into view. */
export function useSeen<T extends Element>(margin = '0px 0px -10% 0px') {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !('IntersectionObserver' in window)) { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, seen] as const;
}

/**
 * Scroll progress of a tall section, 0 when its top meets the top of the viewport and 1 when its bottom meets the
 * bottom. Written to the CSS variable --p on the element every frame (no React re-render); `onStep` gets a
 * discrete step index when `steps` is given.
 */
export function useScrollProgress<T extends HTMLElement>(steps = 0, onStep?: (i: number) => void, mode: 'pin' | 'pass' = 'pin') {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0, last = -1;
    const tick = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), vh = innerHeight;
      // pin: progress while the section is pinned. pass: progress while it crosses the viewport.
      const p = mode === 'pin'
        ? Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)))
        : Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      el.style.setProperty('--p', p.toFixed(4));
      if (steps && onStep) {
        const i = Math.min(steps - 1, Math.floor(p * steps));
        if (i !== last) { last = i; onStep(i); }
      }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    addEventListener('scroll', on, { passive: true });
    addEventListener('resize', on);
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, [steps, onStep, mode]);
  return ref;
}

/** Fades and lifts children in the first time they scroll into view. */
export function Reveal({ children, className = '', delay = 0, as: Tag = 'div', ...rest }:
  { children: ReactNode; className?: string; delay?: number; as?: 'div' | 'li' | 'article' | 'figure' | 'ul' | 'section'; [k: string]: unknown }) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  const El = Tag as 'div';
  return <El ref={ref} className={`reveal ${seen ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>{children}</El>;
}

/** Headline whose words rise into place one after another (React Bits "Split Text" style). */
export function SplitText({ text, as: Tag = 'h2', className = '', stagger = 60 }: { text: string; as?: 'h1' | 'h2' | 'h3' | 'p'; className?: string; stagger?: number }) {
  const [ref, seen] = useSeen<HTMLHeadingElement>();
  const lines = text.split('\n');
  let n = 0;
  return (
    <Tag ref={ref} className={`split ${seen ? 'in' : ''} ${className}`} aria-label={text.replace(/\n/g, ' ')}>
      {lines.map((line, li) => (
        <span key={li} className="split-line" aria-hidden="true">
          {line.split(' ').map((w, wi, all) => (
            <Fragment key={wi}>
              <span className="split-word"><span style={{ transitionDelay: `${(n++) * stagger}ms`, ['--i' as string]: wi / Math.max(1, all.length - 1) }}>{w}</span></span>
              {wi < all.length - 1 && ' '}
            </Fragment>
          ))}
        </span>
      ))}
    </Tag>
  );
}

/** Number that counts up when it comes into view (React Bits "Count Up" style). Keeps any prefix and suffix. */
export function CountUp({ value, ms = 1600 }: { value: string; ms?: number }) {
  const [ref, seen] = useSeen<HTMLSpanElement>();
  const m = value.match(/^(\D*)([\d.]+)(.*)$/);
  const target = m ? parseFloat(m[2]) : 0;
  const decimals = m && m[2].includes('.') ? m[2].split('.')[1].length : 0;
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!seen || !m) return;
    if (reduced()) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m) return <span>{value}</span>;
  return <span ref={ref} aria-label={value}>{m[1]}{v.toFixed(decimals)}{m[3]}</span>;
}

/** Card with a soft light that follows the pointer (React Bits "Spotlight Card" style). */
export function Spotlight({ children, className = '', ...rest }: { children: ReactNode; className?: string; [k: string]: unknown }) {
  return (
    <div className={`spot ${className}`} {...rest}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
      }}>
      {children}
    </div>
  );
}

/** Phone frames drawn in CSS: an iPhone (titanium rim, Dynamic Island) and a Pixel (flat edges, centred punch-hole). */
export function Device({ kind, src, alt = '', className = '', style, children }:
  { kind: 'iphone' | 'pixel'; src?: string; alt?: string; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <figure className={`device ${kind} ${className}`} style={style}>
      <span className="d-btn d-btn-1" /><span className="d-btn d-btn-2" /><span className="d-btn d-btn-3" />
      <div className="d-screen">
        {src && <img src={src} alt={alt} loading="lazy" draggable={false} />}
        {children}
        <span className={kind === 'iphone' ? 'd-island' : 'd-punch'} />
      </div>
    </figure>
  );
}

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
// Soft flowing colour fields, in the spirit of React Bits "Aurora" / "Iridescence".
const FRAG = `precision mediump float;
uniform vec2 r;uniform float t;uniform vec3 c1;uniform vec3 c2;uniform vec3 c3;uniform vec3 bg;uniform float a;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,s=.5;for(int i=0;i<5;i++){v+=s*n(p);p*=2.02;s*=.5;}return v;}
void main(){vec2 uv=gl_FragCoord.xy/r;vec2 q=uv*vec2(r.x/r.y,1.)*1.6;
float T=t*.05;
float f1=fbm(q+vec2(T,-T*.6));float f2=fbm(q*1.3+vec2(-T*.8,T)+f1);
float band=smoothstep(.15,.95,uv.y+.35*sin(q.x*1.2+T*3.+f2*2.));
vec3 col=mix(c1,c2,smoothstep(.2,.8,f2));col=mix(col,c3,smoothstep(.45,.9,f1*f2*1.8));
float m=a*(1.-band*.75)*smoothstep(0.,.9,f2+.15);
gl_FragColor=vec4(mix(bg,col,clamp(m,0.,1.)),1.);}`;

const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);

/** WebGL aurora background. Pauses off-screen; renders one still frame when the visitor prefers reduced motion. */
export function Aurora({ colors = ['#4285F4', '#9B72CB', '#D96570'], bg = '#FFFFFF', amount = 0.55, className = '' }:
  { colors?: [string, string, string] | string[]; bg?: string; amount?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) { cv.style.background = `linear-gradient(120deg, ${colors.join(',')})`; cv.style.opacity = '.25'; return; }
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (k: string) => gl.getUniformLocation(pr, k);
    gl.uniform3fv(u('c1'), hex(colors[0])); gl.uniform3fv(u('c2'), hex(colors[1])); gl.uniform3fv(u('c3'), hex(colors[2]));
    gl.uniform3fv(u('bg'), hex(bg)); gl.uniform1f(u('a'), amount);
    const size = () => {
      const k = Math.min(devicePixelRatio, 1.5) * 0.5; // the field is soft, half resolution is plenty
      cv.width = Math.max(1, cv.clientWidth * k); cv.height = Math.max(1, cv.clientHeight * k);
      gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(u('r'), cv.width, cv.height);
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(cv);
    let raf = 0, on = true; const t0 = performance.now();
    const draw = () => { gl.uniform1f(u('t'), (performance.now() - t0) / 1000 + 20); gl.drawArrays(gl.TRIANGLES, 0, 3); if (on && !reduced()) raf = requestAnimationFrame(draw); };
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; cancelAnimationFrame(raf); if (on) draw(); });
    io.observe(cv); draw();
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className={`aurora-gl ${className}`} aria-hidden="true" />;
}

/** Endless horizontal ticker. */
export function Marquee({ children, reverse, speed = 40 }: { children: ReactNode; reverse?: boolean; speed?: number }) {
  return (
    <div className="marquee" style={{ ['--dur' as string]: `${speed}s` }}>
      <div className={`marquee-track ${reverse ? 'rev' : ''}`}>{children}<span aria-hidden="true" className="marquee-dup">{children}</span></div>
    </div>
  );
}
