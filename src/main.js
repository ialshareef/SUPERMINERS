import { RULES } from './rules.js';
import { LEVELS } from './levels.js';
import { Mine } from './engine.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { play, setMuted, unlock } from './audio.js';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return localStorage.getItem('mine.' + k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem('mine.' + k, v); } catch { /* private mode */ } },
};
const CAUSES = {
  stone: 'سقطت عليك صخرة أو جوهرة',
  ghost: 'أمسك بك الشبح',
  boom: 'كنت قريبًا من الانفجار',
  time: 'انتهى الوقت',
  restart: 'بدأت المرحلة من جديد',
};

const level = LEVELS[0];
const renderer = new Renderer($('view'));
let mine = new Mine(level);
let mode = 'title'; // title, play, paused, over, won
let lives = RULES.lives;
let left = 0;       // milliseconds not yet played
let afterlife = 0;  // steps since the hero died
let notice = null;  // { text, until }
let muted = store.get('muted') === '1';

const input = new Input({
  pad: $('pad'), action: $('action'),
  active: () => mode === 'play',
  onArm: (on) => $('action').classList.toggle('armed', on),
});

function put(id, text) { const el = $(id); if (el.textContent !== String(text)) el.textContent = text; }

function load() {
  mine = new Mine(level);
  left = afterlife = 0;
  input.reset();
  renderer.camera = null;
}

function show(next, { title, text, button } = {}) {
  mode = next;
  input.reset();
  document.body.dataset.mode = next;
  $('panel').hidden = next === 'play';
  if (next === 'play') { $('go').blur(); return; }
  put('title', title);
  put('text', text);
  put('go', button);
  $('help').hidden = next === 'won' || next === 'over';
  $('go').focus({ preventScroll: true });
}

function loseLife(cause) {
  lives--;
  if (lives <= 0) {
    show('over', { title: 'انتهت المحاولات', text: `${CAUSES[cause]}. جمعت ${mine.gems} من ${mine.need} جوهرة.`, button: 'العب من جديد' });
    return;
  }
  load();
  notice = { text: CAUSES[cause], until: performance.now() + 2200 };
}

function go() {
  unlock();
  if (mode === 'over' || mode === 'won') { lives = RULES.lives; load(); }
  show('play');
}
function pause() {
  if (mode === 'play') show('paused', { title: 'توقف مؤقت', text: 'المنجم في انتظارك.', button: 'أكمل' });
}

$('go').addEventListener('click', go);
$('pause').addEventListener('click', () => (mode === 'paused' ? go() : pause()));
$('restart').addEventListener('click', () => { if (mode === 'play' && mine.state === 'play') loseLife('restart'); });
const showMuted = () => {
  setMuted(muted);
  $('mute').setAttribute('aria-pressed', muted);
  $('mute').classList.toggle('off', muted);
};
$('mute').addEventListener('click', () => { muted = !muted; store.set('muted', muted ? '1' : '0'); showMuted(); });
// Toolbar buttons must not keep the focus, or the space bar would press them again.
for (const id of ['pause', 'restart', 'mute']) $(id).addEventListener('click', (e) => e.currentTarget.blur());
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'paused') go(); else pause(); }
  if (e.code === 'KeyR') $('restart').click();
});
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.body.classList.add('touch'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function step() {
  mine.step(mine.state === 'play' ? input.sample() : {});
  renderer.react(mine.events);
  play(mine.events);
  mine.events = [];
  if (mine.state === 'dead' && ++afterlife > 11) loseLife(mine.cause);
  else if (mine.state === 'won') {
    const best = Math.max(Number(store.get('best')) || 0, mine.score);
    store.set('best', best);
    show('won', {
      title: 'خرجت بالكنز!',
      text: `النقاط ${mine.score}، وبقي ${mine.secondsLeft} ثانية. أفضل نتيجة لك ${best}.`,
      button: 'العب مرة أخرى',
    });
  }
}

function sign(now) {
  if (mode !== 'play') return '';
  if (notice && now < notice.until) return notice.text;
  if (mine.state !== 'play') return '';
  if (mine.hopeless) return 'لم تبق جواهر كافية، اضغط زر الإعادة';
  if (mine.exitOpen) return 'انفتح الباب! اذهب إلى أسفل اليمين';
  const { x, y } = mine.hero;
  return level.hints.find((h) => Math.max(Math.abs(h.x - x), Math.abs(h.y - y)) <= h.r)?.text ?? '';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (mode === 'play') {
    left += dt * 1000;
    while (left >= RULES.tickMs && mode === 'play') { left -= RULES.tickMs; step(); }
  }
  renderer.draw(mine, Math.min(1, left / RULES.tickMs), dt, now / 1000);
  put('gems', `${mine.gems}/${mine.need}`);
  put('time', mine.secondsLeft);
  put('lives', lives);
  put('fire', mine.fire);
  $('time').parentElement.classList.toggle('low', mine.secondsLeft <= 15);
  const text = sign(now);
  if (text) put('sign', text);
  // The sign goes to the half of the view the hero is not in.
  $('sign').classList.toggle('low', renderer.heroHeight < .5);
  $('sign').classList.toggle('on', Boolean(text));
  requestAnimationFrame(frame);
}

// Small pictures in the toolbar come from the same art as the game.
for (const [id, name] of [['i-gem', 'gem'], ['i-time', 'clock'], ['i-fire', 'fire']]) {
  $(id).getContext('2d').drawImage(renderer.art[name], 0, 0);
}
$('i-life').getContext('2d').drawImage(renderer.art.hero.right.stand, 0, 0);
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
showMuted();
show('title', {
  title: 'كنز المنجم',
  text: `اجمع ${level.need} جوهرة، واحذر الصخور والأشباح، ثم اخرج من الباب.`,
  button: 'ابدأ الحفر',
});
requestAnimationFrame(frame);
window.mineGame = { get mine() { return mine; }, get mode() { return mode; } }; // for tests
