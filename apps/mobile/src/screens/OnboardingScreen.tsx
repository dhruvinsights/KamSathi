import { useRef, useState } from 'react';
import { Animated, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ClipboardList, Languages, ShieldAlert, Wrench, type LucideIcon } from 'lucide-react-native';
import { Orb } from '../components/Orb';
import { Button, ScreenBg } from '../components/ui';
import { colors, radius, shadows, space, type } from '../theme';

type Slide = { key: string; icon: LucideIcon; title: string; hindi: string; body: string; example: string };

const SLIDES: Slide[] = [
  {
    key: 'speak', icon: Languages,
    title: 'Just speak. In your language.',
    hindi: 'हिंदी, English या Hinglish — जैसे चाहें बोलिए',
    body: 'Tap once and talk naturally. KamSathi understands Hindi, English and Hinglish, and replies in your voice language.',
    example: '“Bhai, Line 2 phir se band ho gayi hai”',
  },
  {
    key: 'report', icon: Wrench,
    title: 'Report machine problems in seconds',
    hindi: 'मशीन की खराबी बोलकर दर्ज करें',
    body: 'KamSathi checks the machine, links repeat faults, creates the maintenance ticket and informs your supervisor, after you confirm.',
    example: 'Ticket MT-1042 · linked to MT-1039',
  },
  {
    key: 'track', icon: ClipboardList,
    title: 'Know what happened to your complaint',
    hindi: '“मेरी शिकायत का क्या हुआ?” पूछिए',
    body: 'Ask any time and get the live status, who it is assigned to, and a voice receipt with a reference number.',
    example: 'Status: in progress · Imran Shaikh',
  },
  {
    key: 'safety', icon: ShieldAlert,
    title: 'Safety help, instantly',
    hindi: 'सेफ्टी नियम और इमरजेंसी में तुरंत मदद',
    body: 'Ask about any SOP or safety rule. In an emergency you get clear steps right away and a one-tap plant emergency call.',
    example: 'Press the red E-stop · call 2222',
  },
];

export function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList<Slide>>(null);
  const x = useRef(new Animated.Value(0)).current;
  const last = index === SLIDES.length - 1;

  const next = () => {
    if (last) return onDone();
    list.current?.scrollToIndex({ index: index + 1, animated: true });
  };

  return (
    <ScreenBg>
      <View style={styles.top}>
        <Text style={styles.step}>{index + 1} / {SLIDES.length}</Text>
        {!last && (
          <Pressable onPress={onDone} hitSlop={12} accessibilityRole="button"><Text style={styles.skip}>Skip</Text></Pressable>
        )}
      </View>

      <Animated.FlatList
        ref={list}
        data={SLIDES}
        keyExtractor={(s) => s.key}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: false })}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => {
          const Icon = item.icon;
          const range = [(i - 1) * width, i * width, (i + 1) * width];
          const float = x.interpolate({ inputRange: range, outputRange: [40, 0, -40], extrapolate: 'clamp' });
          const fade = x.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: 'clamp' });
          return (
            <View style={[styles.slide, { width }]}>
              <View style={styles.art}>
                <Orb size={Math.min(width * 0.56, 240)} mood={i === 0 ? 'listening' : 'idle'} />
                <Animated.View style={[styles.badge, shadows.raised, { opacity: fade, transform: [{ translateX: float }] }]}>
                  <Icon size={30} color={colors.primary} strokeWidth={1.8} />
                </Animated.View>
                <Animated.View style={[styles.example, shadows.card, { opacity: fade, transform: [{ translateX: Animated.multiply(float, -1) }] }]}>
                  <Text style={styles.exampleText} numberOfLines={2}>{item.example}</Text>
                </Animated.View>
              </View>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.hindi}>{item.hindi}</Text>
              <Text style={styles.body}>{item.body}</Text>
            </View>
          );
        }}
      />

      <View style={styles.bottom}>
        <View style={styles.dots}>
          {SLIDES.map((s, i) => {
            // Stretch with scaleX (supported by the native driver) instead of animating width.
            const sx = x.interpolate({ inputRange: [(i - 1) * width, i * width, (i + 1) * width], outputRange: [1 / 3, 1, 1 / 3], extrapolate: 'clamp' });
            const o = x.interpolate({ inputRange: [(i - 1) * width, i * width, (i + 1) * width], outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' });
            return <Animated.View key={s.key} style={[styles.dot, { opacity: o, transform: [{ scaleX: sx }] }]} />;
          })}
        </View>
        <Button label={last ? 'Get started' : 'Next'} onPress={next} style={{ alignSelf: 'stretch' }} />
      </View>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space(6), paddingTop: space(3), height: 48 },
  step: { ...type.label, color: colors.muted },
  skip: { ...type.bodyStrong, color: colors.primary },
  slide: { paddingHorizontal: space(7), alignItems: 'center' },
  art: { height: 340, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  badge: {
    position: 'absolute', top: 36, right: 8, width: 64, height: 64, borderRadius: radius.lg,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  example: {
    position: 'absolute', bottom: 24, left: 0, maxWidth: '78%', backgroundColor: colors.surface,
    borderRadius: radius.md, borderBottomLeftRadius: 4, paddingHorizontal: 14, paddingVertical: 10,
  },
  exampleText: { ...type.label, color: colors.textSoft },
  title: { ...type.title, color: colors.text, textAlign: 'center', marginTop: space(2) },
  hindi: { ...type.bodyStrong, color: colors.primary, textAlign: 'center', marginTop: space(2) },
  body: { ...type.body, color: colors.textSoft, textAlign: 'center', marginTop: space(3) },
  bottom: { paddingHorizontal: space(6), paddingBottom: space(4), gap: space(6), alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 14, height: 8 },
  dot: { width: 24, height: 8, marginHorizontal: -8, borderRadius: 4, backgroundColor: colors.primary },
});
