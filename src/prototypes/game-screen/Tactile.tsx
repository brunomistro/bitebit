import { BoardCanvas } from '../../components/BoardCanvas';
import { NibblerView } from '../../components/NibblerView';
import { SpriteThumb } from '../../components/SpriteThumb';
import { useGameSession, type VariantProps } from './useGameSession';
import './tactile.css';

const VISIBLE = 4;

/** Tactile: every piece is a physical object: plate, bowls, trays, chunky keys. */
export function Tactile({ levelNumber, forceEnd, onExit, onNext }: VariantProps) {
  const g = useGameSession(levelNumber, { forceEnd, arc: 48 });
  const { state, level } = g;

  return (
    <div className="tc">
      <div className="tc__screen">
        <header className="tc__bar">
          <button className="tc-key" onClick={onExit} aria-label="Back to levels">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="tc__title">
            <span className="tc__level">Level {levelNumber}</span>
            <strong>{level.config.sprite.name}</strong>
          </div>
          <button className="tc-key" onClick={g.reset} aria-label="Restart level">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" /></svg>
          </button>
        </header>

        <div className="tc__jar" role="progressbar" aria-valuemin={0} aria-valuemax={g.total} aria-valuenow={g.eaten} aria-label="Pixels eaten">
          <div className="tc__jar-fill" style={{ transform: `scaleX(${g.progress})` }} />
          <span className="tc__jar-label">
            {g.eaten} / {g.total} bites
          </span>
        </div>

        <div className="tc__mat">
          <div className="tc__plate">
            <BoardCanvas ref={g.boardRef} board={state.board} original={level.board.cells} palette={level.palette} />
          </div>
        </div>

        <div className="tc__bowls" style={{ ['--n' as string]: state.slots.length }}>
          {state.slots.map((n, k) => (
            <div key={k} className={`tc-bowl ${n ? 'tc-bowl--full' : ''}`} ref={(el) => (g.slotRefs.current[k] = el)}>
              {n && (
                <div className="tc-bowl__critter" key={n.id}>
                  <NibblerView color={level.palette[n.color]} left={n.appetite - n.eaten} mood={g.stuck[k] ? 'sleepy' : 'eating'} />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="tc__trays">
          {state.columns.map((col, c) => (
            <button
              key={c}
              className={`tc-tray ${g.shake === c ? 'tc-tray--nope' : ''}`}
              onClick={() => g.tap(c)}
              disabled={col.length === 0}
              aria-label={col.length ? `Send Nibbler from tray ${c + 1}` : `Tray ${c + 1} empty`}
            >
              <span className="tc-tray__face">
                {col.slice(0, VISIBLE).map((n, i) => (
                  <span key={n.id} className="tc-tray__item" style={{ ['--i' as string]: i }}>
                    <NibblerView color={level.palette[n.color]} left={n.appetite} size={i === 0 ? 58 : 40} />
                  </span>
                ))}
                {col.length > VISIBLE && <span className="tc-tray__more">+{col.length - VISIBLE} more</span>}
                {col.length === 0 && <span className="tc-tray__empty">Empty</span>}
              </span>
            </button>
          ))}
        </div>

        <button className="tc-ticket" disabled={state.extraSlotUsed || state.status !== 'playing'} onClick={g.addSlot}>
          <span className="tc-ticket__plus" aria-hidden="true">+</span>
          <span>Extra bowl</span>
          <span className="tc-ticket__tag">{state.extraSlotUsed ? 'Used' : 'Free'}</span>
        </button>
      </div>

      {state.status !== 'playing' && (
        <div className="tc-scrim" role="dialog" aria-modal="true" aria-labelledby="tc-end-title">
          <div className="tc-card">
            {state.status === 'won' ? (
              <>
                <div className="tc-card__plate">
                  <SpriteThumb sprite={level.config.sprite} size={104} />
                </div>
                <h2 id="tc-end-title">Delicious!</h2>
                <p>
                  The {level.config.sprite.name.toLowerCase()} is nibbled clean: {g.total} bites, not a crumb left.
                </p>
                <button className="tc-btn tc-btn--primary" onClick={onNext}>
                  Next level
                </button>
                <button className="tc-btn" onClick={onExit}>
                  Levels
                </button>
              </>
            ) : (
              <>
                <div className="tc-card__plate tc-card__plate--jam" aria-hidden="true">
                  <NibblerView color="#9a8bb0" left={0} mood="sleepy" size={84} />
                </div>
                <h2 id="tc-end-title">Jammed!</h2>
                <p>Every bowl is full and nobody can reach their food.</p>
                {!state.extraSlotUsed && (
                  <button className="tc-btn tc-btn--primary" onClick={g.addSlot}>
                    Add a bowl &amp; continue
                  </button>
                )}
                <button className={`tc-btn ${state.extraSlotUsed ? 'tc-btn--primary' : ''}`} onClick={g.reset}>
                  Try again
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <canvas ref={g.fxRef} className="tc-fx" aria-hidden="true" />
    </div>
  );
}
