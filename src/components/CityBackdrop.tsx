const PINS = [
  { x: 232, y: 440, delay: 0.2 },
  { x: 635, y: 342, delay: 1.4 },
  { x: 418, y: 596, delay: 2.2 },
  { x: 726, y: 620, delay: 0.8 },
  { x: 316, y: 246, delay: 1.9 },
  { x: 548, y: 728, delay: 2.8 },
];

export function CityBackdrop() {
  return (
    <div className="city-backdrop" aria-hidden="true">
      <svg viewBox="0 0 900 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="cb-glow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.16" />
            <stop offset="60%" stopColor="var(--accent)" stopOpacity="0.03" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cb-river" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--accent-2)" stopOpacity="0.15" />
            <stop offset="100%" stopColor="var(--accent-2)" stopOpacity="0.55" />
          </linearGradient>
          <pattern id="cb-grid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M 36 0 L 0 0 0 36" fill="none" stroke="var(--line)" strokeWidth="1" />
          </pattern>
        </defs>

        <rect width="900" height="900" fill="url(#cb-grid)" opacity="0.5" />
        <rect width="900" height="900" fill="url(#cb-glow)" />

        <g className="cb-rings" fill="none" stroke="var(--accent)" strokeOpacity="0.18">
          <ellipse cx="470" cy="500" rx="330" ry="268" />
          <ellipse cx="470" cy="500" rx="238" ry="192" />
          <ellipse cx="470" cy="500" rx="148" ry="118" />
          <ellipse cx="470" cy="500" rx="72" ry="58" />
        </g>

        <g className="cb-roads" stroke="var(--text)" strokeOpacity="0.09" strokeWidth="1.4">
          <path d="M470 500 L 30 190" />
          <path d="M470 500 L 870 210" />
          <path d="M470 500 L 900 560" />
          <path d="M470 500 L 760 880" />
          <path d="M470 500 L 250 900" />
          <path d="M470 500 L 10 610" />
          <path d="M470 500 L 120 880" />
          <path d="M470 500 L 880 760" />
          <path d="M140 300 L 800 700" strokeDasharray="4 12" />
          <path d="M760 260 L 220 760" strokeDasharray="4 12" />
        </g>

        <path
          className="cb-river"
          d="M-40 690 C 120 640 210 560 360 552 C 500 545 560 610 660 574 C 760 538 740 420 820 350 C 860 314 890 300 940 296"
          fill="none"
          stroke="url(#cb-river)"
          strokeWidth="16"
          strokeLinecap="round"
        />

        <g fill="var(--accent-2)" fillOpacity="0.08" stroke="var(--accent-2)" strokeOpacity="0.18">
          <path d="M300 380 q 50 -46 108 -10 q 22 60 -32 78 q -76 6 -76 -68 Z" />
          <path d="M590 700 q 64 -26 96 26 q 12 58 -50 62 q -66 -8 -46 -88 Z" />
        </g>

        <path
          className="cb-route"
          d="M232 440 L 316 246 L 635 342 L 726 620 L 548 728 L 418 596 Z"
          fill="none"
          stroke="var(--accent)"
          strokeOpacity="0.4"
          strokeWidth="1.6"
          strokeDasharray="5 9"
        />

        <g>
          {PINS.map((pin, index) => (
            <g key={index} className="cb-pin" style={{ animationDelay: `${pin.delay}s` }}>
              <circle cx={pin.x} cy={pin.y} r="18" className="cb-pin__pulse" />
              <circle cx={pin.x} cy={pin.y} r="6.5" className="cb-pin__dot" />
              <circle cx={pin.x} cy={pin.y} r="2.4" fill="var(--bg)" />
            </g>
          ))}
        </g>

        <g className="cb-coords" fill="var(--text)" opacity="0.35">
          <text x="60" y="840" fontSize="11" letterSpacing="4">
            55.7558° N
          </text>
          <text x="60" y="858" fontSize="11" letterSpacing="4">
            37.6173° E
          </text>
        </g>
      </svg>
    </div>
  );
}
