import { useId } from "react";

/**
 * A vinyl record on a turntable. It mirrors the real player: the tonearm lowers onto the
 * record while the stream is connecting or playing, and the record only spins while audio
 * is running. The centre of the label is the play / pause control (when a handler is given).
 *
 * Geometry (viewBox 420x400): record centre (185,215) radius 170, tonearm pivot (360,40).
 * Arm "down" pose is drawn as-is; "rest" is the same arm swung 60deg off the record.
 */
export const VINYL_CENTER = { x: "44.05%", y: "53.75%" } as const; // record centre as a share of the SVG box

export function VinylPlayer({ spinning, armDown, playing, onToggle, label }: {
  spinning: boolean; armDown: boolean; playing: boolean; onToggle?: () => void; label: string;
}) {
  const id = useId().replace(/:/g, "");
  const grooves = Array.from({ length: 13 }, (_, i) => 64 + i * 8);
  const art = (
    <svg viewBox="0 0 420 400" aria-hidden focusable="false" className="block h-auto w-full drop-shadow-[0_24px_40px_rgba(0,0,0,0.55)]">
      <defs>
        <path id={`${id}-arc`} d="M185 215 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
        <radialGradient id={`${id}-fade`} cx="185" cy="215" r="170" gradientUnits="userSpaceOnUse">
          <stop offset="0.25" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.02" />
        </radialGradient>
      </defs>

      <circle cx="185" cy="215" r="176" fill="#17181d" />

      {/* The record: everything inside this group turns together */}
      <g className="vinyl-spin" data-on={spinning ? "true" : "false"}>
        <circle cx="185" cy="215" r="170" fill="#0b0b0e" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
        {grooves.map((r, i) => (
          <circle key={r} cx="185" cy="215" r={r} fill="none" stroke="#fff" strokeOpacity={i % 4 === 0 ? 0.1 : 0.045} strokeWidth="1" />
        ))}
        <circle cx="185" cy="215" r="58" fill="#f4b400" />
        <circle cx="185" cy="215" r="53" fill="none" stroke="#0b0b0e" strokeOpacity="0.25" strokeWidth="1" />
        <text fontSize="9" fontWeight="700" fill="#0b0b0e" style={{ fontFamily: "var(--font-display)" }}>
          <textPath href={`#${id}-arc`} textLength="268" lengthAdjust="spacing">ANGEL 96.1 FM · …THE FINEST · </textPath>
        </text>
      </g>

      {/* Light catching the vinyl: stays still while the record turns, which sells the motion */}
      <path d="M185 215 L270 67.8 A170 170 0 0 1 332.2 130 Z" fill={`url(#${id}-fade)`} />
      <path d="M185 215 L100 362.2 A170 170 0 0 1 37.8 300 Z" fill={`url(#${id}-fade)`} />

      {/* Centre control (does not turn) */}
      {onToggle ? (
        <g className="vinyl-core">
          <circle cx="185" cy="215" r="27" fill="#0b0b0e" stroke="#f4b400" strokeWidth="2" />
          {playing ? (
            <g fill="#f4b400"><rect x="176" y="204" width="6" height="22" rx="1.5" /><rect x="188" y="204" width="6" height="22" rx="1.5" /></g>
          ) : (
            <path d="M178 202 L200 215 L178 228 Z" fill="#f4b400" />
          )}
        </g>
      ) : (
        <circle cx="185" cy="215" r="4" fill="#0b0b0e" />
      )}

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

  return onToggle ? (
    <button type="button" onClick={onToggle} aria-label={label} className="vinyl-btn group block w-full cursor-pointer rounded-full outline-offset-8 focus-visible:outline focus-visible:outline-2 focus-visible:outline-angel-gold">
      {art}
    </button>
  ) : art;
}
