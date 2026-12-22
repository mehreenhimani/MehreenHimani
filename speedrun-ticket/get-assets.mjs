// Downloads the ticket's pictures, film, lockup, fonts and photo helpers into public/ticket and checks each one. Run: node get-assets.mjs
import { mkdir, writeFile, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const GX = 'https://public-cdn.growthx.club/PAGES/STATIC/IMAGES/'; // every file comes from GrowthX's own public CDN
const FILES = [
  ['plate.jpg', GX + '4b2a6815c7-sr_hero_kv_wide_r20.jpg', 'e5b4238a1ce6e945108442c7312e4fff'],
  ['clean.jpg', GX + '6ec81c5ba1-sr_hero_kv_wide_clean_r20.jpg', '9b1057c3d60986d2775bacad068ff507'],
  ['vapor.png', GX + '8c0688f2c7-sr_hero_kv_vapor.png', 'fab2b879d14f9169ca963d11771a8fdf'],
  ['film.mp4', GX + '10d57fdc78-sr_hero_kv_film_r20_720.mp4', '738c5c9bf3d092faeb80301deb7a611c'],
  ['lockup.svg', GX + '084a8ea21e-sr_speedrun_by_growthx_lockup.svg', '9cd0b4b10f4206f80a8bda0eda59cee2'],
  ['mark.ttf', GX + '34a2ad08a7-sr_ticket_mona_sans_900_italic.ttf', 'ef5222649f36548fec5b4630a92590f3'],
  ['name.ttf', GX + '601af8e280-sr_ticket_mona_sans_600.ttf', '055f43771ff2f162b1115e9b632e366c'],
  ['label.ttf', GX + 'ef48d7f70b-sr_ticket_mona_sans_500.ttf', 'd87a9067272614d3cbff09d1b986857a'],
  ['person.tflite', GX + 'c832f849b3-sr_ticket_selfie_segmenter.tflite', '3b2e3e1cfc7d31538caf00ff4e0fba8c'],
  ['face.tflite', GX + 'ab8831c4c6-sr_ticket_blaze_face_short_range.tflite', 'a3dd6ec31725290770b97cec0cbf94c9'],
];
await mkdir('public/ticket/wasm', { recursive: true });
for (const [name, url, md5] of FILES) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${name}: ${r.status} from ${url}`);
  const b = Buffer.from(await r.arrayBuffer()), got = createHash('md5').update(b).digest('hex'); if (got !== md5) throw new Error(`${name}: the file is not the one expected (${got})`);
  await writeFile(`public/ticket/${name}`, b); console.log('ok', name, b.length);
}
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) await copyFile(`node_modules/@mediapipe/tasks-vision/wasm/${f}`, `public/ticket/wasm/${f}`);
console.log('all files ready');
