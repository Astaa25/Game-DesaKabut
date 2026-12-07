import React from 'react';

export type AtmosphereMood = 'night' | 'blood' | 'dusk' | 'morning';

interface AtmosphereBackgroundProps {
  mood: AtmosphereMood;
}

export const AtmosphereBackground: React.FC<AtmosphereBackgroundProps> = ({ mood }) => {
  const isBlood = mood === 'blood';
  const isMorning = mood === 'morning';
  const isDusk = mood === 'dusk';

  const skyGradient = isMorning
    ? 'linear-gradient(180deg, #1f1442 0%, #5a1d4e 48%, #a24e54 80%, #df9555 100%)'
    : isBlood
      ? 'radial-gradient(circle at 76% 18%, rgba(194,40,75,0.52) 0%, #3a1237 36%, #170d2b 68%, #0b0a1a 100%)'
      : isDusk
        ? 'radial-gradient(circle at 74% 18%, #4b1d68 0%, #2a1650 40%, #130e2b 72%, #0b0a1a 100%)'
        : 'radial-gradient(circle at 74% 16%, #391c69 0%, #211245 38%, #100c26 70%, #0b0a1a 100%)';

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none transition-all duration-700"
      style={{ background: skyGradient }}
      aria-hidden="true"
    >
      {/* Ambient nebula / sky glow */}
      <div
        className="absolute -top-24 left-1/4 w-[60vw] h-80 rounded-full blur-3xl opacity-45"
        style={{
          background: isBlood
            ? 'radial-gradient(circle, rgba(194,40,75,0.48) 0%, transparent 70%)'
            : isMorning
              ? 'radial-gradient(circle, rgba(240,180,90,0.38) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(90,29,78,0.55) 0%, transparent 70%)',
        }}
      />

      {/* Rich Starfield + Occasional Shooting Star */}
      <svg
        className={`absolute inset-0 w-full h-full transition-opacity duration-700 ${
          isMorning ? 'opacity-20' : 'opacity-100'
        }`}
        viewBox="0 0 1200 720"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle cx="84" cy="64" r="1.8" fill="#e9e6f4" className="anim-twinkle-1" />
        <circle cx="176" cy="112" r="1.4" fill="#f0b45a" className="anim-twinkle-2" />
        <circle cx="290" cy="52" r="2.1" fill="#e9e6f4" className="anim-twinkle-3" />
        <circle cx="420" cy="96" r="1.5" fill="#e9e6f4" className="anim-twinkle-1" />
        <circle cx="510" cy="48" r="1.8" fill="#f0b45a" className="anim-twinkle-2" />
        <circle cx="640" cy="72" r="2.2" fill="#e9e6f4" className="anim-twinkle-3" />
        <circle cx="765" cy="128" r="1.5" fill="#e9e6f4" className="anim-twinkle-1" />
        <circle cx="940" cy="58" r="2" fill="#f0b45a" className="anim-twinkle-2" />
        <circle cx="1080" cy="108" r="1.6" fill="#e9e6f4" className="anim-twinkle-3" />
        <circle cx="1145" cy="62" r="1.8" fill="#e9e6f4" className="anim-twinkle-1" />
        <circle cx="132" cy="210" r="1.4" fill="#e9e6f4" className="anim-twinkle-2" />
        <circle cx="245" cy="186" r="1.7" fill="#e9e6f4" className="anim-twinkle-3" />
        <circle cx="380" cy="235" r="1.3" fill="#f0b45a" className="anim-twinkle-1" />
        <circle cx="560" cy="178" r="1.4" fill="#e9e6f4" className="anim-twinkle-2" />
        <circle cx="820" cy="212" r="1.5" fill="#e9e6f4" className="anim-twinkle-3" />
        <circle cx="1030" cy="240" r="1.7" fill="#f0b45a" className="anim-twinkle-1" />
        <circle cx="65" cy="315" r="1.3" fill="#e9e6f4" className="anim-twinkle-3" />
        <circle cx="1120" cy="300" r="1.5" fill="#e9e6f4" className="anim-twinkle-2" />

        {/* Subtle shooting star */}
        <line
          x1="980"
          y1="90"
          x2="1055"
          y2="56"
          stroke="#f0b45a"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="anim-shooting-star"
        />
      </svg>

      {/* Thin drifting clouds */}
      <div
        className="anim-cloud-slow absolute top-[10%] -left-[8%] w-[52%] h-24 rounded-full blur-2xl"
        style={{
          background: isBlood
            ? 'radial-gradient(circle, rgba(194,40,75,0.28) 0%, transparent 72%)'
            : 'radial-gradient(circle, rgba(233,230,244,0.16) 0%, transparent 72%)',
        }}
      />
      <div
        className="anim-cloud-slower absolute top-[20%] right-[-6%] w-[46%] h-20 rounded-full blur-2xl"
        style={{
          background: 'radial-gradient(circle, rgba(90,29,78,0.34) 0%, transparent 72%)',
        }}
      />

      {/* Occasional gliding bat silhouettes (night/dusk/blood) */}
      {!isMorning && (
        <>
          <svg
            className="anim-bat-glide absolute top-[15%] left-0 w-10 h-5 text-[#130b26]"
            viewBox="0 0 64 28"
            fill="currentColor"
          >
            <path d="M32 16 C28 11, 20 8, 12 12 C16 6, 8 4, 2 9 C8 14, 14 20, 24 18 C27 18, 29 21, 32 23 C35 21, 37 18, 40 18 C50 20, 56 14, 62 9 C56 4, 48 6, 52 12 C44 8, 36 11, 32 16 Z" />
          </svg>
          <svg
            className="anim-bat-glide-2 absolute top-[27%] left-0 w-7 h-4 text-[#1c1038]"
            viewBox="0 0 64 28"
            fill="currentColor"
          >
            <path d="M32 16 C28 11, 20 8, 12 12 C16 6, 8 4, 2 9 C8 14, 14 20, 24 18 C27 18, 29 21, 32 23 C35 21, 37 18, 40 18 C50 20, 56 14, 62 9 C56 4, 48 6, 52 12 C44 8, 36 11, 32 16 Z" />
          </svg>
        </>
      )}

      {/* Signature Moon — positioned gracefully in upper-right on wide screens and top-center on narrow */}
      <div
        className={`absolute right-[8%] sm:right-[13%] transition-all duration-700 ${
          isMorning
            ? 'top-[14%] opacity-25 scale-75'
            : 'top-[8%] sm:top-[10%] opacity-100 scale-100'
        }`}
      >
        <div className="relative w-24 h-24 sm:w-32 sm:h-32">
          {/* Outer Luminous Halo */}
          <div
            className="absolute -inset-8 rounded-full blur-2xl transition-all duration-700"
            style={{
              background: isBlood
                ? 'radial-gradient(circle, rgba(194,40,75,0.72) 0%, rgba(194,40,75,0) 70%)'
                : 'radial-gradient(circle, rgba(233,230,244,0.38) 0%, rgba(240,180,90,0.12) 45%, rgba(233,230,244,0) 72%)',
            }}
          />
          <svg viewBox="0 0 100 100" className="relative w-full h-full drop-shadow-[0_0_24px_rgba(233,230,244,0.28)]">
            <defs>
              <radialGradient id="dkBgPaleMoon" cx="38%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="68%" stopColor="#e9e6f4" />
                <stop offset="100%" stopColor="#b9add4" />
              </radialGradient>
              <radialGradient id="dkBgBloodMoon" cx="38%" cy="35%" r="68%">
                <stop offset="0%" stopColor="#f0b45a" stopOpacity="0.45" />
                <stop offset="38%" stopColor="#c2284b" />
                <stop offset="100%" stopColor="#5a1d4e" />
              </radialGradient>
            </defs>
            <circle cx="50" cy="50" r="42" fill="url(#dkBgPaleMoon)" />
            <circle cx="36" cy="38" r="7.5" fill="#9f93bd" opacity="0.28" />
            <circle cx="62" cy="56" r="9.5" fill="#9f93bd" opacity="0.24" />
            <circle cx="48" cy="69" r="5" fill="#9f93bd" opacity="0.22" />
            <circle cx="60" cy="31" r="4" fill="#9f93bd" opacity="0.18" />
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="url(#dkBgBloodMoon)"
              className="transition-opacity duration-700"
              style={{ opacity: isBlood ? 1 : 0 }}
            />
          </svg>
        </div>
      </div>

      {/* Subtle floating fireflies / dust motes (brighter & golden at morning, soft violet-gold at night) */}
      <span
        className={`anim-firefly-1 absolute left-[12%] bottom-[26%] w-1.5 h-1.5 rounded-full ${
          isMorning
            ? 'bg-[#f0b45a] shadow-[0_0_12px_#f0b45a]'
            : 'bg-[#f0b45a]/75 shadow-[0_0_8px_#f0b45a]'
        }`}
      />
      <span
        className={`anim-firefly-2 absolute right-[16%] bottom-[30%] w-2 h-2 rounded-full ${
          isMorning
            ? 'bg-[#f0b45a] shadow-[0_0_12px_#f0b45a]'
            : 'bg-[#e9e6f4]/65 shadow-[0_0_8px_#e9e6f4]'
        }`}
      />
      <span
        className={`anim-firefly-3 absolute left-[42%] bottom-[20%] w-1.5 h-1.5 rounded-full ${
          isMorning
            ? 'bg-[#fde68a] shadow-[0_0_10px_#f0b45a]'
            : 'bg-[#f0b45a]/65 shadow-[0_0_8px_#f0b45a]'
        }`}
      />
      <span
        className={`anim-firefly-1 absolute right-[34%] bottom-[24%] w-1.5 h-1.5 rounded-full ${
          isMorning
            ? 'bg-[#f0b45a] shadow-[0_0_10px_#f0b45a]'
            : 'bg-[#c084fc]/60 shadow-[0_0_8px_#c084fc]'
        }`}
      />

      {/* Morning sunrise glow behind trees */}
      {isMorning && (
        <div
          className="anim-sunrise absolute bottom-[4%] left-1/2 -translate-x-1/2 w-[90vw] max-w-3xl h-52 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(240,180,90,0.72) 0%, rgba(194,40,75,0.24) 55%, transparent 78%)',
          }}
        />
      )}

      {/* Drifting Forest Fog / Kabut (layered ribbons) */}
      <div
        className="anim-mist-flow absolute inset-x-[-15%] bottom-20 h-28 rounded-full blur-2xl"
        style={{
          background: isBlood
            ? 'linear-gradient(90deg, transparent, rgba(194,40,75,0.32), rgba(90,29,78,0.52), transparent)'
            : 'linear-gradient(90deg, transparent, rgba(90,29,78,0.55), rgba(42,22,80,0.5), rgba(233,230,244,0.1), transparent)',
        }}
      />
      <div
        className="anim-mist-flow-alt absolute inset-x-[-12%] bottom-5 h-24 rounded-full blur-xl"
        style={{
          background:
            'linear-gradient(90deg, transparent, rgba(233,230,244,0.14), rgba(90,29,78,0.38), rgba(233,230,244,0.1), transparent)',
        }}
      />

      {/* Glowing red wolf eyes peeking behind trees (subtle in night, intense in blood mood) */}
      <div
        className={`absolute bottom-[78px] right-[12%] sm:right-[19%] flex items-center gap-2.5 transition-opacity duration-700 ${
          isBlood ? 'opacity-100' : isMorning ? 'opacity-0' : 'opacity-45'
        }`}
      >
        <span className="anim-eye-blink block w-2.5 h-1 rounded-full bg-[#c2284b] shadow-[0_0_10px_#c2284b]" />
        <span className="anim-eye-blink block w-2.5 h-1 rounded-full bg-[#c2284b] shadow-[0_0_10px_#c2284b]" />
      </div>
      <div
        className={`absolute bottom-[62px] left-[9%] sm:left-[16%] flex items-center gap-2 transition-opacity duration-700 ${
          isBlood ? 'opacity-90' : 'opacity-0'
        }`}
      >
        <span className="anim-eye-blink block w-2 h-1 rounded-full bg-[#c2284b] shadow-[0_0_8px_#c2284b]" />
        <span className="anim-eye-blink block w-2 h-1 rounded-full bg-[#c2284b] shadow-[0_0_8px_#c2284b]" />
      </div>

      {/* 3-Layer Pine Forest + Desa Kabut Village Cottages Silhouette */}
      <svg
        className="absolute bottom-0 inset-x-0 w-full h-40 sm:h-52"
        viewBox="0 0 1200 200"
        preserveAspectRatio="none"
      >
        {/* Distant mist ridge + back pines */}
        <path
          d="M0 200 L0 126 L36 74 L68 128 L108 58 L150 130 L194 78 L242 132 L288 64 L336 134 L388 82 L442 136 L496 60 L548 130 L602 74 L656 134 L710 56 L764 130 L820 76 L878 134 L936 62 L994 128 L1052 72 L1110 132 L1158 76 L1200 112 L1200 200 Z"
          fill={isMorning ? '#4e2052' : '#2f1858'}
          opacity="0.72"
        />

        {/* Mid pine layer + subtle village cottage roofs */}
        <path
          d="M0 200 L0 144 L48 92 L92 146 L146 82 L198 150 L252 102 L302 152 L360 94 L420 154 L478 98 L536 150 L598 84 L658 148 L718 96 L780 152 L842 86 L902 148 L964 100 L1026 150 L1086 88 L1146 146 L1200 114 L1200 200 Z"
          fill="#1b0f36"
          opacity="0.92"
        />

        {/* Village cottage 1 (left-mid) with warm glowing windows */}
        <g transform="translate(155, 134)">
          <polygon points="0,24 24,4 48,24" fill="#130b26" />
          <rect x="6" y="24" width="36" height="34" fill="#130b26" />
          <rect x="13" y="31" width="7" height="8" rx="1" fill="#f0b45a" className="anim-window-glow" />
          <rect x="27" y="31" width="7" height="8" rx="1" fill="#f0b45a" className="anim-window-glow" />
        </g>

        {/* Village cottage 2 (right-mid) with tiny lantern glow */}
        <g transform="translate(930, 138)">
          <polygon points="0,22 22,4 44,22" fill="#130b26" />
          <rect x="6" y="22" width="32" height="32" fill="#130b26" />
          <rect x="18" y="30" width="8" height="9" rx="1" fill="#f0b45a" className="anim-window-glow" />
        </g>

        {/* Foreground dark pines */}
        <path
          d="M0 200 L0 166 L34 118 L76 170 L132 110 L192 174 L260 128 L324 176 L396 130 L466 174 L540 114 L610 172 L686 112 L762 174 L836 122 L910 174 L986 116 L1060 172 L1128 124 L1200 166 L1200 200 Z"
          fill="#0b0a1a"
        />
      </svg>
    </div>
  );
};
