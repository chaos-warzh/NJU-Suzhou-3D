// Where the player can stand: not in water, walls or tree trunks.
import { bAt, deckAt, heightAt, inMap, solid, waterAt } from './core.js';

const CELL = 6;
const BODY = [
  [0.38, 0],
  [-0.38, 0],
  [0, 0.38],
  [0, -0.38],
];

export function makeCollision(treeList) {
  const cellKey = (i, j) => i * 4096 + j;
  const treesByCell = new Map();
  for (const tree of treeList) {
    const key = cellKey(Math.floor(tree[0] / CELL), Math.floor(tree[1] / CELL));
    if (treesByCell.has(key)) treesByCell.get(key).push(tree);
    else treesByCell.set(key, [tree]);
  }

  /** Is there a tree trunk within the given distance? */
  function trunk(x, z, distance) {
    const i = Math.floor(x / CELL);
    const j = Math.floor(z / CELL);
    for (let di = -1; di < 2; di++)
      for (let dj = -1; dj < 2; dj++)
        for (const [tx, tz] of treesByCell.get(cellKey(i + di, j + dj)) || [])
          if (Math.hypot(tx - x, tz - z) < distance) return true;
    return false;
  }

  function free(x, z) {
    if (!inMap(x, z, 3)) return false;
    const onDeck = deckAt(x, z) !== null;
    if (!onDeck && (waterAt(x, z) > 0.35 || solid(x, z))) return false;
    if (trunk(x, z, 0.42)) return false;
    if (onDeck) return true;
    return BODY.every(([dx, dz]) => {
      const roof = bAt(x + dx, z + dz);
      return !(roof > 0 && roof > heightAt(x, z) + 1.5);
    });
  }

  /** The first free place in growing circles around a point, or null. */
  function findFree(x, z, { radius, step }) {
    for (let r = 0; r < radius; r += step)
      for (let k = 0; k < 12; k++) {
        const place = [x + Math.cos(k * 0.52) * r, z + Math.sin(k * 0.52) * r];
        if (free(...place)) return place;
      }
    return null;
  }

  return { free, trunk, findFree };
}
