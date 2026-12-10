import { useCallback, useEffect, useState } from 'react';
import { Game, KIND_LABEL } from './components/Game';
import { HowToPlay } from './components/HowToPlay';
import { NibblerView } from './components/NibblerView';
import { LevelThumb } from './components/LevelThumb';
import { BackIcon, CheckIcon, GitHubIcon, LockIcon, SoundIcon, VibrateIcon } from './components/Icons';
import { HANDMADE_LEVELS, levelInfo } from './game/levels';
import { load, save, type Saved } from './storage';
import { applyPalette, PALETTES } from './palettes';
import { setSoundEnabled, sfx } from './audio';
import { BUZZ_MS, canVibrate, setVibrateEnabled } from './haptics';
import { devUnlocked } from './dev/fixtures';

type Screen = { name: 'home' } | { name: 'levels' } | { name: 'game'; level: number } | { name: 'help' };

const REPO_URL = 'https://github.com/brunomistro/bitebit';

export default function App() {
  const [saved, setSaved] = useState<Saved>(load);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });

  useEffect(() => {
    save(saved);
    setSoundEnabled(saved.sound);
    setVibrateEnabled(saved.vibrate);
  }, [saved]);

  useEffect(() => applyPalette(saved.palette), [saved.palette]);
  // Open the level grid on the player's current level (stable ref: runs once on mount, not on every render).
  const scrollToCurrent = useCallback((el: HTMLButtonElement | null) => el?.scrollIntoView({ block: 'center' }), []);
  const unlocked = devUnlocked() ?? saved.unlocked;

  const soundBtn = (
    <button
      className="chip"
      aria-label={saved.sound ? 'Mute sound' : 'Unmute sound'}
      onClick={() => setSaved((s) => ({ ...s, sound: !s.sound }))}
    >
      <SoundIcon on={saved.sound} />
    </button>
  );

  const backHome = (
    <button className="chip" onClick={() => setScreen({ name: 'home' })} aria-label="Home">
      <BackIcon />
    </button>
  );

  if (screen.name === 'game') {
    return (
      <Game
        key={screen.level}
        levelNumber={screen.level}
        onExit={() => setScreen({ name: 'levels' })}
        onHome={() => setScreen({ name: 'home' })}
        onWin={(n) => setSaved((s) => ({ ...s, unlocked: Math.max(s.unlocked, n + 1) }))}
        onNext={() => setScreen({ name: 'game', level: screen.level + 1 })}
      />
    );
  }

  if (screen.name === 'levels') {
    const count = Math.max(HANDMADE_LEVELS * 2, unlocked + 6);
    const cleared = unlocked - 1;
    return (
      <div className="page">
        <header className="hud">
          {backHome}
          <div className="status status--plain">
            <span className="status__text">
              <strong>Levels</strong>
              <span>{cleared === 0 ? 'Start with level 1' : `${cleared} cleared`}</span>
            </span>
          </div>
          {soundBtn}
        </header>
        <div className="level-grid">
          {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
            const locked = n > unlocked;
            const done = n < unlocked;
            const cfg = levelInfo(n);
            return (
              <button
                key={n}
                ref={n === unlocked ? scrollToCurrent : undefined}
                className={`level-tile ${locked ? 'level-tile--locked' : ''}`}
                disabled={locked}
                aria-label={`Level ${n}${cfg.kind !== 'classic' ? `, ${KIND_LABEL[cfg.kind]}` : ''}${locked ? ', locked' : done ? ', cleared' : ''}`}
                onClick={() => {
                  sfx.tap();
                  setScreen({ name: 'game', level: n });
                }}
              >
                <span className="level-tile__art">{locked ? <LockIcon /> : <LevelThumb n={n} size={72} locked={false} />}</span>
                <span>{n}</span>
                {cfg.kind !== 'classic' && <span className={`tag level-tile__tag tag--${cfg.kind}`}>{KIND_LABEL[cfg.kind]}</span>}
                {done && (
                  <span className="level-tile__done" aria-hidden="true">
                    <CheckIcon />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (screen.name === 'help') {
    return (
      <div className="page">
        <header className="hud">
          {backHome}
          <div className="status status--plain">
            <span className="status__text">
              <strong>How to play</strong>
              <span>Five quick steps</span>
            </span>
          </div>
          <span className="chip chip--ghost" aria-hidden="true" />
        </header>
        <HowToPlay
          repoUrl={REPO_URL}
          onPlay={() => {
            sfx.tap();
            setScreen({ name: 'game', level: unlocked });
          }}
        />
      </div>
    );
  }

  return (
    <div className="page home">
      <div className="home__top">
        <fieldset className="palettes">
          <legend className="visually-hidden">Color palette</legend>
          <div className="palettes__track" style={{ ['--n' as string]: PALETTES.length }}>
            {/* One ring slides to the chosen palette. */}
            <span
              className="palettes__thumb"
              aria-hidden="true"
              style={{ transform: `translateX(${PALETTES.findIndex((p) => p.id === saved.palette) * 100}%)` }}
            />
            {PALETTES.map((p) => (
              <label key={p.id} className="swatch" title={p.name}>
                <input
                  type="radio"
                  name="palette"
                  className="visually-hidden"
                  value={p.id}
                  checked={saved.palette === p.id}
                  onChange={() => {
                    sfx.tap();
                    setSaved((s) => ({ ...s, palette: p.id }));
                  }}
                />
                {/* The chip carries its own palette's tokens: page ring, board tile, accent dot. */}
                <span className="swatch__chip" data-palette={p.id} aria-hidden="true">
                  <span className="swatch__dot" />
                </span>
                <span className="visually-hidden">
                  {p.name}, {p.dark ? 'dark' : 'light'}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="home__settings">
          {canVibrate && (
            <button
              className="chip"
              aria-label="Vibrate when Nibblers eat"
              aria-pressed={saved.vibrate}
              onClick={() => {
                // A sample buzz on switching on, so players feel it works before a level.
                if (!saved.vibrate) navigator.vibrate(BUZZ_MS);
                setSaved((s) => ({ ...s, vibrate: !s.vibrate }));
              }}
            >
              <VibrateIcon on={saved.vibrate} />
            </button>
          )}
          {soundBtn}
        </div>
      </div>
      <div className="home__hero tile">
        <div className="home__critters" aria-hidden="true">
          <NibblerView color="var(--nib-hero-1)" left={3} mood="eating" size={64} />
          <NibblerView color="var(--nib-hero-2)" left={7} mood="idle" size={84} />
          <NibblerView color="var(--nib-hero-3)" left={5} mood="sleepy" size={64} />
        </div>
        <h1>Bitebit</h1>
        <p className="tagline">A cozy pixel-food puzzle. Free, open source, no ads.</p>
      </div>
      <div className="home__actions">
        <button
          className="btn btn--primary btn--big"
          onClick={() => {
            sfx.tap();
            setScreen({ name: 'game', level: unlocked });
          }}
        >
          {unlocked > 1 ? `Continue · Level ${unlocked}` : 'Play'}
        </button>
        <button className="btn" onClick={() => setScreen({ name: 'levels' })}>
          Levels
        </button>
        <button className="btn" onClick={() => setScreen({ name: 'help' })}>
          How to play
        </button>
        <a className="home__repo" href={REPO_URL} target="_blank" rel="noreferrer">
          <GitHubIcon />
          View source on GitHub
        </a>
      </div>
    </div>
  );
}
