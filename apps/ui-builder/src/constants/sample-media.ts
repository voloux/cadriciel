function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const sampleMedia = {
  landscapePhoto: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#EAE4DA"/>
          <stop offset="58%" stop-color="#DDD4C6"/>
          <stop offset="100%" stop-color="#CBBFA9"/>
        </linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#223647"/>
          <stop offset="100%" stop-color="#172531"/>
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#sky)"/>
      <circle cx="590" cy="138" r="56" fill="#C46D4E" opacity="0.88"/>
      <rect x="0" y="292" width="800" height="158" fill="url(#sea)"/>
      <rect x="84" y="164" width="212" height="128" fill="#F4F0E8"/>
      <rect x="122" y="206" width="52" height="86" fill="#223647" opacity="0.86"/>
      <rect x="206" y="206" width="52" height="86" fill="#223647" opacity="0.58"/>
      <rect x="296" y="218" width="156" height="74" fill="#D5C8B5"/>
      <line x1="0" y1="292" x2="800" y2="292" stroke="#F8F7F4" stroke-opacity="0.35" stroke-width="2"/>
    </svg>`,
  ),
  architecturePhoto: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
      <defs>
        <linearGradient id="archBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0F172A"/>
          <stop offset="55%" stop-color="#1E293B"/>
          <stop offset="100%" stop-color="#334155"/>
        </linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#archBg)"/>
      <rect x="64" y="68" width="310" height="364" rx="18" fill="#38BDF8" fill-opacity="0.16" stroke="#7DD3FC" stroke-opacity="0.35" stroke-width="2"/>
      <rect x="406" y="68" width="330" height="168" rx="18" fill="#818CF8" fill-opacity="0.18" stroke="#A5B4FC" stroke-opacity="0.35" stroke-width="2"/>
      <rect x="406" y="264" width="330" height="168" rx="18" fill="#34D399" fill-opacity="0.14" stroke="#6EE7B7" stroke-opacity="0.35" stroke-width="2"/>
      <circle cx="219" cy="250" r="88" fill="#38BDF8" fill-opacity="0.22"/>
      <circle cx="219" cy="250" r="46" fill="#F8FAFC" fill-opacity="0.82"/>
    </svg>`,
  ),
  portraitPhoto: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 640" width="480" height="640">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#E7E0D5"/>
          <stop offset="100%" stop-color="#D4C9B8"/>
        </linearGradient>
      </defs>
      <rect width="480" height="640" fill="url(#bg)"/>
      <path d="M88 640 L88 260 A152 152 0 0 1 392 260 L392 640 Z" fill="#F5F1EA"/>
      <path d="M128 640 L128 286 A112 112 0 0 1 352 286 L352 640 Z" fill="#1F3242"/>
      <circle cx="240" cy="248" r="54" fill="#C46D4E"/>
      <rect x="164" y="346" width="152" height="294" rx="76" fill="#D9CEBE" opacity="0.9"/>
    </svg>`,
  ),
  videoPoster: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
      <defs>
        <linearGradient id="vbg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0F1722"/>
          <stop offset="55%" stop-color="#1A2635"/>
          <stop offset="100%" stop-color="#243447"/>
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#vbg)"/>
      <circle cx="176" cy="116" r="144" fill="#C46D4E" opacity="0.14"/>
      <circle cx="642" cy="348" r="176" fill="#94A3B8" opacity="0.12"/>
      <rect x="64" y="64" width="672" height="322" rx="16" fill="none" stroke="#CBD5E1" stroke-opacity="0.24" stroke-width="1.5"/>
      <line x1="64" y1="120" x2="736" y2="120" stroke="#CBD5E1" stroke-opacity="0.14" stroke-width="1"/>
      <circle cx="400" cy="225" r="44" fill="#F8F7F4" fill-opacity="0.12" stroke="#F8F7F4" stroke-opacity="0.45" stroke-width="1.5"/>
      <polygon points="388,205 422,225 388,245" fill="#F8F7F4"/>
    </svg>`,
  ),
  avatarMaya: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
      <defs>
        <linearGradient id="maya" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E3A5F"/>
          <stop offset="100%" stop-color="#2D5378"/>
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="64" fill="url(#maya)"/>
      <text x="64" y="75" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="42" font-weight="600" fill="#F8F7F4">ML</text>
    </svg>`,
  ),
  avatarLiam: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
      <defs>
        <linearGradient id="liam" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#9A4A2E"/>
          <stop offset="100%" stop-color="#B96444"/>
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="64" fill="url(#liam)"/>
      <text x="64" y="75" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="42" font-weight="600" fill="#F8F7F4">LO</text>
    </svg>`,
  ),
  avatarPriya: encodeSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
      <defs>
        <linearGradient id="priya" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#14532D"/>
          <stop offset="100%" stop-color="#15803D"/>
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="64" fill="url(#priya)"/>
      <text x="64" y="75" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="42" font-weight="600" fill="#F8F7F4">PK</text>
    </svg>`,
  ),
  sampleAudio:
    "data:audio/wav;base64,UklGRkwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSgAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA",
  sampleVideo:
    "data:video/webm;base64,GkXfo0AgQoaBAUL3gQFC8oEEQvOBCEKCQAR3ZWJtQoeBAkKFgQIYU4BnQI0VSalmQCgq17FAAw9CQE2AQAZ3aGFtbXlXQUAGd2hhbW15RIlACECPQAAAAAAAFlSua0AxrkAu14EBY8WBAZyBACK1nEADdW5khkAFVl9WUDglhohAA1ZQOIOBAeBABrCBCLqBCB9DtnVAIueBAKNAHIEAAIAwAQCdASoIAAgAAUAmJaQAA3AA/vz0AAA=",
} as const;
