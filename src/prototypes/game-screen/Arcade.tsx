import { BoardCanvas } from '../../components/BoardCanvas';
import { NibblerView } from '../../components/NibblerView';
import { SpriteThumb } from '../../components/SpriteThumb';
import { useGameSession, type VariantProps } from './useGameSession';
import './arcade.css';

const VISIBLE = 4;
const SEGMENTS = 20;
const pad = (n: number, len = 3) => String(n).padStart(len, '0');

/** Arcade: the UI speaks the same pixel language as the food. Stepped corners, LED readouts, stepped motion. */
export function Arcade({ levelNumber, forceEnd, onExit, onNext }: VariantProps) {
  const g = useGameSession(levelNumber, { forceEnd, arc: 28, steps: 8 });
  const { state, level } = g;
  const lit = Math.round(g.progress * SEGMENTS);
  const anyFree = state.slots.includes(null) && state.status === 'playing';

  return (
    <div className="ar">
      <div className="ar__screen">
        <header className="ar__bar">
          <button className="ar-btn ar-btn--icon" onClick={onExit} aria-label="Back to levels">
            <svg viewBox="0 0 8 8" aria-hidden="true" shapeRendering="crispEdges">
              <path d="M4 1h1v1H4zM3 2h1v1H3zM2 3h1v2H2zM3 5h1v1H3zM4 6h1v1H4z" />
            </svg>
          </button>
          <div className="ar__title">
            <span className="ar__label">Stage {pad(levelNumber, 2)}</span>
            <strong>{level.config.sprite.name}</strong>
          </div>
          <button className="ar-btn ar-btn--icon" onClick={g.reset} aria-label="Restart level">
            <svg viewBox="0 0 8 8" aria-hidden="true" shapeRendering="crispEdges">
              <path d="M2 1h3v1H2zM6 1h1v1H6zM1 2h1v1H1zM5 2h2v1H5zM0 3h1v2H0zM4 3h3v1H4zM7 5h1v1H7zM1 6h1v1H1zM6 6h1v1H6zM2 7h4v1H2z" />
            </svg>
          </button>
        </header>

        <div className="ar__hud">
          <div className="ar__meter" role="progressbar" aria-valuemin={0} aria-valuemax={g.total} aria-valuenow={g.eaten} aria-label="Pixels eaten">
            {Array.from({ length: SEGMENTS }, (_, i) => (
              <span key={i} className={`ar__seg ${i < lit ? 'ar__seg--on' : ''}`} />
            ))}
          </div>
          <div className="ar__readouts">
            <span>
              <em>Eaten</em> {pad(g.eaten)}<i>/{pad(g.total)}</i>
            </span>
            <span>
              <em>Queue</em> {pad(g.waiting, 2)}
            </span>
          </div>
        </div>

        <div className="ar__well">
          <span className="ar__tick ar__tick--tl" />
          <span className="ar__tick ar__tick--tr" />
          <span className="ar__tick ar__tick--bl" />
          <span className="ar__tick ar__tick--br" />
          <BoardCanvas ref={g.boardRef} board={state.board} original={level.board.cells} palette={level.palette} />
        </div>

        <div className="ar__slots" style={{ ['--n' as string]: state.slots.length }}>
          {state.slots.map((n, k) => (
            <div
              key={k}
              className={`ar-slot ${n ? 'ar-slot--busy' : ''} ${g.stuck[k] ? 'ar-slot--stuck' : ''}`}
              style={n ? { ['--c' as string]: level.palette[n.color] } : undefined}
              ref={(el) => (g.slotRefs.current[k] = el)}
            >
              <span className="ar-slot__id">{k + 1}</span>
              {n && (
                <div className="ar-slot__critter" key={n.id}>
                  <NibblerView color={level.palette[n.color]} left={n.appetite - n.eaten} mood={g.stuck[k] ? 'sleepy' : 'eating'} />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="ar__lanes">
          {state.columns.map((col, c) => (
            <button
              key={c}
              className={`ar-lane ${g.shake === c ? 'ar-lane--nope' : ''}`}
              onClick={() => g.tap(c)}
              disabled={col.length === 0}
              aria-label={col.length ? `Send Nibbler from lane ${c + 1}` : `Lane ${c + 1} empty`}
            >
              <span className={`ar-lane__cursor ${anyFree && col.length ? 'ar-lane__cursor--on' : ''}`} aria-hidden="true">
                ▼
              </span>
              {col.slice(0, VISIBLE).map((n, i) => (
                <span key={n.id} className="ar-lane__item" style={{ ['--i' as string]: i }}>
                  <NibblerView color={level.palette[n.color]} left={n.appetite} size={i === 0 ? 54 : 38} />
                </span>
              ))}
              {col.length > VISIBLE && <span className="ar-lane__more">+{pad(col.length - VISIBLE, 2)}</span>}
              {col.length === 0 && <span className="ar-lane__empty">Empty</span>}
            </button>
          ))}
        </div>

        <button className="ar-btn ar-btn--wide" disabled={state.extraSlotUsed || state.status !== 'playing'} onClick={g.addSlot}>
          <span className="ar-btn__key">+</span>
          Extra slot
          <span className="ar-btn__count">{state.extraSlotUsed ? '×0' : '×1'}</span>
        </button>
      </div>

      {state.status !== 'playing' && (
        <div className="ar-scrim" role="dialog" aria-modal="true" aria-labelledby="ar-end-title">
          <div className={`ar-card ${state.status === 'won' ? 'ar-card--won' : 'ar-card--lost'}`}>
            {state.status === 'won' ? (
              <>
                <span className="ar__label">Stage {pad(levelNumber, 2)}</span>
                <h2 id="ar-end-title">Clear!</h2>
                <div className="ar-card__art">
                  <SpriteThumb sprite={level.config.sprite} size={96} />
                </div>
                <dl className="ar-card__stats">
                  <div>
                    <dt>Bites</dt>
                    <dd>{pad(g.total)}</dd>
                  </div>
                  <div>
                    <dt>Left</dt>
                    <dd>000</dd>
                  </div>
                </dl>
                <button className="ar-btn ar-btn--wide ar-btn--primary" onClick={onNext}>
                  Next stage ▶
                </button>
                <button className="ar-btn ar-btn--wide" onClick={onExit}>
                  Stage select
                </button>
              </>
            ) : (
              <>
                <span className="ar__label">Stage {pad(levelNumber, 2)}</span>
                <h2 id="ar-end-title">Jammed</h2>
                <p>All slots full. Nobody can reach their food.</p>
                {!state.extraSlotUsed && (
                  <button className="ar-btn ar-btn--wide ar-btn--primary" onClick={g.addSlot}>
                    + Slot &amp; continue
                  </button>
                )}
                <button className={`ar-btn ar-btn--wide ${state.extraSlotUsed ? 'ar-btn--primary' : ''}`} onClick={g.reset}>
                  Retry
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <canvas ref={g.fxRef} className="ar-fx" aria-hidden="true" />
    </div>
  );
}
