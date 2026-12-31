import { TILE, makeArt, pick } from './art.js';

const MAX_PARTICLES = 260;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.art = makeArt();
    this.particles = [];
    this.shake = 0;
    this.camera = null;
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
    this.canvas.width = w;
    this.canvas.height = h;
    // Whole-number zoom keeps pixels square. Aim to show about 11 x 10 cells at least.
    this.zoom = Math.max(1, Math.floor(Math.min(w / (11 * TILE), h / (9.5 * TILE))));
    this.camera = null;
  }

  /** Turn what just happened in the mine into sparks and dust. */
  react(events) {
    for (const { type, x, y } of events) {
      if (type === 'dig') this.burst(x, y, 7, ['#d06c3a', '#9d4229', '#e09255'], 1.4);
      if (type === 'gem') this.burst(x, y, 14, ['#5ff0d6', '#e6fff5', '#22b8b0'], 2, true);
      if (type === 'bonus') this.burst(x, y, 16, ['#ffc928', '#fff6dd'], 2, true);
      if (type === 'land') { this.burst(x, y + .45, 5, ['#a99aa6', '#7a6a7c'], 1); this.shake = Math.max(this.shake, 1); }
      if (type === 'trail') this.burst(x, y, 6, ['#e2483d', '#ffc928'], 1, true);
      if (type === 'boom') { this.burst(x, y, 46, ['#ffc928', '#e2483d', '#fff6dd', '#554558'], 4.5, true); this.shake = 4; }
    }
  }

  burst(x, y, count, colors, speed, glow = false) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
      this.particles.push({
        x: x + .5, y: y + .5, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - speed * .5,
        life: .3 + Math.random() * .4, color: colors[i % colors.length], size: 1 + (i % 3 === 0), glow,
      });
    }
    this.particles.splice(0, this.particles.length - MAX_PARTICLES);
  }

  /** part = how far we are into the current step, 0 to 1. dt = seconds since the last frame. */
  draw(mine, part, dt, time) {
    const { g, zoom, art } = this;
    const S = TILE * zoom;
    const { width: W, height: H } = this.canvas;
    const place = (cell, x, y) => {
      const t = Math.min(1, Math.max(0, (mine.tick - cell.movedAt + part) / cell.moveTicks));
      return [cell.fromX + (x - cell.fromX) * t, cell.fromY + (y - cell.fromY) * t, t < 1];
    };
    const [hx, hy, heroMoving] = place(mine.hero.cell, mine.hero.x, mine.hero.y);

    // Camera follows the hero, but never shows past the edge if the mine is larger than the view.
    const aim = (pos, view, size) => view >= size ? (size - view) / 2 : Math.min(size - view, Math.max(0, pos - view / 2));
    const cx = aim((hx + .5) * S, W, mine.w * S), cy = aim((hy + .5) * S, H, mine.h * S);
    if (!this.camera) this.camera = { x: cx, y: cy };
    const ease = 1 - Math.exp(-dt * 9);
    this.camera.x += (cx - this.camera.x) * ease;
    this.camera.y += (cy - this.camera.y) * ease;
    this.shake = Math.max(0, this.shake - dt * 14);
    const jolt = calm.matches ? 0 : this.shake * zoom * .6;
    const ox = Math.round(-this.camera.x + (Math.random() - .5) * jolt);
    const oy = Math.round(-this.camera.y + (Math.random() - .5) * jolt);

    this.heroHeight = (oy + (hy + .5) * S) / H; // 0 = top of the view, 1 = bottom

    g.imageSmoothingEnabled = false;
    g.fillStyle = '#4a2b4d';
    g.fillRect(0, 0, W, H);
    const put = (img, x, y) => g.drawImage(img, Math.round(ox + x * S), Math.round(oy + y * S), S, S);
    const x0 = Math.floor(-ox / S), x1 = Math.ceil((W - ox) / S);
    const y0 = Math.floor(-oy / S), y1 = Math.ceil((H - oy) / S);

    const actors = [], lights = [];
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const cell = mine.at(x, y);
        const kind = cell?.kind;
        if (kind === 'steel') { put(pick(art.steel, x, y), x, y); continue; }
        if (kind === 'brick') { put(art.brick, x, y); continue; }
        if (kind === 'dirt') { put(pick(art.dirt, x, y), x, y); this.edges(mine, x, y, ox, oy, S); continue; }
        put(pick(art.cave, x, y), x, y);
        if (mine.at(x, y - 1) && mine.at(x, y - 1).kind !== 'boom') {
          g.fillStyle = 'rgba(15,5,20,.45)';
          g.fillRect(ox + x * S, oy + y * S, S, 3 * zoom);
        }
        if (cell) actors.push([cell, x, y]);
      }
    }
    for (const [cell, x, y] of actors) {
      if (cell === mine.hero.cell) continue;
      let [ax, ay] = place(cell, x, y);
      switch (cell.kind) {
        case 'stone': put(art.stone, ax, ay); break;
        case 'gem': {
          put(art.gem, ax, ay);
          const glint = (time * .9 + x * .37 + y * .21) % 2;
          if (glint < .25) this.spark(ox + (ax + .35) * S, oy + (ay + .3) * S, zoom);
          lights.push([ax, ay, 1.3, 'rgba(95,240,214,.16)']);
          break;
        }
        case 'ghost': case 'goldGhost':
          ay += calm.matches ? 0 : Math.sin(time * 5 + cell.id) * .06;
          put(art[cell.kind], ax, ay);
          lights.push([ax, ay, 1.8, cell.kind === 'ghost' ? 'rgba(200,170,255,.2)' : 'rgba(255,200,70,.24)']);
          break;
        case 'fireball': put(art.fire, ax, ay); lights.push([ax, ay, 3, 'rgba(255,150,40,.45)']); break;
        case 'fireBonus': put(art.fire, ax, ay); lights.push([ax, ay, 1.6, 'rgba(255,150,40,.25)']); break;
        case 'clock': put(art.clock, ax, ay); break;
        case 'exit':
          put(mine.exitOpen ? art.exitOpen : art.exitShut, ax, ay);
          if (mine.exitOpen) lights.push([ax, ay, 3 + (calm.matches ? 0 : Math.sin(time * 5) * .4), 'rgba(255,230,140,.5)']);
          break;
        case 'boom': {
          const age = 1 - Math.max(0, (cell.until - mine.tick - part) / mine.rules.boomTicks);
          const size = S * (.55 + age * .5);
          g.globalAlpha = 1 - age * .8;
          g.fillStyle = age < .3 ? '#fff6dd' : age < .65 ? '#ffc928' : '#e2483d';
          g.beginPath();
          g.arc(ox + (x + .5) * S, oy + (y + .5) * S, size / 2, 0, 7);
          g.fill();
          g.globalAlpha = 1;
          lights.push([x, y, 2, 'rgba(255,170,60,.2)']);
        }
      }
    }
    if (mine.state !== 'dead') {
      const set = art.hero[mine.hero.facing];
      const pose = mine.hero.busy ? 'act' : heroMoving && Math.floor(time * 9) % 2 ? 'walk' : 'stand';
      const bob = !heroMoving && !calm.matches ? Math.sin(time * 3) * .03 : 0;
      put(set[pose], hx, hy + bob);
    }
    this.sparks(dt, ox, oy, S);
    this.light(ox, oy, S, hx, hy, lights);
  }

  /** Shade the rim of the ground where it meets a tunnel. */
  edges(mine, x, y, ox, oy, S) {
    const { g, zoom } = this;
    const open = (dx, dy) => { const c = mine.at(x + dx, y + dy); return !c || !['dirt', 'steel', 'brick'].includes(c.kind); };
    const X = ox + x * S, Y = oy + y * S, rim = 2 * zoom;
    if (open(0, -1)) { g.fillStyle = '#eb9a5a'; g.fillRect(X, Y, S, zoom); }
    if (open(0, 1)) { g.fillStyle = '#7c2f24'; g.fillRect(X, Y + S - rim, S, rim); }
    if (open(-1, 0)) { g.fillStyle = '#d97a45'; g.fillRect(X, Y, zoom, S); }
    if (open(1, 0)) { g.fillStyle = '#7c2f24'; g.fillRect(X + S - zoom, Y, zoom, S); }
  }

  spark(x, y, z) {
    this.g.fillStyle = '#ffffff';
    this.g.fillRect(x - 2 * z, y, 5 * z, z);
    this.g.fillRect(x, y - 2 * z, z, 5 * z);
  }

  sparks(dt, ox, oy, S) {
    const { g, zoom } = this;
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) {
      p.vy += dt * 9;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      g.fillStyle = p.color;
      g.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
      g.fillRect(ox + p.x * S, oy + p.y * S, p.size * zoom, p.size * zoom);
    }
    g.globalCompositeOperation = 'source-over';
  }

  /** Helmet lamp: the far corners of the mine are dimmer; gems and fire glow. */
  light(ox, oy, S, hx, hy, lights) {
    const { g } = this;
    const { width: W, height: H } = this.canvas;
    const X = ox + (hx + .5) * S, Y = oy + (hy + .5) * S;
    const dark = g.createRadialGradient(X, Y, S * 2, X, Y, S * 9);
    dark.addColorStop(0, 'rgba(24,8,32,0)');
    dark.addColorStop(1, 'rgba(24,8,32,.5)');
    g.fillStyle = dark;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, color] of [[hx, hy, 3.2, 'rgba(255,214,120,.16)'], ...lights]) {
      const lx = ox + (x + .5) * S, ly = oy + (y + .5) * S, R = r * S;
      const glow = g.createRadialGradient(lx, ly, 0, lx, ly, R);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = glow;
      g.fillRect(lx - R, ly - R, R * 2, R * 2);
    }
    g.globalCompositeOperation = 'source-over';
  }
}
