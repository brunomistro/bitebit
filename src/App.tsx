import { useEffect, useState } from 'react';
import { Game, KIND_LABEL } from './components/Game';
import { NibblerView } from './components/NibblerView';
import { SpriteThumb } from './components/SpriteThumb';
import { HANDMADE_LEVELS, levelConfig } from './game/levels';
import { load, save, type Saved } from './storage';
import { setSoundEnabled, sfx } from './audio';

type Screen = { name: 'home' } | { name: 'levels' } | { name: 'game'; level: number } | { name: 'about' };

const REPO_URL = 'https://github.com/brunomistro/bitebit';

export default function App() {
  const [saved, setSaved] = useState<Saved>(load);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });

  useEffect(() => {
    save(saved);
    setSoundEnabled(saved.sound);
  }, [saved]);

  const soundBtn = (
    <button
      className="icon-btn"
      aria-label={saved.sound ? 'Mute sound' : 'Unmute sound'}
      onClick={() => setSaved((s) => ({ ...s, sound: !s.sound }))}
    >
      {saved.sound ? '🔊' : '🔇'}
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
    const count = Math.max(HANDMADE_LEVELS * 2, saved.unlocked + 6);
    return (
      <div className="page">
        <header className="topbar">
          <button className="icon-btn" onClick={() => setScreen({ name: 'home' })} aria-label="Home">
            ‹
          </button>
          <div className="topbar__title">
            <strong>Levels</strong>
          </div>
          {soundBtn}
        </header>
        <div className="level-grid">
          {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
            const locked = n > saved.unlocked;
            const cfg = levelConfig(n);
            return (
              <button
                key={n}
                className={`level-tile ${locked ? 'level-tile--locked' : ''} ${n < saved.unlocked ? 'level-tile--done' : ''}`}
                disabled={locked}
                onClick={() => {
                  sfx.tap();
                  setScreen({ name: 'game', level: n });
                }}
              >
                <SpriteThumb sprite={cfg.sprite} size={48} locked={locked} />
                {cfg.kind !== 'classic' && <i className={`tile-tag tag--${cfg.kind}`}>{KIND_LABEL[cfg.kind]}</i>}
                <span>{locked ? '🔒' : n}</span>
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
        <header className="topbar">
          <button className="icon-btn" onClick={() => setScreen({ name: 'home' })} aria-label="Home">
            ‹
          </button>
          <div className="topbar__title">
            <strong>About</strong>
          </div>
          <span className="icon-btn" />
        </header>
        <div className="about">
          <h2>How to play</h2>
          <ol>
            <li>Tap a column to send its top Nibbler to a waiting slot.</li>
            <li>Nibblers eat pixels of their own color, but only pixels touching the outside of the picture.</li>
            <li>The number is how many pixels a Nibbler still wants. Once full, it leaves and frees its slot.</li>
            <li>If every slot is full and nobody can reach their food, you're jammed. Plan which color to send first!</li>
            <li>
              After the tutorial, every level is a brand-new food picture. Watch for <b>Snack</b> levels (a breather),{' '}
              <b>Feast</b> levels (big and tricky) and <b>Mystery</b> levels, where only the front Nibbler of each column is visible.
            </li>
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
      <div className="home__top">{soundBtn}</div>
      <div className="home__hero">
        <div className="home__critters">
          <NibblerView color="#e5484d" left={3} mood="eating" size={64} />
          <NibblerView color="#f5b82e" left={7} mood="idle" size={84} />
          <NibblerView color="#46a758" left={5} mood="sleepy" size={64} />
        </div>
        <h1>Bitebit</h1>
        <p className="tagline">A cozy pixel-food puzzle. Free, open source, no ads.</p>
      </div>
      <div className="home__actions">
        <button
          className="btn btn--primary btn--big"
          onClick={() => {
            sfx.tap();
            setScreen({ name: 'game', level: saved.unlocked });
          }}
        >
          {saved.unlocked > 1 ? `Continue · Level ${saved.unlocked}` : 'Play'}
        </button>
        <button className="btn" onClick={() => setScreen({ name: 'levels' })}>
          Levels
        </button>
        <button className="btn" onClick={() => setScreen({ name: 'about' })}>
          How to play &amp; about
        </button>
        <a className="home__repo" href={REPO_URL} target="_blank" rel="noreferrer">
          <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" fill="currentColor">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
          View source on GitHub
        </a>
      </div>
    </div>
  );
}
