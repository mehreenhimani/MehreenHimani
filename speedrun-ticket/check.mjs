// Compares every file with the original. Run: node check.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const EXPECT = {
  'package.json': '9e2bf0cab7e1',
  'get-assets.mjs': '0da68173ba77',
  'index.html': 'cf709e402724',
  'src/main.js': '5f9365a69d13',
  'src/exportClip.js': '3d38ebe32d80',
  'src/shape.js': '4f02e2ec6353',
  'src/topHalf.js': '80868bc0a484',
  'src/bottomHalf.js': '15f1f62022c0',
  'src/photo.js': '9b60ebbea76b',
  'src/scene.js': '966d3a6069be',
  'src/jetWindow.js': '8641ca7ad67e',
  'src/jetShader.js': '89b24a6bffb1',
  'src/grain.js': '9ece881f5359',
};
const norm = s => s.replace(/\r/g, '').split('\n').map(l => l.trimEnd()).join('\n').trim();
let bad = 0;
for (const [f, want] of Object.entries(EXPECT)) {
  let got = 'missing'; try { got = createHash('md5').update(norm(readFileSync(new URL(f, import.meta.url), 'utf8'))).digest('hex').slice(0, 12); } catch {}
  if (got !== want) { bad++; console.log('DIFFERENT:', f, got === 'missing' ? '(missing)' : ''); }
}
console.log(bad ? bad + ' file(s) to fix' : 'all files match'); process.exit(bad ? 1 : 0);
