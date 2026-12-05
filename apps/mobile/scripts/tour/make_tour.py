"""Builds the first-run tour: translations, recorded narration (Gemini TTS, voice Achird) and the app's audio index.

    services/agent/.venv/bin/python apps/mobile/scripts/tour/make_tour.py translate   # writes tour-script.json
    services/agent/.venv/bin/python apps/mobile/scripts/tour/make_tour.py record      # writes assets/tour/audio/<lang>/<n>.m4a
    services/agent/.venv/bin/python apps/mobile/scripts/tour/make_tour.py index       # writes src/tour-audio.ts

Keys come from services/agent/.env (GOOGLE_API_KEY and GOOGLE_API_KEY_FALLBACKS). Re-running skips work already done.
"""
import asyncio, json, os, subprocess, sys, wave
from pathlib import Path
from dotenv import dotenv_values
from google import genai
from google.genai import types

ROOT = Path(__file__).resolve().parents[2]          # apps/mobile
REPO = ROOT.parents[1]
SCRIPT = ROOT / 'scripts/tour/tour-script.json'
AUDIO = ROOT / 'assets/tour/audio'
env = dotenv_values(REPO / 'services/agent/.env')
KEYS = [k.strip() for k in [env.get('GOOGLE_API_KEY', '')] + (env.get('GOOGLE_API_KEY_FALLBACKS') or '').split(',') if k.strip()]
# Record on the main (paid, higher-limit) key only; set TOUR_ALL_KEYS=1 to rotate through every key.
if not os.environ.get('TOUR_ALL_KEYS'): KEYS = KEYS[:1]

# The tour, step by step. Kept short, concrete and friendly: many first-time smartphone users.
STEPS = [
    "Namaste! I am Sathi, your helper at work. You talk, and I get the work done. Let me show you how. It takes just one minute.",
    "To talk to me, tap this big blue mic button. Or, without touching the phone at all, just say: Hi KamSathi.",
    "Then speak normally, in your own language. For example: Line two machine has stopped again. You can interrupt me any time.",
    "Before I file anything, I read it back to you. Say yes, and it is filed. You get a number like this one. That number is your proof.",
    "For leave, salary and complaints, tap your photo here, at the top left.",
    "This menu has everything: your tickets, leave and salary, complaints, company information, and safety.",
    "Cannot speak right now? Type your message here instead. I understand typing too.",
    "In an emergency, tap SOS at the top right, or just say: there is a fire. I will alert your supervisor at once.",
    "That is all! To see this again, tap Learn KamSathi at the top. Now tell me, how can I help you?",
]
LANGS = {
    'en': 'English (Indian English)', 'hi': 'Hindi (Devanagari)', 'hinglish': 'Hinglish (Hindi in Roman letters, everyday mix with English words)',
    'mr': 'Marathi', 'ta': 'Tamil', 'te': 'Telugu', 'gu': 'Gujarati', 'bn': 'Bengali', 'kn': 'Kannada', 'ml': 'Malayalam',
    'pa': 'Punjabi (Gurmukhi)', 'or': 'Odia', 'ur': 'Urdu', 'ar': 'Arabic', 'de': 'German', 'es': 'Spanish', 'fr': 'French',
    'id': 'Indonesian', 'it': 'Italian', 'ja': 'Japanese', 'ko': 'Korean', 'nl': 'Dutch', 'pl': 'Polish', 'pt': 'Portuguese (Brazil)',
    'ru': 'Russian', 'th': 'Thai', 'tr': 'Turkish', 'vi': 'Vietnamese', 'zh': 'Chinese (Simplified)',
}

def client(i=0):
    return genai.Client(api_key=KEYS[i % len(KEYS)])

async def translate():
    data = json.loads(SCRIPT.read_text()) if SCRIPT.exists() else {}
    data['en'] = STEPS
    todo = [l for l in LANGS if l not in data]
    async def one(i, lang):
        prompt = (
            f"Translate these {len(STEPS)} lines of a mobile app's spoken tour into {LANGS[lang]}. They are read aloud to factory "
            "workers who may be new to smartphones: use simple, warm, everyday spoken words, not formal or literary ones. "
            "Keep these exactly as they are: KamSathi, Sathi, SOS, the phrase 'Hi KamSathi'. Translate 'Learn KamSathi' as the app's "
            "button would say it naturally. Keep each line about as short as the English. Return a JSON array of strings, one per line.\n\n"
            + json.dumps(STEPS, ensure_ascii=False))
        for attempt in range(5):
            try:
                r = await client(i + attempt).aio.models.generate_content(model='gemini-3.6-flash', contents=prompt,
                    config=types.GenerateContentConfig(response_mime_type='application/json', temperature=0.3))
                lines = json.loads(r.text)
                assert isinstance(lines, list) and len(lines) == len(STEPS)
                data[lang] = lines; print('translated', lang); return
            except Exception as e:
                print('retry', lang, str(e)[:80]); await asyncio.sleep(4 * (attempt + 1))
    await asyncio.gather(*(one(i, l) for i, l in enumerate(todo)))
    SCRIPT.write_text(json.dumps({k: data[k] for k in LANGS if k in data}, ensure_ascii=False, indent=1))
    print('missing:', [l for l in LANGS if l not in data])

# The TTS model reads every word it is given, so no style instructions: just the line (the Achird voice is warm already).
STYLE = ""

async def record():
    data = json.loads(SCRIPT.read_text())
    sem = asyncio.Semaphore(int(os.environ.get('TOUR_CONCURRENCY', '8')))
    # Indian languages first: they are who the tour is for. The rest fall back to the phone's voice until recorded.
    order = list(LANGS)
    jobs = [(lang, n, line) for lang in order if lang in data for n, line in enumerate(data[lang], 1)
            if not (AUDIO / lang / f'{n}.m4a').exists()]
    print(len(jobs), 'clips to record')
    async def one(k, lang, n, line):
        async with sem:
            for attempt in range(6):
                try:
                    r = await client(k + attempt).aio.models.generate_content(
                        model='gemini-3.8-flash-tts', contents=line,
                        config=types.GenerateContentConfig(response_modalities=['AUDIO'], speech_config=types.SpeechConfig(
                            voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name='Achird')))))
                    data = r.candidates[0].content.parts[0].inline_data.data
                    out = AUDIO / lang; out.mkdir(parents=True, exist_ok=True)
                    tmp = out / f'{n}.wav'
                    if data[:4] == b'RIFF':  # the API returns a complete WAV file
                        tmp.write_bytes(data)
                    else:  # raw 24 kHz 16-bit PCM
                        with wave.open(str(tmp), 'wb') as w:
                            w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(data)
                    # Trim edge silence, even out loudness, then small AAC.
                    subprocess.run(['/opt/homebrew/bin/ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-i', str(tmp), '-af',
                        'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5',
                        '-ac', '1', '-ar', '24000', '-c:a', 'aac', '-b:a', '40k', str(out / f'{n}.m4a')], check=True)
                    tmp.unlink(); print('recorded', lang, n); return
                except Exception as e:
                    wait = 20 if '429' in str(e) or 'RESOURCE' in str(e) else 4
                    print('retry', lang, n, str(e)[:70]); await asyncio.sleep(wait * (attempt + 1))
            print('FAILED', lang, n)
    await asyncio.gather(*(one(k, *j) for k, j in enumerate(jobs)))

def index():
    data = json.loads(SCRIPT.read_text())
    rows = []
    for lang, lines in data.items():
        # A step without a clip is null: the app speaks that step with the phone's voice.
        files = [f"require('../assets/tour/audio/{lang}/{n}.m4a')" if (AUDIO / lang / f'{n}.m4a').exists() else 'null' for n in range(1, len(lines) + 1)]
        if any(f != 'null' for f in files):
            rows.append(f"  {json.dumps(lang)}: [{', '.join(files)}],")
    text = ("// Generated by scripts/tour/make_tour.py: recorded tour narration (Gemini TTS, voice Achird). Do not edit.\n"
            "export const TOUR_AUDIO: Record<string, (number | null)[]> = {\n" + '\n'.join(rows) + "\n};\n\n"
            "export const TOUR_TEXT: Record<string, string[]> = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n")
    (ROOT / 'src/tour-audio.ts').write_text(text)
    print('index:', len(rows), 'languages with audio')

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'translate'
    if cmd == 'translate': asyncio.run(translate())
    elif cmd == 'record': asyncio.run(record())
    elif cmd == 'index': index()
