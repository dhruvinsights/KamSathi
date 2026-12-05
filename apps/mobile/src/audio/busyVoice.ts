import * as Speech from 'expo-speech';
import { SPEECH_LANG } from '../i18n-tour';

/**
 * Spoken by the phone itself (no AI, no internet) when Gemini is overloaded or out of quota, so the
 * worker is never left in silence. Points to what still works without the AI.
 */
const BUSY: Record<string, string> = {
  en: 'Sorry, I am a little busy right now. Please try again in a minute. You can still use the menu for leave, complaints and SOS.',
  hi: 'माफ़ कीजिए, मैं अभी थोड़ा व्यस्त हूँ। एक मिनट बाद फिर से बोलिए। छुट्टी, शिकायत और SOS मेन्यू से अभी भी कर सकते हैं।',
  hinglish: 'Sorry, main abhi thoda busy hoon. Ek minute baad phir se boliye. Chhutti, complaint aur SOS menu se abhi bhi kar sakte hain.',
  mr: 'माफ करा, मी आत्ता थोडा व्यस्त आहे. एका मिनिटाने पुन्हा बोला. रजा, तक्रार आणि SOS मेनूमधून अजूनही करू शकता.',
  ta: 'மன்னிக்கவும், நான் இப்போது கொஞ்சம் பிஸியாக இருக்கிறேன். ஒரு நிமிடம் கழித்து மீண்டும் பேசுங்கள். விடுப்பு, புகார், SOS ஆகியவற்றை மெனுவில் இப்போதும் செய்யலாம்.',
  te: 'క్షమించండి, నేను ఇప్పుడు కొంచెం బిజీగా ఉన్నాను. ఒక నిమిషం తర్వాత మళ్ళీ మాట్లాడండి. సెలవు, ఫిర్యాదు, SOS మెనూలో ఇప్పటికీ చేయవచ్చు.',
  gu: 'માફ કરશો, હું અત્યારે થોડો વ્યસ્ત છું. એક મિનિટ પછી ફરી બોલો. રજા, ફરિયાદ અને SOS મેનુમાંથી હજી પણ કરી શકો છો.',
  bn: 'দুঃখিত, আমি এখন একটু ব্যস্ত। এক মিনিট পরে আবার বলুন। ছুটি, অভিযোগ আর SOS মেনু থেকে এখনও করতে পারেন।',
  kn: 'ಕ್ಷಮಿಸಿ, ನಾನು ಈಗ ಸ್ವಲ್ಪ ಬ್ಯುಸಿ ಇದ್ದೇನೆ. ಒಂದು ನಿಮಿಷದ ನಂತರ ಮತ್ತೆ ಮಾತನಾಡಿ. ರಜೆ, ದೂರು ಮತ್ತು SOS ಮೆನುವಿನಲ್ಲಿ ಈಗಲೂ ಮಾಡಬಹುದು.',
  ml: 'ക്ഷമിക്കണം, ഞാൻ ഇപ്പോൾ അൽപ്പം തിരക്കിലാണ്. ഒരു മിനിറ്റ് കഴിഞ്ഞ് വീണ്ടും സംസാരിക്കൂ. അവധി, പരാതി, SOS എന്നിവ മെനുവിൽ ഇപ്പോഴും ചെയ്യാം.',
  pa: 'ਮਾਫ਼ ਕਰਨਾ, ਮੈਂ ਹੁਣੇ ਥੋੜ੍ਹਾ ਰੁੱਝਿਆ ਹਾਂ। ਇੱਕ ਮਿੰਟ ਬਾਅਦ ਫਿਰ ਬੋਲੋ। ਛੁੱਟੀ, ਸ਼ਿਕਾਇਤ ਅਤੇ SOS ਮੀਨੂ ਤੋਂ ਹੁਣ ਵੀ ਕਰ ਸਕਦੇ ਹੋ।',
  ur: 'معاف کیجیے، میں ابھی تھوڑا مصروف ہوں۔ ایک منٹ بعد پھر بولیں۔ چھٹی، شکایت اور SOS مینو سے اب بھی کر سکتے ہیں۔',
};

let lastSpoken = 0;

export function speakBusy(lang: string) {
  // At most once a minute, so a reconnect loop never repeats it.
  if (Date.now() - lastSpoken < 60_000) return;
  lastSpoken = Date.now();
  const text = BUSY[lang] ?? BUSY.en;
  Speech.stop();
  Speech.speak(text, { language: BUSY[lang] ? SPEECH_LANG[lang] ?? 'en-IN' : 'en-IN', rate: 0.95, pitch: 1.05 });
}
