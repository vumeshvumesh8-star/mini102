export interface AuthBrandShowcaseProps {
  taglineTop: string;
  taglineBottom: string;
}

/**
 * Left-hand visual hero panel for the split authentication card featuring the
 * Gen BI & AI brand mark, tagline, and glowing analytics dashboard laptop mockup.
 */
export function AuthBrandShowcase({ taglineTop, taglineBottom }: AuthBrandShowcaseProps) {
  return (
    <div
      className="relative flex min-h-[260px] flex-col justify-between overflow-hidden px-7 pt-8 pb-6 text-slate-900 select-none md:min-h-[540px] md:px-9 md:pt-10 md:pb-8"
      style={{
        background:
          'linear-gradient(155deg, #e7e5ff 0%, #c8befc 40%, #6d4de8 78%, #3c1fc4 100%)',
      }}
    >
      {/* Decorative soft curved wave layers */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 540"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="auth-wave-1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8366f5" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#3518b5" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="auth-wave-2" x1="15%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stopColor="#9f87ff" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#2c1399" stopOpacity="0.65" />
          </linearGradient>
        </defs>
        <path
          d="M0 320 C95 270, 210 385, 420 305 L420 540 L0 540 Z"
          fill="url(#auth-wave-1)"
        />
        <path
          d="M0 385 C135 335, 250 445, 420 380 L420 540 L0 540 Z"
          fill="url(#auth-wave-2)"
        />
      </svg>

      {/* Top Brand Logo & Tagline */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="flex items-center gap-3">
          {/* Rising Bar Chart + Growth Arrow Logo */}
          <svg
            aria-hidden="true"
            viewBox="0 0 48 44"
            className="h-9 w-10 shrink-0 drop-shadow-xs"
          >
            <defs>
              <linearGradient id="auth-logo-bar" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6a4bf4" />
                <stop offset="100%" stopColor="#3b1dc2" />
              </linearGradient>
            </defs>
            <rect x="4" y="29" width="8" height="12" rx="2" fill="url(#auth-logo-bar)" />
            <rect x="16" y="22" width="8" height="19" rx="2" fill="url(#auth-logo-bar)" />
            <rect x="28" y="14" width="8" height="27" rx="2" fill="url(#auth-logo-bar)" />
            <path
              d="M4 22 C14 19, 25 13, 39 4"
              fill="none"
              stroke="url(#auth-logo-bar)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M32 4 L40 3.5 L38.5 11.5"
              fill="none"
              stroke="url(#auth-logo-bar)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <span className="text-[28px] font-extrabold tracking-tight text-[#111536]">
            Gen BI <span className="text-[#4c2dd8]">&amp; AI</span>
          </span>
        </div>

        <p className="mt-4 text-[17px] leading-snug font-medium tracking-tight text-[#1a1f47] md:text-[19px]">
          <span className="block">{taglineTop}</span>
          <span className="block">{taglineBottom}</span>
        </p>
      </div>

      {/* Bottom Laptop Dashboard + Floating AI Sparkle Badge Illustration */}
      <div className="relative z-10 mx-auto mt-6 w-full max-w-[300px]">
        {/* Floating 3D-style AI Square Badge */}
        <div
          aria-hidden="true"
          className="absolute -top-6 right-1 z-20 flex h-16 w-16 flex-col items-center justify-center rounded-2xl border border-white/35 text-white shadow-[0_14px_30px_rgba(32,14,110,0.45)] md:-top-7 md:right-2 md:h-[70px] md:w-[70px]"
          style={{
            background: 'linear-gradient(145deg, #8b6eff 0%, #5535df 55%, #371bb3 100%)',
          }}
        >
          <svg viewBox="0 0 40 36" className="h-9 w-10">
            <path
              d="M14 5 L15.9 10.6 L21.5 12.5 L15.9 14.4 L14 20 L12.1 14.4 L6.5 12.5 L12.1 10.6 Z"
              fill="#ffffff"
            />
            <path
              d="M6.5 21 L7.4 23.6 L10 24.5 L7.4 25.4 L6.5 28 L5.6 25.4 L3 24.5 L5.6 23.6 Z"
              fill="#ffffff"
              opacity="0.9"
            />
            <text
              x="25"
              y="30"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="13.5"
              fontWeight="800"
              fontFamily="Inter, system-ui, sans-serif"
            >
              AI
            </text>
          </svg>
        </div>

        {/* Sleek Laptop Mockup */}
        <svg
          aria-hidden="true"
          viewBox="0 0 320 210"
          className="w-full drop-shadow-[0_22px_28px_rgba(20,9,78,0.48)]"
        >
          <defs>
            <linearGradient id="laptop-screen-bg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#14193d" />
              <stop offset="100%" stopColor="#090c24" />
            </linearGradient>
            <linearGradient id="laptop-bar-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#b19dff" />
              <stop offset="100%" stopColor="#5b3be8" />
            </linearGradient>
            <linearGradient id="laptop-base-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#45329e" />
              <stop offset="50%" stopColor="#262052" />
              <stop offset="100%" stopColor="#6553ba" />
            </linearGradient>
          </defs>

          {/* Outer Bezel */}
          <rect
            x="38"
            y="18"
            width="244"
            height="148"
            rx="12"
            fill="#1f254f"
            stroke="#7361cf"
            strokeWidth="2"
          />
          {/* Inner Screen */}
          <rect x="46" y="25" width="228" height="133" rx="6" fill="url(#laptop-screen-bg)" />

          {/* Header Skeleton Bars */}
          <rect x="59" y="39" width="54" height="5" rx="2.5" fill="#4f4696" />
          <rect x="59" y="49" width="38" height="4" rx="2" fill="#352f6e" />

          {/* Rising Growth Curve Arrow */}
          <path
            d="M58 92 C86 84, 118 65, 146 39"
            fill="none"
            stroke="#9f85ff"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M137 39 L147 38 L145 48"
            fill="none"
            stroke="#9f85ff"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Vertical Bar Chart */}
          <rect x="61" y="121" width="13" height="23" rx="2.5" fill="url(#laptop-bar-grad)" opacity="0.72" />
          <rect x="80" y="109" width="13" height="35" rx="2.5" fill="url(#laptop-bar-grad)" opacity="0.82" />
          <rect x="99" y="96" width="13" height="48" rx="2.5" fill="url(#laptop-bar-grad)" opacity="0.9" />
          <rect x="118" y="81" width="13" height="63" rx="2.5" fill="url(#laptop-bar-grad)" opacity="0.95" />
          <rect x="137" y="64" width="13" height="80" rx="2.5" fill="url(#laptop-bar-grad)" />

          {/* Pie Chart on Right Side of Screen */}
          <circle cx="216" cy="73" r="27" fill="#5e43d8" />
          <path d="M216 73 L216 46 A27 27 0 0 1 242 66 Z" fill="#9a82ff" />
          <path d="M216 73 L242 66 A27 27 0 0 1 228 97 Z" fill="#775cf5" />
          <line x1="216" y1="73" x2="216" y2="46" stroke="#0d1130" strokeWidth="2.5" />
          <line x1="216" y1="73" x2="242" y2="66" stroke="#0d1130" strokeWidth="2.5" />
          <line x1="216" y1="73" x2="228" y2="97" stroke="#0d1130" strokeWidth="2.5" />

          {/* Lower-Right KPI Mini List */}
          <circle cx="191" cy="116" r="3" fill="#8b73ff" />
          <rect x="199" y="114" width="44" height="4" rx="2" fill="#4f4696" />
          <circle cx="191" cy="127" r="3" fill="#6f53ea" />
          <rect x="199" y="125" width="36" height="4" rx="2" fill="#3a3375" />
          <circle cx="191" cy="138" r="3" fill="#a894ff" />
          <rect x="199" y="136" width="48" height="4" rx="2" fill="#3a3375" />

          {/* Laptop Keyboard Lip & Base */}
          <path
            d="M16 168 L304 168 L292 182 C289 185 284 187 278 187 L42 187 C36 187 31 185 28 182 Z"
            fill="url(#laptop-base-grad)"
          />
          <rect x="128" y="168" width="64" height="4.5" rx="2" fill="#8a7be0" opacity="0.7" />
        </svg>
      </div>
    </div>
  );
}
