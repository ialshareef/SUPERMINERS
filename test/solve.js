// Finds a full run of a level: walks to gem after gem, trying every step on a
// copy of the mine first, so that the path it returns never dies.
import { Mine, DIRS } from '../src/engine.js';

const copy = (mine) => structuredClone({ ...mine, events: [] });
const revive = (data) => {
  const mine = Object.assign(Object.create(Mine.prototype), structuredClone(data));
  mine.hero.cell = null;
  return mine;
};
const key = (m) => m.cells.map((c) => c ? c.kind[0] + c.kind.length + (c.falling ? '!' : '') : ' ').join('') + (m.tick % 2);

/** Steps from the hero to the nearest cell of a kind, going around walls and stones. */
function walkDistance({ cells, w, hero }, wanted) {
  const start = hero.y * w + hero.x;
  const dist = new Map([[start, 0]]);
  for (const i of dist.keys()) {
    if (cells[i]?.kind === wanted) return dist.get(i);
    if (i !== start && ['steel', 'brick', 'stone', 'exit'].includes(cells[i]?.kind)) continue;
    for (const n of [i - 1, i + 1, i - w, i + w]) if (!dist.has(n)) dist.set(n, dist.get(i) + 1);
  }
  return 999;
}

/** Shortest safe input list from this state to one more gem (or the exit). */
function nextGoal(start, limit) {
  const goal = (m) => m.state === 'won' || m.gems > start.gems;
  let layer = [{ data: copy(start), path: [] }];
  const seen = new Set();
  let visited = 0;
  while (layer.length) {
    const next = [];
    for (const { data, path } of layer) {
      for (const dir of [...Object.keys(DIRS), null]) {
        for (const action of dir ? [false, true] : [false]) {
          const m = revive(data);
          const before = m.gems;
          if (action) {
            // Only use the power where it differs from walking.
            const t = m.at(m.hero.x + DIRS[dir][0], m.hero.y + DIRS[dir][1]);
            if (t?.kind !== 'gem') continue;
          }
          m.step({ dir, action });
          if (m.state === 'dead') continue;
          const step = [...path, { dir, action }];
          if (goal(m)) {
            // Must also survive standing still or stepping away afterwards.
            const ok = m.state === 'won' || [null, ...Object.keys(DIRS)].some((d) => {
              const t = revive(copy(m));
              for (let i = 0; i < 3; i++) t.step({ dir: i ? null : d });
              return t.state !== 'dead';
            });
            if (ok) return { mine: m, path: step };
          }
          if (before !== m.gems) continue;
          const k = key(m);
          if (seen.has(k)) continue;
          seen.add(k);
          if (++visited > limit) return null;
          next.push({ data: copy(m), path: step });
        }
      }
    }
    // Keep the most promising states: closest to a gem, or to the open exit.
    const score = ({ data }) => walkDistance(data, data.exitOpen ? 'exit' : 'gem');
    layer = next.map((n) => [score(n), n]).sort((a, b) => a[0] - b[0]).slice(0, 40).map((n) => n[1]);
  }
  return null;
}

export function solve(level) {
  let mine = new Mine(level);
  const inputs = [];
  while (mine.state !== 'won') {
    const found = nextGoal(mine, 20000);
    if (!found) return { solved: false, inputs, mine };
    mine = found.mine;
    inputs.push(...found.path);
  }
  return { solved: true, inputs, mine };
}
