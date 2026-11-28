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
    ("gu", r"[\u0A80-\u0AFF]"), ("bn", r"[\u0980-\u09FF]"), ("pa", r"[\u0A00-\u0A7F]"), ("or", r"[\u0B00-\u0B7F]"),
    ("ta", r"[\u0B80-\u0BFF]"), ("te", r"[\u0C00-\u0C7F]"), ("kn", r"[\u0C80-\u0CFF]"), ("ml", r"[\u0D00-\u0D7F]"),
]
_MARATHI = re.compile(r"(आहे|नाही|माझ|झाल|करा|कृपया|मशीन बंद पडल)")


def detect_language(text: str) -> str | None:
    """Rough script/lexicon-based tag: 'hi', 'en' or 'hinglish'. None if too short to tell."""
    if not text or len(text.strip()) < 3:
        return None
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
        return "hinglish" if len(_HINGLISH_MARKERS.findall(text)) >= 2 else "en"
    return None
