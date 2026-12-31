import test from 'node:test';
import assert from 'node:assert/strict';
import { Mine } from '../src/engine.js';
import { LEVELS } from '../src/levels.js';
import { solve } from './solve.js';

const mine = (map, extra = {}) => new Mine({ map, need: 1, seconds: 60, ...extra });
const run = (m, ...steps) => { for (const s of steps) m.step(typeof s === 'string' ? { dir: s } : s ?? {}); return m; };
const kind = (m, x, y) => m.at(x, y)?.kind ?? null;

test('digging moves the hero and clears the ground', () => {
  const m = run(mine(['#####', '#P..#', '#####']), 'right');
  assert.equal(m.hero.x, 2);
  assert.equal(kind(m, 1, 1), null);
});

test('the power key collects a gem without moving', () => {
  const m = run(mine(['#####', '#P*E#', '#####']), { dir: 'right', action: true });
  assert.equal(m.hero.x, 1);
  assert.equal(m.gems, 1);
  assert.ok(m.exitOpen);
});

test('the exit stays shut until enough gems are collected', () => {
  const m = run(mine(['#####', '#*PE#', '#####']), 'right');
  assert.equal(m.state, 'play');
  run(m, 'left', 'right', 'right');
  assert.equal(m.state, 'won');
});

test('a stone rests on the hero but kills once it is falling', () => {
  const still = run(mine(['####', '#o.#', '#P.#', '####']), null, null, null);
  assert.equal(still.state, 'play');
  const fall = run(mine(['####', '#o.#', '#..#', '#P.#', '####']), 'up', 'down', null, null);
  assert.equal(fall.state, 'dead');
  assert.equal(fall.cause, 'stone');
});

test('stones slide off stones and walls, but not off ground', () => {
  const end = (under) => kind(run(mine(['######', '# o P#', `# ${under}  #`, '######']), null, null, null), 1, 2);
  assert.equal(end('o'), 'stone');
  assert.equal(end('='), 'stone');
  assert.equal(end('.'), null);
});

test('stones can be pushed sideways into free space only', () => {
  const m = run(mine(['######', '#Po  #', '######']), 'right', 'right');
  assert.equal(kind(m, 3, 1), 'stone');
  assert.equal(m.hero.x, 2);
  assert.equal(run(mine(['#####', '#Po.#', '#####']), 'right', 'right', 'right').hero.x, 1);
});

test('the power key pushes a stone only when the cell behind it is free', () => {
  const push = { dir: 'right', action: true };
  const m = run(mine(['######', '#Po .#', '######']), push);
  assert.equal(kind(m, 3, 1), 'stone');
  assert.equal(m.hero.x, 1, 'the hero stays in place');
  run(m, 'right', push);
  assert.equal(kind(m, 3, 1), 'stone', 'ground behind it blocks the push');
});

test('a stone dropped on a golden ghost leaves gems', () => {
  const m = mine(['#####', '# o #', '#   #', '#=G=#', '#===#', '#P..#', '#####']);
  run(m, ...Array(4).fill(null));
  assert.equal(m.score, 50);
  run(m, ...Array(3).fill(null));
  assert.ok(m.cells.filter((c) => c?.kind === 'gem').length >= 6);
});

test('touching a ghost costs the life', () => {
  assert.equal(run(mine(['#####', '#P g#', '#####']), null, null, null, null).cause, 'ghost');
});

test('a fireball rolls and breaks a brick wall without hurting its shooter', () => {
  const m = mine(['########', '#Po  =*#', '########']);
  run(m, { dir: 'right', action: true });
  assert.equal(kind(m, 3, 1), 'stone', 'without the bonus it is only pushed');
  run(m, 'right');
  m.fire = 1;
  run(m, { dir: 'right', action: true }, ...Array(9).fill(null));
  assert.equal(kind(m, 5, 1), null);
  assert.equal(m.state, 'play');
  assert.equal(m.fire, 0);
});

test('running out of time ends the attempt', () => {
  assert.equal(run(mine(['###', '#P#', '###'], { seconds: 0.2 }), null, null, null).cause, 'time');
});

test('the mine notices when too few gems are left', () => {
  assert.ok(mine(['####', '#P*#', '####'], { need: 2 }).hopeless);
  assert.ok(!mine(['####', '#P*#', '####']).hopeless);
});

for (const level of LEVELS) {
  test(`${level.name}: well formed and can be finished in time`, () => {
    assert.ok(level.map.every((r) => r.length === level.map[0].length));
    const { solved, inputs, mine: end } = solve(level);
    assert.ok(solved, `stuck with ${end.gems} gems`);
    const replay = new Mine(level);
    for (const i of inputs) replay.step(i);
    assert.equal(replay.state, 'won');
    console.log(`finished in ${inputs.length} steps, ${replay.secondsLeft}s left`);
  });
}
