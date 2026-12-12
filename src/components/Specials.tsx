import type { ReactNode } from 'react';
import { keysFree, type GameState, type Nibbler } from '../game/engine';
import type { Special } from '../game/levels';
import { CrateIcon, IceIcon, LinkIcon, LockIcon, SwapIcon } from './Icons';

/** Each special Nibbler's name, badge icon and one-line rule (game hint and How to play). */
export const SPECIAL_INFO: Record<Special, { name: string; icon: ReactNode; rule: string }> = {
  ice: { name: 'Frozen', icon: <IceIcon />, rule: 'Frozen Nibblers thaw as you send others.' },
  link: { name: 'Linked', icon: <LinkIcon />, rule: 'Linked Nibblers leave together: both on top, two free slots.' },
  crate: { name: 'Crate', icon: <CrateIcon />, rule: 'A crate hides Nibblers and lets them out one at a time.' },
  swap: { name: 'Swap', icon: <SwapIcon />, rule: 'Swap pairs trade places every time you send a Nibbler.' },
  lock: { name: 'Locked', icon: <LockIcon />, rule: 'Eat the keys in the picture to open the lock.' },
};

/** A queue's tiles, top first. The Nibblers still in a crate (all but the head) fold into one tile with their count. */
export function queueTiles(col: Nibbler[]): { at: number; inCrate: number }[] {
  const tiles: { at: number; inCrate: number }[] = [];
  col.forEach((n, i) => {
    const last = tiles[tiles.length - 1];
    if (last?.inCrate && col[last.at].crate === n.crate) last.inCrate++;
    else tiles.push({ at: i, inCrate: i > 0 && n.crate !== undefined ? 1 : 0 });
  });
  return tiles;
}

/**
 * The badge on the Nibbler at `col[i]`: what holds it back and for how long, or which
 * pair it is in. [kind, text on the badge, words for screen readers], or null.
 */
export function badgeOf(s: GameState, col: Nibbler[], i: number, linkIds: number[]): [Special, string, string] | null {
  const n = col[i];
  const thaw = n.ice === undefined ? 0 : n.ice - s.taps;
  if (thaw > 0) return ['ice', `${thaw}`, `frozen for ${thaw} more sends`];
  const keys = n.lock === undefined ? 0 : n.lock - keysFree(s.board);
  if (keys > 0) return ['lock', `${keys}`, `locked until ${keys} more keys are eaten`];
  if (n.link !== undefined) {
    const pair = String.fromCharCode(65 + linkIds.indexOf(n.link)); // A, B, C…
    return ['link', pair, `linked pair ${pair}`];
  }
  if (n.swap !== undefined && (col[i - 1]?.swap === n.swap || col[i + 1]?.swap === n.swap)) {
    return ['swap', '', 'in a swap pair'];
  }
  return null;
}
