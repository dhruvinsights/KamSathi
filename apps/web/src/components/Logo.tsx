/** The KamSathi mark: the speech-bubble helper in a hard hat, same as the app icon. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className="logo">
      <defs>
        <linearGradient id="lg-b" x1="14" y1="30" x2="106" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4285F4" /><stop offset="0.55" stopColor="#9B72CB" /><stop offset="1" stopColor="#D96570" />
        </linearGradient>
        <linearGradient id="lg-h" x1="30" y1="12" x2="90" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFD54F" /><stop offset="1" stopColor="#FBBC04" />
        </linearGradient>
      </defs>
      <rect x="12" y="32" width="96" height="74" rx="28" fill="url(#lg-b)" />
      <path d="M30 96 L20 115 L50 102 Z" fill="url(#lg-b)" />
      <path d="M31 42 C31 15 89 15 89 42 Z" fill="url(#lg-h)" />
      <rect x="56" y="15" width="8" height="26" rx="4" fill="#FFE082" opacity="0.9" />
      <rect x="22" y="38" width="76" height="9" rx="4.5" fill="#F29900" />
      <ellipse cx="45" cy="68" rx="6.5" ry="8.5" fill="#fff" /><ellipse cx="75" cy="68" rx="6.5" ry="8.5" fill="#fff" />
      <ellipse cx="46" cy="69.5" rx="3.4" ry="3.6" fill="#1F1F1F" /><ellipse cx="76" cy="69.5" rx="3.4" ry="3.6" fill="#1F1F1F" />
      <circle cx="47.4" cy="66.8" r="1.2" fill="#fff" /><circle cx="77.4" cy="66.8" r="1.2" fill="#fff" />
      <ellipse cx="34" cy="82" rx="6" ry="3.6" fill="#FFC1CC" opacity="0.75" /><ellipse cx="86" cy="82" rx="6" ry="3.6" fill="#FFC1CC" opacity="0.75" />
      <path d="M51 83 Q60 92 69 83" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
