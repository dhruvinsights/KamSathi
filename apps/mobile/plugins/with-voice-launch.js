/**
 * Android: when the phone's assistant (Google Assistant / Gemini) opens KamSathi, hand the app the
 * link kamsathi://talk so it starts listening at once. A tap on the launcher icon opens normally.
 * The launching app is known from Activity.getReferrer().
 */
const { withMainActivity } = require('expo/config-plugins');

const MARK = '// kamsathi: voice launch';
const ASSISTANTS = ['com.google.android.googlequicksearchbox', 'com.google.android.apps.googleassistant', 'com.google.android.apps.bard'];

const helper = `
  ${MARK}
  private fun markVoiceLaunch(intent: android.content.Intent?) {
    if (intent == null || intent.data != null) return
    val from = referrer?.host ?: return
    if (from in listOf(${ASSISTANTS.map((a) => `"${a}"`).join(', ')})) {
      intent.data = android.net.Uri.parse("kamsathi://talk")
    }
  }

  override fun onNewIntent(intent: android.content.Intent) {
    markVoiceLaunch(intent)
    super.onNewIntent(intent)
  }
`;

module.exports = function withVoiceLaunch(config) {
  return withMainActivity(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARK)) return cfg;
    if (/override fun onNewIntent/.test(src)) throw new Error('with-voice-launch: MainActivity already overrides onNewIntent');
    src = src.replace(/override fun onCreate\(savedInstanceState: Bundle\?\) \{\n/, (m) => `${m}    markVoiceLaunch(intent)\n`);
    src = src.replace(/\n}\s*$/, `\n${helper}}\n`);
    cfg.modResults.contents = src;
    return cfg;
  });
};
