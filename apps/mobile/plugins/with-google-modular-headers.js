/**
 * Google Sign-In on iOS pulls in AppCheckCore (Swift), which imports GoogleUtilities and
 * RecaptchaInterop. Those pods don't define modules, so `pod install` fails with static libraries
 * unless they generate module maps. Opt just those two in, instead of use_modular_headers! globally.
 */
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARK = '# kamsathi: google modular headers';
const LINES = `  ${MARK}\n  pod 'GoogleUtilities', :modular_headers => true\n  pod 'RecaptchaInterop', :modular_headers => true\n`;

module.exports = function withGoogleModularHeaders(config) {
  return withDangerousMod(config, ['ios', (cfg) => {
    const file = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
    const src = fs.readFileSync(file, 'utf8');
    if (!src.includes(MARK)) fs.writeFileSync(file, src.replace(/(\n\s*use_expo_modules!\n)/, `$1${LINES}`));
    return cfg;
  }]);
};
