import { useCallback, useEffect, useState } from 'react';
import { Game } from './components/Game';
import { NibblerView } from './components/NibblerView';
import { SpriteThumb } from './components/SpriteThumb';
import { BackIcon, CheckIcon, GitHubIcon, LockIcon, SoundIcon } from './components/Icons';
import { HANDMADE_LEVELS, levelConfig } from './game/levels';
import { load, save, type Saved } from './storage';
import { applyPalette, PALETTES } from './palettes';
import { setSoundEnabled, sfx } from './audio';
import { devUnlocked } from './dev/fixtures';

type Screen = { name: 'home' } | { name: 'levels' } | { name: 'game'; level: number } | { name: 'about' };

const REPO_URL = 'https://github.com/brunomistro/bitebit';

export default function App() {
  const [saved, setSaved] = useState<Saved>(load);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });

  useEffect(() => {
    save(saved);
    setSoundEnabled(saved.sound);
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
            const cfg = levelConfig(n);
            return (
              <button
                key={n}
                ref={n === unlocked ? scrollToCurrent : undefined}
                className={`level-tile ${locked ? 'level-tile--locked' : ''}`}
                disabled={locked}
                aria-label={locked ? `Level ${n}, locked` : `Level ${n}, ${cfg.sprite.name}${done ? ', cleared' : ''}`}
                onClick={() => {
                  sfx.tap();
                  setScreen({ name: 'game', level: n });
                }}
              >
                <span className="level-tile__art">{locked ? <LockIcon /> : <SpriteThumb sprite={cfg.sprite} size={72} />}</span>
                <span>{n}</span>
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

  if (screen.name === 'about') {
    return (
      <div className="page">
        <header className="hud">
          {backHome}
          <div className="status status--plain">
            <span className="status__text">
              <strong>About</strong>
              <span>How to play</span>
            </span>
          </div>
          <span className="chip chip--ghost" aria-hidden="true" />
        </header>
        <div className="about">
          <h2>How to play</h2>
          <ol>
            <li>Tap a queue to send its front Nibbler to a waiting slot.</li>
            <li>Nibblers eat pixels of their own color, but only pixels touching the outside of the picture.</li>
            <li>The number is how many pixels a Nibbler still wants. Once full, it leaves and frees its slot.</li>
            <li>If every slot is full and nobody can reach their food, you're jammed. Plan which color to send first!</li>
          </ol>
          <h2>Free forever</h2>
          <p>
            Bitebit is free and open-source software under the MIT license. No ads, no tracking, no in-app purchases,
            no accounts. Progress is stored only on your device.
          </p>
          <p>
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              Source code
            </a>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page home">
      <div className="home__top">
        <fieldset className="palettes">
          <legend className="visually-hidden">Color palette</legend>
          <div className="palettes__track">
            {/* One ring slides to the chosen palette. */}
            <span
              className="palettes__thumb"
              aria-hidden="true"
              style={{ transform: `translateX(${PALETTES.findIndex((p) => p.id === saved.palette) * 38}px)` }}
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
        {soundBtn}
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
        <button className="btn" onClick={() => setScreen({ name: 'about' })}>
          How to play &amp; about
        </button>
        <a className="home__repo" href={REPO_URL} target="_blank" rel="noreferrer">
          <GitHubIcon />
          View source on GitHub
        </a>
      </div>
    </div>
  );
}
