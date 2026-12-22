// Black ticket face, top half, plus the back. Three matching canvases:
//   color  = mask: red ink, green polished trim, blue GrowthX X
//   mat    = roughness, metal, grain
//   relief = height, window, etched trail
import { TW, TH, U, X, Y, LOGO, MARK, LABEL, outline, canvas, setFont, textWidth } from './shape.js';
import { bottomInk } from './bottomHalf.js';

const CODE = 'SPEEDRUN/07', SUPPORT = 'INDIA’S FIRST LIVE AI COURSE';
const ARC = [[-.53, -.3], [-.4908, -.3614], [-.4886, -.4142], [-.4799, -.4773], [-.4648, -.5395], [-.4433, -.6001], [-.4158, -.6584], [-.3826, -.7137], [-.344, -.7656], [-.3004, -.8134], [-.2523, -.8566], [-.2003, -.8946], [-.1448, -.9272], [-.0866, -.9539], [-.0263, -.9745], [.0356, -.9887], [.1, -.998], [.2, -1.004], [.3, -1.09]]; // top left edge of the window
const LOW = [[-.52, -.133], [-.4886, -.136], [-.274, -.152], [-.103, -.181], [.011, -.209], [.154, -.266], [.261, -.331], [.351, -.399], [.44, -.506], [.49, -.612], [.53, -.72]]; // lower edge of the window = upper edge of the band
const OUT = [[-.52, -.063], [-.4886, -.066], [-.203, -.091], [0, -.131], [.154, -.181], [.297, -.256], [.4, -.349], [.447, -.406], [.53, -.53]]; // lower edge of the band
function spline(p, k = 24) {
  const o = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t;
      o.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); }
  }
  o.push(p[p.length - 1]); return o;
}
const arc = spline(ARC), low = spline(LOW), out = spline(OUT);
const poly = a => { const p = new Path2D(); a.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); return p; };
const rgb = a => `rgb(${a.map(v => Math.round(v * 255)).join(',')})`;

export function drawFace(person, lockup) {
  const C = canvas(TW, TH), M = canvas(TW, TH), H = canvas(TW, TH), all = [C, M, H].map(c => c.getContext('2d')), [c, m, h] = all;
  const each = f => all.forEach(f), body = outline(new Path2D(), X, Y);
  const set = (col, mat, hgt, g = 0) => { c.fillStyle = c.strokeStyle = col; m.fillStyle = m.strokeStyle = rgb(mat); h.fillStyle = h.strokeStyle = rgb([hgt, g, 0]); };
  const ink = () => set('#ff0000', [.34, 1, 0], .2), faint = () => set('#a00000', [.4, 1, 0], .26);
  set('#000', [.5, 1, 1], .55); each(q => q.fillRect(0, 0, TW, TH)); each(q => { q.save(); q.clip(body); });
  set('#000', [.1, 0, 0], .55, 1); each(q => q.fill(poly([...arc, [.56, -1.12], ...low.slice().reverse(), [-.56, -.133], [-.56, -.3]]))); // sunk window, the shader puts the live jet in it
  set('#007000', [.2, 1, 0], .55); each(q => { q.lineWidth = .009 * U; q.stroke(poly(arc)); });
  const g = h.createLinearGradient(0, Y(-.2), 0, Y(.235)); g.addColorStop(0, 'rgba(0,0,255,1)'); g.addColorStop(.3, 'rgba(0,0,255,.82)'); g.addColorStop(.6, 'rgba(0,0,255,.36)'); g.addColorStop(.82, 'rgba(0,0,255,.09)'); g.addColorStop(1, 'rgba(0,0,255,0)');
  h.save(); h.globalCompositeOperation = 'lighter'; h.fillStyle = g; h.fill(poly([...out, [.56, .3], [-.56, .3]])); h.restore(); // where the trail is etched into the metal
  set('#005a00', [.09, 1, 0], .55); each(q => q.fill(poly([...low, ...out.slice().reverse()]))); // black chrome band
  set('#00ff00', [.22, 1, 0], .55); each(q => { q.lineWidth = .0032 * U; q.stroke(poly(low)); q.lineWidth = .0018 * U; q.stroke(poly(out)); });
  set('#002c00', [.24, 1, 0], .55); each(q => { q.lineWidth = .043 * U; q.stroke(body); }); // raised rim
  const ring = (x, y, r, w) => each(q => { q.lineWidth = w * U; q.beginPath(); q.arc(X(x), Y(y), r * U, 0, 7); q.stroke(); });
  const dot = (x, y, r) => each(q => { q.beginPath(); q.arc(X(x), Y(y), r * U, 0, 7); q.fill(); });
  const seg = (a, b, d, e, w) => each(q => { q.lineWidth = w * U; q.beginPath(); q.moveTo(X(a), Y(b)); q.lineTo(X(d), Y(e)); q.stroke(); });
  faint(); // two targets
  ring(-.339, -.917, .055, .0014); ring(-.339, -.917, .08, .0014); seg(-.467, -.917, -.211, -.917, .0014); seg(-.339, -1.035, -.339, -.8, .0014); dot(-.339, -.917, .0075);
  ring(.301, .017, .048, .0016); ring(.301, .017, .036, .0014); seg(.205, .017, .397, .017, .0014); seg(.301, -.079, .301, .113, .0014); dot(.301, .017, .0075);
  set('#b00000', [.5, 1, 0], .1); for (let i = 0; i < 21; i++) { const x = -.405 + i * .0395; seg(x, .259, x + .0205, .259, .0036); } // tear line
  const text = (s, x, y, cap, f, o = {}) => each(q => { setFont(q, cap, f, o); q.textAlign = o.al || 'left'; q.fillText(s, X(x), Y(y)); });
  ink();
  { // SPEEDRUN/07 runs along the lower edge of the band
    const cap = .036, o = { ls: .07, w: 500 }, total = textWidth(CODE, cap, LABEL, o);
    const base = out.map((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - (b[1] - a[1]) / l * .06, p[1] + (b[0] - a[0]) / l * .06, Math.atan2(b[1] - a[1], b[0] - a[0])]; });
    const L = [0]; for (let i = 1; i < base.length; i++) L[i] = L[i - 1] + Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1]);
    const start = L[base.findIndex(p => p[0] > .392)] - total;
    for (let i = 0; i < CODE.length; i++) {
      const at = start + (textWidth(CODE.slice(0, i), cap, LABEL, o) + textWidth(CODE.slice(0, i + 1), cap, LABEL, o)) / 2, k = L.findIndex(q => q > at), f = (at - L[k - 1]) / (L[k] - L[k - 1]), a = base[k - 1], b = base[k];
      each(q => { q.save(); q.translate(X(a[0] + (b[0] - a[0]) * f), Y(a[1] + (b[1] - a[1]) * f)); q.rotate(a[2] + (b[2] - a[2]) * f); setFont(q, cap, LABEL, { w: 500 }); q.textAlign = 'center'; q.fillText(CODE[i], 0, 0); q.restore(); });
    }
  }
  text(SUPPORT, -.385, .232, .0146, LABEL, { ls: .1, w: 500 });
  { // SPEEDRUN by GrowthX comes from lockup.svg, drawn where the file says (1/1000 ticket widths from the ticket's centre)
    each((q, i) => { q.save(); q.translate(X(0), Y(0)); q.scale(U / 1000, U / 1000); ['speedrun', 'by', 'growth'].forEach(id => q.fill(lockup[id])); if (!i) q.fillStyle = '#0000ff'; q.fill(lockup.x); q.restore(); });
  }
  bottomInk({ text, ink, faint }, person);
  each(q => q.restore());
  const S = canvas(TW, TH), s = S.getContext('2d'); s.filter = 'blur(1.8px)'; s.drawImage(H, 0, 0);
  return { color: C, mat: M, relief: S };
}

export function drawBack() { // red = height, green = silver ink
  const c = canvas(TW, TH), q = c.getContext('2d'); q.fillStyle = 'rgb(140,0,0)'; q.fillRect(0, 0, TW, TH); const body = outline(new Path2D(), x => TW - X(x), Y);
  const k = .56 * U / 251; q.save(); q.translate(TW / 2 - 1094.5 * k, Y(-.22) - 158 * k); q.scale(k, k); q.fillStyle = 'rgb(40,0,0)'; q.fill(new Path2D(LOGO[1])); q.restore();
  q.fillStyle = 'rgb(50,255,0)'; q.textAlign = 'center'; setFont(q, .07, MARK, { italic: 1, w: 900 }); q.fillText('SPEEDRUN', TW / 2, Y(.55)); setFont(q, .0172, LABEL, { w: 500, ls: .16 }); q.fillText(SUPPORT, TW / 2, Y(.62));
  q.lineWidth = .026 * U; q.strokeStyle = 'rgb(205,0,0)'; q.stroke(body); const S = canvas(TW, TH), s = S.getContext('2d'); s.filter = 'blur(2px)'; s.drawImage(c, 0, 0); return S;
}
