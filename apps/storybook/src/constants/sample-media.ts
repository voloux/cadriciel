function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const sampleMedia = {
  landscapePhoto: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1D4ED8"/>
          <stop offset="55%" stop-color="#3B82F6"/>
          <stop offset="100%" stop-color="#38BDF8"/>
        </linearGradient>
        <linearGradient id="ridge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0F172A" stop-opacity="0.82"/>
          <stop offset="100%" stop-color="#1E293B" stop-opacity="0.96"/>
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#sky)"/>
      <circle cx="620" cy="110" r="46" fill="#FEF08A" opacity="0.9"/>
      <path d="M0 320 L180 190 L330 285 L520 155 L700 265 L800 215 L800 450 L0 450 Z" fill="#1E3A8A" opacity="0.55"/>
      <path d="M0 370 L140 270 L290 340 L470 230 L660 330 L800 280 L800 450 L0 450 Z" fill="url(#ridge)"/>
    </svg>`,
  ),
  portraitPhoto: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 640" width="480" height="640">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#4F46E5"/>
          <stop offset="60%" stop-color="#7C3AED"/>
          <stop offset="100%" stop-color="#EC4899"/>
        </linearGradient>
      </defs>
      <rect width="480" height="640" fill="url(#bg)"/>
      <circle cx="240" cy="230" r="96" fill="#FFFFFF" opacity="0.22"/>
      <circle cx="240" cy="215" r="56" fill="#F8FAFC" opacity="0.9"/>
      <path d="M120 520 C120 410 360 410 360 520 L360 640 L120 640 Z" fill="#F8FAFC" opacity="0.88"/>
    </svg>`,
  ),
  videoPoster: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
      <defs>
        <linearGradient id="vbg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0F172A"/>
          <stop offset="50%" stop-color="#1E293B"/>
          <stop offset="100%" stop-color="#1D4ED8"/>
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#vbg)"/>
      <circle cx="190" cy="120" r="140" fill="#38BDF8" opacity="0.16"/>
      <circle cx="640" cy="340" r="180" fill="#A855F7" opacity="0.2"/>
      <rect x="64" y="64" width="672" height="322" rx="20" fill="none" stroke="#94A3B8" stroke-opacity="0.3" stroke-width="2"/>
      <circle cx="400" cy="225" r="44" fill="#FFFFFF" fill-opacity="0.16" stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="2"/>
      <polygon points="388,205 422,225 388,245" fill="#FFFFFF"/>
    </svg>`,
  ),
  avatarAda: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
      <defs>
        <linearGradient id="ada" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#2563EB"/>
          <stop offset="100%" stop-color="#06B6D4"/>
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="64" fill="url(#ada)"/>
      <text x="64" y="75" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="42" font-weight="700" fill="#FFFFFF">AL</text>
    </svg>`,
  ),
  avatarGrace: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
      <defs>
        <linearGradient id="grace" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#7C3AED"/>
          <stop offset="100%" stop-color="#EC4899"/>
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="64" fill="url(#grace)"/>
      <text x="64" y="75" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="42" font-weight="700" fill="#FFFFFF">GH</text>
    </svg>`,
  ),
  sampleAudio:
    "data:audio/wav;base64,UklGRkwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSgAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA",
  sampleVideo:
    "data:video/webm;base64,GkXfo0AgQoaBAUL3gQFC8oEEQvOBCEKCQAR3ZWJtQoeBAkKFgQIYU4BnQI0VSalmQCgq17FAAw9CQE2AQAZ3aGFtbXlXQUAGd2hhbW15RIlACECPQAAAAAAAFlSua0AxrkAu14EBY8WBAZyBACK1nEADdW5khkAFVl9WUDglhohAA1ZQOIOBAeBABrCBCLqBCB9DtnVAIueBAKNAHIEAAIAwAQCdASoIAAgAAUAmJaQAA3AA/vz0AAA=",
} as const;
