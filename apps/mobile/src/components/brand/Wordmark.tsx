import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, radius, type, font } from '../../theme';

type Props = { size?: 'lg' | 'md' | 'sm'; poweredBy?: boolean; align?: 'center' | 'flex-start' };

const SIZES = { lg: 34, md: 26, sm: 18 };

/** "KamSathi AI" + optional "powered by Google Gemini" line (text only, no Google marks). */
export function Wordmark({ size = 'lg', poweredBy = true, align = 'center' }: Props) {
  const fs = SIZES[size];
  return (
    <View style={{ alignItems: align }}>
      <View style={styles.row}>
        <Text style={[styles.name, { fontSize: fs, lineHeight: fs * 1.2 }]}>KamSathi</Text>
        <LinearGradient colors={gradients.gemini} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={[styles.badge, { borderRadius: fs * 0.32, paddingHorizontal: fs * 0.24, paddingVertical: fs * 0.04 }]}>
          <Text style={[styles.ai, { fontSize: fs * 0.62, lineHeight: fs * 0.82 }]}>AI</Text>
        </LinearGradient>
      </View>
      {poweredBy && (
        <Text style={styles.powered} accessibilityLabel="powered by Google Gemini">
          powered by <Text style={styles.gemini}>Google Gemini</Text>
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { color: colors.text, fontFamily: font.semibold, letterSpacing: -0.5 },
  badge: { justifyContent: 'center' },
  ai: { color: colors.onPrimary, fontFamily: font.bold, letterSpacing: 0.5 },
  powered: { ...type.label, color: colors.muted, marginTop: 6, borderRadius: radius.pill },
  gemini: { color: colors.textSoft, fontFamily: font.semibold },
});
