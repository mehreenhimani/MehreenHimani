import { YOU } from './you.js';
import { MARK, NAME, LABEL } from './shape.js';
import { drawFace, drawBack } from './topHalf.js';
import { drawPrint } from './bottomHalf.js';
import { loadPhoto } from './photo.js';
import { Ticket } from './scene.js';
import { setupExport } from './exportClip.js';

const stage = document.querySelector('#stage'), note = document.querySelector('#note'), say = s => { note.textContent = s; note.hidden = !s; };
const q = new URLSearchParams(location.search), pose = q.get('pose')?.split(',').map(Number); // ?pose=0,0,0 holds the ticket still, for checking
const still = !!pose || matchMedia('(prefers-reduced-motion: reduce)').matches;
const REST = { x: .05, y: -.34, z: -.055 };
const loadLockup = async url => { const svg = new DOMParser().parseFromString(await (await fetch(url)).text(), 'image/svg+xml'); return Object.fromEntries(['speedrun', 'by', 'growth', 'x'].map(id => [id, new Path2D(svg.getElementById(id).getAttribute('d'))])); }; // SPEEDRUN by GrowthX

async function start() {
  if (!document.createElement('canvas').getContext('webgl2')) return say('3D is switched off in this browser right now. Quit the browser, open it again and come back to this page.');
  await Promise.all([[MARK, 'mark', { style: 'italic', weight: '900' }], [NAME, 'name', { weight: '600' }], [LABEL, 'label', { weight: '500' }]].map(async ([n, f, o]) => document.fonts.add(await new FontFace(n, `url(/ticket/${f}.ttf)`, o).load())));
  const picture = async f => { const i = new Image(); i.src = `/ticket/${f}`; await i.decode(); return i; };
  const [plate, clean, vapor, photo, lockup] = await Promise.all([picture('plate.jpg'), picture('clean.jpg'), picture('vapor.png'), loadPhoto('/ticket/photo'), loadLockup('/ticket/lockup.svg')]);
  const video = document.createElement('video'); video.muted = video.loop = video.playsInline = true; video.preload = 'auto'; video.src = '/ticket/film.mp4'; await new Promise(r => { video.onloadeddata = video.onerror = r; setTimeout(r, 3000); });
  if (!still) { video.play().catch(() => {}); addEventListener('pointerdown', () => video.paused && video.play().catch(() => {}), { once: true }); }
  const T = new Ticket(stage, { images: { plate, clean, vapor }, video, face: drawFace(YOU, lockup), back: drawBack(), ...await drawPrint({ level: YOU.level, photo }) });
  let s = { x: .5, y: -1.5, vx: 0, vy: 0 }, m = { x: 0, y: 0 }, drag = null, home = 0, clock = +(q.get('t') || 0), last = 0, busy = false;
  if (still) { const p = pose || [REST.x, REST.y, REST.z]; s.x = p[0]; s.y = p[1]; T.pose(...p); }
  const size = () => { if (busy) return; T.size(innerWidth, innerHeight); if (still) T.render(clock); }; addEventListener('resize', size); size();
  say(''); document.body.classList.add('in'); document.body.dataset.ready = '1';
  stage.addEventListener('webglcontextlost', e => { e.preventDefault(); say('The 3D view stopped. Refresh the page to bring it back.'); });
  // a drag turns it, all the way round if you like; a spring brings it home to the nearest side
  stage.addEventListener('pointerdown', e => { if (busy) return; stage.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; s.vx = s.vy = 0; });
  addEventListener('pointermove', e => {
    if (busy) return;
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = Math.max(8, e.timeStamp - drag.t); s.y += dx * .0085; s.x = Math.max(-.9, Math.min(.9, s.x + dy * .005)); s.vy = dx * .0085 / k * 1000; s.vx = dy * .005 / k * 1000; drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; if (still) { T.pose(s.x, s.y, REST.z); T.render(clock); } }
    else if (e.pointerType === 'mouse') { m.x = e.clientX / innerWidth * 2 - 1; m.y = e.clientY / innerHeight * 2 - 1; }
  });
  const up = () => { if (!drag) return; drag = null; home = Math.round((s.y + s.vy * .22) / Math.PI) * Math.PI; }; stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  // one step of motion: slow float, leaning towards the mouse, on a spring. The live page and the export both use it.
  const move = (s, m, home, clock, dt) => {
    const S = Math.sin, ty = home + REST.y + S(clock * .42) * .13 + m.x * .30, tx = REST.x + S(clock * .31 + 1) * .035 + m.y * .12;
    if (!drag || busy) { s.vy += ((ty - s.y) * 16 - s.vy * 6.6) * dt; s.vx += ((tx - s.x) * 16 - s.vx * 6.6) * dt; s.y += s.vy * dt; s.x += s.vx * dt; }
    T.pose(s.x, s.y, REST.z + S(clock * .37 + 2) * .012, S(clock * .62) * .018);
  };
  setupExport({ T, video, rest: REST, move, setBusy: b => { busy = b; drag = null; if (!b) size(); } });
  if (still) return;
  requestAnimationFrame(function loop(n) {
    requestAnimationFrame(loop); if (document.hidden || busy) { last = n; return; } const dt = Math.min(.033, (n - last) / 1000 || 0); last = n; clock += dt;
    move(s, m, home, clock, dt); T.render(clock, dt);
  });
}
start().catch(e => { console.error(e); say('The ticket could not load. Refresh the page. If it happens again, copy this to your AI chat: ' + e.message); });
