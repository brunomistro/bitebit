import { useEffect, useRef, useState } from 'react';
import { levelConfig } from '../game/levels';
import { SpriteThumb } from './SpriteThumb';

/**
 * A level's picture, generated only once its tile scrolls near the screen.
 * The level grid can list hundreds of levels; generating every picture up
 * front would freeze the screen on low-end phones.
 */
export function LevelThumb({ n, size, locked }: { n: number; size: number; locked: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="level-thumb" style={{ width: size, height: size }}>
      {visible && <SpriteThumb sprite={levelConfig(n).sprite} size={size} locked={locked} />}
    </div>
  );
}
