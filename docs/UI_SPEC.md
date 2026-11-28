# UI Spec: KamSathi (visual language from the "Luna AI" reference board)

## 0. Source
- Image: reference board, 6400 × 4800 px, three phones: Welcome (left), Home (centre), Voice chat (right). Single design language.
- Phone frame width: 1574 px. Reference device width: 390 pt. **Scale factor: 0.2478 pt/px** (pt = px × 0.2478).
  On the 2000-px preview of the board the factor is 0.793 pt per preview px.
- Ignored as presentation: grey canvas, phone bezels, Dynamic Island, fake status bar ("9:41", signal, battery).
- Content rule: the board's *layout and style* are the source of truth; its *words* belong to a different product
  ("Luna AI", "Generating Image", "Try premium"). KamSathi's own copy replaces them (see Open Questions 1).

Values are marked **M** (measured with image_tools.py) or **A** (approximate, by eye).

## 1. Screen inventory
| # | Board screen | KamSathi screen | Stack |
|---|---|---|---|
| 1 | Welcome ("Luna AI", "Get Stared") | Welcome | Guest stack |
| 2 | Home ("Hello Alex", 4 action cards, chat history, ask box) | Home | Main stack |
| 3 | Voice chat (orb, quote, listening…, 3 controls) | Voice chat | Main stack |

Not on the board, already in the app, restyled to the same tokens only: Splash, Onboarding, Sign in, Sign up,
My requests, Ticket detail, Profile.

## 2. Navigation map
- Welcome → (primary button) → Sign up · (secondary link) → Sign in
- Home → action card → Voice chat (with that intent) · ask box send → Voice chat · mic → Voice chat
- Home → "See all" → My requests · history chip → Ticket detail
- Voice chat → back chevron → Home · × → end session → Home · chat-bubble button → type bar

## 3. Design tokens

### Colors
| Token | Hex | M/A | Where |
|---|---|---|---|
| background | #F9FBFC | M | Home, Voice chat canvas |
| backgroundWelcome | #FFFFFF | M | Welcome lower half |
| surface | #FFFFFF / #FDFDFD | M | action cards, chips, round icon buttons |
| inputSurface | #EAEBEF | M | ask box (with soft inner shadow) |
| primary | #055DF0 | M | Get started button, send, mic button (#015FF3 M) |
| orb (periwinkle) | #9AA5F8 → #A5ADFC | M | orb body (asset), soft glow behind orb |
| accentWarm | #F28E38 | M | "Try premium" pill (KamSathi: see Open Question 3) |
| textPrimary | #1E1F24 | A | greeting, titles, card labels |
| textSecondary | #5E616B | A | greeting lines 2–3, body copy, quote lead-in |
| placeholder | #8E919A | A | "Ask anything…" |
| statusBlue | #1A6BFF | A | "listening…" |
| border | #EEF0F3 | A | chips, cards hairline |
~~#222222 at (784,394)~~: that sample is the Dynamic Island, not UI.

Gradients: canvas wash, very light periwinkle → white, top-left to bottom-right (A). Primary button has a slight
vertical sheen #1A6BFF → #055DF0 (A).

### Typography
| Role | Size pt | Weight | Line height | Color |
|---|---|---|---|---|
| welcomeTitle ("Luna AI") | 34 | 400 | 40 | textPrimary (A) |
| welcomeBody | 15 | 400 | 24 | textSecondary (A) |
| greeting (3 lines) | 28 | 400 | 37 | line 1 textPrimary, lines 2–3 textSecondary (A) |
| cardLabel | 14 | 500 | 20 | textPrimary (A) |
| sectionTitle ("Chat history") | 18 | 500 | 24 | textPrimary (A) |
| link ("See all") | 13 | 400 | 18 | textSecondary (A) |
| chip | 12 | 400 | 16 | textPrimary (A) |
| placeholder | 13 | 400 | 18 | placeholder (A) |
| headerTitle ("Voice chat") | 17 | 500 | 22 | textPrimary (A) |
| quote | 19 | 500 | 27 | spoken part textPrimary, rest textSecondary (A) |
| status ("listening…") | 13 | 400 | 18 | statusBlue (A) |
| button | 18 | 600 | 22 | white (A) |

Font look: geometric rounded sans with a single-storey feel and open apertures. Closest Google Fonts family
(suggestion only): **Plus Jakarta Sans** (alternatives: Urbanist, Outfit). **Confirm with user.**

### Shape, space, elevation (A unless stated)
- Screen horizontal padding: 20 pt
- Action cards: 166 × 119 pt, radius 16, gap 16 horizontal / 12 vertical, padding 16; icon top-left 22 pt line icon;
  arrow button top-right 32 pt circle (surface, soft shadow)
- Chips: height 40, radius 20 (pill), horizontal padding 16, border hairline
- Ask box: full width, height 110, radius 24, inputSurface; "+" 35 pt circle (bottom-left), mic 35 pt circle and
  send 38 pt blue circle (bottom-right)
- Avatar: 52 pt circle. Premium pill: 162 × 45, radius 23
- Welcome primary button: full width, height 57, radius 29 (pill), soft blue shadow
- Voice chat: back button 52 pt circle (top-left); orb ~236 pt; side buttons 52 pt circles; mic 79 pt circle inside
  two halo rings (~100 pt and ~124 pt, very light blue)
- Shadow: soft, large blur. iOS: y 8, radius 20, opacity 0.08, colour #3C4A6B. Android elevation 3.

## 4. Screens

### 4.1 Welcome
1. Hero: large glossy periwinkle orb (asset A1), top-left, ~70% of screen height, partly off-screen, white fade below
2. Title (centred): board "Luna AI" → KamSathi: "KamSathi"
3. Body (centred, 2 lines): board "At Luna, think that your voice has the ability to change the way you work." →
   KamSathi copy (Open Question 1)
4. Primary pill button: board "Get Stared" → "Get started"
5. (KamSathi keeps) secondary text link "I already have an account" below the button (Open Question 2)

### 4.2 Home
1. Row: avatar 52 pt (left) · pill button (right): board "Try premium" with crown (Open Question 3)
2. Greeting, 3 lines: board "Hello Alex, 👋 / Make anything you want, / whenever you want." →
   "Namaste Ramesh, 👋 / Speak your problem, / KamSathi gets it done." (Open Question 1)
3. 2 × 2 action cards (icon top-left, ↗ button top-right, label bottom-left). KamSathi labels:
   "Report a breakdown", "Change machine", "My complaints", "Safety help"
4. Section row: "Recent" + "See all" (board: "Chat history")
5. Horizontal chips: board "Make trendy image", "Give me viral Image promt" → KamSathi recent tickets,
   e.g. "MT-1042 · Line 2", "MT-1039 · Line 2"
6. Ask box: placeholder "Ask anything…", "+" (left), mic and blue send (right)

### 4.3 Voice chat
1. Header: back (left circle), title "Voice chat" (centre)
2. Orb (asset A1), centred, large; breathes / swells with the voice level (animation in code, image is the asset)
3. Quote, centred, 3–4 lines: the agent's current sentence; already-spoken words dark, upcoming words grey
   (board shows exactly this two-tone treatment)
4. Status: "listening…" (blue) / speaking / thinking
5. Controls row: chat-bubble button (left, opens type bar) · mic (centre, blue, halo rings) · × (right, end)

## 5. Shared components
ScreenContainer (canvas wash), CircleButton (52 / 35 pt variants), PrimaryButton (pill), ActionCard, Chip,
AskBox, Orb (asset + Animated scale/glow), StatusText, Avatar.

## 6. Open Questions
1. Copy: confirm KamSathi wording for Welcome body, Home greeting lines 2–3 and the 4 card labels (proposals above).
2. Welcome: keep the second link "I already have an account" (not on the board, needed for sign-in)?
3. "Try premium" pill: KamSathi has no premium plan. Replace with a "Powered by Gemini" pill (sparkle icon,
   Gemini gradient), the language switch, or remove it?
4. Avatar: workers have no photos. Use initials on a gradient circle (current), or a 3D avatar asset set?
5. Icons: the board uses thin line icons. Keep the installed **lucide-react-native** (same style), or supply SVGs?
6. Font: approve Plus Jakarta Sans (OFL, Google Fonts) and supply the files, or keep the system font for now?
7. Quote two-tone effect: highlight words as KamSathi speaks them (needs word timing estimated from audio), or
   simply show the last sentence in one colour?
8. Dark mode: the board shows light only. Light only?
