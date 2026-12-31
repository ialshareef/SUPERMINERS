// All pictures are original and drawn here in code: no image files.
export const TILE = 16;

const C = {
  k: '#1a0f1f', // outline
  y: '#ffc928', Y: '#d98a12', w: '#fff6dd', // helmet and lamp
  s: '#f0b48a', S: '#c97f5c', // skin
  t: '#1fa39a', T: '#12706f', // overalls
  r: '#e2483d', R: '#a82a35', // scarf
  g: '#a99aa6', G: '#7a6a7c', d: '#554558', l: '#d6cbd0', // stone and metal
  c: '#5ff0d6', C: '#22b8b0', e: '#e6fff5', E: '#127c86', // gem
  p: '#d9c8ff', P: '#a58be0', q: '#f4ecff', // ghost
  o: '#ffd75e', O: '#e89a1c', // golden ghost
  b: '#6b4226', B: '#472a1c', // wood and boots
};

function sprite(rows, swap = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const g = c.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === ' ') return;
    g.fillStyle = C[swap[ch] ?? ch];
    g.fillRect(x, y, 1, 1);
  }));
  return c;
}
function flip(src) {
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const g = c.getContext('2d');
  g.translate(TILE, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
}

const HEAD = [
  '     kkkkkk     ',
  '    kyyyyyyk    ',
  '   kyywyyyykkk  ',
  '   kyyyyyyykwwk ',
  '  kYYYYYYYYYkk  ',
  '   kSsssksskk   ',
  '   kSsssksssk   ',
  '   kkSsssssk    ',
];
const HERO = {
  stand: [...HEAD,
    '   krrrrrrk     ',
    '  kttRrrttgkk   ',
    '  ktTttttsgggkk ',
    '  ksTttttsgdddgk',
    '   kTttttkgkkkk ',
    '   kTtkTtk      ',
    '   kbbkbbbk     ',
    '   kkkkkkkk     '],
  walk: [...HEAD,
    '   krrrrrrk     ',
    '  kttRrrttgkk   ',
    '  ktTttttsgggkk ',
    '  ksTttttsgdddgk',
    '   kTttttkgkkkk ',
    '  kTtk kTtk     ',
    ' kbbk   kbbk    ',
    ' kkk     kkkk   '],
  act: [...HEAD,
    '   krrrrrrkk    ',
    '  kttRrrtttsgkk ',
    '  ktTttttssgggwk',
    '  kkTttttkkgddgk',
    '   kTttttk kkkk ',
    '  kTtkkTtk      ',
    ' kbbk  kbbk     ',
    ' kkkk  kkkk     '],
};
const STONE = [
  '                ',
  '     kkkkkk     ',
  '   kkggggggkk   ',
  '  kgglllggggGk  ',
  '  kgllggggggGk  ',
  ' kggllggGGgggGk ',
  ' kgggggggGgggGk ',
  ' kgggggggggggGk ',
  ' kgGgggggggGgdk ',
  ' kgGGgggggggGdk ',
  ' kGgggggggggGdk ',
  '  kGggGGgggGdk  ',
  '  kGGgggGGGddk  ',
  '   kkGGGGddkk   ',
  '     kkkkkk     ',
  '                '];
const GEM = [
  '                ',
  '                ',
  '    kkkkkkkk    ',
  '   keeccccCCk   ',
  '  keecccccCCCk  ',
  ' keeccccccCCCCk ',
  ' kcccccccCCCCEk ',
  '  kCecccccCCEk  ',
  '   kCecccCCEk   ',
  '    kCeccCEk    ',
  '     kCecEk     ',
  '      kCEk      ',
  '       kk       ',
  '                ',
  '                ',
  '                '];
const GHOST = [
  '                ',
  '     kkkkkk     ',
  '   kkqppppPkk   ',
  '  kqqpppppppPk  ',
  '  kqpppppppPPk  ',
  ' kqpkkppkkppPPk ',
  ' kqpkwkpkwkpPPk ',
  ' kppkkkpkkkpPPk ',
  ' kpppppppppPPPk ',
  ' kpppkkkkppPPPk ',
  ' kppkrrrrkpPPPk ',
  ' kpppkkkkppPPPk ',
  ' kppppppppPPPPk ',
  ' kpPkppPkpPPkPk ',
  '  kk kkk kkk kk ',
  '                '];
const FIRE = [
  '                ',
  '       r        ',
  '      rr  r     ',
  '     rYrr       ',
  '    rYYYrr      ',
  '   rrYyYYrr r   ',
  '   rYYyyYYr     ',
  '  rrYyyyyYrr    ',
  '  rYYywwyYYr    ',
  '  rYyywwyyYr    ',
  '  rYyywwyyYr    ',
  '  rrYyyyyYrr    ',
  '   rrYYYYrr     ',
  '    krrrrk      ',
  '     kkkk       ',
  '                '];
const CLOCK = [
  '     kkkkkk     ',
  '     kYyyYk     ',
  '      kYYk      ',
  '    kkkkkkkk    ',
  '   kYyyyyyyYk   ',
  '  kYywwwwwwyYk  ',
  '  kywwwkwwwwyk  ',
  '  kywwwkwwwwyk  ',
  '  kywwwkwwwwyk  ',
  '  kywwwkkkkwyk  ',
  '  kywwwwwwwwyk  ',
  '  kYywwwwwwyYk  ',
  '   kYyyyyyyYk   ',
  '    kkkkkkkk    ',
  '                ',
  '                '];

const hash = (x, y, n = 0) => {
  let h = (x * 374761393 + y * 668265263 + n * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function tile(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const g = c.getContext('2d');
  draw((color, x, y, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); });
  return c;
}
const variants = (n, draw) => Array.from({ length: n }, (_, v) => tile((px) => draw(px, v)));

export function makeArt() {
  const stand = sprite(HERO.stand), walk = sprite(HERO.walk), act = sprite(HERO.act);
  const gold = { p: 'o', P: 'O', q: 'w' };
  return {
    hero: { right: { stand, walk, act }, left: { stand: flip(stand), walk: flip(walk), act: flip(act) } },
    stone: sprite(STONE), gem: sprite(GEM), ghost: sprite(GHOST), goldGhost: sprite(GHOST, gold),
    fire: sprite(FIRE), clock: sprite(CLOCK),
    dirt: variants(6, (px, v) => {
      px('#b9552f', 0, 0, 16, 16);
      for (let i = 0; i < 26; i++) {
        const x = Math.floor(hash(i, v, 1) * 15), y = Math.floor(hash(i, v, 2) * 15);
        px(hash(i, v, 3) > .45 ? '#9d4229' : '#d06c3a', x, y, 2, 1);
      }
      if (v % 3 === 0) { px('#e09255', 4 + v, 9, 3, 2); px('#8c3825', 4 + v, 11, 3, 1); }
      if (v % 3 === 1) { px('#e09255', 10, 3 + v, 2, 2); px('#8c3825', 10, 5 + v, 2, 1); }
    }),
    cave: variants(4, (px, v) => {
      px('#2d1a33', 0, 0, 16, 16);
      for (let i = 0; i < 9; i++) {
        px(i % 2 ? '#351f3b' : '#26152c', Math.floor(hash(i, v, 5) * 13), Math.floor(hash(i, v, 6) * 15), 3, 1);
      }
    }),
    brick: tile((px) => {
      px('#174f55', 0, 0, 16, 16);
      for (const [x, y, w] of [[0, 0, 7], [8, 0, 8], [0, 5, 3], [4, 5, 7], [12, 5, 4], [0, 10, 7], [8, 10, 8]]) {
        px('#3f918c', x, y, w, 4); px('#6cbfb0', x, y, w, 1); px('#2a6f70', x, y + 3, w, 1);
      }
      px('#174f55', 0, 15, 16, 1);
    }),
    steel: variants(4, (px, v) => {
      px('#4a2b4d', 0, 0, 16, 16);
      px('#5f3a60', 1, 1, 13, 2); px('#5f3a60', 1, 3, 2, 10); px('#351c39', 2, 13, 13, 2); px('#351c39', 13, 3, 2, 10);
      px('#6f476e', 5 + v, 6, 4, 1); px('#351c39', 4 + v, 9, 5, 1);
    }),
    exitShut: door(false), exitOpen: door(true),
  };
}

function door(open) {
  return tile((px) => {
    px(C.k, 0, 0, 16, 16);
    px(C.b, 1, 1, 14, 15); px('#96613a', 1, 1, 14, 2); px('#96613a', 1, 1, 2, 15); px(C.B, 13, 3, 2, 13);
    if (open) { px('#ffe9a3', 4, 4, 8, 12); px('#fff9e0', 6, 6, 4, 10); return; }
    px('#3a2340', 4, 4, 8, 12);
    for (const x of [4, 7, 10]) px(C.g, x, 4, 1, 12);
    px(C.Y, 6, 9, 4, 4); px(C.k, 7, 10, 2, 2);
  });
}

export const pick = (list, x, y) => list[Math.floor(hash(x, y) * list.length)];
