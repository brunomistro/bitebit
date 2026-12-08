import { BoardCanvas } from '../../components/BoardCanvas';
import { NibblerView } from '../../components/NibblerView';
import { SpriteThumb } from '../../components/SpriteThumb';
import { useGameSession, type VariantProps } from './useGameSession';
import './focus.css';

const DOTS = 5;
const RING_R = 19;
const RING_C = 2 * Math.PI * RING_R;

/** Focus: board-first layout. Chrome shrinks to a floating HUD, slots dock onto the board, queues preview as dots. */
export function Focus({ levelNumber, forceEnd, onExit, onNext }: VariantProps) {
  const g = useGameSession(levelNumber, { forceEnd, arc: 24 });
  const { state, level } = g;
  const boosterAvailable = !state.extraSlotUsed && state.status === 'playing';

  return (
    <div className="fo">
      <div className="fo__screen">
        <header className="fo__hud">
          <button className="fo-chip" onClick={onExit} aria-label="Back to levels">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="fo__status">
            <svg className="fo__ring" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r={RING_R} className="fo__ring-track" />
              <circle
                cx="22"
                cy="22"
                r={RING_R}
                className="fo__ring-fill"
                strokeDasharray={RING_C}
                strokeDashoffset={RING_C * (1 - g.progress)}
              />
            </svg>
            <span className="fo__ring-num">{levelNumber}</span>
            <span className="fo__status-text">
              <strong>{level.config.sprite.name}</strong>
              <span>{Math.round(g.progress * 100)}% eaten</span>
            </span>
          </div>
          <button className="fo-chip" onClick={g.reset} aria-label="Restart level">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" /></svg>
          </button>
        </header>

        <section className="fo__stage">
          <div className="fo__tile">
            <BoardCanvas ref={g.boardRef} board={state.board} original={level.board.cells} palette={level.palette} />
          </div>
          <div className="fo__dock" aria-label="Waiting slots">
            {state.slots.map((n, k) => (
              <div key={k} className={`fo-slot ${n ? 'fo-slot--busy' : ''}`} ref={(el) => (g.slotRefs.current[k] = el)}>
                {n && (
                  <div className="fo-slot__critter" key={n.id}>
                    <NibblerView color={level.palette[n.color]} left={n.appetite - n.eaten} mood={g.stuck[k] ? 'sleepy' : 'eating'} />
                  </div>
                )}
              </div>
            ))}
            {boosterAvailable && (
              <button className="fo-slot fo-slot--add" onClick={g.addSlot} aria-label="Add an extra slot (free, once per level)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg>
              </button>
            )}
          </div>
        </section>

        <div className="fo__queues">
          {state.columns.map((col, c) => {
            const [head, ...rest] = col;
            return (
              <button
                key={c}
                className={`fo-queue ${g.shake === c ? 'fo-queue--nope' : ''}`}
                onClick={() => g.tap(c)}
                disabled={col.length === 0}
                aria-label={col.length ? `Send Nibbler from queue ${c + 1}, ${col.length} waiting` : `Queue ${c + 1} empty`}
              >
                {head ? (
                  <>
                    <span className="fo-queue__head" key={head.id}>
                      <NibblerView color={level.palette[head.color]} left={head.appetite} size={60} />
                    </span>
                    <span className="fo-queue__dots" aria-hidden="true">
                      {rest.slice(0, DOTS).map((n) => (
                        <span key={n.id} className="fo-dot" style={{ background: level.palette[n.color] }} />
                      ))}
                      {rest.length > DOTS && <span className="fo-queue__more">+{rest.length - DOTS}</span>}
                    </span>
                  </>
                ) : (
                  <span className="fo-queue__empty">Done</span>
                )}
              </button>
            );
          })}
        </div>

        <p className="fo__hint">
          {boosterAvailable ? 'Tap a queue to send its Nibbler. Tap + for one free extra slot.' : 'Tap a queue to send its Nibbler.'}
        </p>
      </div>

      {state.status !== 'playing' && (
        <div className="fo-scrim" role="dialog" aria-modal="true" aria-labelledby="fo-end-title">
          <div className="fo-sheet">
            <span className="fo-sheet__grip" aria-hidden="true" />
            {state.status === 'won' ? (
              <div className="fo-sheet__row">
                <div className="fo-sheet__art">
                  <SpriteThumb sprite={level.config.sprite} size={72} />
                </div>
                <div>
                  <h2 id="fo-end-title">Delicious!</h2>
                  <p>
                    Level {levelNumber} cleared. All {g.total} bites of the {level.config.sprite.name.toLowerCase()} are gone.
                  </p>
                </div>
              </div>
            ) : (
              <div className="fo-sheet__row">
                <div className="fo-sheet__art fo-sheet__art--jam" aria-hidden="true">
                  <NibblerView color="#9a8bb0" left={0} mood="sleepy" size={60} />
                </div>
                <div>
                  <h2 id="fo-end-title">Jammed</h2>
                  <p>Every slot is full and nobody can reach their food.</p>
                </div>
              </div>
            )}
            <div className="fo-sheet__actions">
              {state.status === 'won' ? (
                <>
                  <button className="fo-btn" onClick={onExit}>
                    Levels
                  </button>
                  <button className="fo-btn fo-btn--primary" onClick={onNext}>
                    Next level
                  </button>
                </>
              ) : (
                <>
                  <button className={`fo-btn ${state.extraSlotUsed ? 'fo-btn--primary' : ''}`} onClick={g.reset}>
                    Try again
                  </button>
                  {!state.extraSlotUsed && (
                    <button className="fo-btn fo-btn--primary" onClick={g.addSlot}>
                      Add a slot
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <canvas ref={g.fxRef} className="fo-fx" aria-hidden="true" />
    </div>
  );
}
