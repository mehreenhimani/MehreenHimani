// Fine bead-blasted metal grain, made in code.
import * as THREE from 'three';
export function grainTex(S = 1024) { // rg = bead-blast normal, ba = random facet per bead
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = S * S;
  const blur = (a, r) => { for (let p = 0; p < 3; p++) for (const hz of [1, 0]) { const b = new Float32Array(n), k = 1 / (2 * r + 1);
    for (let j = 0; j < S; j++) { let s = 0; const at = i => a[hz ? j * S + ((i + S) & (S - 1)) : ((i + S) & (S - 1)) * S + j]; for (let i = -r; i <= r; i++) s += at(i); for (let i = 0; i < S; i++) { b[hz ? j * S + i : i * S + j] = s * k; s += at(i + r + 1) - at(i - r); } } a = b; } return a; };
  const white = Float32Array.from({ length: n }, rnd), f = blur(white, 2), c = blur(white, 7), h = new Float32Array(n); let v = 0; for (let i = 0; i < n; i++) { h[i] = f[i] - c[i]; v += h[i] * h[i]; } v = 1 / Math.sqrt(v / n);
  const C = 74, cell = S / C, P = Array.from({ length: C * C }, () => { const a = rnd() * 6.283, r = Math.sqrt(-2 * Math.log(rnd() + 1e-6)) * .3; return [rnd(), rnd(), Math.cos(a) * r, Math.sin(a) * r]; }), d = new Uint8Array(n * 4), q = x => Math.max(0, Math.min(255, (x * .5 + .5) * 255));
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = j * S + i, gx = (h[j * S + ((i + 1) & (S - 1))] - h[j * S + ((i - 1) & (S - 1))]) * v, gy = (h[((j + 1) & (S - 1)) * S + i] - h[((j - 1) & (S - 1)) * S + i]) * v;
    const ci = Math.floor(i / cell), cj = Math.floor(j / cell); let m = 1e9, b; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const p = P[((cj + y + C) % C) * C + (ci + x + C) % C], dx = (ci + x + p[0]) * cell - i, dy = (cj + y + p[1]) * cell - j, e = dx * dx + dy * dy; if (e < m) { m = e; b = p; } }
    const k = m < cell * cell * .085 ? 1 : 0; d[o * 4] = q(-gx * .9); d[o * 4 + 1] = q(-gy * .9); d[o * 4 + 2] = q(k ? b[2] : 0); d[o * 4 + 3] = q(k ? b[3] : 0); }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
