// The Export panel: a 10 s MP4 clip or a still PNG of the ticket, made in this browser. Nothing is uploaded.
// Every frame is rendered at an exact time on a 30 fps clock (not in real time), so the same ticket always gives the same file.
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

const FORMATS = { post: ['4:5 post', 1080, 1350], story: ['9:16 story', 1080, 1920], square: ['1:1 square', 1080, 1080], wide: ['16:9 wide', 1920, 1080] };
const FPS = 30, SECONDS = 10, STILL_AT = 135; // the still is frame 135 (4.5 s), when the trail is at its fullest
const H264 = ['avc1.640028', 'avc1.4D4028', 'avc1.42E028', 'avc1.42E01F']; // High, Main, Baseline: the first that really encodes wins
const canClip = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
const breathe = () => new Promise(r => setTimeout(r, 0));
const within = (p, ms, what) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error(`${what} took longer than ${ms / 1000} s`)), ms); p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }); });

async function encoderFor(width, height) {
  for (const codec of H264) {
    const config = { codec, width, height, bitrate: 10_000_000, framerate: FPS, latencyMode: 'quality' };
    try { if (!(await VideoEncoder.isConfigSupported(config)).supported) continue; } catch { continue; }
    const probe = document.createElement('canvas'); probe.width = width; probe.height = height; probe.getContext('2d').fillRect(0, 0, 4, 4);
    let failed = false; const e = new VideoEncoder({ output: () => {}, error: () => { failed = true; } });
    try { e.configure(config); const f = new VideoFrame(probe, { timestamp: 0, duration: 33_333 }); e.encode(f, { keyFrame: true }); f.close(); await within(e.flush(), 4000, 'Checking the video encoder'); if (!failed) return config; }
    catch {} finally { if (e.state !== 'closed') e.close(); }
  }
  throw new Error('This browser cannot make MP4 videos. Open the page in Chrome or Edge on a laptop.');
}

function save(blob, name) { const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60_000); }

export function setupExport({ T, video, rest, move, setBusy }) {
  const canvas = T.r.domElement, panel = document.createElement('aside');
  panel.className = 'export'; panel.setAttribute('aria-label', 'Export');
  panel.innerHTML = `<strong>Export</strong><small>${canClip() ? 'A 10 second video or a still image, made in this browser. Nothing is uploaded.' : 'Videos need Chrome or Edge on a laptop. You can still save an image.'}</small>
    <select aria-label="Size">${Object.entries(FORMATS).map(([k, [l, w, h]]) => `<option value="${k}">${l} · ${w}×${h}</option>`).join('')}</select>
    <button type="button" class="go" data-kind="clip">Export 10s video</button><button type="button" class="still" data-kind="still">Save image</button>
    <progress max="1" value="0" hidden></progress><small class="done" role="status"></small>`;
  document.body.append(panel);
  const [pick, clipB, stillB, bar, done] = ['select', '.go', '.still', 'progress', '.done'].map(s => panel.querySelector(s));
  clipB.disabled = !canClip();

  // Moves the ticket, the trail and the film to frame i of the export timeline. The film is seeked, never played, so it lands on the same frame every time.
  async function frames(count, width, height, ratio, each) {
    const dt = 1 / FPS, s = { x: rest.x, y: rest.y, vx: 0, vy: 0 }, m = { x: 0, y: 0 }, length = video.duration || 0; let film = 0;
    T.size(width / ratio, height / ratio, ratio); T.jet.reset();
    for (let i = 0; i < count; i++) {
      const clock = (i + 1) * dt; film += dt * (1 + .45 * T.jet.S);
      if (length) await new Promise(r => { const t = (film % length), end = () => { video.removeEventListener('seeked', end); r(); }; if (Math.abs(video.currentTime - t) < 1e-6) return r(); video.addEventListener('seeked', end); video.currentTime = t; setTimeout(end, 3000); });
      move(s, m, 0, clock, dt);
      if (each.draw(i)) T.render(clock, dt); else T.jet.step(dt);
      await each.after(i);
    }
  }

  async function run(kind) {
    const [, w, h] = FORMATS[pick.value], name = `speedrun-ticket-${pick.value}`, playing = !video.paused;
    setBusy(true); panel.dataset.busy = '1'; [pick, clipB, stillB].forEach(b => b.disabled = true); bar.hidden = false; bar.value = 0; done.textContent = '';
    video.pause();
    try {
      if (kind === 'still') {
        await frames(STILL_AT + 1, w * 2, h * 2, 3, { draw: i => i === STILL_AT, after: async i => { bar.value = i / STILL_AT; if (i % 8 === 0) await breathe(); } });
        const blob = await new Promise(r => canvas.toBlob(r, 'image/png')); save(blob, name + '.png');
        done.textContent = `Saved to Downloads as ${name}.png`;
      } else {
        const config = await encoderFor(w, h), muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h }, fastStart: 'in-memory' });
        let broken = null; const enc = new VideoEncoder({ output: (c, meta) => muxer.addVideoChunk(c, meta), error: e => { broken = e; } }); enc.configure(config);
        const total = FPS * SECONDS, us = Math.round(1e6 / FPS);
        try {
          await frames(total, w, h, 1.5, { draw: () => true, after: async i => {
            if (broken) throw broken;
            const f = new VideoFrame(canvas, { timestamp: i * us, duration: us }); enc.encode(f, { keyFrame: i % FPS === 0 }); f.close(); bar.value = i / total; clipB.textContent = `Rendering ${Math.round(i / total * 100)}%`;
            const t0 = performance.now(); while (enc.encodeQueueSize > 4) { if (broken) throw broken; if (performance.now() - t0 > 10_000) throw new Error('The video encoder stopped. Try Chrome or Edge on a laptop.'); await breathe(); }
            if (i % 4 === 0) await breathe();
          } });
          clipB.textContent = 'Encoding…'; bar.removeAttribute('value');
          await within(enc.flush(), 60_000, 'Finishing the video'); if (broken) throw broken; muxer.finalize();
        } finally { if (enc.state !== 'closed') enc.close(); }
        const blob = new Blob([muxer.target.buffer], { type: 'video/mp4' }); save(blob, name + '.mp4');
        done.textContent = `Saved to Downloads as ${name}.mp4 · ${(blob.size / 1_048_576).toFixed(1)} MB`;
      }
    } catch (e) { console.error(e); done.textContent = e.message || 'Export failed. Refresh the page and try again.'; }
    finally {
      bar.hidden = true; clipB.textContent = 'Export 10s video'; [pick, stillB].forEach(b => b.disabled = false); clipB.disabled = !canClip(); delete panel.dataset.busy;
      T.jet.reset(); setBusy(false); if (playing) video.play().catch(() => {});
    }
  }
  clipB.addEventListener('click', () => run('clip')); stillB.addEventListener('click', () => run('still'));
}
