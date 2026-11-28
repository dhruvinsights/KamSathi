import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, font } from '../theme';

type Props = { steps: string[]; call: string; title: string; callLabel: string; onDismiss: () => void };

export function EmergencyBanner({ steps, call, title, callLabel, onDismiss }: Props) {
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <View style={styles.head}>
        <Text style={styles.title}>⚠ {title}</Text>
        <Pressable onPress={onDismiss} hitSlop={16} accessibilityLabel="Dismiss"><Text style={styles.x}>✕</Text></Pressable>
      </View>
      {steps.map((s, i) => <Text key={i} style={styles.step}>{i + 1}. {s}</Text>)}
      <Pressable style={styles.call} onPress={() => Linking.openURL(`tel:${call}`).catch(() => {})}>
        <Text style={styles.callText}>{callLabel} · {call}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.dangerBg, borderColor: colors.danger, borderWidth: 1.5, borderRadius: radius.lg, padding: 16, margin: 16, marginBottom: 0, gap: 6 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.danger, fontFamily: font.bold, fontSize: 16, letterSpacing: 0.5 },
  x: { color: colors.text, fontSize: 18 },
  step: { color: colors.text, fontSize: 16, lineHeight: 23 },
  call: { backgroundColor: colors.danger, borderRadius: radius.sm, paddingVertical: 12, alignItems: 'center', marginTop: 6 },
  callText: { color: '#fff', fontFamily: font.bold, fontSize: 16 },
});
