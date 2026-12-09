import { memo } from 'react';

interface Props {
  /** Body color: the food color this Nibbler eats (hex), or a CSS color/var for decorative ones. */
  color: string;
  /** Bites left, or '?' for a hidden (mystery) Nibbler. */
  left: number | string;
  mood?: 'idle' | 'eating' | 'sleepy';
  size?: number;
}

/**
 * An original round, big-mouthed critter. The body is always the food color (that is
 * the puzzle); every other part takes the active palette's tokens, so the same
 * Nibbler sits naturally on Matcha, Berry, Tide, Espresso or Mono:
 *   --nib-ink  pupils, mouth, and (mixed with the body) badge
 *   --nib-line outline mix target; falls back to --nib-ink (dark palettes set a light one)
 *   --nib-eye  eye whites, teeth, badge ring and number
 */
export const NibblerView = memo(function NibblerView({ color, left, mood = 'idle', size = 52 }: Props) {
  const edge = `color-mix(in srgb, ${color} 52%, var(--nib-line, var(--nib-ink)))`;
  const badge = `color-mix(in srgb, ${color} 34%, var(--nib-ink))`;
  const shine = `color-mix(in srgb, ${color} 70%, white)`;
  const ink = { fill: 'var(--nib-ink)' };
  const eye = { fill: 'var(--nib-eye)' };
  return (
    <svg
      className={`nibbler nibbler--${mood}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-label={left === '?' ? 'Hidden Nibbler' : `Nibbler, ${left} bites left`}
    >
      {/* feet */}
      <ellipse cx="22" cy="58" rx="7" ry="4" style={{ fill: edge }} />
      <ellipse cx="42" cy="58" rx="7" ry="4" style={{ fill: edge }} />
      {/* antennae */}
      <path d="M24 12 Q20 4 14 5" strokeWidth="3" strokeLinecap="round" style={{ fill: 'none', stroke: edge }} />
      <path d="M40 12 Q44 4 50 5" strokeWidth="3" strokeLinecap="round" style={{ fill: 'none', stroke: edge }} />
      <circle cx="14" cy="5" r="3.5" strokeWidth="1.5" style={{ fill: shine, stroke: edge }} />
      <circle cx="50" cy="5" r="3.5" strokeWidth="1.5" style={{ fill: shine, stroke: edge }} />
      {/* body */}
      <g className="nibbler__body">
        <circle cx="32" cy="34" r="24" strokeWidth="3" style={{ fill: color, stroke: edge }} />
        <ellipse cx="24" cy="22" rx="8" ry="4" opacity="0.7" style={{ fill: shine }} />
        {mood === 'sleepy' ? (
          <>
            <path d="M18 30 q5 4 10 0" strokeWidth="2.5" strokeLinecap="round" style={{ fill: 'none', stroke: 'var(--nib-ink)' }} />
            <path d="M36 30 q5 4 10 0" strokeWidth="2.5" strokeLinecap="round" style={{ fill: 'none', stroke: 'var(--nib-ink)' }} />
          </>
        ) : (
          <>
            <circle cx="23" cy="29" r="6" style={eye} />
            <circle cx="41" cy="29" r="6" style={eye} />
            <circle cx="24" cy="30" r="3" style={ink} />
            <circle cx="42" cy="30" r="3" style={ink} />
          </>
        )}
        <g className="nibbler__mouth">
          <path d="M22 41 Q32 51 42 41 Z" style={ink} />
          <rect x="27" y="41" width="4" height="3" style={eye} />
          <rect x="33" y="41" width="4" height="3" style={eye} />
        </g>
      </g>
      <g className="nibbler__badge">
        <circle cx="51" cy="50" r="12" strokeWidth="2.5" style={{ fill: badge, stroke: 'var(--nib-eye)' }} />
        <text
          x="51"
          y="55"
          textAnchor="middle"
          className="nibbler__count"
          style={{ fill: 'var(--nib-eye)', fontSize: typeof left === 'number' && left >= 100 ? 11 : undefined }}
        >
          {left}
        </text>
      </g>
      {mood === 'sleepy' && (
        <text x="52" y="20" className="nibbler__zzz">
          z
        </text>
      )}
    </svg>
  );
});
