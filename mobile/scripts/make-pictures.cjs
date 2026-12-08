// Draws the item pictures in assets/items. Original drawings, rendered with headless Edge/Chrome.
// Run from mobile/: node scripts/make-pictures.cjs
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const OUT = path.resolve('assets/items');
const BROWSER = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(fs.existsSync);

// A seeded random, so a rerun draws the same picture.
let seed = 1;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const el = (tag, a, inner = '') => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}>${inner}</${tag}>`;
const at = (x, y, r, inner) => el('g', { transform: `translate(${x} ${y}) rotate(${r})` }, inner);

/** A heap of identical pieces. */
const SPOTS = [[30,68],[50,70],[70,68],[20,76],[40,80],[60,80],[80,76],[40,56],[60,56],[50,44],[30,84],[70,84],[50,88]];
const heap = (piece, spots = SPOTS) => spots.map(([x, y]) => at(x, y, Math.round(rnd() * 140 - 70), piece())).join('');
const oval = (rx, ry, fill, stroke, extra = '') => () => el('ellipse', { rx, ry, fill, stroke, 'stroke-width': 1.5 }) + extra;

const bowl = (fill, dark) =>
  el('path', { d: 'M12 52 Q50 8 88 52 Z', fill }) +
  Array.from({ length: 26 }, () => el('circle', { cx: 28 + rnd() * 44, cy: 34 + rnd() * 18, r: 2.4, fill: dark })).join('') +
  el('path', { d: 'M8 50 H92 Q90 88 50 90 Q10 88 8 50 Z', fill: '#e8eaf0', stroke: '#9aa0b0', 'stroke-width': 2 });

/** A heaped spoonful of powder. */
const powder = (fill, dark) =>
  el('rect', { x: 58, y: 62, width: 40, height: 9, rx: 4.5, fill: '#b98a55', transform: 'rotate(-28 60 66)' }) +
  el('ellipse', { cx: 42, cy: 72, rx: 34, ry: 18, fill: '#d9a86c', stroke: '#a8763f', 'stroke-width': 2 }) +
  el('path', { d: 'M12 70 Q42 18 72 70 Q42 82 12 70 Z', fill }) +
  Array.from({ length: 22 }, () => el('circle', { cx: 28 + rnd() * 28, cy: 50 + rnd() * 20, r: 1.6, fill: dark })).join('');

const MARKS = {
  leaf: (y) => el('path', { d: `M40 ${y + 7} Q40 ${y - 10} 60 ${y - 9} Q60 ${y + 8} 40 ${y + 7} Z`, fill: '#6f8f3a' }),
  cross: (y) => el('path', { d: `M46 ${y - 10} H54 V${y - 4} H60 V${y + 4} H54 V${y + 10} H46 V${y + 4} H40 V${y - 4} H46 Z`, fill: '#2f7d4f' }),
  dot: (y) => el('circle', { cx: 50, cy: y - 1, r: 8, fill: '#d8863a' }),
  drop: (y) => el('path', { d: `M50 ${y - 11} Q62 ${y + 3} 50 ${y + 9} Q38 ${y + 3} 50 ${y - 11} Z`, fill: '#3f86b8' }),
};
const label = (mark, y = 66) => el('rect', { x: 32, y: y - 15, width: 36, height: 28, rx: 8, fill: '#fbfaf2' }) + MARKS[mark](y);
const bottle = (body, cap, symbol) =>
  el('rect', { x: 40, y: 8, width: 20, height: 14, rx: 3, fill: cap }) +
  el('path', { d: 'M42 22 H58 V30 Q74 36 74 48 V86 Q74 93 66 93 H34 Q26 93 26 86 V48 Q26 36 42 30 Z', fill: body, stroke: '#00000030', 'stroke-width': 2 }) +
  label(symbol);
const jar = (body, lid, symbol) =>
  el('rect', { x: 27, y: 14, width: 46, height: 14, rx: 4, fill: lid }) +
  el('rect', { x: 20, y: 28, width: 60, height: 64, rx: 14, fill: body, stroke: '#00000030', 'stroke-width': 2 }) +
  label(symbol, 62);
const pump = (body, symbol) =>
  el('path', { d: 'M32 10 H56 V17 H54 V28 H46 V17 H32 Z', fill: '#55606e' }) +
  el('rect', { x: 28, y: 28, width: 44, height: 64, rx: 14, fill: body, stroke: '#00000030', 'stroke-width': 2 }) +
  label(symbol, 62);

const kidney = (fill, stroke) => () => el('path', { d: 'M-11 -2 Q-9 -9 0 -6 Q10 -10 11 0 Q10 8 0 7 Q-11 9 -11 -2 Z', fill, stroke, 'stroke-width': 1.5 });
const seedShape = (fill, stroke) => () => el('path', { d: 'M-12 0 Q0 -7 12 0 Q0 7 -12 0 Z', fill, stroke, 'stroke-width': 1 }) + el('path', { d: 'M-8 0 H8', stroke, 'stroke-width': 1 });
const chickpea = (fill, stroke) => () => el('circle', { r: 9, fill, stroke, 'stroke-width': 1.5 }) + el('path', { d: 'M-3 -8 Q0 -13 3 -8', fill, stroke, 'stroke-width': 1.5 });

const PICTURES = {
  'toor-dal': bowl('#f2b81f', '#d6960a'),
  'moong-dal': bowl('#f6dc5a', '#d9b92a'),
  'chana-dal': bowl('#e9a014', '#b9790a'),
  'masoor-dal': bowl('#ee7a3a', '#c9541a'),
  'urad-dal': bowl('#f3efe2', '#c4bca4'),
  rajma: heap(kidney('#8e2f2a', '#5e1a17')),
  chole: heap(chickpea('#e9cf98', '#b4935a')),
  'kala-chana': heap(chickpea('#7a4a28', '#4d2c15')),
  'green-moong': heap(oval(9, 6.5, '#6f8f3a', '#4a6224', el('path', { d: 'M-3 -1 H3', stroke: '#fff', 'stroke-width': 1.5 }))),
  jeera: heap(seedShape('#a97d44', '#6d4d24')),
  saunf: heap(seedShape('#a9bd6a', '#6f8138')),
  ajwain: heap(oval(5, 3.5, '#9c8a5a', '#5f5130'), SPOTS.flatMap(([x, y]) => [[x, y], [x + 8, y - 7]])),
  rai: heap(oval(4.5, 4.5, '#3a2a20', '#1d130d'), SPOTS.flatMap(([x, y]) => [[x, y], [x + 8, y - 7]])),
  methi: heap(() => el('rect', { x: -7, y: -5, width: 14, height: 10, rx: 3, fill: '#d6a23c', stroke: '#9a7020' })),
  pepper: heap(() => el('circle', { r: 8, fill: '#3b3430', stroke: '#17130f' }) + el('path', { d: 'M-4 -2 L1 1 L4 -3 M-3 4 L2 5', stroke: '#7d726a', 'stroke-width': 1.5, fill: 'none' })),
  cloves: heap(() => el('rect', { x: -2.5, y: -2, width: 5, height: 18, rx: 2, fill: '#6b3a22' }) + el('circle', { cy: -6, r: 5, fill: '#8a4c2c' }) + el('path', { d: 'M-9 -2 L0 -4 L9 -2 L4 -9 L-4 -9 Z', fill: '#5a2f1b' }), [[24,40],[52,30],[76,44],[34,66],[62,60],[80,72],[46,80]]),
  cardamom: heap(() => el('path', { d: 'M-16 0 Q-6 -12 8 -8 L16 0 L8 8 Q-6 12 -16 0 Z', fill: '#a8c46a', stroke: '#647f30', 'stroke-width': 2 }) + el('path', { d: 'M-12 0 H12', stroke: '#647f30' }), [[30,34],[68,40],[44,58],[72,70],[28,76]]),
  cinnamon: [[34, -32], [52, -32], [70, -32]].map(([x, r]) => at(x, 52, r, el('rect', { x: -7, y: -40, width: 14, height: 80, rx: 6, fill: '#a4572a', stroke: '#6d3414', 'stroke-width': 2 }) + el('path', { d: 'M-2 -36 V36', stroke: '#d08a55', 'stroke-width': 2 }))).join(''),
  almonds: heap(() => el('path', { d: 'M0 -15 Q13 -2 8 8 Q0 17 -8 8 Q-13 -2 0 -15 Z', fill: '#b9774a', stroke: '#7d4622', 'stroke-width': 1.5 }) + el('path', { d: 'M0 -9 V9', stroke: '#8f5530' }), [[30,38],[62,34],[46,56],[76,60],[26,70],[56,80]]),
  cashews: heap(() => el('path', { d: 'M-14 6 Q-18 -14 4 -13 Q18 -10 15 4 Q9 11 6 2 Q4 -5 -3 -3 Q-4 12 -14 6 Z', fill: '#f4ddae', stroke: '#c39a58', 'stroke-width': 1.8 }), [[32,36],[68,36],[48,58],[28,76],[72,70],[52,84]]),
  peanuts: heap(() => el('path', { d: 'M-16 0 Q-14 -12 -4 -8 Q0 -5 4 -8 Q16 -12 17 0 Q16 12 4 8 Q0 5 -4 8 Q-14 12 -16 0 Z', fill: '#dcae6c', stroke: '#a2763a', 'stroke-width': 1.8 }), [[32,36],[68,42],[42,62],[70,72],[28,80]]),
  turmeric: powder('#f4b400', '#c98a00'),
  'chilli-powder': powder('#d8321f', '#9c1b0d'),
  'kashmiri-chilli': powder('#a50f1a', '#6e0810'),
  'dhaniya-powder': powder('#a9a15a', '#767030'),
  'jeera-powder': powder('#8b6a3c', '#5c431f'),
  'garam-masala': powder('#6f3b22', '#3f1e0e'),
  hing: powder('#ead59a', '#b89c55'),
  'black-salt': powder('#c9929c', '#93606b'),
  'rice-flour': powder('#fbfaf4', '#d8d4c2'),
  curd: bowl('#fdfdf8', '#e6e6da'),
  makhana: heap(() => el('circle', { r: 11, fill: '#f6efdd', stroke: '#c2ad82', 'stroke-width': 1.5 }) + el('circle', { cx: -4, cy: -3, r: 2.2, fill: '#8a5a32' }) + el('circle', { cx: 4, cy: 4, r: 1.6, fill: '#8a5a32' }), [[30,40],[58,34],[76,52],[44,58],[26,70],[62,74],[44,84]]),
  soya: heap(() => el('path', { d: 'M-10 -4 Q-6 -13 1 -9 Q11 -12 10 -2 Q15 6 5 9 Q-2 15 -8 7 Q-15 3 -10 -4 Z', fill: '#c89455', stroke: '#8a5d28', 'stroke-width': 1.5 }) + el('circle', { r: 3, fill: '#9c6c33' }), [[30,40],[60,36],[76,58],[44,58],[26,72],[60,76],[42,84]]),
  paneer: [[34, 66], [64, 66], [49, 40]].map(([x, y]) => at(x, y, 0, el('path', { d: 'M-14 -8 L-4 -18 H20 L10 -8 Z', fill: '#fffdf3', stroke: '#c9bd8e', 'stroke-width': 2 }) + el('path', { d: 'M10 -8 L20 -18 V6 L10 16 Z', fill: '#ece2bb', stroke: '#c9bd8e', 'stroke-width': 2 }) + el('rect', { x: -14, y: -8, width: 24, height: 24, fill: '#fbf4d6', stroke: '#c9bd8e', 'stroke-width': 2 }))).join(''),
  ketchup: bottle('#d52b1e', '#2e7d32', 'dot'),
  fridge: el('rect', { x: 22, y: 5, width: 56, height: 86, rx: 9, fill: '#dbe7f3', stroke: '#5b7693', 'stroke-width': 3 }) + el('path', { d: 'M22 36 H78', stroke: '#5b7693', 'stroke-width': 3 }) + el('rect', { x: 29, y: 15, width: 5, height: 13, rx: 2.5, fill: '#5b7693' }) + el('rect', { x: 29, y: 44, width: 5, height: 22, rx: 2.5, fill: '#5b7693' }) + el('path', { d: 'M68 12 V82', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round' }) + el('path', { d: 'M30 91 V96 M70 91 V96', stroke: '#5b7693', 'stroke-width': 5 }),
  amchur: powder('#d9bd84', '#a8894e') + at(76, 28, 25, el('path', { d: 'M-4 -20 Q18 -16 16 4 Q12 22 -6 18 Q-20 10 -14 -6 Q-12 -18 -4 -20 Z', fill: '#7cbb3f', stroke: '#4c8520', 'stroke-width': 2 })),
  coffee: heap(() => el('ellipse', { rx: 9, ry: 12, fill: '#5b3420', stroke: '#33190c', 'stroke-width': 1.5 }) + el('path', { d: 'M1 -11 Q-5 0 1 11', stroke: '#c9966a', 'stroke-width': 2, fill: 'none' }), [[30,40],[62,34],[46,60],[74,66],[26,74],[54,82]]),
  rusk: [[22, 62, -14], [42, 52, -4], [64, 54, 10]].map(([x, y, r]) => at(x, y, r, el('path', { d: 'M-13 -24 Q0 -38 13 -24 V26 H-13 Z', fill: '#e3a552', stroke: '#9a5f1e', 'stroke-width': 2.5 }) + el('circle', { cx: -4, cy: -8, r: 2, fill: '#f7d9a0' }) + el('circle', { cx: 5, cy: 8, r: 2.5, fill: '#f7d9a0' }))).join(''),
  foil: el('rect', { x: 14, y: 20, width: 56, height: 40, rx: 6, fill: '#c9ced8', stroke: '#868d9b', 'stroke-width': 2 }) + el('ellipse', { cx: 70, cy: 40, rx: 10, ry: 20, fill: '#e6e9ef', stroke: '#868d9b', 'stroke-width': 2 }) + el('ellipse', { cx: 70, cy: 40, rx: 4, ry: 8, fill: '#b98a55' }) + el('path', { d: 'M14 50 L8 86 L24 80 L38 90 L52 80 L66 86 L64 60 Z', fill: '#dfe3ea', stroke: '#868d9b', 'stroke-width': 2 }) + el('path', { d: 'M22 62 L34 78 M40 60 L50 76', stroke: '#fff', 'stroke-width': 3 }),
  ghee: jar('#f7c531', '#b33a2b', 'dot'),
  'mustard-oil': bottle('#d99a06', '#3c7d34', 'dot'),
  'sunflower-oil': bottle('#f8d548', '#e0771c', 'dot'),
  'groundnut-oil': bottle('#e3a23a', '#a8301f', 'dot'),
  'hair-oil': bottle('#3f9a62', '#1f5c38', 'leaf'),
  'cough-syrup': bottle('#8a2f6b', '#f0f0f0', 'drop'),
  dettol: bottle('#c77f12', '#1f7a45', 'cross'),
  handwash: pump('#4fc3c9', 'drop'),
  shampoo: bottle('#6c63d9', '#3c35a0', 'drop'),
  toothpaste: at(50, 50, -35, el('path', { d: 'M-40 -16 L26 -13 V13 L-40 16 Z', fill: '#2f80d8', stroke: '#1c5aa0', 'stroke-width': 2 }) + el('rect', { x: -46, y: -17, width: 7, height: 34, fill: '#9fb4cc' }) + el('rect', { x: 26, y: -8, width: 14, height: 16, rx: 3, fill: '#d8323c' }) + el('path', { d: 'M-30 2 Q-10 -12 18 -2', stroke: '#fff', 'stroke-width': 6, fill: 'none' })) + el('path', { d: 'M62 86 Q70 72 78 82 Q86 92 94 80', stroke: '#35c2a5', 'stroke-width': 8, fill: 'none', 'stroke-linecap': 'round' }),
  kitchen: el('rect', { x: 8, y: 10, width: 84, height: 26, rx: 3, fill: '#d98a2b' }) + el('path', { d: 'M50 10 V36 M43 28 H46 M54 28 H57', stroke: '#7a4a10', 'stroke-width': 2.5 }) + el('rect', { x: 8, y: 58, width: 84, height: 34, rx: 3, fill: '#c4761f' }) + el('rect', { x: 5, y: 54, width: 90, height: 7, rx: 2, fill: '#6b7280' }) + el('rect', { x: 20, y: 68, width: 28, height: 20, rx: 3, fill: '#3f4652' }) + el('path', { d: 'M70 61 V92 M63 72 H66 M74 72 H77', stroke: '#7a4a10', 'stroke-width': 2.5 }) + el('rect', { x: 22, y: 42, width: 24, height: 12, rx: 3, fill: '#2f80d8' }) + el('rect', { x: 19, y: 40, width: 30, height: 4, rx: 2, fill: '#1c5aa0' }),
};

const R = (x, y, w, h, rx, fill) => el('rect', { x, y, width: w, height: h, rx, fill });
const C = (cx, cy, r, fill) => el('circle', { cx, cy, r, fill });
const P = (d, fill) => el('path', { d, fill });
const L = (d, stroke, w = 5) => el('path', { d, stroke, 'stroke-width': w, fill: 'none', 'stroke-linecap': 'round' });
const GREEN = '#6f8f3a', BROWN = '#8a5a32', TAN = '#d9a866', CREAM = '#fbf4d6', RED = '#c2473a', BLUE = '#4f86a8', GREY = '#8b9199', YELLOW = '#e8b53a';
const leaf = (x, y, r, fill = GREEN) => at(x, y, r, P('M0 -22 Q18 -8 0 22 Q-18 -8 0 -22 Z', fill) + L('M0 -14 V18', '#ffffff80', 2));

Object.assign(PICTURES, {
  grain: [30, 50, 70].map((x) => L(`M${x} 90 Q${x - 4} 60 ${x} 30`, '#b08a3a', 4) + [30, 44, 58].map((y) => at(x - 7, y, -35, el('ellipse', { rx: 5, ry: 10, fill: YELLOW })) + at(x + 7, y, 35, el('ellipse', { rx: 5, ry: 10, fill: YELLOW }))).join('') + el('ellipse', { cx: x, cy: 20, rx: 5, ry: 11, fill: YELLOW })).join(''),
  rice: bowl('#fbfaf4', '#d8d4c2'),
  milk: P('M24 14 H76 L68 88 Q67 92 62 92 H38 Q33 92 32 88 Z', '#cfdde4') + P('M28 36 H72 L66 86 H34 Z', '#fdfdf8'),
  butter: P('M12 46 L30 30 H88 L70 46 Z', '#f9e08a') + P('M70 46 L88 30 V56 L70 74 Z', '#d9a92c') + R(12, 46, 58, 28, 3, YELLOW) + R(8, 76, 84, 8, 4, GREY),
  cheese: P('M10 56 L72 20 Q90 34 90 56 Z', '#f6d064') + R(10, 56, 80, 28, 5, YELLOW) + C(32, 70, 7, '#c9901f') + C(62, 68, 5, '#c9901f') + C(56, 40, 6, '#c9901f'),
  egg: el('ellipse', { cx: 36, cy: 56, rx: 20, ry: 27, fill: '#e8c39a' }) + el('ellipse', { cx: 66, cy: 60, rx: 19, ry: 25, fill: '#f2dcc0' }),
  onion: P('M50 12 Q54 28 68 36 Q88 50 80 72 Q70 90 50 90 Q30 90 20 72 Q12 50 32 36 Q46 28 50 12 Z', '#b9647a') + L('M50 30 Q32 56 44 86 M50 30 Q68 56 56 86', '#f0c9d2', 3),
  potato: at(50, 54, -20, el('ellipse', { rx: 38, ry: 28, fill: TAN })) + C(34, 48, 3, BROWN) + C(58, 66, 3, BROWN) + C(66, 42, 3, BROWN),
  tomato: C(50, 58, 33, RED) + P('M50 30 L38 18 L47 22 L50 10 L54 22 L64 18 Z', GREEN),
  garlic: P('M50 14 Q54 30 70 42 Q90 58 74 78 Q64 90 50 86 Q36 90 26 78 Q10 58 30 42 Q46 30 50 14 Z', '#efe6d6') + L('M50 34 V82 M42 40 Q28 60 38 80 M58 40 Q72 60 62 80', '#bda98c', 3),
  ginger: P('M14 66 Q12 48 30 50 Q34 28 48 34 Q56 40 50 52 Q68 46 70 34 Q86 28 88 44 Q90 60 72 62 Q80 84 62 84 Q48 84 46 72 Q32 84 22 80 Q14 76 14 66 Z', TAN) + L('M30 58 Q36 64 34 72 M62 52 Q58 62 64 70', BROWN, 3),
  lemon: P('M8 52 Q16 46 22 36 Q40 18 66 28 Q80 34 84 48 L92 52 Q86 56 82 64 Q66 84 40 78 Q22 72 18 58 Z', '#efcf3f') + leaf(66, 20, 55),
  banana: P('M18 24 Q22 70 62 78 Q80 80 90 70 Q70 94 40 86 Q8 74 12 28 Z', '#ebc23f') + R(11, 17, 9, 12, 3, BROWN),
  apple: P('M50 32 Q68 20 82 34 Q94 52 80 74 Q68 94 50 84 Q32 94 20 74 Q6 52 18 34 Q32 20 50 32 Z', RED) + L('M50 32 Q48 18 56 10', BROWN) + leaf(68, 16, 60),
  grapes: [[34,36],[54,34],[70,44],[28,54],[48,52],[64,62],[38,70],[52,80]].map(([x,y]) => C(x, y, 11, '#6b4668')).join('') + L('M50 28 Q50 16 60 10', BROWN),
  leaves: L('M50 92 Q48 60 50 30', '#4a6224', 4) + leaf(50, 24, 0) + leaf(30, 50, -55) + leaf(70, 50, 55) + leaf(32, 74, -70) + leaf(68, 74, 70),
  chilli: P('M70 26 Q82 54 56 76 Q36 94 12 88 Q40 78 46 54 Q50 28 70 26 Z', RED) + L('M70 28 Q70 14 82 10', GREEN, 7),
  salt: R(30, 32, 40, 58, 12, '#e4e8ea') + R(32, 14, 36, 20, 8, GREY) + C(43, 22, 2.5, '#fff') + C(57, 22, 2.5, '#fff') + C(50, 28, 2.5, '#fff') + R(38, 52, 24, 20, 6, BLUE),
  tea: L('M38 12 Q32 20 38 28 M54 12 Q48 20 54 28', GREY, 4) + el('circle', { cx: 74, cy: 56, r: 13, fill: 'none', stroke: BLUE, 'stroke-width': 7 }) + P('M18 38 H74 V66 Q74 86 54 86 H38 Q18 86 18 66 Z', BLUE) + R(12, 88, 68, 6, 3, GREY),
  honey: jar('#d9922b', BROWN, 'drop'),
  pickle: jar('#a9552f', GREEN, 'leaf'),
  bread: P('M14 42 Q8 18 34 16 H66 Q92 18 86 42 V84 Q86 90 80 90 H20 Q14 90 14 84 Z', '#b97b3c') + P('M24 44 Q20 28 36 27 H64 Q80 28 76 44 V80 H24 Z', '#f3dcae'),
  biscuit: C(50, 52, 38, TAN) + [[36,38],[62,36],[50,54],[34,66],[66,64],[52,76]].map(([x,y]) => C(x, y, 5, BROWN)).join(''),
  snack: P('M24 12 L32 18 L40 12 L50 18 L60 12 L68 18 L76 12 L74 88 L66 82 L58 88 L50 82 L42 88 L34 82 L26 88 Z', '#c8742f') + C(50, 50, 17, CREAM) + C(50, 50, 8, YELLOW),
  noodles: L('M24 46 Q34 24 44 46 Q54 24 64 46 Q72 30 78 44', YELLOW, 6) + L('M58 8 L40 44 M72 12 L52 46', BROWN, 4) + P('M10 48 H90 Q86 86 50 88 Q14 86 10 48 Z', RED),
  soap: R(14, 42, 66, 40, 18, '#c98aa0') + R(24, 52, 46, 18, 9, '#e5bac7') + C(70, 28, 11, '#a9c8d6') + C(86, 44, 6, '#a9c8d6') + C(54, 22, 6, '#a9c8d6'),
  toothbrush: at(50, 50, -35, R(-44, -5, 88, 11, 5.5, BLUE) + [18, 25, 32, 39].map((x) => R(x, -22, 5, 18, 2, '#e4e8ea')).join('')),
  broom: L('M78 8 L48 52', BROWN, 7) + P('M34 44 L62 64 L50 92 L40 82 L34 92 L28 74 L14 78 Z', YELLOW) + L('M36 46 L60 62', RED, 7),
  toilet: R(18, 10, 24, 40, 6, '#6d93a6') + P('M18 48 H86 Q84 68 62 72 L66 90 H34 L38 72 Q20 66 18 48 Z', '#8fb2c2') + R(16, 44, 72, 8, 4, GREY),
  sponge: R(14, 36, 72, 32, 10, YELLOW) + R(14, 66, 72, 18, 6, GREEN) + C(32, 50, 4, '#c9901f') + C(54, 46, 3, '#c9901f') + C(70, 55, 4, '#c9901f'),
  binbag: P('M42 26 L32 10 L46 18 L54 8 L56 20 L68 14 L58 28 Q86 44 84 72 Q82 92 50 92 Q18 92 16 72 Q14 44 42 28 Z', '#4a4f45') + R(40, 25, 20, 7, 3, YELLOW),
  roll: R(26, 22, 44, 62, 6, '#e9e7dc') + el('ellipse', { cx: 48, cy: 24, rx: 22, ry: 11, fill: '#fbfaf2' }) + el('ellipse', { cx: 48, cy: 24, rx: 8, ry: 4, fill: BROWN }) + P('M70 40 H82 V76 L76 70 L70 76 Z', '#fbfaf2'),
  detergent: R(22, 24, 56, 68, 8, BLUE) + R(54, 10, 18, 16, 4, YELLOW) + C(46, 58, 18, '#fbfaf2') + C(46, 58, 8, BLUE),
  plate: C(54, 52, 36, '#dfe5e8') + C(54, 52, 22, '#fbfaf2') + L('M10 14 V40 Q10 48 16 48 V90', GREY, 6),
  pill: at(50, 50, -40, R(-38, -16, 76, 32, 16, '#e9e7dc') + P('M-22 -16 H0 V16 H-22 Q-38 16 -38 0 Q-38 -16 -22 -16 Z', RED)),
  sachet: R(22, 14, 56, 74, 4, BLUE) + R(22, 14, 56, 12, 2, '#2f5f7d') + C(50, 56, 17, '#fbfaf2') + P('M50 44 Q62 58 50 66 Q38 58 50 44 Z', BLUE),
  bandage: at(50, 50, -40, R(-44, -15, 88, 30, 15, '#d9a27a') + R(-15, -15, 30, 30, 2, '#f1d3b8') + [-6, 6].map((x) => C(x, -6, 2.5, BROWN) + C(x, 6, 2.5, BROWN)).join('')),
  tool: at(50, 50, 45, R(-8, -14, 16, 56, 7, GREY) + P('M-20 -34 Q-24 -14 -8 -10 H8 Q24 -14 20 -34 L9 -42 V-26 H-9 V-42 Z', GREY)),
  plug: L('M50 66 Q50 92 80 90', '#4a4f45', 7) + R(32, 8, 8, 24, 3, GREY) + R(60, 8, 8, 24, 3, GREY) + P('M24 28 H76 V44 Q76 68 50 68 Q24 68 24 44 Z', '#4a4f45'),
  battery: R(40, 8, 20, 12, 3, GREY) + R(28, 18, 44, 74, 8, GREEN) + P('M56 34 L38 60 H50 L44 80 L64 52 H52 Z', CREAM),
  document: P('M22 8 H62 L80 26 V92 H22 Z', '#fbfaf2') + P('M62 8 V26 H80 Z', GREY) + [42, 56, 70].map((y) => R(32, y, 38, 6, 3, BLUE)).join(''),
  pencil: at(50, 50, 40, R(-10, -34, 20, 56, 2, YELLOW) + R(-10, -44, 20, 12, 4, RED) + P('M-10 22 H10 L0 44 Z', TAN) + P('M-4 35 H4 L0 44 Z', '#333')),
  shirt: P('M34 12 Q50 26 66 12 L92 30 L80 48 L72 42 V88 H28 V42 L20 48 L8 30 Z', BLUE),
  box: P('M12 36 L50 20 L88 36 L50 52 Z', '#d9a866') + P('M12 36 L50 52 V90 L12 74 Z', '#b9833f') + P('M88 36 L50 52 V90 L88 74 Z', '#a06f34') + P('M30 28 L68 44 V58 L60 55 V47 L22 32 Z', CREAM),
  pot: R(43, 14, 14, 12, 5, BROWN) + R(14, 28, 72, 11, 5, '#B4571A') + P('M20 42 H80 V66 Q80 86 60 86 H40 Q20 86 20 66 Z', '#B4571A') + R(6, 46, 14, 10, 5, BROWN) + R(80, 46, 14, 10, 5, BROWN),
  shelf: R(8, 48, 84, 7, 3, BROWN) + R(8, 86, 84, 7, 3, BROWN) + R(18, 20, 20, 28, 6, TAN) + R(46, 28, 16, 20, 5, GREEN) + R(68, 14, 14, 34, 5, RED) + R(22, 62, 28, 24, 6, GREEN) + R(60, 58, 20, 28, 6, TAN),
  freezer: [0, 60, 120].map((r) => at(50, 50, r, L('M0 -38 V38 M-10 -30 L0 -20 L10 -30 M-10 30 L0 20 L10 30', BLUE, 6))).join(''),
  bath: L('M24 46 V20 Q24 10 34 10 Q42 10 43 18', GREY, 6) + R(8, 46, 84, 9, 4, GREY) + P('M14 55 H86 Q84 80 62 82 H38 Q16 80 14 55 Z', '#8fb2c2') + L('M30 84 L26 92 M70 84 L74 92', GREY, 6),
  bed: R(8, 20, 10, 70, 5, BROWN) + R(20, 36, 24, 18, 8, '#fbfaf2') + P('M18 56 H92 V76 H18 Z', '#6D4FC2') + R(46, 44, 46, 14, 6, '#6D4FC2') + R(82, 74, 10, 16, 4, BROWN),
  sofa: R(20, 24, 60, 40, 12, TAN) + R(8, 44, 18, 36, 9, BROWN) + R(74, 44, 18, 36, 9, BROWN) + R(22, 58, 56, 20, 6, TAN) + L('M18 82 V90 M82 82 V90', BROWN, 6),
  home: P('M8 48 L50 12 L92 48 L84 56 L50 28 L16 56 Z', RED) + P('M22 52 L50 29 L78 52 V90 H22 Z', TAN) + R(42, 62, 16, 28, 3, BROWN),
  // A filled gear with a see-through middle.
  gear: [0, 45, 90, 135, 180, 225, 270, 315].map((r) => at(50, 50, r, R(-10, -46, 20, 24, 5, '#5f6670'))).join('') +
    el('path', { d: 'M50 16 A34 34 0 1 1 49.9 16 Z M50 37 A13 13 0 1 0 50.1 37 Z', fill: '#5f6670', 'fill-rule': 'evenodd' }),
  cart: L('M8 16 H20 L30 62 H74 L86 28 H24', BROWN, 7) + P('M26 30 H84 L74 60 H31 Z', GREEN) + C(36, 78, 8, BROWN) + C(68, 78, 8, BROWN),
});

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pictures-'));
fs.mkdirSync(OUT, { recursive: true });
for (const [name, inner] of Object.entries(PICTURES)) {
  const html = path.join(tmp, name + '.html');
  fs.writeFileSync(html, `<meta charset="utf-8"><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 100 100" style="display:block">${inner}</svg>`);
  execFileSync(BROWSER, ['--headless=new', '--no-first-run', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
    `--user-data-dir=${path.join(tmp, 'profile-' + name)}`, '--window-size=144,144', `--screenshot=${path.join(OUT, name + '.png')}`,
    'file:///' + html.replace(/\\/g, '/')], { stdio: 'ignore' });
  // The browser can return before the file is written.
  const out = path.join(OUT, name + '.png');
  for (let i = 0; i < 150 && !fs.existsSync(out); i++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
  if (!fs.existsSync(out)) throw new Error('Could not render ' + name);
}
// The require() map must be written out literally for Metro to bundle the files.
fs.writeFileSync('src/pictureAssets.ts', '// Written by scripts/make-pictures.cjs.\nexport const PICTURE_ASSETS: Record<string, number> = {\n' +
  Object.keys(PICTURES).map((n) => `  '${n}': require('../assets/items/${n}.png'),\n`).join('') + '};\n');
console.log(Object.keys(PICTURES).length, 'pictures');
