"""Deterministic safety and language helpers that run alongside the model."""
from __future__ import annotations

import re

_EMERGENCY_TERMS = [
    # English
    r"\bfire\b", r"\bsmoke\b", r"\binjur(y|ed)\b", r"\bbleeding\b", r"\bunconscious\b", r"\belectric shock\b",
    r"\bgas leak\b", r"\bexplosion\b", r"\bcollapsed?\b", r"\bemergency\b",
    # Hinglish (romanised)
    r"\baag\b", r"\bdhuan\b", r"\bdhuaan\b", r"\bchot\b", r"\bkhoon\b", r"\bbehosh\b", r"\bcurrent laga\b", r"\bgas leak\b",
    # Devanagari
    "आग", "धुआं", "धुआँ", "चोट", "खून", "बेहोश", "करंट", "गैस लीक", "विस्फोट",
    # Other Indian languages: fire / smoke / injury
    "આગ", "ધુમાડો", "আগুন", "ধোঁয়া", "ਅੱਗ", "ਧੂੰਆਂ", "ନିଆଁ", "ଧୂଆଁ", "தீ ", "புகை", "காயம்", "మంటలు", "పొగ", "గాయం",
    "ಬೆಂಕಿ", "ಹೊಗೆ", "ಗಾಯ", "തീ ", "പുക", "പരിക്ക്",
    # Urdu, Arabic
    "آگ", "دھواں", "زخمی", "حريق", "دخان", "إصابة",
    # Other languages KamSathi speaks: fire / smoke / injured
    r"\bfuego\b", r"\bhumo\b", r"\bincendio\b", r"\bherido\b", r"\bfeu\b", r"\bfumée\b", r"\bincendie\b", r"\bblessé",
    r"\bfeuer\b", r"\brauch\b", r"\bverletzt\b", r"\bfogo\b", r"\bfumaça\b", r"\bincêndio\b", r"\bferido\b",
    r"\bfuoco\b", r"\bfumo\b", r"\bferito\b", r"\bkebakaran\b", r"\basap\b", r"\bterluka\b", r"\byangın\b", r"\bduman\b",
    r"\byaralı\b", r"\bcháy\b", r"\bkhói\b", r"\bbị thương\b", r"\bpożar\b", r"\bdym\b", r"\branny\b", r"\brook\b",
    "пожар", "дым", "ранен", "火灾", "着火", "起火", "冒烟", "受伤", "火事", "煙", "怪我", "화재", "불이", "연기", "다쳤",
    "ไฟไหม้", "ควัน", "บาดเจ็บ",
]
_EMERGENCY_RE = re.compile("|".join(_EMERGENCY_TERMS), re.IGNORECASE)
_DEVANAGARI = re.compile(r"[ऀ-ॿ]")
_LATIN = re.compile(r"[A-Za-z]")
_HINGLISH_MARKERS = re.compile(
    r"\b(hai|hain|ho|gaya|gayi|kar|karo|kardo|kya|mera|meri|mujhe|bhai|nahi|nahin|abhi|kal|aaj|phir|wala|wali|ko|se|ka|ki|ke)\b",
    re.IGNORECASE,
)

EMERGENCY_STEPS = {
    "en": [
        "Press the nearest red emergency stop if it is safe.",
        "Move away from danger and alert people nearby.",
        "Call the plant emergency line 2222 or tell your supervisor now.",
    ],
    "hi": [
        "सुरक्षित हो तो पास का लाल इमरजेंसी स्टॉप बटन दबाएं।",
        "खतरे से दूर जाएं और आसपास के लोगों को बताएं।",
        "अभी प्लांट इमरजेंसी नंबर 2222 पर कॉल करें या सुपरवाइज़र को बताएं।",
    ],
}


def detect_emergency(text: str) -> bool:
    return bool(text and _EMERGENCY_RE.search(text))


_SCRIPTS = [
    ("ja", r"[\u3040-\u30FF]"), ("ko", r"[\uAC00-\uD7AF]"), ("zh", r"[\u4E00-\u9FFF]"), ("th", r"[\u0E00-\u0E7F]"),
    ("ru", r"[\u0400-\u04FF]"), ("ur", r"[\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06D2]"), ("ar", r"[\u0600-\u06FF]"),
    ("sat", r"[\u1C50-\u1C7F]"), ("mni", r"[\uABC0-\uABFF]"),
    ("gu", r"[\u0A80-\u0AFF]"), ("bn", r"[\u0980-\u09FF]"), ("pa", r"[\u0A00-\u0A7F]"), ("or", r"[\u0B00-\u0B7F]"),
    ("ta", r"[\u0B80-\u0BFF]"), ("te", r"[\u0C00-\u0C7F]"), ("kn", r"[\u0C80-\u0CFF]"), ("ml", r"[\u0D00-\u0D7F]"),
]
_MARATHI = re.compile(r"(आहे|नाही|माझ|झाल|करा|कृपया|मशीन बंद पडल)")

# Latin-script languages other than English, told apart by their most common short words.
_LATIN_MARKERS = {
    "es": r"\b(el|la|los|las|es|está|que|de|mi|por|para|con|no|una|hay)\b",
    "fr": r"\b(le|la|les|est|que|je|mon|ma|pour|avec|pas|une|il|elle|c'est)\b",
    "de": r"\b(der|die|das|ist|nicht|ich|mein|meine|und|mit|für|ein|eine|bitte)\b",
    "pt": r"\b(o|a|os|as|é|está|que|meu|minha|para|com|não|uma|tem)\b",
    "it": r"\b(il|lo|la|gli|è|che|mio|mia|per|con|non|una|sono)\b",
    "nl": r"\b(de|het|een|is|niet|ik|mijn|en|met|voor|van)\b",
    "id": r"\b(saya|tidak|yang|ini|itu|dan|ada|mesin|tolong|apa|di)\b",
    "tr": r"\b(bir|ve|bu|için|değil|benim|makine|çok|ne|var|yok)\b",
    "vi": r"\b(tôi|không|của|là|và|có|máy|được|cho|này)\b",
    "pl": r"\b(jest|nie|się|mój|moja|i|w|na|to|maszyna|proszę)\b",
}
_LATIN_RES = {k: re.compile(v, re.IGNORECASE) for k, v in _LATIN_MARKERS.items()}


def detect_language(text: str, preferred: str | None = None) -> str | None:
    """Rough script/lexicon-based language tag (one of the codes in prompt.LANGUAGE_NAMES). None if too short to tell."""
    if not text or len(text.strip()) < 3:
        return None
    # Several scheduled languages share scripts; retain the worker's selected language in those cases.
    if preferred in {"as", "bn", "mni"} and re.search(r"[\u0980-\u09FF]", text):
        return preferred
    if preferred in {"brx", "doi", "mai", "ne", "sa"} and _DEVANAGARI.search(text):
        return preferred
    if preferred in {"ks", "sd", "ur"} and re.search(r"[\u0600-\u06FF]", text):
        return preferred
    if preferred == "kok" and _DEVANAGARI.search(text):
        return preferred
    for code, pattern in _SCRIPTS:
        if re.search(pattern, text):
            return code
    deva = len(_DEVANAGARI.findall(text))
    latin = len(_LATIN.findall(text))
    if deva and latin:
        return "hinglish"
    if deva:
        return "mr" if _MARATHI.search(text) else "hi"
    if latin:
        if len(_HINGLISH_MARKERS.findall(text)) >= 2:
            return "hinglish"
        scores = {k: len(r.findall(text)) for k, r in _LATIN_RES.items()}
        best = max(scores, key=scores.get)
        english = len(re.findall(r"\b(the|is|my|and|to|of|not|it|a|what|machine|please)\b", text, re.IGNORECASE))
        return best if scores[best] >= 2 and scores[best] > english else "en"
    return None
