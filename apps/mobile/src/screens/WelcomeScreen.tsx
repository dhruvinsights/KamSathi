import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Sathi } from '../components/Sathi';
import { Orb } from '../components/Orb';
import { Wordmark } from '../components/brand/Wordmark';
import { VideoBackdrop } from '../components/VideoBackdrop';
import { Button, ScreenBg } from '../components/ui';
import { colors, space, type, font } from '../theme';
import { languageLabel } from '../i18n';
import type { Lang } from '../types';

/** The first screen speaks the language the worker just picked. */
const WELCOME: Partial<Record<Lang, [tag: string, start: string, have: string, change: string]>> = {
  en: ['Your voice has the power to get work done.\nSpeak, and KamSathi takes care of the rest.', 'Get started: see how it works', 'I already have an account', 'Change language'],
  hi: ['आपकी आवाज़ से काम होगा।\nबस बोलिए, बाकी KamSathi संभाल लेगा।', 'शुरू करें: देखें यह कैसे काम करता है', 'मेरा खाता पहले से है', 'भाषा बदलें'],
  hinglish: ['Aapki awaaz se kaam hoga.\nBas boliye, baaki KamSathi sambhaal lega.', 'Shuru karein: dekhein kaise kaam karta hai', 'Mera account pehle se hai', 'Bhasha badlein'],
  mr: ['तुमच्या आवाजाने काम होईल.\nफक्त बोला, बाकी KamSathi पाहील.', 'सुरू करा: हे कसे काम करते ते पाहा', 'माझे खाते आधीच आहे', 'भाषा बदला'],
  gu: ['તમારા અવાજથી કામ થશે.\nબસ બોલો, બાકી KamSathi સંભાળશે.', 'શરૂ કરો: તે કેવી રીતે કામ કરે છે તે જુઓ', 'મારું ખાતું પહેલેથી છે', 'ભાષા બદલો'],
  bn: ['আপনার কণ্ঠেই কাজ হবে।\nশুধু বলুন, বাকিটা KamSathi দেখবে।', 'শুরু করুন: দেখুন কীভাবে কাজ করে', 'আমার অ্যাকাউন্ট আগে থেকেই আছে', 'ভাষা বদলান'],
  ta: ['உங்கள் குரலால் வேலை நடக்கும்.\nபேசுங்கள், மீதியை KamSathi பார்த்துக்கொள்ளும்.', 'தொடங்குங்கள்: இது எப்படி வேலை செய்கிறது பாருங்கள்', 'எனக்கு ஏற்கனவே கணக்கு உள்ளது', 'மொழியை மாற்று'],
  te: ['మీ గొంతుతో పని జరుగుతుంది.\nమాట్లాడండి, మిగతాది KamSathi చూసుకుంటుంది.', 'ప్రారంభించండి: ఇది ఎలా పనిచేస్తుందో చూడండి', 'నాకు ఇప్పటికే ఖాతా ఉంది', 'భాష మార్చండి'],
  kn: ['ನಿಮ್ಮ ಧ್ವನಿಯಿಂದ ಕೆಲಸ ಆಗುತ್ತದೆ.\nಮಾತನಾಡಿ, ಉಳಿದದ್ದು KamSathi ನೋಡಿಕೊಳ್ಳುತ್ತದೆ.', 'ಪ್ರಾರಂಭಿಸಿ: ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ ನೋಡಿ', 'ನನಗೆ ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ', 'ಭಾಷೆ ಬದಲಿಸಿ'],
  ml: ['നിങ്ങളുടെ ശബ്ദം കൊണ്ട് ജോലി നടക്കും.\nസംസാരിക്കൂ, ബാക്കി KamSathi നോക്കും.', 'തുടങ്ങൂ: ഇത് എങ്ങനെ പ്രവർത്തിക്കുന്നു എന്ന് കാണൂ', 'എനിക്ക് ഇതിനകം അക്കൗണ്ട് ഉണ്ട്', 'ഭാഷ മാറ്റുക'],
  pa: ['ਤੁਹਾਡੀ ਆਵਾਜ਼ ਨਾਲ ਕੰਮ ਹੋਵੇਗਾ।\nਬੱਸ ਬੋਲੋ, ਬਾਕੀ KamSathi ਸੰਭਾਲੇਗਾ।', 'ਸ਼ੁਰੂ ਕਰੋ: ਵੇਖੋ ਇਹ ਕਿਵੇਂ ਕੰਮ ਕਰਦਾ ਹੈ', 'ਮੇਰਾ ਖਾਤਾ ਪਹਿਲਾਂ ਤੋਂ ਹੈ', 'ਭਾਸ਼ਾ ਬਦਲੋ'],
  or: ['ଆପଣଙ୍କ ସ୍ୱରରେ କାମ ହେବ।\nକେବଳ କୁହନ୍ତୁ, ବାକି KamSathi ଦେଖିବ।', 'ଆରମ୍ଭ କରନ୍ତୁ: ଦେଖନ୍ତୁ ଏହା କିପରି କାମ କରେ', 'ମୋର ଆକାଉଣ୍ଟ ଆଗରୁ ଅଛି', 'ଭାଷା ବଦଳାନ୍ତୁ'],
  ur: ['آپ کی آواز سے کام ہوگا۔\nبس بولیے، باقی KamSathi سنبھال لے گا۔', 'شروع کریں: دیکھیں یہ کیسے کام کرتا ہے', 'میرا اکاؤنٹ پہلے سے ہے', 'زبان بدلیں'],
};

/** Mockup screen 1: big orb, name, one-line promise, primary CTA. */
export function WelcomeScreen({ lang = 'hi', onSignUp, onSignIn, onLanguage }: { lang?: Lang; onSignUp: () => void; onSignIn: () => void; onLanguage?: () => void }) {
  const [tag, start, have, change] = WELCOME[lang] ?? WELCOME.en!;
  const { width } = useWindowDimensions();
  const orb = width * 0.95; // visible sphere, partly off the top-left like the design
  return (
    <ScreenBg underStatusBar>
      <VideoBackdrop />
      <View style={[styles.orb, { left: -width * 0.2, top: -width * 0.16 }]}>
        <Orb size={orb} mood="idle" />
      </View>
      <View style={styles.content}>
        <View style={styles.logo}><Sathi size={104} greet /></View>
        <Wordmark size="lg" />
        <Text style={styles.tag}>{tag}</Text>
        <Button label={start} onPress={onSignUp} style={styles.cta} />
        <Button label={have} variant="ghost" onPress={onSignIn} />
        {onLanguage && (
          <Pressable onPress={onLanguage} accessibilityRole="button" hitSlop={10}>
            <Text style={styles.tagHi}>{change} · {languageLabel[lang]}</Text>
          </Pressable>
        )}
      </View>
    </ScreenBg>
  );
}

const styles = StyleSheet.create({
  orb: { position: 'absolute' },
  content: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: space(6), paddingBottom: space(4) },
  logo: { marginBottom: space(3) },
  tag: { ...type.body, color: colors.textSoft, textAlign: 'center', marginTop: space(4) },
  // Regular weight: Android mis-measures Devanagari in the medium weight and clips the last word.
  tagHi: { ...type.label, fontFamily: font.regular, color: colors.primary, marginTop: space(2), textAlign: 'center' },
  cta: { alignSelf: 'stretch', marginTop: space(8) },
});
