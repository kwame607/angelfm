import { useId } from "react";

/**
 * A vinyl record on a turntable. Purely decorative (hidden from screen readers);
 * it simply mirrors the real player: the tonearm lowers onto the record while the
 * stream is connecting or playing, and the record only spins while audio is running.
 *
 * Geometry (viewBox 420x400): record centre (185,215) radius 170, tonearm pivot (360,40).
 * Arm "down" pose is drawn as-is; "rest" is the same arm swung 60deg off the record.
 */
export function VinylPlayer({ spinning, armDown, frequency }: { spinning: boolean; armDown: boolean; frequency: string }) {
  const id = useId().replace(/:/g, "");
  const grooves = Array.from({ length: 13 }, (_, i) => 64 + i * 8);
  return (
    <svg viewBox="0 0 420 400" aria-hidden focusable="false" className="h-auto w-full max-w-[26rem] drop-shadow-[0_18px_30px_rgba(0,0,0,0.45)]">
      <defs>
        <path id={`${id}-arc`} d="M185 215 m-40 0 a40 40 0 1 1 80 0 a40 40 0 1 1 -80 0" />
        <radialGradient id={`${id}-fade`} cx="185" cy="215" r="170" gradientUnits="userSpaceOnUse">
          <stop offset="0.25" stopColor="#fff" stopOpacity="0.09" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.02" />
        </radialGradient>
      </defs>

      {/* Platter edge */}
      <circle cx="185" cy="215" r="176" fill="#17181d" />

      {/* The record: everything inside this group turns together */}
      <g className="vinyl-spin" data-on={spinning ? "true" : "false"}>
        <circle cx="185" cy="215" r="170" fill="#0b0b0e" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
        {grooves.map((r, i) => (
          <circle key={r} cx="185" cy="215" r={r} fill="none" stroke="#fff" strokeOpacity={i % 4 === 0 ? 0.1 : 0.045} strokeWidth="1" />
        ))}
        {/* label */}
        <circle cx="185" cy="215" r="58" fill="#f4b400" />
        <circle cx="185" cy="215" r="52" fill="none" stroke="#0b0b0e" strokeOpacity="0.25" strokeWidth="1" />
        <text fontSize="9" fontWeight="700" letterSpacing="2.2" fill="#0b0b0e" style={{ fontFamily: "var(--font-display)" }}>
          <textPath href={`#${id}-arc`} startOffset="0">ANGEL FM · …THE FINEST · ANGEL FM · …THE FINEST ·</textPath>
        </text>
        <text x="185" y="222" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0b0b0e" style={{ fontFamily: "var(--font-display)" }}>{frequency}</text>
        <circle cx="185" cy="215" r="4" fill="#0b0b0e" />
        <circle cx="185" cy="244" r="2.5" fill="#0b0b0e" fillOpacity="0.55" />
      </g>

      {/* Light catching the vinyl: stays still while the record turns, which is what sells the motion */}
      <path d="M185 215 L270 67.8 A170 170 0 0 1 332.2 130 Z" fill={`url(#${id}-fade)`} />
      <path d="M185 215 L100 362.2 A170 170 0 0 1 37.8 300 Z" fill={`url(#${id}-fade)`} />

      {/* Tonearm */}
      <g className="tonearm" style={{ transformOrigin: "360px 40px", transform: armDown ? "rotate(0deg)" : "rotate(-60deg)" }}>
        <line x1="360" y1="40" x2="383" y2="14" stroke="#9aa0ad" strokeWidth="9" strokeLinecap="round" />
        <circle cx="360" cy="40" r="22" fill="#2a2c34" stroke="#454854" strokeWidth="2" />
        <circle cx="360" cy="40" r="8" fill="#f4b400" />
        <line x1="360" y1="40" x2="259" y2="136" stroke="#d3d6de" strokeWidth="5" strokeLinecap="round" />
        <g transform="rotate(-46 252.5 134.6)">
          <rect x="238" y="124" width="30" height="20" rx="4" fill="#2a2c34" stroke="#454854" strokeWidth="1.5" />
        </g>
        <circle cx="252.5" cy="134.6" r="2.4" fill="#f4b400" />
      </g>
    </svg>
  );
}
