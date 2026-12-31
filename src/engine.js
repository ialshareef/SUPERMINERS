// The mine itself: a deterministic, step-by-step simulation with no drawing,
// sound or clock in it, so it can be tested and replayed exactly.
import { RULES } from './rules.js';

export const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const CLOCKWISE = ['up', 'right', 'down', 'left'];
const KINDS = {
  '#': 'steel', '=': 'brick', '.': 'dirt', 'o': 'stone', '*': 'gem', 'g': 'ghost',
  'G': 'goldGhost', 'F': 'fireBonus', 'c': 'clock', 'P': 'hero', 'E': 'exit',
};
const heavy = (c) => c?.kind === 'stone' || c?.kind === 'gem';
const isGhost = (c) => c?.kind === 'ghost' || c?.kind === 'goldGhost';

export class Mine {
  constructor(level, rules = RULES) {
    this.rules = rules;
    this.w = level.map[0].length;
    this.h = level.map.length;
    this.need = level.need;
    this.ticksLeft = Math.round((level.seconds * 1000) / rules.tickMs);
    this.tick = 0;
    this.gems = 0;
    this.fire = 0;
    this.score = 0;
    this.state = 'play'; // play, dead, won
    this.cause = null;
    this.exitOpen = false;
    this.events = [];
    let id = 0;
    this.cells = level.map.flatMap((row, y) => [...row].map((ch, x) => {
      if (ch === ' ') return null;
      const cell = { id: id++, kind: KINDS[ch], fromX: x, fromY: y, movedAt: -9, moveTicks: 1 };
      if (isGhost(cell)) cell.dir = 'left';
      if (cell.kind === 'hero') this.hero = { x, y, facing: 'right', cell, push: 0, busy: null };
      return cell;
    }));
  }

  get secondsLeft() { return Math.ceil((this.ticksLeft * this.rules.tickMs) / 1000); }
  at(x, y) { return this.inside(x, y) ? this.cells[y * this.w + x] : { kind: 'steel' }; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, cell) { this.cells[y * this.w + x] = cell; }
  emit(type, x, y, extra) { this.events.push({ type, x, y, ...extra }); }

  move(x, y, nx, ny, moveTicks = 1) {
    const cell = this.at(x, y);
    this.set(x, y, null);
    this.set(nx, ny, cell);
    Object.assign(cell, { fromX: x, fromY: y, movedAt: this.tick, moveTicks });
    return cell;
  }

  /** Advance one step. input = { dir: 'left'|'right'|'up'|'down'|null, action: boolean } */
  step(input = {}) {
    if (this.state === 'won') return;
    this.tick++;
    if (this.state === 'play') {
      this.stepHero(input);
      if (this.state === 'play' && --this.ticksLeft <= 0) this.kill('time');
    }
    if (this.state === 'won') return;
    // Bottom to top, so a column of stones falls together.
    for (let y = this.h - 1; y >= 0; y--) {
      for (let x = 0; x < this.w; x++) {
        const cell = this.at(x, y);
        if (!cell || cell.movedAt === this.tick) continue;
        if (heavy(cell)) this.stepHeavy(cell, x, y);
        else if (isGhost(cell)) this.stepGhost(cell, x, y);
        else if (cell.kind === 'fireball') this.stepFireball(cell, x, y);
        else if (cell.kind === 'boom' && this.tick >= cell.until) this.endBoom(cell, x, y);
      }
    }
  }

  stepHero({ dir, action }) {
    const hero = this.hero;
    hero.busy = null;
    if (!dir) { hero.push = 0; return; }
    if (dir === 'left' || dir === 'right') hero.facing = dir;
    const [dx, dy] = DIRS[dir];
    const x = hero.x + dx, y = hero.y + dy;
    const target = this.at(x, y);
    if (action) { hero.push = 0; this.act(target, x, y, dir); return; }

    if (target?.kind === 'stone') {
      if (dy !== 0 || target.falling || this.at(x + dx, y)) { hero.push = 0; return; }
      hero.busy = 'push';
      if (++hero.push < this.rules.pushTicks) return;
      this.move(x, y, x + dx, y);
      this.emit('push', x, y);
    } else if (isGhost(target) || target?.kind === 'boom' || target?.kind === 'fireball') {
      this.kill('ghost');
      return;
    } else if (target?.kind === 'exit') {
      if (this.exitOpen) this.win();
      return;
    } else if (target && !this.take(target, x, y)) {
      hero.push = 0;
      return;
    }
    hero.push = 0;
    this.move(hero.x, hero.y, x, y);
    hero.x = x;
    hero.y = y;
  }

  /** Use the hero's power on a neighbouring cell without moving. */
  act(target, x, y, dir) {
    this.hero.busy = 'act';
    if (!target) return;
    if (target.kind === 'stone' && this.fire > 0 && DIRS[dir][1] === 0) {
      this.fire--;
      Object.assign(target, { kind: 'fireball', dir, falling: false });
      this.emit('ignite', x, y);
    } else if (target.kind === 'stone') {
      // Without a fireball, the power shoves the stone one cell if there is room behind it.
      const [dx, dy] = DIRS[dir];
      if (dy !== 0 || target.falling || this.at(x + dx, y)) return;
      this.move(x, y, x + dx, y);
      this.emit('push', x, y);
    } else this.take(target, x, y);
  }

  /** Dig or collect a cell. Returns false when it cannot be removed. */
  take(target, x, y) {
    switch (target.kind) {
      case 'dirt': this.emit('dig', x, y); break;
      case 'gem':
        this.gems++;
        this.score += this.rules.points.gem;
        this.emit('gem', x, y);
        break;
      case 'fireBonus': this.fire++; this.emit('bonus', x, y); break;
      case 'clock':
        this.ticksLeft += Math.round((this.rules.clockSeconds * 1000) / this.rules.tickMs);
        this.emit('bonus', x, y);
        break;
      default: return false;
    }
    this.set(x, y, null);
    if (target.kind === 'gem' && this.gems === this.need) {
      if (this.rules.exitDoor) { this.exitOpen = true; this.emit('open', x, y); } else this.win();
    }
    return true;
  }

  stepHeavy(cell, x, y) {
    const below = this.at(x, y + 1);
    if (!below) {
      this.move(x, y, x, y + 1);
      cell.falling = true;
      return;
    }
    if (cell.falling && below.kind === 'hero') { this.kill('stone'); return; }
    if (cell.falling && isGhost(below)) { this.killGhost(below, x, y + 1); return; }
    // A falling neighbour is about to leave, so wait instead of sliding off it.
    const slippery = (heavy(below) && !below.falling) ||
      (this.rules.rollOffWalls && (below.kind === 'brick' || below.kind === 'steel'));
    if (slippery) {
      for (const dx of [-1, 1]) {
        if (this.at(x + dx, y) || this.at(x + dx, y + 1)) continue;
        this.move(x, y, x + dx, y);
        cell.falling = true;
        return;
      }
    }
    if (cell.falling) {
      cell.falling = false;
      this.emit('land', x, y, { kind: cell.kind });
    }
  }

  stepGhost(cell, x, y) {
    if (this.tick % this.rules.ghostTicks) return;
    const i = CLOCKWISE.indexOf(cell.dir);
    const turns = this.rules.ghostFollowsWall ? [3, 0, 1, 2] : [0, 2];
    for (const turn of turns) {
      const dir = CLOCKWISE[(i + turn) % 4];
      const nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
      const target = this.at(nx, ny);
      if (target?.kind === 'hero') { cell.dir = dir; this.kill('ghost'); return; }
      if (target) continue;
      cell.dir = dir;
      this.move(x, y, nx, ny, this.rules.ghostTicks);
      return;
    }
  }

  stepFireball(cell, x, y) {
    const nx = x + DIRS[cell.dir][0];
    const target = this.at(nx, y);
    if (!target) { this.move(x, y, nx, y); this.emit('trail', x, y); return; }
    this.set(x, y, null);
    if (target.kind === 'steel' || target.kind === 'exit') { this.emit('land', x, y, { kind: 'stone' }); return; }
    if (isGhost(target)) this.killGhost(target, nx, y);
    else this.explode(nx, y);
  }

  killGhost(ghost, x, y) {
    this.score += this.rules.points.ghost;
    this.explode(x, y, ghost.kind === 'goldGhost' ? 'gem' : null);
  }

  explode(cx, cy, leaves = null) {
    this.emit('boom', cx, cy);
    const chain = [];
    let caughtHero = false;
    for (let y = cy - 1; y <= cy + 1; y++) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        const cell = this.at(x, y);
        if (cell?.kind === 'steel' || cell?.kind === 'exit') continue;
        if (cell?.kind === 'boom' && cell.leaves) continue;
        if (cell?.kind === 'hero') caughtHero = true;
        if (isGhost(cell) && !(x === cx && y === cy)) chain.push([cell, x, y]);
        this.set(x, y, {
          id: -1, kind: 'boom', leaves, until: this.tick + this.rules.boomTicks,
          fromX: x, fromY: y, movedAt: this.tick, moveTicks: 1,
        });
      }
    }
    if (caughtHero && this.state === 'play') this.die('boom');
    for (const [ghost, x, y] of chain) this.killGhost(ghost, x, y);
  }

  endBoom(cell, x, y) {
    this.set(x, y, cell.leaves
      ? { id: 10000 + this.tick * 1000 + y * this.w + x, kind: cell.leaves, fromX: x, fromY: y, movedAt: this.tick, moveTicks: 1 }
      : null);
  }

  kill(cause) {
    if (this.state !== 'play') return;
    this.die(cause);
    this.explode(this.hero.x, this.hero.y);
  }

  die(cause) {
    this.state = 'dead';
    this.cause = cause;
    this.emit('die', this.hero.x, this.hero.y);
  }

  win() {
    this.state = 'won';
    this.score += this.secondsLeft * this.rules.points.second;
    this.emit('win', this.hero.x, this.hero.y);
  }

  /** True when too few gems are left in the mine to open the exit. */
  get hopeless() {
    let possible = this.gems;
    for (const c of this.cells) {
      if (c?.kind === 'gem' || c?.leaves === 'gem') possible++;
      else if (c?.kind === 'goldGhost') possible += 9;
    }
    return !this.exitOpen && possible < this.need;
  }
}
