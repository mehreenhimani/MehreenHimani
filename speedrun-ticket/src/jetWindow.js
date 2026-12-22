// Renders the jet window into a texture every frame. A 10 s cycle: calm, surge, calm.
import * as THREE from 'three';
import FS from './jetShader.js';
// outline of the jet on the plate; it stays still while the trail moves behind it
const JET = [[1826,1573],[1812,1600],[1790,1652],[1752,1722],[1712,1790],[1682,1834],[1652,1876],[1648,1906],[1662,1946],[1700,1982],[1760,2010],[1803,2028],[1800,2050],[1776,2070],[1722,2134],[1690,2136],[1622,2112],[1560,2106],[1512,2102],[1500,2150],[1500,2210],[1497,2262],[1478,2292],[1458,2292],[1430,2250],[1404,2232],[1386,2252],[1366,2258],[1344,2256],[1320,2252],[1304,2246],[1286,2234],[1232,2214],[1180,2214],[1158,2210],[1162,2192],[1196,2166],[1262,2128],[1290,2112],[1266,2072],[1220,2034],[1184,2010],[1156,2002],[1160,1988],[1198,1958],[1232,1912],[1246,1906],[1260,1924],[1306,1922],[1360,1902],[1420,1876],[1482,1840],[1540,1800],[1592,1764],[1640,1716],[1690,1668],[1740,1628],[1790,1592]];
export const K = 1450, JC = [1480, 1930], AT = [.125, -.715]; // plate px per ticket width, jet centre on the plate, where it sits on the card
export const CROP = [JC[0] + (-.52 - AT[0]) * K, JC[1] + (-1.08 - AT[1]) * K, 1.04 * K, 1.4 * K];
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, V = (...a) => ({ value: a.length === 2 ? new THREE.Vector2(...a) : a.length === 3 ? new THREE.Vector3(...a) : a.length === 4 ? new THREE.Vector4(...a) : a[0] });
export class JetWindow {
  constructor(r, img, video) {
    this.r = r; this.v = video; const W = 1160, H = Math.round(W * CROP[3] / CROP[2]), s = W / CROP[2];
    const tx = (i, mip) => { const t = new THREE.Texture(i); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.c = document.createElement('canvas'); this.c.width = 720; this.c.height = 1280; this.x = this.c.getContext('2d'); this.film = tx(this.c, true); this.seen = -1; this.pull();
    this.rt = new THREE.WebGLRenderTarget(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, depthBuffer: false });
    const poly = JET.map(p => new THREE.Vector2(...p)); while (poly.length < 64) poly.push(new THREE.Vector2());
    const l = Math.hypot(-426, 667), bd = [-426 / l, 667 / l];
    this.u = { uPlate: V(tx(img.plate, true)), uClean: V(tx(img.clean, true)), uFilm: V(this.film), uVap: V(tx(img.vapor, false)), uLayer: V(W, H), uRect: V(-CROP[0] * s, -CROP[1] * s, s), uT: V(0), uPoly: { value: poly }, uPolyN: V(JET.length),
      uN: V(1332, 2243), uN1: V(1312, 2242), uN2: V(1352, 2244), uD: V(-.438, .899), uJ: V(1490, 1960), uCam: V(0, 0), uTurb: V(9), uTurbT: V(0), uHaze: V(.55), uCore: V(0), uGlow: V(0), uStars: V(.8), uDepth: V(2), uStarZ: V(0), uStarK: V(.005),
      uFilmR: V(373, 463, 2238, 3979), uVapor: V(0), uWisp: V(1), uVapT: V(0), uPulse: V(0), uVP: V(1826 - bd[0] * 1400, 1573 - bd[1] * 1400), uBody: V(...bd), uNose: V(1826, 1573) };
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, vertexShader: 'in vec3 position; void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FS, depthTest: false })); m.frustumCulled = false; this.scene.add(m);
    this.t = 0; this.S = 0; this.z = 0; this.vt = 0; this.tt = 0;
  }
  reset() { this.t = this.S = this.z = this.vt = this.tt = 0; this.seen = -1; } // back to the start of the 10 s cycle, for an export
  pull() { const v = this.v; if (v.readyState > 1 && v.currentTime !== this.seen) { this.seen = v.currentTime; this.x.drawImage(v, 0, 0, 720, 1280); this.film.needsUpdate = true; } }
  step(dt) {
    const u = this.u; this.t += dt; const c = (this.t % 10) / 10, S = this.S = ss(0, .3, c) * (1 - ss(.5, .9, c)), t = this.t, sh = 5 * S * S;
    this.z += dt * .06 * (1 + 2.4 * S); this.vt += dt * (1 + S); this.tt += dt * 110 * (1 + .6 * S); if (dt) { this.pull(); const k = 1 + .45 * S; if (Math.abs(this.v.playbackRate - k) > .04) this.v.playbackRate = k; }
    u.uT.value = t; u.uCam.value.set(sh * (Math.sin(t * 17.3) * .6 + Math.sin(t * 29.1 + 1.7) * .4), sh * (Math.sin(t * 13.7 + .5) * .6 + Math.sin(t * 23.9) * .4));
    u.uTurb.value = 9 + 16 * S; u.uTurbT.value = this.tt; u.uHaze.value = .55 + .8 * S; u.uCore.value = .55 * S; u.uGlow.value = .22 * S; u.uStarZ.value = this.z; u.uStarK.value = .005 * (1 + 2.2 * S); u.uVapor.value = .95 * S; u.uVapT.value = this.vt; u.uPulse.value = .6 * S;
    const r = this.r; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); r.setRenderTarget(null);
  }
}
