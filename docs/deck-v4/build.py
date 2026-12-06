"""Builds the prototype deck (v4) on top of the v3 deck, which already follows the official
Build with Gemini template. Run from the repo root: python3 docs/deck-v4/build.py"""
import copy
from lxml import etree
from pptx import Presentation
from pptx.util import Inches as I, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_LEGEND_POSITION
from pptx.oxml.ns import qn
from PIL import Image

SRC = 'KamSathi - Team Googlu - Idea Submission v3.pptx'
OUT = 'KamSathi - Team Googlu - Prototype Deck.pptx'
A = 'docs/deck-v4/assets/'
INK, MUTED, ACC, LINE, RED = '1F2333', '4A4F63', '4F5BF0', 'E3E6F2', 'FF4F6D'
rgb = RGBColor.from_string

prs = Presentation(SRC)
S = list(prs.slides)  # v3 slides, 0-based


def shape(slide, sid):
    return next(s for s in slide.shapes if s.shape_id == sid)


def drop(slide, *ids):
    for s in list(slide.shapes):
        if s.shape_id in ids:
            s._element.getparent().remove(s._element)


def replace_text(slide, old, new):
    for s in slide.shapes:
        if not s.has_text_frame:
            continue
        for p in s.text_frame.paragraphs:
            for r in p.runs:
                if old in r.text:
                    r.text = r.text.replace(old, new)
                    return True
    return False


def set_runs(slide, sid, *texts):
    """Replace the text of a shape run by run, keeping each run's formatting."""
    runs = [r for p in shape(slide, sid).text_frame.paragraphs for r in p.runs]
    for r, t in zip(runs, texts):
        r.text = t
    for r in runs[len(texts):]:
        r.text = ''


def tb(slide, x, y, w, h, paras, size=8.5, color=MUTED, font='DM Sans', align=None, anchor=MSO_ANCHOR.TOP):
    box = slide.shapes.add_textbox(I(x), I(y), I(w), I(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = I(0.04)
    tf.margin_top = tf.margin_bottom = I(0.02)
    tf.vertical_anchor = anchor
    for k, para in enumerate(paras):
        p = tf.paragraphs[0] if k == 0 else tf.add_paragraph()
        if align:
            p.alignment = align
        for part in (para if isinstance(para, list) else [para]):
            t, o = (part, {}) if isinstance(part, str) else part
            r = p.add_run()
            r.text = t
            f = r.font
            f.name = o.get('font', font)
            f.size = Pt(o.get('size', size))
            f.bold = o.get('bold', False)
            f.italic = o.get('italic', False)
            f.color.rgb = rgb(o.get('color', color))
    return box


def card(slide, x, y, w, h, fill='FFFFFF', line=LINE, radius=0.08):
    s = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, I(x), I(y), I(w), I(h))
    s.adjustments[0] = radius
    s.fill.solid()
    s.fill.fore_color.rgb = rgb(fill)
    if line:
        s.line.color.rgb = rgb(line)
        s.line.width = Pt(0.75)
    else:
        s.line.fill.background()
    s.shadow.inherit = False
    return s


def pic(slide, path, x, y, w, h=None, cover=True):
    """Place an image in a box; with cover=True it is cropped (centred) to fill the box exactly."""
    im = Image.open(path)
    ar = im.width / im.height
    if h is None:
        h = w / ar
    p = slide.shapes.add_picture(path, I(x), I(y), I(w), I(h))
    if cover:
        box = w / h
        if ar > box:
            c = (1 - box / ar) / 2
            p.crop_left = p.crop_right = c
        elif ar < box:
            c = (1 - ar / box) / 2
            p.crop_top = c * 0.4
            p.crop_bottom = c * 1.6
    return p


def phone(slide, path, x, y, h):
    im = Image.open(path)
    return slide.shapes.add_picture(path, I(x), I(y), I(h * im.width / im.height), I(h))


def doodle(slide, x, y, w, text, size=14, rot=-4):
    b = tb(slide, x, y, w, 0.4, [[(text, {'font': 'Bradley Hand', 'bold': True, 'size': size, 'color': RED})]])
    b.rotation = rot
    return b


def squiggle(slide, x, y, w, amp=0.04, color=RED):
    pts = [(I(x + w * k / 16), I(y + (amp if k % 2 else -amp))) for k in range(17)]
    fb = slide.shapes.build_freeform(*pts[0])
    fb.add_line_segments(pts[1:], close=False)
    s = fb.convert_to_shape()
    s.fill.background()
    s.line.color.rgb = rgb(color)
    s.line.width = Pt(1.75)
    return s


def ring(slide, x, y, w, h, color=RED):
    s = slide.shapes.add_shape(MSO_SHAPE.OVAL, I(x), I(y), I(w), I(h))
    s.fill.background()
    s.line.color.rgb = rgb(color)
    s.line.width = Pt(1.75)
    s.rotation = -3
    return s


def header(slide, kicker, title, says, badge_w=None):
    """Rewrite the template header of a slide: section kicker, title and the 'KamSathi says' bubble."""
    for s in slide.shapes:
        if s.name == 'Title':
            s.text_frame.paragraphs[0].runs[0].text = title
            for r in s.text_frame.paragraphs[0].runs[1:]:
                r.text = ''
        elif s.has_text_frame and s.text_frame.text.startswith('KAMSATHI SAYS'):
            runs = [r for p in s.text_frame.paragraphs for r in p.runs]
            runs[-1].text = says
            for r in runs[1:-1]:
                r.text = ''
        elif s.has_text_frame and s.text_frame.text.isupper() and len(s.text_frame.text) > 8 and s.top < I(1.0):
            runs = s.text_frame.paragraphs[0].runs
            runs[0].text = kicker
            for r in runs[1:]:
                r.text = ''
            if badge_w:
                s.width = I(badge_w - 0.35)
        elif s.name == 'Section badge' and badge_w:
            s.width = I(badge_w)


def dup_base(src, n):
    """New slide with the first n shapes of src (template header, canvas, badge, title, bubble, Sathi)."""
    new = prs.slides.add_slide(src.slide_layout)
    for s in list(new.shapes):
        s._element.getparent().remove(s._element)
    bg = src._element.cSld.find(qn('p:bg'))
    if bg is not None:
        new._element.cSld.insert(0, copy.deepcopy(bg))
    rmap = {}
    for s in list(src.shapes)[:n]:
        el = copy.deepcopy(s._element)
        for blip in el.iter(qn('a:blip')):
            rid = blip.get(qn('r:embed'))
            if rid not in rmap:
                rel = src.part.rels[rid]
                rmap[rid] = new.part.relate_to(rel._target, rel.reltype)
            blip.set(qn('r:embed'), rmap[rid])
        new.shapes._spTree.append(el)
    return new


def bar_chart(slide, x, y, w, h, cats, series, colors, horizontal=True, maxv=None, size=8, fmt='0"%"'):
    cd = CategoryChartData()
    cd.categories = cats
    for name, vals in series:
        cd.add_series(name, vals)
    kind = XL_CHART_TYPE.BAR_CLUSTERED if horizontal else XL_CHART_TYPE.COLUMN_CLUSTERED
    ch = slide.shapes.add_chart(kind, I(x), I(y), I(w), I(h), cd).chart
    ch.font.size = Pt(size)
    ch.font.name = 'DM Sans'
    ch.font.color.rgb = rgb(MUTED)
    ch.has_legend = len(series) > 1
    if ch.has_legend:
        ch.legend.position = XL_LEGEND_POSITION.TOP
        ch.legend.include_in_layout = False
        ch.legend.font.size = Pt(size)
    va = ch.value_axis
    va.visible = False
    va.has_major_gridlines = False
    if maxv:
        va.maximum_scale = maxv
        va.minimum_scale = 0
    ca = ch.category_axis
    ca.format.line.fill.background()
    ca.tick_labels.font.size = Pt(size)
    if horizontal:
        ca.reverse_order = True
    plot = ch.plots[0]
    plot.gap_width = 45
    plot.overlap = -10
    for s, c in zip(plot.series, colors):
        s.format.fill.solid()
        s.format.fill.fore_color.rgb = rgb(c)
        s.data_labels.show_value = True
        s.data_labels.number_format = fmt
        s.data_labels.number_format_is_linked = False
        s.data_labels.font.size = Pt(size - 0.5)
        s.data_labels.font.bold = True
        s.data_labels.position = XL_LABEL_POSITION.OUTSIDE_END
    return ch


# ---------- 1 · Title ----------
replace_text(S[0], 'Lead, Full Stack', 'Team Leader, Product & Engineering')
replace_text(S[0], 'Backend & Deployment', 'Co-builder, Backend & Deployment')

replace_text(S[1], 'The floor is locked out of its software', 'The frontline is locked out of its software')
replace_text(S[3], 'Hands-free on a noisy floor', 'Hands-free in noisy workplaces')
replace_text(S[3], 'Remembers the floor', 'Remembers every fault')

# ---------- 3 · Solution: current app screens ----------
s = S[2]
drop(s, 103, 104)
phone(s, A + 'phone-home.png', 5.93, 1.48, 3.62)
phone(s, A + 'phone-complaint.png', 7.78, 1.48, 3.62)
replace_text(s, 'Home (Hindi UI): tap the orb and talk', 'Home: tap the mic, or just say “Hi KamSathi”')
replace_text(s, 'Real receipt from the app', 'Real receipt: MT-1048, filed by voice')
doodle(s, 8.35, 1.08, 1.6, 'real app!', 13, 6)

# ---------- 5 · Features: current leave & salary screen ----------
s = S[4]
drop(s, 115, 116)
phone(s, A + 'phone-leave.png', 6.72, 1.55, 3.45)
phone(s, A + 'phone-sos.png', 8.05, 1.75, 3.45)

# ---------- 10 / 12 · tool count ----------
for k in (9, 11):
    replace_text(S[k], '19 typed', '20 typed')
replace_text(S[10], '54 automated tests', '65 automated tests')
for sh in S[11].shapes:
    if sh.has_chart:
        ch = sh.chart
        if ch.has_title:
            for para in ch.chart_title.text_frame.paragraphs:
                for r in para.runs:
                    r.text = r.text.replace('19', '20')
        cats = list(ch.plots[0].categories) + ['Hands-free goodbye']
        vals = list(ch.plots[0].series[0].values) + [1]
        cd = CategoryChartData(); cd.categories = cats; cd.add_series(ch.plots[0].series[0].name, vals)
        ch.replace_data(cd)
        pt = ch.plots[0].series[0].points[len(cats) - 1]
        pt.format.fill.solid(); pt.format.fill.fore_color.rgb = rgb('8E96FF')

# ---------- 14 · Cost + our $100 credit ----------
s = S[13]
drop(s, 138, 139, 140, 141, 142, 143, 144, 145, 146, 147, 148, 149, 150)
header(s, 'ESTIMATED IMPLEMENTATION COST · OUR GOOGLE CLOUD CREDIT', 'Running cost, and our $100 credit',
       'We were lucky to get $100 of Google Cloud credit. So far I have used ₹0.03 of it!', badge_w=4.6)
card(s, 4.55, 1.55, 2.35, 3.35, fill='12131A', line=None, radius=0.06)
tb(s, 4.7, 1.65, 2.1, 0.25, [[('OUR $100 CREDIT', {'bold': True, 'size': 7.5, 'color': 'A9B0FF'})]])
tb(s, 4.7, 1.9, 2.1, 0.62, [[('₹0.03', {'bold': True, 'size': 34, 'color': 'FFC531', 'font': 'Google Sans'})]])
tb(s, 4.7, 2.55, 2.1, 0.3, [[('spent so far, of ₹9,244', {'bold': True, 'size': 10, 'color': 'FFFFFF'})]])
tb(s, 4.7, 2.9, 2.1, 1.9, [
    [('Why so little: ', {'bold': True, 'color': 'FFFFFF', 'size': 8}), ('every service scales to zero when idle, and the whole stack fits in Google Cloud\'s free tiers today.', {'color': 'C9CCDA', 'size': 8})],
    [('', {'size': 4})],
    [('Guard rail: ', {'bold': True, 'color': 'FFFFFF', 'size': 8}), ('budget alert at ₹9,000 with warnings at 50%, 90% and 100%.', {'color': 'C9CCDA', 'size': 8})],
    [('', {'size': 4})],
    [('Source: ', {'bold': True, 'color': 'FFFFFF', 'size': 7}), ('Cloud Billing, credits page, 6 Dec 2026.', {'color': '9AA0B4', 'size': 7})],
])
rows = [
    ('Running on it now', 'Cloud Run (agent + API), Cloud Build, Artifact Registry, Firestore, Firebase Hosting and Auth'),
    ('Next: judging week', 'Move Gemini onto this project so judges never hit free-tier limits'),
    ('Then: first pilots', '30-day pilots on real lines: about 40 worker-months at our cost estimate'),
    ('Then: prove the scale', 'Load-test the million-worker design before the first enterprise rollout'),
]
for k, (h, t) in enumerate(rows):
    yy = 1.55 + k * 0.85
    card(s, 7.05, yy, 2.55, 0.77)
    tb(s, 7.15, yy + 0.06, 2.4, 0.68, [[(h, {'bold': True, 'size': 9, 'color': ACC})], [(t, {'size': 7.5})]])
doodle(s, 7.3, 4.95, 2.3, 'we are lucky!', 15, -3)

# ---------- 16 · Everything is live: every link ----------
s = S[15]
drop(s, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 2, 3)
header(s, 'PRODUCTION READY · LIVE LINKS', 'Everything is live. Try it now.',
       'Not a mock-up: a website, an app, a portal and two CRMs, all live today.', badge_w=3.3)
pic(s, A + 'web-hero.jpg', 0.57, 1.87, 4.51, 3.07)
phone(s, A + 'phone-voice.png', 4.15, 2.75, 2.25)
links = [
    ('Website', 'kamsathi.web.app', 'Story, live demo film, rollout, pricing'),
    ('Android app', 'kamsathi.web.app/downloads/kamsathi.apk', 'Install and say “Hi KamSathi”'),
    ('Supervisor portal', 'kamsathi-googlu-portal.web.app', 'Explore a sample plant, no account needed'),
    ('Judges\' page', 'kamsathi.web.app/judges-b925c3', 'Test logins, one-click portal, film, deck, papers'),
    ('Dev journey', 'kamsathi.web.app/journey', 'Photos, 104 commits, 4 versions of the app'),
    ('Demo film', 'kamsathi.web.app/#watch', '1:43, real voice, real records'),
    ('Source code', 'github.com/dhruvinsights/KamSathi', 'App, agent, API, portal, website'),
]
for k, (h, url, t) in enumerate(links):
    yy = 1.5 + k * 0.5
    card(s, 6.55, yy, 3.05, 0.44)
    tb(s, 6.63, yy + 0.02, 3.0, 0.42, [[(h + '  ', {'bold': True, 'size': 8.5, 'color': INK}), (url, {'bold': True, 'size': 7.5, 'color': ACC})], [(t, {'size': 7})]])
set_runs(s, 145, 'Plans (India, excl. GST): Pilot free for 30 days · Factory ₹299 · Growth ₹249 per worker / month · Enterprise custom. Payment is by contact form, no card in the app.')
doodle(s, 4.6, 0.98, 1.6, 'all live!', 16, -5)
squiggle(s, 4.7, 1.42, 1.0)

# ---------- 17 · Team & build journey ----------
s = S[16]
set_runs(s, 130, 'Team Leader · 95 commits')
set_runs(s, 133, 'Co-builder · 9 commits')
set_runs(s, 135, '104')
drop(s, 128)
pic(s, A + 'dhruv.png', 2.4, 1.55, 1.0, 1.0, cover=False)
set_runs(s, 138, '~35K')
set_runs(s, 141, '65')
set_runs(s, 142, 'automated tests')
drop(s, 152, 154, 160)
pic(s, A + 'office.jpg', 5.25, 1.45, 2.05, 1.3)
pic(s, A + 'late-night-call.jpg', 5.25, 2.82, 2.05, 1.18, cover=False)
pic(s, A + 'selfie-peace.jpg', 5.25, 4.07, 2.05, 1.0)
doodle(s, 5.35, 1.08, 1.9, 'late nights ☕', 12, -4)
tb(s, 5.2, 5.12, 2.2, 0.2, [[('Real photos from the build', {'size': 7, 'italic': True})]], align=PP_ALIGN.CENTER)
paras = shape(s, 159).text_frame.paragraphs
for para, t in zip(paras, ['104 commits in 4 build days, 75+ green CI runs', '4 versions of the app screen', 'Sathi drawn by hand: 6 moods, no 3D engine', 'Photos and story: kamsathi.web.app/journey']):
    for k, r in enumerate(para.runs):
        r.text = t if k == 0 else ''

# ---------- New · Testing & benchmarks (after slide 12) ----------
b = dup_base(S[12], 10)
header(b, 'HACKATHON REQUIREMENTS · TESTING & BENCHMARKS', 'Tested in noisy places, and fast',
       'I tested myself in five noisy places, from machine drones to people talking.', badge_w=3.9)
card(b, 0.4, 1.5, 5.45, 3.6)
tb(b, 0.55, 1.56, 5.2, 0.3, [[('Speech the app\'s audio pipeline caught, by environment and noise level', {'bold': True, 'size': 9, 'color': INK})]])
bar_chart(b, 0.45, 1.8, 5.35, 2.75,
          ['Quiet room', 'Machine drone + press', 'People talking', 'Metal impacts', 'Industrial fan'],
          [('Noise 10 dB below voice', (100, 100, 100, 100, 80)), ('5 dB below', (None, 95, 99, 100, 56)), ('As loud as the voice', (None, 96, 95, 100, 52))],
          [ACC, '8E96FF', 'C9CDFF'], maxv=118, size=7.5)
tb(b, 0.55, 4.55, 5.2, 0.55, [
    [('How we tested: ', {'bold': True, 'size': 7, 'color': INK}), ('4 voice commands (Hindi, English) × 5 environments × 3 noise levels = 52 clips, each run frame by frame through the exact speech-booster code from the app. Voices and noise are computer-generated so every run repeats; a factory-floor test comes with the first pilot.', {'size': 7})],
])
doodle(b, 4.45, 1.6, 1.4, 'still 95%+!', 11, -5)
doodle(b, 4.45, 4.08, 1.35, '← next fix', 11, -3)
tiles = [('65/65', 'automated tests pass', '52 API + 13 agent'), ('268 ms', 'median API response', 'live, Pune → Mumbai'),
         ('0', 'unconfirmed actions executed', 'confirm before every write'), ('21.2 s', 'median full conversation', 'scripted voice-flow run')]
for k, (n, l, sub) in enumerate(tiles):
    xx, yy = 6.0 + (k % 2) * 1.83, 1.5 + (k // 2) * 0.93
    card(b, xx, yy, 1.75, 0.85)
    tb(b, xx + 0.08, yy + 0.03, 1.6, 0.42, [[(n, {'bold': True, 'size': 19, 'color': ACC, 'font': 'Google Sans'})]])
    tb(b, xx + 0.08, yy + 0.43, 1.65, 0.4, [[(l, {'bold': True, 'size': 7.5, 'color': INK})], [(sub, {'size': 6.5})]])
card(b, 6.0, 3.38, 3.58, 1.72)
tb(b, 6.1, 3.42, 3.4, 0.25, [[('Live response time, median of 20–30 requests (ms)', {'bold': True, 'size': 8, 'color': INK})]])
bar_chart(b, 6.02, 3.62, 3.55, 1.45, ['Ops API', 'Database read', 'Agent service', 'Website'],
          [('ms', (268, 305, 267, 485))], [ACC], maxv=600, size=7.5, fmt='0" ms"')
ring(b, 5.93, 1.43, 1.85, 0.98)


# ---------- 2 · Problem: what workers actually face ----------
s = S[1]
set_runs(s, 87, 'What workers face every day')
for sid, t in [(90, 'No HR on site: questions wait for days'), (93, 'Wages cut, and nobody explains why'),
               (96, 'Portals too complex, and only in English'), (99, 'Confusion turns into fights at work'),
               (102, 'Avoidable resignations and layoffs')]:
    set_runs(s, sid, t)
ring(s, 6.55, 2.75, 2.2, 0.42)
for x in s.shapes:
    if x.has_text_frame and x.text_frame.text.startswith('KAMSATHI SAYS'):
        runs = [r for para in x.text_frame.paragraphs for r in para.runs]
        runs[-1].text = 'HR teams lose their whole day to the same pay and leave questions. I answer them in seconds.'
        for r in runs[1:-1]:
            r.text = ''
doodle(s, 8.05, 2.52, 1.9, 'problems everywhere!', 11, -4)

# ---------- New · Scalability plan (after architecture) ----------
sc = dup_base(S[12], 10)
header(sc, 'ARCHITECTURE · SCALABILITY PLAN', 'From one plant to 1 million workers',
       'Every company gets its own space, so the 1,000th company is as easy to add as the first.', badge_w=3.2)
steps = [('Today', '1 plant', 'live prototype', 0.55), ('Year 1', '25 plants', '~10,000 workers', 0.95),
         ('Year 2', '250 plants', '~1 lakh workers', 1.45), ('Year 3 goal', '1.85 lakh', 'paid workers (1% of India\'s factory workforce)', 2.05),
         ('Designed for', '10 lakh', '1 million workers across thousands of companies', 2.75)]
for k, (when, big, small, hh) in enumerate(steps):
    xx = 0.45 + k * 1.07
    col = ACC if k == 4 else ('8E96FF' if k == 3 else 'E9EBFF')
    card(sc, xx, 4.95 - hh, 0.98, hh, fill=col, line=None, radius=0.1)
    dark = k >= 3
    tb(sc, xx + 0.02, 4.95 - hh + 0.04, 0.94, 0.7, [[(when, {'bold': True, 'size': 6.5, 'color': 'FFFFFF' if dark else ACC})],
                                                   [(big, {'bold': True, 'size': 12 if k < 4 else 14, 'color': 'FFFFFF' if dark else INK, 'font': 'Google Sans'})],
                                                   [(small, {'size': 6, 'color': 'E8EAFF' if dark else MUTED})]])
tb(sc, 0.45, 1.5, 5.3, 0.3, [[('Growth plan, plant by plant (goals from our go-to-market plan)', {'bold': True, 'size': 9, 'color': INK})]])
tb(sc, 0.45, 5.0, 5.3, 0.3, [[('India has 2,53,334 factories and ~1.85 crore factory workers (ASI 2022-23), so 1 million workers is about 5% of the market.', {'size': 6.5, 'italic': True})]])
doodle(sc, 1.6, 1.85, 2.6, 'a genuine goal, not hype', 12, -3)
how = [
    ('~8,300 live voice calls', 'at the busiest minute for 1 million workers (5% online, 3-minute calls)', 'model'),
    ('5,000 calls per Google project', 'Gemini Live limit, so companies are spread across several projects', 'planned'),
    ('1,000 requests per instance', 'Cloud Run scales out by itself; Mumbai today, a second region next', 'live'),
    ('One space per company', 'own data, rules, documents, CRM and usage limits; Firestore scales per tenant', 'live'),
    ('Pay for what is used', 'every service scales to zero, so cost grows only with real workers', 'live'),
]
for k, (h, t, tag) in enumerate(how):
    yy = 1.5 + k * 0.72
    card(sc, 6.0, yy, 3.6, 0.65)
    tb(sc, 6.1, yy + 0.04, 2.75, 0.6, [[(h, {'bold': True, 'size': 9, 'color': INK})], [(t, {'size': 7})]])
    c = {'live': '1E9E5A', 'planned': 'E08A00', 'model': ACC}[tag]
    tb(sc, 8.85, yy + 0.06, 0.7, 0.2, [[(tag.upper(), {'bold': True, 'size': 6.5, 'color': c})]], align=PP_ALIGN.RIGHT)

# ---------- New · Product development lifecycle ----------
pd = dup_base(S[12], 10)
header(pd, 'PRODUCT DEVELOPMENT LIFECYCLE · HOW WE WORKED', 'Not just AI. We followed the process.',
       'Plan, build, test, ship, repeat: 3 sprints, 10 epics and 73 green CI runs.', badge_w=4.1)
stages = [('Discover', 'done'), ('Define', 'done'), ('Design', 'done'), ('Build', 'done'), ('Test', 'done'),
          ('Deploy', 'done'), ('Pen test', 'in progress'), ('Payments', 'waiting'), ('Launch', 'waiting')]
for k, (n, st) in enumerate(stages):
    xx = 0.4 + k * 1.025
    fill = {'done': ACC, 'in progress': 'FFC531', 'waiting': 'FFFFFF'}[st]
    sh = pd.shapes.add_shape(MSO_SHAPE.CHEVRON if k else MSO_SHAPE.PENTAGON, I(xx), I(1.52), I(1.08), I(0.5))
    sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
    sh.line.color.rgb = rgb(ACC if st == 'waiting' else fill); sh.line.width = Pt(0.75); sh.shadow.inherit = False
    tf = sh.text_frame; tf.margin_left = I(0.1 if k else 0.04); tf.margin_right = I(0.0); tf.word_wrap = True
    r = tf.paragraphs[0].add_run(); r.text = n; tf.paragraphs[0].alignment = PP_ALIGN.CENTER
    r.font.size = Pt(6.5); r.font.bold = True; r.font.name = 'DM Sans'
    r.font.color.rgb = rgb('FFFFFF' if st == 'done' else INK)
    tb(pd, xx + 0.1, 2.04, 0.95, 0.2, [[(('✓ ' if st == 'done' else '') + st, {'bold': True, 'size': 6.5, 'color': {'done': '1E9E5A', 'in progress': 'B07800', 'waiting': '8A8FA3'}[st]})]], align=PP_ALIGN.CENTER)
doodle(pd, 7.55, 2.2, 2.0, 'almost there!', 11, -3)
card(pd, 0.4, 2.55, 3.0, 2.62)
pic(pd, A + 'gh-issues.jpg', 0.45, 2.6, 2.9, 2.1)
tb(pd, 0.45, 4.72, 2.9, 0.42, [[('Tracker: ', {'bold': True, 'size': 7, 'color': INK}), ('10 epics split into 43 issues, priorities P0 to P2, planned across 3 sprints', {'size': 7})]])
card(pd, 3.5, 2.55, 3.0, 2.62)
pic(pd, A + 'gh-actions.jpg', 3.55, 2.6, 2.9, 2.1)
tb(pd, 3.55, 4.72, 2.9, 0.42, [[('CI: ', {'bold': True, 'size': 7, 'color': INK}), ('73 automated workflow runs on GitHub Actions, every push checked', {'size': 7})]])
doodle(pd, 4.4, 2.2, 1.9, '73 green builds!', 11, -4)
card(pd, 6.6, 2.55, 3.0, 2.62, fill='F4F5FF')
tb(pd, 6.7, 2.6, 2.85, 2.55, [
    [('Our method: Agile, Scrum-style', {'bold': True, 'size': 9.5, 'color': ACC})],
    [('Sprint 1 · Foundation  ', {'bold': True, 'size': 7.5, 'color': INK}), ('API, agent, app skeleton, local dev in one command', {'size': 7})],
    [('Sprint 2 · Core flows  ', {'bold': True, 'size': 7.5, 'color': INK}), ('voice tickets, HR, complaints, CRMs, portal', {'size': 7})],
    [('Sprint 3 · Polish & demo  ', {'bold': True, 'size': 7.5, 'color': INK}), ('noise resilience, safety, evaluation, Cloud Run', {'size': 7})],
    [('', {'size': 4})],
    [('Every change: ', {'bold': True, 'size': 7.5, 'color': INK}), ('small commits (59 features, 17 fixes, 21 docs), tests, CI, a dated dev log and team handoff notes', {'size': 7})],
    [('Quality gates: ', {'bold': True, 'size': 7.5, 'color': INK}), ('65 automated tests, 30-conversation evaluation set, noise and speed benchmarks', {'size': 7})],
    [('Security: ', {'bold': True, 'size': 7.5, 'color': INK}), ('least-privilege CRM users, deny-all database rules, secret scanning on every commit, penetration testing under way', {'size': 7})],
])

# ---------- New · Every screen we designed (after features) ----------
ui = dup_base(S[12], 10)
header(ui, 'WIREFRAMES / MOCK-UPS · EVERY APP SCREEN', '21 app screens, one design system',
       'Hundreds of design changes made me look like this. Every screen is real and running.', badge_w=3.6)
shots = ['now-01-home', 'now-02-voice-hello', 'now-03-voice-fault', 'now-05-receipt', 'now-08-leave-salary', 'now-09-leave-history',
         'now-10-tickets', 'now-11-complaints', 'now-14-company', 'now-16-sos', 'now-17-language', 'now-18-tour-1']
for k, n in enumerate(shots):
    xx, yy = 0.4 + (k % 6) * 1.0, 1.5 + (k // 6) * 1.92
    card(ui, xx, yy, 0.92, 1.84, fill='111218', line=None, radius=0.12)
    pic(ui, A + n + '.jpg', xx + 0.04, yy + 0.04, 0.84, 1.76)
card(ui, 6.5, 1.5, 3.1, 3.76, fill='F4F5FF')
tb(ui, 6.6, 1.56, 2.95, 3.65, [
    [('Premium design system', {'bold': True, 'size': 10, 'color': ACC})],
    [('One set of tokens in the app, portal and website', {'size': 7.5})],
    [('', {'size': 4})],
    [('Colour  ', {'bold': True, 'size': 7.5, 'color': INK}), ('indigo #4F5BF0, paper #F7F8FC, night #0B0C0F, safety yellow', {'size': 7})],
    [('Type  ', {'bold': True, 'size': 7.5, 'color': INK}), ('Bricolage Grotesque, Inter, Noto Sans Devanagari', {'size': 7})],
    [('Mascot  ', {'bold': True, 'size': 7.5, 'color': INK}), ('Sathi, drawn by hand: 6 moods, 6 gestures, no 3D engine', {'size': 7})],
    [('Language  ', {'bold': True, 'size': 7.5, 'color': INK}), ('every screen in the worker\'s own script, 29 languages', {'size': 7})],
    [('', {'size': 4})],
    [('Iteration', {'bold': True, 'size': 10, 'color': ACC})],
    [('4 versions of the home screen: cards → voice orb → language first → Sathi', {'size': 7})],
    [('17 bug-fix commits, 6 hard problems solved (silent speaker, wake phrase restarts, Hindi script, duplicate tickets, tour narration, AI quotas)', {'size': 7})],
    [('', {'size': 4})],
    [('Real Android and iPhone screens, Hindi shown', {'size': 6.5, 'italic': True})],
])
doodle(ui, 6.75, 4.82, 2.8, '100s of design changes!', 13, -3)

# ---------- Order: drop "Just say it" (6), "Trust" (13) and "Impact" (15); benchmarks after slide 12 ----------
lst = prs.slides._sldIdLst
ids = list(lst)
bench_id, scale_id, pdlc_id, ui_id = ids[18], ids[19], ids[20], ids[21]
order = [ids[i] for i in (0, 1, 2, 3, 4)] + [ui_id] + [ids[i] for i in (6, 7, 8, 9)] + [scale_id] + [ids[i] for i in (10, 11)] + [bench_id, pdlc_id] + [ids[i] for i in (13, 15, 16, 17)]
for i in (5, 12, 14):
    prs.part.drop_rel(ids[i].get(qn('r:id')))
for el in ids:
    lst.remove(el)
for el in order:
    lst.append(el)

# Section headings: centre each kicker inside its badge.
for sl in prs.slides:
    badge = next((x for x in sl.shapes if x.name == 'Section badge'), None)
    if not badge:
        continue
    for x in sl.shapes:
        if x.has_text_frame and x.text_frame.text.isupper() and len(x.text_frame.text) > 8 and x.top < I(1.0) and x is not badge:
            x.top, x.height = badge.top, badge.height
            tf = x.text_frame
            tf.vertical_anchor = MSO_ANCHOR.MIDDLE
            tf.margin_top = tf.margin_bottom = 0
            tf.word_wrap = False
            bodyPr = tf._txBody.find(qn('a:bodyPr'))
            for c in list(bodyPr):
                if c.tag in (qn('a:spAutoFit'), qn('a:normAutofit')):
                    bodyPr.remove(c)

# Gentle fade between slides when presented.
P = 'http://schemas.openxmlformats.org/presentationml/2006/main'
for sl in prs.slides:
    root = sl._element
    if root.find(qn('p:transition')) is None:
        t = etree.SubElement(root, qn('p:transition'))
        t.set('spd', 'med')
        etree.SubElement(t, qn('p:fade'))
        cl = root.find(qn('p:clrMapOvr'))
        (cl if cl is not None else root.find(qn('p:cSld'))).addnext(t)

prs.save(OUT)
print('saved', OUT, len(prs.slides), 'slides')
