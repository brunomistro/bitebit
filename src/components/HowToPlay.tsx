import type { ReactNode } from 'react';
import { SPRITES } from '../game/art';
import { SPECIALS } from '../game/levels';
import { NibblerView } from './NibblerView';
import { SPECIAL_INFO } from './Specials';
import { SpriteThumb } from './SpriteThumb';

const RED = '#e5484d';
const YELLOW = '#f5b82e';
const GREEN = '#46a758';
const BLUE = '#3e8ed0';

const APPLE = SPRITES.find((s) => s.name === 'Apple') ?? SPRITES[0];

/** A tiny pixel picture: one string per row, 'r'/'y' = colored pixel, '.' = empty. */
function MiniGrid({ rows, target }: { rows: string[]; target: [number, number] }) {
  const colors: Record<string, string> = { r: RED, y: YELLOW };
  const w = rows[0].length;
  const h = rows.length;
  const S = 10;
  return (
    <svg className="hp-grid" viewBox={`-2 -2 ${w * S + 4} ${h * S + 4}`} aria-hidden="true">
      {rows.flatMap((row, y) =>
        [...row].map((ch, x) =>
          ch === '.' ? null : (
            <g key={`${x}-${y}`}>
              <rect x={x * S + 0.5} y={y * S + 0.5} width={S - 1} height={S - 1} rx="1.5" fill={colors[ch]} />
              <rect x={x * S + 0.5} y={y * S + 0.5} width={S - 1} height="2" rx="1" fill="rgba(255,255,255,0.25)" />
            </g>
          ),
        ),
      )}
      <rect
        className="hp-grid__target"
        x={target[0] * S - 0.5}
        y={target[1] * S - 0.5}
        width={S + 1}
        height={S + 1}
        rx="2.5"
        fill="none"
        stroke="#fff"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function Arrow() {
  return (
    <span className="hp-arrow" aria-hidden="true">
      →
    </span>
  );
}

function Step({ n, title, picture, children }: { n: number; title: string; picture: ReactNode; children: ReactNode }) {
  return (
    <li className="hp-step">
      <div className="hp-step__picture">{picture}</div>
      <div className="hp-step__text">
        <span className="hp-step__num" aria-hidden="true">
          {n}
        </span>
        <div>
          <h3>{title}</h3>
          <p>{children}</p>
        </div>
      </div>
    </li>
  );
}

export function HowToPlay({ repoUrl, onPlay }: { repoUrl: string; onPlay(): void }) {
  return (
    <div className="hp">
      <ol className="hp-steps">
        <Step
          n={1}
          title="Eat the whole picture"
          picture={
            <>
              <SpriteThumb sprite={APPLE} size={72} />
              <Arrow />
              <SpriteThumb sprite={APPLE} size={72} locked />
              <span className="hp-label hp-label--good">Done!</span>
            </>
          }
        >
          Every level is a pixel snack. Clear every pixel to win.
        </Step>

        <Step
          n={2}
          title="Tap a column"
          picture={
            <>
              <div className="hp-col">
                <NibblerView color={RED} left={3} size={44} />
                <NibblerView color={GREEN} left={2} size={32} />
                <NibblerView color={YELLOW} left={4} size={32} />
                <span className="hp-tap" aria-hidden="true">
                  👆
                </span>
              </div>
              <Arrow />
              <div className="hp-slots">
                <div className="hp-slot hp-slot--busy">
                  <NibblerView color={RED} left={3} size={38} mood="eating" />
                </div>
                <div className="hp-slot" />
                <div className="hp-slot" />
              </div>
            </>
          }
        >
          The top Nibbler hops into a free slot below the picture.
        </Step>

        <Step
          n={3}
          title="Same color, from the outside"
          picture={
            <>
              <NibblerView color={RED} left={3} size={48} mood="eating" />
              <div className="hp-check">
                <MiniGrid rows={['yyy', 'yyr', 'yyy']} target={[2, 1]} />
                <span className="hp-label hp-label--good">✓ Yum</span>
              </div>
              <div className="hp-check">
                <MiniGrid rows={['yyy', 'yry', 'yyy']} target={[1, 1]} />
                <span className="hp-label hp-label--bad">✗ Not yet</span>
              </div>
            </>
          }
        >
          A Nibbler only eats its own color, and only pixels on the edge.
        </Step>

        <Step
          n={4}
          title="The number is bites left"
          picture={
            <>
              <NibblerView color={GREEN} left={3} size={48} mood="eating" />
              <Arrow />
              <NibblerView color={GREEN} left={1} size={48} mood="eating" />
              <Arrow />
              <div className="hp-slot hp-slot--free">
                <span>free</span>
              </div>
            </>
          }
        >
          At 0 it's full, waves bye, and frees its slot.
        </Step>

        <Step
          n={5}
          title="Don't get jammed"
          picture={
            <div className="hp-slots">
              <div className="hp-slot hp-slot--busy">
                <NibblerView color={BLUE} left={4} size={38} mood="sleepy" />
              </div>
              <div className="hp-slot hp-slot--busy">
                <NibblerView color={YELLOW} left={2} size={38} mood="sleepy" />
              </div>
              <div className="hp-slot hp-slot--busy">
                <NibblerView color={GREEN} left={3} size={38} mood="sleepy" />
              </div>
            </div>
          }
        >
          If every slot is full and nobody can eat, you lose. Send colors that can eat right now.
        </Step>
      </ol>

      <p className="hp-tip">
        <strong>Heads up:</strong> slots and columns get tighter as you go, from 5 + 5 down to 4 + 4. Watch for{' '}
        <strong>Snack</strong> levels (a breather), <strong>Feast</strong> levels (big and tough) and <strong>Mystery</strong>{' '}
        levels, where only the front Nibbler of each column shows.
      </p>

      <section className="hp-specials" aria-labelledby="hp-specials-title">
        <h2 id="hp-specials-title">Special Nibblers</h2>
        <ul>
          {SPECIALS.map(({ id, from }) => (
            <li key={id}>
              <span className={`special special--${id}`}>{SPECIAL_INFO[id].icon}</span>
              <p>
                <strong>{SPECIAL_INFO[id].name}</strong> · from level {from}
                <br />
                {SPECIAL_INFO[id].rule}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <button className="btn btn--primary btn--big" onClick={onPlay}>
        Got it, let's play!
      </button>

      <div className="hp-about">
        <h2>Free forever</h2>
        <p>No ads, no tracking, no accounts. Your progress stays on your device.</p>
        <p>
          Bitebit is open source (MIT).{' '}
          <a href={repoUrl} target="_blank" rel="noreferrer">
            See the code
          </a>
        </p>
      </div>
    </div>
  );
}
