import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  reducedMotion: boolean;
  fastMode: boolean;
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  reducedMotion,
  fastMode,
  onFinish,
}) => {
  const [exiting, setExiting] = useState(false);
  const [showSkipHint, setShowSkipHint] = useState(false);

  useEffect(() => {
    const skipHintTimer = window.setTimeout(() => setShowSkipHint(true), 400);

    const totalMs = reducedMotion ? 450 : fastMode ? 1250 : 2150;
    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, totalMs);

    const doneTimer = window.setTimeout(() => {
      onFinish();
    }, totalMs + (reducedMotion ? 160 : 380));

    return () => {
      window.clearTimeout(skipHintTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [reducedMotion, fastMode, onFinish]);

  const handleSkip = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(onFinish, 180);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Splash screen Desa Kabut. Ketuk untuk melewati."
      onClick={handleSkip}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          handleSkip();
        }
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#0b0a1a] cursor-pointer select-none transition-opacity duration-400 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Blood Sky Bloom */}
      <div
        className={`${reducedMotion ? 'opacity-75' : 'opacity-0 anim-sp-sky'} absolute inset-0 pointer-events-none`}
        style={{
          background:
            'radial-gradient(circle at 50% 34%, rgba(194,40,75,0.42) 0%, rgba(42,22,80,0.45) 48%, #0b0a1a 86%)',
        }}
      />

      {/* Parting Mist Curtains (0.0s - 1.0s) */}
      {!reducedMotion && (
        <>
          <div
            className="anim-sp-mist-l absolute inset-y-0 left-0 w-3/4 pointer-events-none z-20 blur-3xl"
            style={{
              background:
                'radial-gradient(circle at 38% 50%, rgba(90,29,78,0.78) 0%, rgba(42,22,80,0.52) 55%, transparent 80%)',
            }}
          />
          <div
            className="anim-sp-mist-r absolute inset-y-0 right-0 w-3/4 pointer-events-none z-20 blur-3xl"
            style={{
              background:
                'radial-gradient(circle at 62% 50%, rgba(42,22,80,0.82) 0%, rgba(90,29,78,0.5) 55%, transparent 80%)',
            }}
          />
        </>
      )}

      {/* Twinkling Stars */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 400 700"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="52" cy="78" r="1.4" fill="#e9e6f4" className="anim-twinkle-1" />
        <circle cx="132" cy="118" r="1.1" fill="#e9e6f4" className="anim-twinkle-2" />
        <circle cx="316" cy="84" r="1.6" fill="#f0b45a" className="anim-twinkle-3" />
        <circle cx="356" cy="162" r="1.2" fill="#e9e6f4" className="anim-twinkle-1" />
        <circle cx="88" cy="212" r="1" fill="#e9e6f4" className="anim-twinkle-3" />
        <circle cx="272" cy="176" r="1.2" fill="#e9e6f4" className="anim-twinkle-2" />
      </svg>

      {/* Center Content: Moon + Title + Tagline */}
      <div
        className={`relative z-30 flex flex-col items-center px-6 text-center transition-transform duration-500 ${
          exiting ? '-translate-y-8 scale-95' : 'translate-y-0 scale-100'
        }`}
      >
        {/* Moon Rising + Blood Eclipse */}
        <div
          className={`${reducedMotion ? 'opacity-100' : 'opacity-0 anim-sp-moon'} relative w-28 h-28 sm:w-32 sm:h-32 mb-7`}
        >
          <div
            className={`${reducedMotion ? 'opacity-100' : 'opacity-0 anim-sp-blood'} absolute -inset-7 rounded-full blur-2xl`}
            style={{
              background:
                'radial-gradient(circle, rgba(194,40,75,0.72) 0%, rgba(194,40,75,0) 70%)',
            }}
          />
          <svg viewBox="0 0 100 100" className="relative w-full h-full drop-shadow-2xl">
            <defs>
              <radialGradient id="spPaleMoon" cx="38%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="70%" stopColor="#e9e6f4" />
                <stop offset="100%" stopColor="#bfb6d8" />
              </radialGradient>
              <radialGradient id="spBloodMoon" cx="38%" cy="35%" r="68%">
                <stop offset="0%" stopColor="#f0b45a" stopOpacity="0.45" />
                <stop offset="35%" stopColor="#c2284b" />
                <stop offset="100%" stopColor="#5a1d4e" />
              </radialGradient>
            </defs>
            <circle cx="50" cy="50" r="42" fill="url(#spPaleMoon)" />
            <circle cx="37" cy="39" r="7" fill="#b8aed0" opacity="0.28" />
            <circle cx="62" cy="56" r="9" fill="#b8aed0" opacity="0.24" />
            <circle cx="48" cy="68" r="4.5" fill="#b8aed0" opacity="0.22" />
            <circle
              className={reducedMotion ? 'opacity-100' : 'opacity-0 anim-sp-blood'}
              cx="50"
              cy="50"
              r="42"
              fill="url(#spBloodMoon)"
            />
          </svg>
        </div>

        {/* Title */}
        <h1
          className={`${reducedMotion ? 'opacity-100' : 'opacity-0 anim-sp-title'} font-storybook text-5xl sm:text-6xl text-[#e9e6f4] tracking-wide drop-shadow-[0_4px_24px_rgba(194,40,75,0.4)]`}
        >
          Desa Kabut
        </h1>

        {/* Gold Hairline Divider */}
        <div
          className={`${reducedMotion ? 'opacity-100' : 'opacity-0 anim-sp-divider'} my-4 h-[1.5px] w-32 origin-center`}
          style={{
            background: 'linear-gradient(90deg, transparent, #f0b45a, transparent)',
          }}
        />

        {/* Tagline */}
        <p
          className={`${reducedMotion ? 'opacity-100' : 'opacity-0 anim-sp-tagline'} text-sm sm:text-base text-[#e9e6f4]/85 max-w-xs sm:max-w-sm leading-relaxed`}
        >
          “Di balik kabut, yang paling ramah bisa jadi pemangsa.”
        </p>
      </div>

      {/* Forest Silhouette + Glowing Wolf Eyes */}
      <div
        className={`${reducedMotion ? 'opacity-100' : 'opacity-0 anim-sp-forest'} absolute inset-x-0 bottom-0 h-40 pointer-events-none z-10`}
      >
        <div
          className="anim-mist-flow absolute inset-x-[-15%] bottom-12 h-20 rounded-full blur-2xl opacity-50"
          style={{
            background: 'linear-gradient(90deg, transparent, #5a1d4e, #2a1650, transparent)',
          }}
        />
        <div
          className={`${reducedMotion ? 'opacity-90' : 'opacity-0 anim-sp-eyes'} absolute bottom-[66px] right-[24%] flex items-center gap-2.5 z-20`}
        >
          <span className="block w-2.5 h-1 rounded-full bg-[#c2284b] shadow-[0_0_10px_#c2284b]" />
          <span className="block w-2.5 h-1 rounded-full bg-[#c2284b] shadow-[0_0_10px_#c2284b]" />
        </div>
        <svg
          className="absolute bottom-0 inset-x-0 w-full h-36"
          viewBox="0 0 800 144"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 144 L0 88 L30 48 L60 92 L96 42 L134 94 L172 56 L210 98 L254 46 L298 100 L340 60 L384 102 L428 44 L472 96 L516 56 L562 98 L606 42 L650 96 L696 52 L742 94 L778 58 L800 84 L800 144 Z"
            fill="#2a1650"
            opacity="0.62"
          />
          <path
            d="M0 144 L0 104 L42 62 L82 108 L130 56 L178 112 L226 70 L274 114 L326 66 L378 116 L428 70 L480 112 L534 58 L586 110 L640 66 L694 112 L746 62 L800 106 L800 144 Z"
            fill="#170d2e"
            opacity="0.88"
          />
          <path
            d="M0 144 L0 120 L28 84 L62 124 L108 78 L158 126 L212 92 L264 128 L322 94 L380 126 L440 82 L498 124 L560 78 L620 126 L680 86 L740 126 L782 88 L800 120 L800 144 Z"
            fill="#0b0a1a"
          />
        </svg>
      </div>

      {/* Skip Hint */}
      <div
        className={`absolute bottom-5 inset-x-0 text-center text-xs text-[#e9e6f4]/55 z-30 transition-opacity duration-300 ${
          showSkipHint ? 'opacity-100' : 'opacity-0'
        }`}
      >
        Ketuk layar untuk lewati
      </div>
    </div>
  );
};

