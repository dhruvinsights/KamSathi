import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { art } from '../assets';
import { Check } from 'lucide-react-native';
import { LANGUAGES, strings } from '../i18n';
import { Button, ScreenBg } from '../components/ui';
import { VideoBackdrop } from '../components/VideoBackdrop';
import { colors, radius, shadows, space, type, font } from '../theme';
import type { Lang } from '../types';

/** First screen: pick the language KamSathi will speak and show the app in. */
export function LanguageScreen({ initial = 'hi', onDone }: { initial?: Lang; onDone: (lang: Lang) => void }) {
  const [lang, setLang] = useState<Lang>(initial);
  const t = strings(lang);
  return (
    <ScreenBg underStatusBar>
      <VideoBackdrop height="45%" fade={0.75} />
      <ScrollView contentContainerStyle={styles.wrap} showsVerticalScrollIndicator={false}>
        <Image source={art.mascotLanguages} style={{ width: 150, height: 150, alignSelf: 'center', marginBottom: 8 }} accessibilityElementsHidden />
        <Text style={styles.title}>{t.chooseLanguage}</Text>
        {lang !== 'en' && <Text style={styles.titleEn}>Choose your language</Text>}
        <Text style={styles.sub}>{t.chooseLanguageSub}</Text>
        {(['india', 'world'] as const).map((region) => (
          <View key={region}>
            <Text style={styles.group}>{region === 'india' ? t.indianLanguages : t.otherLanguages}</Text>
            <View style={styles.grid}>
              {LANGUAGES.filter((l) => l.region === region).map((l) => {
                const on = l.code === lang;
                return (
                  <Pressable key={l.code} onPress={() => setLang(l.code)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                    accessibilityLabel={`${l.native}, ${l.english}`}
                    style={({ pressed }) => [styles.tile, shadows.card, on && styles.tileOn, pressed && { transform: [{ scale: 0.97 }] }]}>
                    <Text style={[styles.native, on && { color: colors.primary }]} numberOfLines={1} adjustsFontSizeToFit>{l.native}</Text>
                    <Text style={styles.english}>{l.english}</Text>
                    {on && <View style={styles.check}><Check size={14} color={colors.onPrimary} strokeWidth={3} /></View>}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <Button label={t.continue} onPress={() => onDone(lang)} />
      </View>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: space(5), paddingTop: space(8), paddingBottom: space(8) },
  title: { ...type.display, color: colors.text },
  titleEn: { ...type.heading, color: colors.textSoft, marginTop: space(1) },
  sub: { ...type.body, color: colors.muted, marginTop: space(3) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3) },
  group: { ...type.label, color: colors.muted, fontFamily: font.medium, marginTop: space(6), marginBottom: space(3) },
  tile: { width: '47.5%', backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: space(4), paddingHorizontal: space(4), borderWidth: 2, borderColor: '#EEF0F5' },
  tileOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  native: { fontSize: 22, lineHeight: 30, fontFamily: font.semibold, color: colors.text },
  english: { ...type.caption, color: colors.muted, marginTop: 2 },
  check: { position: 'absolute', top: 10, right: 10, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: space(5), paddingBottom: space(4), paddingTop: space(2) },
});
