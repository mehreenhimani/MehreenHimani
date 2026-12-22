// Everything between the tear line and SPEEDRUN: name, AI builder level, member since, photo frame, jet badge.
// To change the bottom half, replace this file only.
import { NAME, LABEL, outline, canvas, setFont, textWidth } from './shape.js';

// level name, then its metal: light, main, dark
export const LEVELS = [['AI user', ['#d2a88a', '#9a6c50', '#5a3a2c']], ['Vibe coder', ['#dfe3ea', '#8ea3c0', '#4f688a']], ['Automator', ['#ffffff', '#c3c8ce', '#7d848c']], ['Builder', ['#f6dfae', '#d8ae62', '#8a6026']], ['AI-first leader', ['#ea7f6f', '#c0413f', '#74202c']]];

// 1. Engraved text, in ticket widths, y down
export function bottomInk({ text, ink, faint }, { name, since }) {
  const words = name.trim().toUpperCase().split(/\s+/), lines = words.length > 1 ? [words[0], words.slice(1).join(' ')] : words, label = { ls: .12, w: 500 };
  ink(); lines.forEach((s, i) => text(s, -.385, .388 + i * .058, Math.min(.04, .04 * .28 / textWidth(s, .04, NAME, { w: 600 })), NAME, { w: 600 }));
  faint(); text('AI BUILDER LEVEL', -.385, .53, .0136, LABEL, label);
  if (since) { text('MEMBER SINCE', -.385, .638, .0136, LABEL, label); ink(); text(since.toUpperCase(), -.385, .682, .023, NAME); } // no date, no line
}

// 2. The five level jets, drawn flat from above, nose up: Spitfire, Starfighter, Mirage, F-15, F-16.
// J = half an outline [x, y, corner softness], mirrored; 470 units = the jet's length, centre at (0, 257).
// D = flat detailing, right half, mirrored: body = lighter fuselage, pan = panel lines, hot = exhausts, eng = engines.
const J = [
  { k: .86, out: [[0, 22, 12], [15, 34, 8], [21, 78, 20], [21, 122, 5], [190, 122, 110], [284, 150, 46], [262, 206, 60], [130, 246, 90], [44, 250, 20], [21, 284, 24], [10, 418, 4], [52, 416, 30], [82, 448, 24], [62, 482, 22], [10, 478, 4], [0, 492, 3]], cab: [172, 232, 9], lines: [[-62, 41, 62, 41], [0, 432, 0, 478]] },
  { k: 1.04, out: [[0, 22, 1], [4, 64, 6], [15, 132, 30], [17, 232, 3], [29, 240, 4], [29, 292, 4], [92, 320, 5], [92, 360, 5], [28, 374, 6], [17, 446, 4], [52, 460, 4], [52, 478, 4], [0, 494, 4]], cab: [122, 186, 8], lines: [[0, 388, 0, 474]] },
  { k: 1, out: [[0, 22, 1], [4, 64, 6], [14, 140, 30], [16, 192, 3], [28, 198, 4], [58, 234, 4], [58, 242, 3], [32, 238, 3], [46, 268, 10], [130, 402, 8], [130, 422, 6], [26, 430, 5], [17, 488, 4], [0, 488, 0]], cab: [128, 190, 8], lines: [[0, 366, 0, 470]] },
  { k: 1, out: [[0, 20, 3], [11, 62, 18], [17, 110, 16], [17, 156, 2], [39, 156, 3], [39, 186, 8], [54, 216, 12], [54, 250, 5], [160, 350, 7], [144, 396, 7], [104, 388, 5], [50, 388, 4], [50, 410, 4], [108, 474, 6], [96, 496, 6], [54, 482, 5], [38, 448, 4], [32, 462, 4], [8, 462, 4], [0, 440, 2]], cab: [84, 158, 9], lines: [[44, 384, 44, 456], [-44, 384, -44, 456]] },
  { k: .96, out: [[0, 18, 2], [8, 50, 10], [22, 84, 20], [30, 140, 20], [56, 234, 8], [64, 238, 3], [204, 320, 3], [204, 362, 3], [50, 362, 4], [50, 402, 4], [124, 452, 5], [124, 478, 5], [48, 478, 4], [28, 462, 4], [18, 488, 4], [0, 488, 0]], cab: [78, 166, 12], lines: [[0, 372, 0, 466], [204, 292, 204, 374], [-204, 292, -204, 374]] },
];
const D = [
  { body: [[0, 22], [15, 34], [21, 78], [21, 284], [10, 418], [8, 478], [0, 490]], pan: [[21, 78, 0, 78], [58, 124, 58, 248], [120, 124, 120, 244], [124, 218, 276, 178], [190, 126, 190, 200], [14, 452, 78, 452]], hot: [] },
  { body: [[0, 22], [4, 64], [15, 132], [17, 232], [17, 446], [0, 446]], pan: [[17, 232, 17, 430], [38, 308, 92, 333], [30, 356, 92, 346], [17, 396, 0, 396], [0, 460, 50, 468]], hot: [] },
  { body: [[0, 22], [4, 64], [14, 140], [16, 192], [24, 252], [24, 430], [17, 488], [0, 488]], pan: [[24, 408, 130, 400], [76, 322, 76, 404], [50, 290, 118, 400], [24, 300, 0, 300], [34, 208, 34, 236]], hot: [[0, 472], [18, 472], [17, 488], [0, 488]] },
  { body: [[0, 20], [11, 62], [17, 110], [17, 236], [7, 336], [0, 336]], eng: [[8, 312], [20, 294], [35, 318], [33, 462], [8, 462]], pan: [[17, 186, 39, 186], [39, 186, 39, 300], [66, 274, 152, 356], [52, 362, 150, 376], [104, 368, 104, 388], [8, 412, 34, 412], [62, 430, 102, 482]], hot: [[9, 446], [32, 446], [32, 462], [9, 462]] },
  { body: [[0, 18], [8, 50], [22, 84], [27, 140], [30, 250], [32, 440], [26, 462], [18, 488], [0, 488]], pan: [[70, 254, 202, 334], [52, 342, 202, 346], [128, 344, 128, 362], [30, 250, 56, 250], [32, 402, 50, 402], [58, 418, 120, 462], [30, 320, 0, 320]], hot: [[0, 468], [22, 468], [18, 488], [0, 488]] },
];
const poly = (p, m = 1) => p.map((q, i) => `${i ? 'L' : 'M'}${q[0] * m} ${q[1]}`).join('') + 'Z', pair = l => seg(l) + seg([-l[0], l[1], -l[2], l[3]]);
const f = v => +v.toFixed(1);
const soft = p => p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], la = Math.hypot(a[0] - q[0], a[1] - q[1]), lb = Math.hypot(b[0] - q[0], b[1] - q[1]), ra = Math.min(q[2], la / 2) / la, rb = Math.min(q[2], lb / 2) / lb;
  return `${i ? 'L' : 'M'}${f(q[0] + (a[0] - q[0]) * ra)} ${f(q[1] + (a[1] - q[1]) * ra)}Q${q[0]} ${q[1]} ${f(q[0] + (b[0] - q[0]) * rb)} ${f(q[1] + (b[1] - q[1]) * rb)}`; }).join('') + 'Z';
const wing = o => soft([...o, ...o.slice(1).filter((p, i, l) => !(i === l.length - 1 && p[0] === 0)).reverse().map(([x, y, r]) => [-x, y, r])]);
const cab = ([a, b, w]) => `M0 ${a}C${w * 1.1} ${a + (b - a) * .25} ${w * 1.2} ${a + (b - a) * .6} ${w * .6} ${b - 3}Q0 ${b + 3} ${-w * .6} ${b - 3}C${-w * 1.2} ${a + (b - a) * .6} ${-w * 1.1} ${a + (b - a) * .25} 0 ${a}Z`;
const seg = l => `M${l[0]} ${l[1]}L${l[2]} ${l[3]}`;
const jetFlat = (n, x, y, s, [A, B, C], fac = false, cut = '#0b0c0f') => { const j = J[n - 1], d = D[n - 1], k = s / 470 * j.k, id = `j${n}${fac ? 'f' : ''}`, free = j.lines.filter(l => l[0] === -62 || Math.abs(l[0]) === 204), fin = j.lines.filter(l => !free.includes(l)), O = wing(j.out);
  const g = (t, c, o = 1) => `<path d="${t}" fill="${c}" opacity="${o}"/>`, ln = (t, c, w, o = 1) => `<path d="${t}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`, half = side => `M0 0H${side * 320}V520H0Z`;
  const tf = `transform="translate(${x} ${y}) scale(${k.toFixed(4)}) translate(0 -257)" stroke-linecap="round" stroke-linejoin="round"`;
  if (fac) return `<clipPath id="${id}"><path d="${O}"/></clipPath><g ${tf}>${ln(free.map(seg).join(''), 'rgb(255,128,0)', 9)}<g clip-path="url(#${id})">${g(half(-1), 'rgb(255,78,0)')}${g(half(1), 'rgb(255,178,0)')}${g(poly(d.body, -1) + (d.eng ? poly(d.eng, -1) : ''), 'rgb(255,104,0)')}${g(poly(d.body) + (d.eng ? poly(d.eng) : ''), 'rgb(255,152,0)')}${ln(d.pan.map(pair).join('') + fin.map(seg).join(''), 'rgb(90,128,0)', 4.6)}</g>${g(cab(j.cab), 'rgb(60,128,0)')}</g>`;
  return `<clipPath id="${id}"><path d="${O}"/></clipPath><g ${tf}>${ln(free.map(seg).join(''), B, 9)}${g(O, B)}<g clip-path="url(#${id})">${g(half(1), C, .42)}${g(poly(d.body, -1) + (d.eng ? poly(d.eng, -1) : ''), A)}${g(poly(d.body) + (d.eng ? poly(d.eng) : ''), A, .5)}${d.hot.length ? g(poly(d.hot) + poly(d.hot, -1), cut, .8) : ''}${ln(d.pan.map(pair).join(''), C, 4.6)}${ln(O, A, 5, .55)}${ln(fin.map(seg).join(''), cut, 6.5)}</g>${g(cab(j.cab), cut)}${ln(`M${-j.cab[2] * .34} ${j.cab[0] + (j.cab[1] - j.cab[0]) * .34}V${j.cab[0] + (j.cab[1] - j.cab[0]) * .68}`, A, 3.4, .75)}</g>`; };

// 3. Printed layer, plus a foil map that says what is metal (red) and which way each flat plane leans (green, 128 = flat).
// 1000 units = one ticket width, x from -500 to 500, y from 0 to 1000 down.
const N = 2048, rounded = (p, r) => soft(p.map(q => [...q, r])), hex = r => rounded([1, 2, 3, 4, 5, 6].map(i => [r * Math.sin(i * Math.PI / 3), 690 - r * Math.cos(i * Math.PI / 3)]), 8);
const FRAME = rounded([[-8, 326], [92, 326], [116, 358], [262, 358], [286, 326], [383, 326], [383, 548], [352, 576], [352, 668], [383, 694], [383, 752], [52, 752], [-24, 690], [-24, 520], [6, 494], [6, 420], [-24, 396], [-24, 340]], 5);
const picture = async s => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="-500 0 1000 1000">${s}</svg>`); await i.decode(); return i; };
const sheet = () => { const c = canvas(N, N), q = c.getContext('2d'); q.setTransform(N / 1000, 0, 0, N / 1000, N / 2, 0); q.imageSmoothingQuality = 'high'; q.lineJoin = 'round'; return [c, q]; };
export async function drawPrint({ level, photo }) {
  const [title, metal] = LEVELS[level - 1], [flat, lean] = await Promise.all([picture(jetFlat(level, 0, 690, 122, metal)), picture(jetFlat(level, 0, 690, 122, metal, true))]), [c, q] = sheet(), [f, m] = sheet(), window = new Path2D(FRAME), bare = 'rgb(0,128,0)';
  const grad = (x0, y0, x1, y1, stops) => { const g = q.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, k]) => g.addColorStop(o, k)); return g; }, all = x => x.fillRect(-500, 0, 1000, 1000), person = x => x.drawImage(photo.image, photo.x, photo.y, photo.w, photo.h), head = x => { x.beginPath(); x.rect(-24, 200, 407, 200); x.clip(); person(x); };
  q.save(); q.clip(window); q.fillStyle = grad(0, 326, 0, 752, [[0, '#0d0e12'], [1, '#050507']]); all(q);
  const light = q.createRadialGradient(188, 430, 0, 188, 430, 240); light.addColorStop(0, 'rgba(138,142,153,.34)'); light.addColorStop(.55, 'rgba(74,77,86,.14)'); light.addColorStop(1, 'rgba(26,27,32,0)'); q.fillStyle = light; all(q);
  person(q); q.fillStyle = grad(0, 560, 0, 752, [[0, 'rgba(5,5,7,0)'], [1, 'rgba(5,5,7,.85)']]); all(q); q.restore();
  m.fillStyle = bare; all(m); q.lineWidth = m.lineWidth = 4.4; q.strokeStyle = '#a4a7b0'; q.stroke(window); m.strokeStyle = 'rgb(255,128,0)'; m.stroke(window); // one thin steel line
  q.save(); head(q); q.restore(); // the head passes in front of the line, so there is no metal there
  { const [h, x] = sheet(); x.save(); head(x); x.restore(); x.globalCompositeOperation = 'source-in'; x.fillStyle = bare; all(x); m.drawImage(h, -500, 0, 1000, 1000); }
  const ring = (r, w, line, fill, foil) => { const p = new Path2D(hex(r)); if (fill) { q.fillStyle = fill; q.fill(p); m.fillStyle = bare; m.fill(p); } q.lineWidth = m.lineWidth = w; q.strokeStyle = line; q.stroke(p); m.strokeStyle = `rgb(${foil},128,0)`; m.stroke(p); };
  ring(86, 14, '#08080a', '#08080a', 0); ring(86, 4, metal[1], '#0c0d10', 255); ring(76, 1.5, metal[2], 0, 190); q.drawImage(flat, -500, 0, 1000, 1000); m.drawImage(lean, -500, 0, 1000, 1000); // badge on the cut corner
  const s = title.toUpperCase(), o = { w: 600, ls: .02 }, cap = Math.min(.023, .023 * .3 / textWidth(s, .023, NAME, o)); [q, m].forEach(x => setFont(x, cap, NAME, o, 1000));
  q.fillStyle = grad(-385, 0, -120, 0, [[0, metal[0]], [1, metal[1]]]); q.fillText(s, -385, 574); m.fillStyle = 'rgb(255,128,0)'; m.fillText(s, -385, 574);
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-out'; q.lineWidth = .043 * N; q.stroke(outline(new Path2D(), x => (x + .5) * N, y => y * N)); return { print: c, foil: f }; // keep the rim bare
}
