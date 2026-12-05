import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * Sathi: KamSathi's assistant, the mascot from the app icon brought to life (speech-bubble body in the
 * logo's blue → violet → rose, round like a speech bubble, yellow hard hat, headset mic, rosy cheeks,
 * white smile).
 *
 * Drawn once as vector layers; every movement is a transform or opacity on the native animation thread,
 * so it stays smooth on low-end phones and needs no 3D engine. Nothing loops on a fixed beat: floating,
 * sway, blinks, glances and little gestures (hop, wiggle, nod, look around, head tilt, wave) are picked
 * at random, so he never repeats the same pattern.
 */
export type SathiMood = 'idle' | 'listening' | 'thinking' | 'speaking' | 'happy' | 'worried';

type Props = {
  size?: number;
  mood?: SathiMood;
  /** Change the number to make him jump with joy once (e.g. when a ticket is filed). */
  celebrate?: number;
  /** Wave hello when he appears. */
  greet?: boolean;
  /** Small corner companion: gentler, fewer gestures. */
  compact?: boolean;
};

const V = { w: 200, h: 220 };
/** The art uses the logo's own 120×120 coordinates, scaled into the 200×220 canvas. */
const ART = 'translate(4 18) scale(1.6)';
const PUPIL = '#1F1F1F';

let nextId = 0;
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const ease = Easing.inOut(Easing.sin);

function Layer({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${V.w} ${V.h}`}><G transform={ART}>{children}</G></Svg>
    </Animated.View>
  );
}

/** Drifts a value to a new random target at a new random speed, forever: organic, never periodic. */
function drift(v: Animated.Value, min: number, max: number, msMin: number, msMax: number, alive: { on: boolean }) {
  const go = () => {
    if (!alive.on) return;
    Animated.timing(v, { toValue: rand(min, max), duration: rand(msMin, msMax), easing: ease, useNativeDriver: true }).start(({ finished }) => finished && go());
  };
  go();
}

type Gesture = 'hop' | 'wiggle' | 'nod' | 'look' | 'tilt' | 'wave';

function SathiImpl({ size = 220, mood = 'idle', celebrate = 0, greet = false, compact = false }: Props) {
  const id = useMemo(() => `s${nextId++}`, []);
  const [still, setStill] = useState(false);
  const a = useRef({
    float: new Animated.Value(0), sway: new Animated.Value(0), breathe: new Animated.Value(0),
    blink: new Animated.Value(1), lookX: new Animated.Value(0), lookY: new Animated.Value(0),
    mouth: new Animated.Value(0), happy: new Animated.Value(0), jump: new Animated.Value(0), wave: new Animated.Value(0),
    tilt: new Animated.Value(0), worried: new Animated.Value(0), blush: new Animated.Value(0.75),
    hop: new Animated.Value(0), wiggle: new Animated.Value(0), nod: new Animated.Value(0), gTilt: new Animated.Value(0),
    talking: new Animated.Value(0),
  }).current;
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const glancing = useRef(false);

  // Respect "reduce motion" (also saves battery on phones where it is on).
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => sub.remove();
  }, []);

  // Always-on life, never on a fixed beat: float height, sway and breathing each drift at random.
  useEffect(() => {
    if (still) return;
    const alive = { on: true };
    drift(a.float, 0, 1, 1100, 2300, alive);
    drift(a.sway, -1, 1, 1500, 3400, alive);
    drift(a.breathe, 0, 1, 1300, 2600, alive);
    return () => { alive.on = false; };
  }, [still, a]);

  // Blinks at natural, uneven intervals (sometimes a double blink).
  useEffect(() => {
    let alive = true; let timer: ReturnType<typeof setTimeout>;
    const blinkOnce = () => Animated.sequence([
      Animated.timing(a.blink, { toValue: 0.08, duration: 70, useNativeDriver: true }),
      Animated.timing(a.blink, { toValue: 1, duration: 110, useNativeDriver: true }),
    ]);
    const next = () => {
      timer = setTimeout(() => {
        if (!alive) return;
        (Math.random() < 0.2 ? Animated.sequence([blinkOnce(), Animated.delay(90), blinkOnce()]) : blinkOnce()).start(next);
      }, rand(1800, 5600));
    };
    next();
    return () => { alive = false; clearTimeout(timer); };
  }, [a]);

  const lookTo = (x: number, y: number) => Animated.parallel([
    Animated.spring(a.lookX, { toValue: x, speed: 14, bounciness: 3, useNativeDriver: true }),
    Animated.spring(a.lookY, { toValue: y, speed: 14, bounciness: 3, useNativeDriver: true }),
  ]);

  // Eyes: glance around when idle, look at the worker when listening or talking, look up when thinking.
  useEffect(() => {
    let alive = true; let timer: ReturnType<typeof setTimeout>;
    if (mood === 'thinking') { lookTo(2.2, -2.4).start(); return; }
    if (mood === 'listening' || mood === 'speaking' || mood === 'happy') { lookTo(0, 0).start(); return; }
    const wander = () => {
      timer = setTimeout(() => {
        if (!alive) return;
        if (!glancing.current) lookTo(Math.random() < 0.4 ? 0 : rand(-2.2, 2.2), rand(-1.2, 1.2)).start();
        wander();
      }, rand(1200, 3800));
    };
    wander();
    return () => { alive = false; clearTimeout(timer); };
  }, [mood, a]); // eslint-disable-line react-hooks/exhaustive-deps

  // Little gestures at random moments, never the same one twice in a row.
  useEffect(() => {
    if (still) return;
    let alive = true; let timer: ReturnType<typeof setTimeout>; let last: Gesture | null = null;
    const t = (v: Animated.Value, toValue: number, duration: number, e = ease) => Animated.timing(v, { toValue, duration, easing: e, useNativeDriver: true });
    const play = (g: Gesture): Animated.CompositeAnimation => {
      switch (g) {
        case 'hop': return Animated.sequence([t(a.hop, 1, 200, Easing.out(Easing.quad)), t(a.hop, 0, 300, Easing.bounce)]);
        case 'wiggle': { const w = rand(3, 5); return Animated.sequence([t(a.wiggle, w, 110), t(a.wiggle, -w, 160), t(a.wiggle, w * 0.6, 140), t(a.wiggle, 0, 160)]); }
        case 'nod': return Animated.sequence([t(a.nod, 1, 160), t(a.nod, 0, 180), t(a.nod, 0.7, 150), t(a.nod, 0, 200)]);
        case 'tilt': { const d = Math.random() < 0.5 ? -1 : 1; return Animated.sequence([t(a.gTilt, d * rand(5, 9), 380), Animated.delay(rand(500, 1200)), t(a.gTilt, 0, 420)]); }
        case 'wave': { const s = (v: number) => t(a.wave, v, 170); return Animated.sequence([s(1), s(0.4), s(1), s(0.4), s(1), s(0)]); }
        case 'look': {
          glancing.current = true;
          const x = Math.random() < 0.5 ? -2.4 : 2.4;
          return Animated.sequence([lookTo(x, rand(-1, 0.6)), Animated.delay(rand(400, 900)), lookTo(-x, rand(-1, 0.6)), Animated.delay(rand(300, 700)), lookTo(0, 0)]);
        }
      }
    };
    const next = () => {
      timer = setTimeout(() => {
        if (!alive) return;
        const m = moodRef.current;
        // What fits the moment: lively when idle, attentive while listening, a nod or two while talking.
        const options: Gesture[] = m === 'speaking' ? ['nod', 'tilt', 'wiggle']
          : m === 'listening' ? ['nod', 'tilt']
            : m === 'thinking' ? ['tilt', 'wiggle']
              : m === 'worried' ? []
                : compact ? ['hop', 'wiggle', 'look', 'tilt'] : ['hop', 'wiggle', 'nod', 'look', 'tilt', 'wave'];
        const pool = options.filter((g) => g !== last);
        if (!pool.length) { next(); return; }
        const g = pool[Math.floor(Math.random() * pool.length)];
        last = g;
        play(g).start(() => { glancing.current = false; next(); });
      }, gap());
    };
    // Shorter pauses while talking (nods), longer and uneven when idle.
    const gap = () => (moodRef.current === 'speaking' ? rand(1800, 4200) : compact ? rand(5000, 11000) : rand(2800, 7500));
    next();
    return () => { alive = false; clearTimeout(timer); };
  }, [still, compact, a]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mood poses: head tilt (listening / thinking), worried brows, cheek blush.
  useEffect(() => {
    const spring = (v: Animated.Value, toValue: number) => Animated.spring(v, { toValue, speed: 10, bounciness: 6, useNativeDriver: true });
    Animated.parallel([
      spring(a.tilt, mood === 'listening' ? -6 : mood === 'thinking' ? 5 : 0),
      spring(a.worried, mood === 'worried' ? 1 : 0),
      spring(a.blush, mood === 'worried' ? 0.2 : mood === 'happy' ? 1 : 0.75),
      spring(a.happy, mood === 'happy' ? 1 : 0),
    ]).start();
  }, [mood, a]);

  // Which mouth shows follows whether he is talking, not how wide it is open: tying it to the width made
  // the white smile flash back between syllables.
  useEffect(() => {
    Animated.timing(a.talking, { toValue: mood === 'speaking' ? 1 : 0, duration: 140, useNativeDriver: true }).start();
  }, [mood, a]);

  // Talking: only while his voice is actually playing; the mouth moves in an uneven, speech-like rhythm.
  useEffect(() => {
    if (mood !== 'speaking') {
      a.mouth.stopAnimation();
      Animated.timing(a.mouth, { toValue: 0, duration: 120, useNativeDriver: true }).start();
      return;
    }
    let alive = true;
    const step = () => {
      if (!alive) return;
      Animated.timing(a.mouth, { toValue: rand(0.3, 1), duration: rand(70, 160), useNativeDriver: true }).start(() => {
        if (!alive) return;
        Animated.timing(a.mouth, { toValue: rand(0, 0.25), duration: rand(60, 140), useNativeDriver: true }).start(step);
      });
    };
    step();
    return () => { alive = false; };
  }, [mood, a]);

  // A happy jump with a squash, cheeks glowing and happy ^ ^ eyes.
  useEffect(() => {
    if (!celebrate) return;
    Animated.parallel([
      Animated.sequence([
        Animated.timing(a.jump, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(a.jump, { toValue: 0, duration: 260, easing: Easing.bounce, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.timing(a.happy, { toValue: 1, duration: 150, useNativeDriver: true }),
        Animated.delay(1400),
        Animated.timing(a.happy, { toValue: moodRef.current === 'happy' ? 1 : 0, duration: 300, useNativeDriver: true }),
      ]),
    ]).start();
  }, [celebrate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Wave hello when he appears.
  useEffect(() => {
    if (!greet || compact || still) return;
    const swing = (to: number) => Animated.timing(a.wave, { toValue: to, duration: 170, easing: ease, useNativeDriver: true });
    const timer = setTimeout(() => Animated.sequence([swing(1), swing(0.35), swing(1), swing(0.35), swing(1), swing(0)]).start(), 450);
    return () => clearTimeout(timer);
  }, [greet, compact, still, a]);

  const k = size / V.w;
  const deg = (v: Animated.AnimatedInterpolation<number> | Animated.Value | Animated.AnimatedAddition, r = 30) =>
    (v as Animated.Value).interpolate({ inputRange: [-r, r], outputRange: [`${-r}deg`, `${r}deg`] });
  const lift = (v: Animated.Value, px: number) => v.interpolate({ inputRange: [0, 1], outputRange: [0, px * k] });
  const bodyMotion = {
    transformOrigin: '50% 92%',
    transform: [
      { translateY: Animated.add(Animated.add(lift(a.float, compact ? -4 : -7), lift(a.jump, -26)), Animated.add(lift(a.hop, -14), lift(a.nod, 3))) },
      {
        rotate: deg(Animated.add(
          Animated.add(a.sway.interpolate({ inputRange: [-1, 1], outputRange: [compact ? -1.5 : -2.5, compact ? 1.5 : 2.5] }), a.tilt),
          Animated.add(a.wiggle, a.gTilt),
        )),
      },
      { scaleY: Animated.add(a.breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.022] }), a.jump.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -0.04, 0.03] })) },
      { scaleX: a.breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 0.99] }) },
    ],
  };
  const pupils = { transform: [{ translateX: Animated.multiply(a.lookX, 1.6 * k) }, { translateY: Animated.multiply(a.lookY, 1.6 * k) }] };

  return (
    <View style={{ width: size, height: size * (V.h / V.w) }} accessibilityRole="image" accessibilityLabel="Sathi, the KamSathi assistant">
      {/* ground shadow: shrinks as he floats up */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: '50% 96%', transform: [{ scaleX: a.float.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }) }] }]}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${V.w} ${V.h}`}><Ellipse cx={100} cy={212} rx={50} ry={6} fill="#5B6280" opacity={0.14} /></Svg>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, bodyMotion]}>
        {/* left arm */}
        <Layer>
          <Ellipse cx={15} cy={82} rx={6} ry={9.5} fill="#5F7FEA" transform="rotate(20 15 82)" />
        </Layer>

        {/* body: the logo's speech bubble with soft 3D shading, and the hard hat */}
        <Layer>
          <Defs>
            <LinearGradient id={`${id}b`} x1="14" y1="30" x2="106" y2="112" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#4285F4" /><Stop offset="0.55" stopColor="#9B72CB" /><Stop offset="1" stopColor="#D96570" />
            </LinearGradient>
            <RadialGradient id={`${id}s`} cx="0.3" cy="0.25" r="0.6">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.45} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`${id}d`} cx="0.75" cy="0.9" r="0.7">
              <Stop offset="0" stopColor="#3A2470" stopOpacity={0.25} /><Stop offset="1" stopColor="#3A2470" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id={`${id}h`} x1="30" y1="12" x2="90" y2="44" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#FFD54F" /><Stop offset="1" stopColor="#FBBC04" />
            </LinearGradient>
          </Defs>
          <Path d="M27 96 L17 118 L47 109 Z" fill={`url(#${id}b)`} />
          <Circle cx={60} cy={70} r={44} fill={`url(#${id}b)`} />
          <Circle cx={60} cy={70} r={44} fill={`url(#${id}d)`} />
          <Circle cx={60} cy={70} r={44} fill={`url(#${id}s)`} />
          <Path d="M31 42 C31 15 89 15 89 42 Z" fill={`url(#${id}h)`} />
          <Rect x={56} y={15} width={8} height={26} rx={4} fill="#FFE082" opacity={0.9} />
          <Ellipse cx={44} cy={25} rx={7} ry={3} fill="#FFFFFF" opacity={0.35} transform="rotate(-25 44 25)" />
          <Rect x={22} y={38} width={76} height={9} rx={4.5} fill="#F29900" />
          {/* headset mic */}
          <Path d="M100 50 C 106 62, 104 80, 92 88 L 78 92" stroke="#3B3460" strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <Rect x={95} y={47} width={9} height={14} rx={4.5} fill="#3B3460" />
          <Rect x={71} y={88.5} width={9} height={6.5} rx={3.2} fill="#3B3460" />
        </Layer>

        {/* cheeks */}
        <Layer style={{ opacity: a.blush }}>
          <Ellipse cx={34} cy={82} rx={6} ry={3.6} fill="#FFC1CC" />
          <Ellipse cx={86} cy={82} rx={6} ry={3.6} fill="#FFC1CC" />
        </Layer>

        {/* eyes: white with dark pupils that glance around; they blink */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: Animated.subtract(1, a.happy), transformOrigin: '50% 57.6%', transform: [{ scaleY: a.blink }] }]}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${V.w} ${V.h}`}>
            <G transform={ART}><Ellipse cx={45} cy={68} rx={6.5} ry={8.5} fill="#FFFFFF" /><Ellipse cx={75} cy={68} rx={6.5} ry={8.5} fill="#FFFFFF" /></G>
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, pupils]}>
            <Svg width="100%" height="100%" viewBox={`0 0 ${V.w} ${V.h}`}>
              <G transform={ART}>
                {[45, 75].map((cx) => (
                  <G key={cx}>
                    <Ellipse cx={cx + 1} cy={69.5} rx={3.4} ry={3.6} fill={PUPIL} />
                    <Circle cx={cx + 2.4} cy={66.8} r={1.2} fill="#FFFFFF" />
                  </G>
                ))}
              </G>
            </Svg>
          </Animated.View>
        </Animated.View>

        {/* happy eyes ^ ^ */}
        <Layer style={{ opacity: a.happy }}>
          <Path d="M39 70 Q45 61 51 70" stroke="#FFFFFF" strokeWidth={3.4} fill="none" strokeLinecap="round" />
          <Path d="M69 70 Q75 61 81 70" stroke="#FFFFFF" strokeWidth={3.4} fill="none" strokeLinecap="round" />
        </Layer>

        {/* worried brows and a wobbly mouth */}
        <Layer style={{ opacity: a.worried }}>
          <Path d="M38 57 Q44 56.5 51 53" stroke="#FFFFFF" strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <Path d="M82 57 Q76 56.5 69 53" stroke="#FFFFFF" strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <Path d="M52 87 Q56 84 60 86 Q64 88 68 85" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" />
        </Layer>

        {/* mouth: the logo's white smile when quiet, opens while talking */}
        <Layer style={{ opacity: Animated.multiply(Animated.subtract(1, a.talking), Animated.subtract(1, a.worried)) }}>
          <Path d="M51 83 Q60 92 69 83" stroke="#FFFFFF" strokeWidth={4.2} fill="none" strokeLinecap="round" />
        </Layer>
        <Layer style={{ transformOrigin: '50% 69.3%', opacity: a.talking, transform: [{ scaleY: a.mouth.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1.15] }) }] }}>
          <Path d="M51 82 Q60 97 69 82 Z" fill="#3A1D3F" />
          <Ellipse cx={60} cy={89.5} rx={3.6} ry={2.2} fill="#FF8FB0" />
        </Layer>

        {/* right arm: waves */}
        <Layer style={{ transformOrigin: '85% 62%', transform: [{ rotate: deg(a.wave.interpolate({ inputRange: [0, 1], outputRange: [0, -70] }), 90) }] }}>
          <Ellipse cx={105} cy={82} rx={6} ry={9.5} fill="#C86C93" transform="rotate(-20 105 82)" />
        </Layer>
      </Animated.View>
    </View>
  );
}

export const Sathi = memo(SathiImpl);

/** Maps the voice session phase to Sathi's mood. */
export const moodFor = (phase: string, opts: { emergency?: boolean; muted?: boolean } = {}): SathiMood =>
  opts.emergency ? 'worried'
    : phase === 'speaking' ? 'speaking'
      : phase === 'thinking' || phase === 'connecting' ? 'thinking'
        : phase === 'listening' && !opts.muted ? 'listening'
          : phase === 'error' ? 'worried' : 'idle';
