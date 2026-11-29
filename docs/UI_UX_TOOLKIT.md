# KamSathi UI and React Native toolkit

## Agent skills installed for this project

The following audited skills are checked into `.agents/skills/` so Codex can use the same guidance in later sessions:

| Skill | Scope |
|---|---|
| `frontend-design` | Product-specific visual direction, responsive web UI, accessible interaction, and a critique pass. Source: [Anthropic skills](https://github.com/anthropics/skills). |
| `expo-native-ui` | Native-feeling Expo screen patterns and platform-aware layout. Source: [Expo skills](https://github.com/expo/skills). |
| `expo-ui` | Expo's native UI primitives and their platform boundaries. Source: [Expo skills](https://github.com/expo/skills). |
| `expo-animation` | Expo-compatible motion and interaction guidance. Source: [Expo skills](https://github.com/expo/skills). |
| `vercel-react-native-skills` | React Native performance, animation, lists, navigation, and native UI practices. Source: [Vercel agent skills](https://github.com/vercel-labs/agent-skills). |

## Current app baseline

`apps/mobile` is Expo SDK 58 / React Native 0.88. It uses `StyleSheet`, Expo Linear Gradient, SVG, Lucide icons, and custom screen components. NativeWind, a component kit, and Reanimated are not currently dependencies. The admin dashboard is a separate Vite/React web app and can use regular CSS.

## Component and motion choices to evaluate

- **`@expo/ui`** — first choice for platform controls such as pickers, menus, switches, sheets, and segmented controls. It maps to Jetpack Compose on Android and SwiftUI on iOS, with universal components where one shared control works well. Install using the Expo SDK-matched version (`npx expo install @expo/ui`).
- **gluestack-ui v5 or React Native Reusables** — copy-and-own component sources for a broader visual system. Both bring a styling-system decision; gluestack v5's current setup uses NativeWind v5 or Uniwind. Do not introduce one across the app until a small screen pilot proves it works with the current custom `StyleSheet` design and monorepo.
- **React Native Reanimated + Worklets** — preferred foundation for purposeful motion, gesture response, and the voice orb. Use `npx expo install react-native-reanimated react-native-worklets` so Expo chooses compatible versions.
- **Rive** — consider for an interactive character or a small branded illustration only after a real-device build spike; it requires a native runtime and authored `.riv` assets.
- **React Native Skia** — consider for custom vector/particle visualization when normal views and SVG are not enough. Keep it out of routine forms and admin-style lists.
- **React Bits** — useful web-only inspiration or components for the Vite dashboard. Its DOM/CSS components do not drop into React Native; recreate the interaction with native primitives and Reanimated instead.

### Recommendation

Keep the current custom mobile styling for brand-specific screens. Pilot `@expo/ui` on a small native-control flow (language/settings selection), then pilot Reanimated for one intentional voice interaction. Compare accessibility, Android behavior, bundle/build impact, and maintenance before adding a large copy-in kit. Use the `frontend-design` skill to set the product's design direction and the Expo/Vercel skills to check native implementation details.
