// Cuts the person out of their photo, sets a calm dark exposure, and works out where the face goes on the ticket.
// Runs in the browser; the photo never leaves the laptop.
import { FilesetResolver, ImageSegmenter, FaceDetector } from '@mediapipe/tasks-vision';
import { canvas } from './shape.js';

const EYES = { x: 191, y: 398 }, FACE = 123, TOP = 290, FOOT = 752; // on the ticket, 1000 units wide: point between the eyes, height of the face box, highest the hair may reach, bottom of the frame
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function box(a, w, h, r) { // mean over a (2r+1) square
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) { let s = 0; const at = x => a[y * w + Math.min(w - 1, Math.max(0, x))]; for (let x = -r; x <= r; x++) s += at(x); for (let x = 0; x < w; x++) { t[y * w + x] = s / (2 * r + 1); s += at(x + r + 1) - at(x - r); } }
  for (let x = 0; x < w; x++) { let s = 0; const at = y => t[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = -r; y <= r; y++) s += at(y); for (let y = 0; y < h; y++) { o[y * w + x] = s / (2 * r + 1); s += at(y + r + 1) - at(y - r); } }
  return o;
}
function refine(m, lum, w, h, r, eps) { // guided filter: pulls the soft mask onto the real edges of hair and shoulders
  const mul = (a, b) => a.map((v, i) => v * b[i]), I = box(lum, w, h, r), P = box(m, w, h, r), IP = box(mul(lum, m), w, h, r), II = box(mul(lum, lum), w, h, r), a = I.map((v, i) => (IP[i] - v * P[i]) / (II[i] - v * v + eps)), b = P.map((v, i) => v - a[i] * I[i]), A = box(a, w, h, r), B = box(b, w, h, r);
  return lum.map((v, i) => A[i] * v + B[i]);
}

export async function loadPhoto(url) {
  const img = new Image(); img.src = url; await img.decode();
  const k = Math.min(1, 1500 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k), c = canvas(w, h), q = c.getContext('2d', { willReadFrequently: true });
  q.imageSmoothingQuality = 'high'; q.drawImage(img, 0, 0, w, h); const D = q.getImageData(0, 0, w, h), d = D.data, n = w * h;
  let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 128) clear++;
  const files = await FilesetResolver.forVisionTasks('/ticket/wasm'), opt = f => ({ baseOptions: { modelAssetPath: `/ticket/${f}`, delegate: 'CPU' }, runningMode: 'IMAGE' });
  const finder = await FaceDetector.createFromOptions(files, opt('face.tflite')), face = finder.detect(c).detections.sort((a, b) => b.boundingBox.height - a.boundingBox.height)[0]; finder.close();
  let mask = new Float32Array(n);
  if (clear > n * .05) for (let i = 0; i < n; i++) mask[i] = d[i * 4 + 3] / 255; // already cut out
  else {
    const seg = await ImageSegmenter.createFromOptions(files, { ...opt('person.tflite'), outputConfidenceMasks: true, outputCategoryMask: false }), r = seg.segment(c), m = r.confidenceMasks[r.confidenceMasks.length - 1];
    const raw = m.getAsFloat32Array(), lum = new Float32Array(n), sx = m.width / w, sy = m.height / h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; mask[i] = ss(.25, .75, raw[Math.floor(y * sy) * m.width + Math.floor(x * sx)]); lum[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; }
    r.close(); seg.close(); mask = refine(mask, lum, w, h, Math.round(w * .008), 1e-4); mask.forEach((v, i) => { mask[i] = ss(.15, .85, v); });
  }
  const f = face ? face.boundingBox : { originX: w * .32, originY: h * .2, width: w * .36, height: w * .36 }, ex = face ? (face.keypoints[0].x + face.keypoints[1].x) / 2 * w : w / 2, ey = face ? (face.keypoints[0].y + face.keypoints[1].y) / 2 * h : f.originY + f.height * .35;
  // exposure: sit just under the white text; only half of the difference is corrected, so every skin tone stays its own
  let sum = 0, cnt = 0; for (let y = Math.max(0, f.originY | 0); y < Math.min(h, f.originY + f.height); y += 2) for (let x = Math.max(0, f.originX | 0); x < Math.min(w, f.originX + f.width); x += 2) { const i = (y * w + x) * 4; sum += .21 * (d[i] / 255) ** 2.2 + .72 * (d[i + 1] / 255) ** 2.2 + .07 * (d[i + 2] / 255) ** 2.2; cnt++; }
  const gain = .62 * Math.min(1.5, Math.max(.6, Math.sqrt(.2 / Math.max(.02, sum / Math.max(1, cnt))))), neck = f.originY + f.height;
  for (let i = 0; i < n; i++) {
    const y = Math.floor(i / w), x = i % w, p = [0, 1, 2].map(j => (d[i * 4 + j] / 255) ** 2.2), hi = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), lo = Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    const pale = ss(.10, .22, p[0] * .21 + p[1] * .72 + p[2] * .07) * ss(.16, .08, (hi - lo) / Math.max(hi, 5)) * ss(neck + .01 * h, neck + .06 * h, y), g = gain * (1 - pale) + .15 * pale; // pale clothes go grey, so they never compete with SPEEDRUN
    const top = Math.max(p[0], p[1], p[2]) * g, lim = top < .26 ? top : .26 + .16 * (1 - Math.exp(-(top - .26) / .16)), s = g * lim / Math.max(top, 1e-4);
    for (let j = 0; j < 3; j++) d[i * 4 + j] = 255 * Math.min(1, p[j] * s) ** (1 / 2.2);
    d[i * 4 + 3] = 255 * mask[i] * ss(0, .03 * w, x) * ss(0, .03 * w, w - 1 - x) * ss(0, .06 * h, h - 1 - y); // fade where the photo itself was cropped
  }
  q.putImageData(D, 0, 0);
  let hair = 0; find: for (let y = 0; y < h; y++) { let s = 0; for (let x = Math.max(0, Math.round(ex - f.width / 2)); x < Math.min(w, ex + f.width / 2); x++) if (mask[y * w + x] > .5 && ++s > f.width * .12) { hair = y; break find; } }
  let s = Math.min(FACE / f.height, (EYES.y - TOP) / Math.max(1, ey - hair)), y = EYES.y - ey * s; // tall hair makes the whole person a little smaller
  if (y + h * s * .97 < FOOT) { s = Math.min(215 / f.height, (FOOT - TOP) / (h * .97 - hair)); y = FOOT - h * s * .97; } // a tight crop is shown larger, so the person always reaches the bottom of the frame
  return { image: c, x: EYES.x - ex * s, y, w: w * s, h: h * s };
}
