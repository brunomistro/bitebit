import { useEffect, useState } from 'react';
import { Game } from './components/Game';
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
      </div>
    </div>
  );
}
