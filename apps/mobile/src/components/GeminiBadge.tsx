import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { AGENT_URL } from '../config';
import { colors, font } from '../theme';

let cached: string | null = null;

/** Small Gemini mark with the model the voice agent is actually running. */
export function GeminiBadge() {
  const [model, setModel] = useState<string | null>(cached);
  useEffect(() => {
    if (cached) return;
    fetch(`${AGENT_URL}/health`).then((r) => r.json()).then((h) => { cached = h.live_model ?? null; setModel(cached); }).catch(() => {});
  }, []);
  return (
    <View style={styles.badge} accessibilityLabel={`Gemini ${model ?? ''}`}>
      <Sparkles size={16} color={colors.g2} strokeWidth={2.2} />
      {!!model && <Text style={styles.model}>{model}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 8, height: 28, borderRadius: 14 },
  model: { fontSize: 10, fontFamily: font.semibold, color: colors.textSoft, letterSpacing: 0.2 },
});
