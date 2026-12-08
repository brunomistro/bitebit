import { memo } from 'react';

interface Props {
  color: string;
  /** Bites left, or '?' for a hidden (mystery) Nibbler. */
  left: number | string;
  mood?: 'idle' | 'eating' | 'sleepy';
  size?: number;
}

/** Lighten/darken a #rrggbb color. */
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}


/** An original round, big-mouthed critter. Body color = the food it eats. */
export const NibblerView = memo(function NibblerView({ color, left, mood = 'idle', size = 52 }: Props) {
  const dark = shade(color, -0.35);
  const light = shade(color, 0.25);
  return (
    <svg
      className={`nibbler nibbler--${mood}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-label={left === '?' ? 'Hidden Nibbler' : `Nibbler, ${left} bites left`}
    >
      {/* feet */}
      <ellipse cx="22" cy="58" rx="7" ry="4" fill={dark} />
      <ellipse cx="42" cy="58" rx="7" ry="4" fill={dark} />
      {/* antennae */}
      <path d="M24 12 Q20 4 14 5" stroke={dark} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M40 12 Q44 4 50 5" stroke={dark} strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="14" cy="5" r="3.5" fill={light} stroke={dark} strokeWidth="1.5" />
      <circle cx="50" cy="5" r="3.5" fill={light} stroke={dark} strokeWidth="1.5" />
      {/* body */}
      <g className="nibbler__body">
        <circle cx="32" cy="34" r="24" fill={color} stroke={dark} strokeWidth="3" />
        <ellipse cx="24" cy="22" rx="8" ry="4" fill={light} opacity="0.7" />
        {mood === 'sleepy' ? (
          <>
            <path d="M18 30 q5 4 10 0" stroke="#2b1d3a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M36 30 q5 4 10 0" stroke="#2b1d3a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="23" cy="29" r="6" fill="#fff" />
            <circle cx="41" cy="29" r="6" fill="#fff" />
            <circle cx="24" cy="30" r="3" fill="#2b1d3a" />
            <circle cx="42" cy="30" r="3" fill="#2b1d3a" />
          </>
        )}
        <g className="nibbler__mouth">
          <path d="M22 41 Q32 51 42 41 Z" fill="#2b1d3a" />
          <rect x="27" y="41" width="4" height="3" fill="#fff" />
          <rect x="33" y="41" width="4" height="3" fill="#fff" />
        </g>
      </g>
      <g className="nibbler__badge">
        <circle cx="51" cy="50" r="12" fill={dark} stroke="#fff" strokeWidth="2.5" />
        <text x="51" y="55" textAnchor="middle" className="nibbler__count" fill="#fff">
          {left}
        </text>
      </g>
      {mood === 'sleepy' && (
        <text x="52" y="20" className="nibbler__zzz" fill="#fff">
          z
        </text>
      )}
    </svg>
  );
});
