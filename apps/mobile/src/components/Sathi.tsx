import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * Sathi: KamSathi's assistant, a girl version of the logo mascot (speech-bubble body in the logo's
 * indigo → violet → pink, yellow hard hat with a bow, ponytail, headset mic).
 *
 * Drawn once as vector layers; every movement (breathing, floating, sway, blinks, glances, head tilt,
 * talking mouth, happy jump, wave) is a transform or opacity on the native animation thread, so it stays
 * smooth on low-end phones and needs no 3D engine.
 */
export type SathiMood = 'idle' | 'listening' | 'thinking' | 'speaking' | 'happy' | 'worried';

type Props = {
  size?: number;
  mood?: SathiMood;
  /** Change the number to make her jump with joy once (e.g. when a ticket is filed). */
  celebrate?: number;
  /** Wave hello when she appears. */
  greet?: boolean;
  /** Small corner companion: fewer movements, no wave. */
  compact?: boolean;
};

const V = { w: 200, h: 220 };
const INK = '#2B2350';

let nextId = 0;

function Layer({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${V.w} ${V.h}`}>{children}</Svg>
    </Animated.View>
  );
}

const loop = (v: Animated.Value, ms: number, from = 0, to = 1) =>
  Animated.loop(Animated.sequence([
    Animated.timing(v, { toValue: to, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    Animated.timing(v, { toValue: from, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
  ]));

function SathiImpl({ size = 220, mood = 'idle', celebrate = 0, greet = false, compact = false }: Props) {
  const id = useMemo(() => `s${nextId++}`, []);
  const [still, setStill] = useState(false);
  const a = useRef({
    float: new Animated.Value(0), breathe: new Animated.Value(0), sway: new Animated.Value(0), tail: new Animated.Value(0),
    blink: new Animated.Value(1), lookX: new Animated.Value(0), lookY: new Animated.Value(0),
    mouth: new Animated.Value(0), happy: new Animated.Value(0), jump: new Animated.Value(0), wave: new Animated.Value(0),
    tilt: new Animated.Value(0), worried: new Animated.Value(0), blush: new Animated.Value(0.55),
  }).current;

  // Respect "reduce motion" (also saves battery on phones where it is on).
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => sub.remove();
  }, []);

  // Always-on life: float, breathe, sway, ponytail.
  useEffect(() => {
    if (still) return;
    const loops = [loop(a.float, 1700), loop(a.breathe, 2100), loop(a.sway, 2900, -1, 1), loop(a.tail, 1300, -1, 1)];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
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
      }, 2200 + Math.random() * 3200);
    };
    next();
    return () => { alive = false; clearTimeout(timer); };
  }, [a]);

  // Eyes: glance around when idle, look at the worker when listening, look up when thinking.
  useEffect(() => {
    let alive = true; let timer: ReturnType<typeof setTimeout>;
    const to = (x: number, y: number) => Animated.parallel([
      Animated.spring(a.lookX, { toValue: x, speed: 14, bounciness: 2, useNativeDriver: true }),
      Animated.spring(a.lookY, { toValue: y, speed: 14, bounciness: 2, useNativeDriver: true }),
    ]).start();
    if (mood === 'thinking') { to(3.5, -4); return; }
    if (mood === 'listening' || mood === 'speaking' || mood === 'happy') { to(0, 0); return; }
    const wander = () => {
      timer = setTimeout(() => {
        if (!alive) return;
        to(Math.random() < 0.4 ? 0 : (Math.random() * 2 - 1) * 4, (Math.random() * 2 - 1) * 2);
        wander();
      }, 1300 + Math.random() * 2600);
    };
    wander();
    return () => { alive = false; clearTimeout(timer); };
  }, [mood, a]);

  // Mood poses: head tilt (listening / thinking), worried brows, cheek blush.
  useEffect(() => {
    const spring = (v: Animated.Value, toValue: number) => Animated.spring(v, { toValue, speed: 10, bounciness: 6, useNativeDriver: true });
    Animated.parallel([
      spring(a.tilt, mood === 'listening' ? -7 : mood === 'thinking' ? 6 : 0),
      spring(a.worried, mood === 'worried' ? 1 : 0),
      spring(a.blush, mood === 'worried' ? 0.15 : mood === 'happy' ? 0.85 : 0.55),
      spring(a.happy, mood === 'happy' ? 1 : 0),
    ]).start();
  }, [mood, a]);

  // Talking: the mouth opens and closes in an uneven, speech-like rhythm.
  useEffect(() => {
    if (mood !== 'speaking') {
      Animated.timing(a.mouth, { toValue: 0, duration: 120, useNativeDriver: true }).start();
      return;
    }
    let alive = true;
    const step = () => {
      if (!alive) return;
      Animated.timing(a.mouth, { toValue: 0.25 + Math.random() * 0.75, duration: 70 + Math.random() * 90, useNativeDriver: true }).start(() => {
        if (!alive) return;
        Animated.timing(a.mouth, { toValue: Math.random() * 0.25, duration: 60 + Math.random() * 80, useNativeDriver: true }).start(step);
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
        Animated.timing(a.happy, { toValue: mood === 'happy' ? 1 : 0, duration: 300, useNativeDriver: true }),
      ]),
    ]).start();
  }, [celebrate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Wave hello.
  useEffect(() => {
    if (!greet || compact || still) return;
    const swing = (to: number) => Animated.timing(a.wave, { toValue: to, duration: 170, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const t = setTimeout(() => Animated.sequence([swing(1), swing(0.35), swing(1), swing(0.35), swing(1), swing(0)]).start(), 450);
    return () => clearTimeout(t);
  }, [greet, compact, still, a]);

  const k = size / V.w;
  const deg = (v: Animated.AnimatedInterpolation<number> | Animated.Value | Animated.AnimatedAddition, r = 30) =>
    (v as Animated.Value).interpolate({ inputRange: [-r, r], outputRange: [`${-r}deg`, `${r}deg`] });
  const bodyMotion = {
    transformOrigin: '50% 95%',
    transform: [
      { translateY: Animated.add(a.float.interpolate({ inputRange: [0, 1], outputRange: [0, -6 * k] }), a.jump.interpolate({ inputRange: [0, 1], outputRange: [0, -26 * k] })) },
      { rotate: deg(Animated.add(a.sway.interpolate({ inputRange: [-1, 1], outputRange: [compact ? -1.5 : -2.5, compact ? 1.5 : 2.5] }), a.tilt)) },
      { scaleY: Animated.add(a.breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.022] }), a.jump.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -0.04, 0.03] })) },
      { scaleX: a.breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 0.99] }) },
    ],
  };
  const eyeMove = { transform: [{ translateX: Animated.multiply(a.lookX, k) }, { translateY: Animated.multiply(a.lookY, k) }] };
  const normalEyes = Animated.subtract(1, a.happy);

  return (
    <View style={{ width: size, height: size * (V.h / V.w) }} accessibilityRole="image" accessibilityLabel="Sathi, the KamSathi assistant">
      {/* ground shadow: shrinks as she floats up */}
      <Layer style={{ transformOrigin: '50% 96%', transform: [{ scaleX: a.float.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) }], opacity: 0.9 }}>
        <Ellipse cx={100} cy={212} rx={46} ry={6} fill="#5B6280" opacity={0.14} />
      </Layer>

      <Animated.View style={[StyleSheet.absoluteFill, bodyMotion]}>
        {/* ponytail behind, swinging */}
        <Layer style={{ transformOrigin: '76% 34%', transform: [{ rotate: deg(a.tail.interpolate({ inputRange: [-1, 1], outputRange: [-6, 6] })) }] }}>
          <Path d="M150 70 C 178 74, 190 104, 180 136 C 176 150, 168 156, 162 150 C 172 130, 170 102, 146 84 Z" fill="#4E3BA8" />
          <Path d="M156 74 C 174 82, 182 104, 176 124" stroke="#6B57C9" strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.7} />
          <Circle cx={152} cy={76} r={7} fill="#FF7FA8" />
        </Layer>

        {/* left arm */}
        <Layer>
          <Ellipse cx={30} cy={146} rx={10} ry={15} fill={`url(#${id}arm)`} transform="rotate(20 30 146)" />
          <Defs><LinearGradient id={`${id}arm`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#9C7BFF" /><Stop offset="1" stopColor="#E98BC0" /></LinearGradient></Defs>
        </Layer>

        {/* body: the logo's speech bubble with soft 3D shading */}
        <Layer>
          <Defs>
            <LinearGradient id={`${id}body`} x1="0.15" y1="0.05" x2="0.85" y2="1">
              <Stop offset="0" stopColor="#7B86FF" /><Stop offset="0.5" stopColor="#9E7BFF" /><Stop offset="1" stopColor="#FF9BC4" />
            </LinearGradient>
            <RadialGradient id={`${id}shine`} cx="0.32" cy="0.28" r="0.55">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.55} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`${id}shade`} cx="0.7" cy="0.85" r="0.7">
              <Stop offset="0" stopColor="#4B2C8F" stopOpacity={0.28} /><Stop offset="1" stopColor="#4B2C8F" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Path d="M100 50 C 152 50, 178 84, 178 122 C 178 162, 148 188, 104 188 L 80 188 C 72 198, 58 206, 42 208 C 51 199, 56 191, 57 181 C 36 168, 22 147, 22 122 C 22 84, 48 50, 100 50 Z" fill={`url(#${id}body)`} />
          <Path d="M100 50 C 152 50, 178 84, 178 122 C 178 162, 148 188, 104 188 L 80 188 C 72 198, 58 206, 42 208 C 51 199, 56 191, 57 181 C 36 168, 22 147, 22 122 C 22 84, 48 50, 100 50 Z" fill={`url(#${id}shade)`} />
          <Ellipse cx={70} cy={92} rx={44} ry={32} fill={`url(#${id}shine)`} />
        </Layer>

        {/* cheeks */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: a.blush }]}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${V.w} ${V.h}`}>
            <Ellipse cx={60} cy={136} rx={11} ry={6.5} fill="#FF6F9F" opacity={0.75} />
            <Ellipse cx={140} cy={136} rx={11} ry={6.5} fill="#FF6F9F" opacity={0.75} />
          </Svg>
        </Animated.View>

        {/* eyes: glossy, with lashes; blink and glance */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: normalEyes }, eyeMove]}>
          <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: '50% 52%', transform: [{ scaleY: a.blink }] }]}>
            <Svg width="100%" height="100%" viewBox={`0 0 ${V.w} ${V.h}`}>
              {[78, 122].map((cx) => (
                <G key={cx}>
                  <Ellipse cx={cx} cy={114} rx={9.5} ry={12.5} fill={INK} />
                  <Circle cx={cx + 3} cy={109} r={3.6} fill="#FFFFFF" />
                  <Circle cx={cx - 3} cy={119} r={1.7} fill="#FFFFFF" opacity={0.8} />
                </G>
              ))}
              <Path d="M70.5 106 L65.5 102.5 M73 103.2 L69.5 98.8" stroke={INK} strokeWidth={2} strokeLinecap="round" />
              <Path d="M129.5 106 L134.5 102.5 M127 103.2 L130.5 98.8" stroke={INK} strokeWidth={2} strokeLinecap="round" />
            </Svg>
          </Animated.View>
        </Animated.View>

        {/* happy eyes ^ ^ */}
        <Layer style={{ opacity: a.happy }}>
          <Path d="M68 117 Q78 104 88 117" stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
          <Path d="M112 117 Q122 104 132 117" stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
        </Layer>

        {/* worried brows */}
        <Layer style={{ opacity: a.worried }}>
          <Path d="M69 99 Q77 98 86 93" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
          <Path d="M131 99 Q123 98 114 93" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
          <Path d="M91 139 Q95.5 135 100 138 Q104.5 141 109 137" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
        </Layer>

        {/* mouth: smile when quiet, opens while talking */}
        <Layer style={{ opacity: Animated.multiply(a.mouth.interpolate({ inputRange: [0, 0.15], outputRange: [1, 0], extrapolate: 'clamp' }), Animated.subtract(1, a.worried)) }}>
          <Path d="M91 134 Q100 143 109 134" stroke={INK} strokeWidth={3.4} fill="none" strokeLinecap="round" />
        </Layer>
        <Layer style={{ transformOrigin: '50% 60%', opacity: a.mouth.interpolate({ inputRange: [0, 0.15], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scaleY: a.mouth.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.15] }) }] }}>
          <Path d="M90 132 Q100 152 110 132 Z" fill="#3A1D3F" />
          <Ellipse cx={100} cy={142} rx={5} ry={3} fill="#FF8FB0" />
        </Layer>

        {/* right arm: waves hello */}
        <Layer style={{ transformOrigin: '83% 61%', transform: [{ rotate: deg(a.wave.interpolate({ inputRange: [0, 1], outputRange: [0, -70] }), 90) }] }}>
          <Ellipse cx={170} cy={146} rx={10} ry={15} fill="#E98BC0" transform="rotate(-20 170 146)" />
        </Layer>

        {/* bangs, hard hat with a bow, headset mic */}
        <Layer>
          <Defs>
            <LinearGradient id={`${id}hat`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFD95E" /><Stop offset="1" stopColor="#F5A623" /></LinearGradient>
          </Defs>
          <Path d="M50 74 C 56 92, 74 92, 82 82 C 90 94, 110 94, 118 82 C 126 92, 144 92, 150 74 Z" fill="#4E3BA8" />
          <Path d="M48 72 C 50 32, 150 32, 152 72 Z" fill={`url(#${id}hat)`} />
          <Rect x={94} y={36} width={12} height={34} rx={6} fill="#FFE9A6" opacity={0.8} />
          <Rect x={38} y={66} width={124} height={13} rx={6.5} fill="#F09A1A" />
          <Ellipse cx={74} cy={46} rx={14} ry={6} fill="#FFFFFF" opacity={0.35} transform="rotate(-20 74 46)" />
          <Path d="M48 56 L36 48 L38 64 Z M48 56 L60 48 L58 64 Z" fill="#FF7FA8" />
          <Circle cx={48} cy={56} r={4.5} fill="#FF5C93" />
          <Path d="M156 80 C 164 96, 162 120, 146 136 L 128 140" stroke="#3B3460" strokeWidth={3} fill="none" strokeLinecap="round" />
          <Rect x={118} y={135} width={13} height={8} rx={4} fill="#3B3460" />
          <Circle cx={156} cy={84} r={6} fill="#3B3460" />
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
