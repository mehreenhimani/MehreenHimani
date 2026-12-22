import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { grainTex } from './grain.js';
import { outline, TW, TH, U } from './shape.js';
import { JetWindow, K, JC, AT, CROP } from './jetWindow.js';

const DEPTH = .066, BEV = .0125;

// Studio: everything bright is a softbox with real edges, everything else is black. World space, z to camera.
const live = /* glsl */`
vec3 spectrum(float t){ t = abs(mod(t+1.,2.)-1.)*6.; // brand trail, violet to red, mirrored
  vec3 c = mix(vec3(.36,.07,.92), vec3(.06,.26,1.), clamp(t,0.,1.)); c = mix(c, vec3(.0,.72,.92), clamp(t-1.,0.,1.)); c = mix(c, vec3(.10,.78,.28), clamp(t-2.,0.,1.));
  c = mix(c, vec3(1.,.84,.08), clamp(t-3.,0.,1.)); c = mix(c, vec3(1.,.36,.04), clamp(t-4.,0.,1.)); return mix(c, vec3(.92,.06,.12), clamp(t-5.,0.,1.)); }

// The trail is the hero film; its light on the metal is sampled from the film itself. These two only say which colour the air has where.
float liveD(vec2 p){ return dot(p, vec2(-.438,-.899)) + .474; }
vec3 liveC(vec2 p){ float s = dot(p, vec2(.899,-.438)); return spectrum(clamp((s + .52)/.62, 0., 1.))*exp(-pow((s + .20)/.46, 2.))*smoothstep(-.30, .15, liveD(p)); }
// One wide soft light glides over the ticket every 9 s: eased in, eased out, then stillness.
float glide(vec2 p, float t, float w){ float a = clamp(fract(t/9. + .06)/.36, 0., 1.); a = a*a*a*(a*(a*6. - 15.) + 10.); float x = dot(p, normalize(vec2(.90,-.44))) - mix(-1.45, 1.45, a); return exp(-x*x/(w*w)); }
`;
const lib = /* glsl */`
precision highp float; varying vec3 vW, vP, vN, vTx, vTy; varying float vF;
uniform vec3 uEye; uniform float uT; uniform sampler2D uTrail, uGrain;
${live}
float sbox(vec3 r, vec3 d, vec2 h, float roll, float s){ d = normalize(d); vec3 x = normalize(cross(vec3(0.,1.,0.), d)), y = cross(d, x); float c = cos(roll), n = sin(roll); vec3 x2 = c*x + n*y, y2 = -n*x + c*y;
  float z = dot(r, d); if (z <= .02) return 0.; vec2 p = abs(vec2(dot(r,x2), dot(r,y2))/z); vec2 q = 1. - smoothstep(h - s, h + s, p); return q.x*q.y * (h.x/(h.x + s*.6)) * (h.y/(h.y + s*.4)); }
vec3 studio(vec3 r, float ro){ float s = .012 + ro*ro*1.6 + ro*.12; vec3 c = vec3(.006,.007,.010);
  c += vec3(1.00,1.02,1.08)*3.2*sbox(r, vec3(-1.,.12,.16), vec2(.13,1.5), .05, s);        // strip, left
  c += vec3(1.,1.02,1.06)*2.6*sbox(r, vec3(-.80,.10,-.60), vec2(.16,1.5), .0, s);         // rear left rim
  c += vec3(1.04,1.00,.97)*2.8*sbox(r, vec3(.80,.12,.60), vec2(.085,1.1), -.05, s);       // strip, front right: lights the near chamfer
  c += vec3(1.02,1.,.98)*1.5*sbox(r, vec3(.62,.16,-.78), vec2(.13,.62), .0, s*1.3);        // rear right: shows the wall
  c += vec3(1.)*2.4*sbox(r, vec3(.05,1.,.22), vec2(1.1,.26), 0., s);                      // overhead bank
  float k = sbox(r, vec3(-.635,.235,.74), vec2(.062,.85), .52, s);                        // key: tall diagonal box the face sweeps through
  c += vec3(1.,1.01,1.04)*2.1*k;
  c += vec3(.95,1.,1.1)*1.0*sbox(r, vec3(-.50,.20,.84), vec2(.010,.85), .52, s*.6);         // its thin companion
  c += vec3(.5,.55,.7)*.10*sbox(r, vec3(.5,-.8,.35), vec2(.9,.3), 0., s);                 // low fill
  return c; }
vec2 kuv(vec2 p){ vec2 px = vec2((p.x - (${AT[0]}))*${K}. + ${JC[0]}., (-p.y - (${AT[1]}))*${K}. + ${JC[1]}.); vec2 u = (px - vec2(${CROP[0].toFixed(1)}, ${CROP[1].toFixed(1)}))/vec2(${CROP[2].toFixed(1)}, ${CROP[3].toFixed(1)}); return vec2(u.x, 1. - u.y); }
vec3 lin(vec3 c){ return pow(max(c, 0.), vec3(2.2)); }
const vec2 TD = vec2(-.438, -.899); // trail direction on the card, y up
float h1(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x), f.y) - .5; }
// The same film past the end of the window texture, at the same place and scale
vec3 filmAt(sampler2D f, vec2 p){ vec2 P = vec2((p.x - (${AT[0]}))*${K}. + ${JC[0]}., (-p.y - (${AT[1]}))*${K}. + ${JC[1]}.), u = (P - vec2(373.,463.))/vec2(2238.,3979.), e = min(u, 1. - u); return lin(texture2D(f, clamp(u, 0., 1.), .6).rgb)*smoothstep(0., .14, e.x)*smoothstep(0., .07, e.y); }
vec3 trail(vec2 p, float bias){ return lin(texture2D(uTrail, kuv(p), bias).rgb); }
vec3 fres(vec3 f, float c){ return f + (1. - f)*pow(1. - clamp(c, 0., 1.), 5.); }
`;
const VS = `attribute float aF; varying float vF; varying vec3 vW,vP,vN,vTx,vTy; void main(){ vF=aF; vP=position; mat3 m=mat3(modelMatrix); vN=m*normal; vTx=m*vec3(1,0,0); vTy=m*vec3(0,1,0); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const cardFS = lib + /* glsl */`
uniform sampler2D uCol, uMat, uRel, uBack, uPrint, uFoil, uFilm;
const vec3 uF0 = vec3(.036,.037,.041), uEdge = vec3(.82,.83,.86); const float uRo = .3, uBump = .05, uScale = 4.2, uGlint = .02; // black titanium, bright steel edge
void main(){
  vec3 V = normalize(uEye - vW), Tx = normalize(vTx), Ty = normalize(vTy), Nz = normalize(cross(Tx, Ty)), N = normalize(vN), col = vec3(0.);
  vec2 uv = vec2(vP.x*${U}./${TW}. + .5, vP.y*${U}./${TH}. + .5), e = max(vec2(1.5)/vec2(${TW}., ${TH}.), fwidth(uv)*.75);
  bool front = vF > .5, rear = vF < -.5;
  vec3 F0 = uEdge, Ng = N; float ro = .16, win = 0., gr = 0., cover = 0., hold = 0.; vec2 fac = vec2(0.);
  vec3 spill = trail(vP.xy + TD*-.015, 5.5); float gw = glide(vP.xy, uT, .20), gn1 = glide(vP.xy, uT, .035); vec3 lc = liveC(vP.xy); // the trail's own light, thrown on nearby metal
  if (front) {
    Ng = Nz; vec4 rl = texture2D(uRel, uv); vec3 k = texture2D(uCol, uv).rgb, m = texture2D(uMat, uv).rgb; win = smoothstep(.4, .6, rl.g);
    float hx = texture2D(uRel, uv + vec2(e.x,0.)).r - texture2D(uRel, uv - vec2(e.x,0.)).r, hy = texture2D(uRel, uv + vec2(0.,e.y)).r - texture2D(uRel, uv - vec2(0.,e.y)).r;
    gr = m.b; vec4 g = texture2D(uGrain, vP.xy*uScale); vec2 gn = g.xy*2. - 1.; fac = g.zw*2. - 1.;
    N = normalize(Ng + Tx*(-hx*3.2 + gn.x*gr*uBump) + Ty*(-hy*3.2 + gn.y*gr*uBump));
    float body = 1. - max(k.r, max(k.g, k.b)); ro = mix(m.r, uRo, gr);
    F0 = uF0*gr + vec3(.10,.103,.11)*(1.-gr); F0 = mix(F0, vec3(.86,.87,.90), k.g); F0 = mix(F0, vec3(.93,.94,.97), k.r); F0 = mix(F0, vec3(.10,.42,1.), k.b);
    ro = clamp(sqrt(ro*ro + min(.12, dot(fwidth(N), fwidth(N))*.35)), .05, 1.); vec3 R = reflect(-V, N); float nv = max(dot(N, V), .03); vec3 F = fres(F0, nv)*mix(1., .75, ro);
    if (win > .01) { // sunk window: view ray refracts down to the glowing plate, polished crystal on top
      vec3 I = refract(-V, Ng, 1./1.45); vec2 off = vec2(dot(I, Tx), dot(I, Ty))/max(-dot(I, Ng), .2)*.05;
      vec3 t = trail(vP.xy + off, 0.); float ed = 1. - smoothstep(.0, .5, texture2D(uRel, uv, 5.).g);
      vec3 glass = studio(reflect(-V, Ng), .03)*fres(vec3(.012), dot(Ng, V))*.28;
      col = (t*.92 + vec3(.0010,.0013,.0024))*(1. - .7*ed) + glass; 
    }
    vec3 c = studio(R, ro)*F; c *= mix(1., .55, gr); c = mix(c, .34*(1. - exp(-c/.34)), (1. - gr)*(1. - k.r)); // black stays black; the band keeps a soft shoulder
    c += F0*(.006 + .03*max(dot(N, normalize(vec3(-.5,.7,.6))), 0.)) ; // air
    float ink = max(k.r, k.b); c += 1.62*ink*mix(vec3(.36,.365,.38)*k.r, vec3(.03,.20,.62), k.b)*(.55 + .45*max(dot(N, normalize(vec3(-.4,.5,.75))), 0.)); // ink stays readable off the highlight
    float dn = -vP.y, run = max(smoothstep(.01, .06, rl.b), smoothstep(.10, .15, dn)), fall = pow(1. - clamp((dn + .20)/1.12, 0., 1.), 2.); // under the band the trail runs on down the ticket and thins out slowly to nothing
    vec3 et = mix(trail(vP.xy, 0.), filmAt(uFilm, vP.xy), smoothstep(.02, .22, dn)); float em = run*fall*gr*(1. - ink); c += et*em*(.62 + .5*gn.x*uBump*3.)*.75; // trail etched into the metal
    float near = mix(.04, 1., smoothstep(-.30, .02, vP.y)); c += spill*(F0*.5 + .006)*(1. - gr*.7)*near*(1.-ink*.8);
    vec3 Fn = normalize(Ng + (Tx*fac.x + Ty*fac.y)*.8), H = normalize(V + normalize(vec3(-.6,.45,.66))); c += gr*uGlint*smoothstep(.975,.998,dot(Fn,H))*vec3(.55,.57,.62);
    vec4 ph = texture2D(uPrint, vec2(vP.x + .5, vP.y + 1.)); if (vP.y < -.02) { // printed layer (photo, frame, badge): flat, lit by the trail's colours and the passing light; the title stays above it
      cover = ph.a*(1. - ink*step(vP.y, -.7)); vec3 p = lin(ph.rgb/max(ph.a, .004));
      p *= 1.0 + lc*.5 + vec3(gw*.07); p += spill*.05*smoothstep(-.55, -.15, vP.y);
      { // foil: the frame, badge and level name are pressed metal, with a glint every 6.5 s
        vec2 fu = vec2(vP.x + .5, vP.y + 1.), fe = max(vec2(1./2048.), fwidth(fu)*.6); vec4 fm = texture2D(uFoil, fu); float fx = texture2D(uFoil, fu + vec2(fe.x, 0.)).r - texture2D(uFoil, fu - vec2(fe.x, 0.)).r, fy = texture2D(uFoil, fu + vec2(0., fe.y)).r - texture2D(uFoil, fu - vec2(0., fe.y)).r;
        vec3 A = lin(ph.rgb/max(ph.a, .004)), Nf = normalize(Ng + Tx*((fm.g - .502)*.62*step(.2, fm.r) - fx*.22) - Ty*fy*.22); // each plane leans a touch, edges are pressed
        vec3 m = A*(.50 + .25*max(dot(Nf, normalize(vec3(-.4,.5,.75))), 0.)) + studio(reflect(-V, Nf), .16)*A*.85; float q = (vP.x*.8 - vP.y*.5) + fm.g*.5, gl = exp(-pow((q - mix(-.6, 2.2, fract(uT/6.5)*1.0))/.07, 2.));
        m += A*lc*.25 + (A*1.1 + .12)*(gl*.85 + gw*.25); p = mix(p, m*min(1., .84/max(m.r, max(m.g, m.b))), fm.r*ph.a); }
      c = mix(c, p, cover); c = mix(c, min(c, vec3(.74)), ink); } // white text stays crisp: never bright enough to bloom
    col = mix(c, col, win);
    { vec4 q = texture2D(uMat, uv); vec3 k = texture2D(uCol, uv).rgb; float metal = q.g*(1. - win)*(1. - cover), grain = q.b, pol = (1. - grain)*metal;
      col += lc*metal*(grain*.009 + pol*.10);
      vec3 sheen = vec3(1.,1.01,1.03)*(gw*.75 + gn1*.6); col += sheen*(grain*metal*.050 + pol*mix(.22, .05, k.r)) + win*(gw*.010 + gn1*.030); }
    { vec3 k = texture2D(uCol, uv).rgb; float T = k.r*(1. - k.g)*step(.796, -vP.y)*step(-vP.y, .91); // the SPEEDRUN title only
      col = mix(col, vec3(clamp(dot(col, vec3(.333)), .74, .82)), T); hold = T;
      if (T > 0.) { float q = mod(uT, 6.5)/2.6, d = vP.x - .2*(vP.y + .806) - mix(-.62, .62, q*q*(3. - 2.*q)), b = step(q, 1.)*exp(-d*d/.012); vec3 h = spectrum(clamp(.5 - d*2.6, 0., 1.)); h /= max(h.r, max(h.g, h.b)); col *= mix(vec3(1.), mix(vec3(1.), h, .42), b*T); } } // an even white under the glow limit; FINAL lifts it the rest of the way, so it never blooms
  } else {
    if (rear) { Ng = N = -Nz; vec2 b = vec2(1. - uv.x, uv.y); vec4 q = texture2D(uBack, b); float hx = texture2D(uBack, b + vec2(e.x,0.)).r - texture2D(uBack, b - vec2(e.x,0.)).r, hy = texture2D(uBack, b + vec2(0.,e.y)).r - texture2D(uBack, b - vec2(0.,e.y)).r;
      vec2 gn = texture2D(uGrain, vP.xy*uScale).xy*2. - 1.; float qk = 1. - q.g*.8; N = normalize(Ng + Tx*(hx*4.*qk + gn.x*uBump*qk) + Ty*(-hy*4.*qk + gn.y*uBump*qk)); ro = sqrt(pow(mix(uRo, .34, q.g), 2.) + min(.2, dot(fwidth(N), fwidth(N))*.5)); F0 = mix(uF0, vec3(.9), q.g); col += q.g*.34; }
    else { float wall = 1. - smoothstep(0., .25, abs(dot(normalize(vN), Nz))); // straight wall is satin black, chamfers are diamond cut
      float br = texture2D(uGrain, vec2((vP.x + vP.y)*7., vP.z*.6)).x - .5; N = normalize(N + Nz*br*.18*wall); F0 = mix(uEdge, uF0*1.5, wall); ro = mix(.1, .32, wall); col += spill*F0*.9*smoothstep(-.05, 0., vP.z); }
    col += studio(reflect(-V, N), ro)*fres(F0, dot(N, V)); col += lc*.34*(rear ? .03 : 1.) + vec3(1.,1.01,1.03)*(gw*.35 + gn1*.5)*(rear ? .1 : 1.); // the side shine holds steady, the glide runs along it
  }
  gl_FragColor = vec4(col, 1. - .5*hold);
}`;
// Behind the ticket: near black, a breath of light in the middle, and the same trail running on down and away
const airFS = /* glsl */`precision highp float; varying vec2 vU; uniform sampler2D uFilm; uniform float uT, uAsp, uView, uSurge; ${live}
void main(){ vec2 p = (vU - .5)*vec2(uAsp, 1.); vec3 c = vec3(.0007,.0007,.0009) + vec3(.0062,.0066,.0082)*exp(-dot(p - vec2(-.02,.06), (p - vec2(-.02,.06))*vec2(1.,.8))*7.);
  vec2 w = p*uView; c += liveC(w)*.011*exp(-max(abs(w.x + .1) - .4, 0.)*1.5);
  vec2 P = vec2(1332., 2243.) + (w - vec2(.028, .50))*vec2(880., -880.), u = (P - vec2(373.,463.))/vec2(2238.,3979.), e = min(u, 1. - u);
  float foot = smoothstep(-.50, .02, p.y), al = dot(P - vec2(1332.,2243.), vec2(-.438,.899)), m = smoothstep(0., .16, e.x)*smoothstep(0., .08, e.y)*smoothstep(150., 800., al);
  vec3 f = pow(texture2D(uFilm, clamp(u, 0., 1.), 1.6).rgb, vec3(2.2)); f = mix(vec3(dot(f, vec3(.21,.72,.07))), f, .9); c += f*m*foot*(.40 + .18*uSurge); // fades out before the foot of the page
  gl_FragColor = vec4(c, 1.); }`;
const FINAL = { uniforms: { tDiffuse: { value: null }, uT: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: /* glsl */`varying vec2 v; uniform sampler2D tDiffuse; uniform float uT;
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec4 s = texture2D(tDiffuse, v); vec3 c = s.rgb; float w = clamp((1. - s.a)*2., 0., 1.); vec3 k = vec3(.6); c = mix(mix(c, k + (1.-k)*(1.-exp(-(c-k)/(1.-k))), step(k, c)), min(c*1.26, vec3(1.)), w); c = mix(c*12.92, 1.055*pow(max(c,0.), vec3(1./2.4)) - .055, step(.0031308, c)); c += (h(gl_FragCoord.xy + fract(uT)*91.) - .5)*.011; gl_FragColor = vec4(c, 1.); }` };

const tex = (s, flip = true) => { const t = new THREE.Texture(s); t.colorSpace = THREE.NoColorSpace; t.flipY = flip; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 16; t.needsUpdate = true; return t; };

export class Ticket {
  constructor(canvas, { images, video, face, back, print, foil }) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false;
    const N = value => ({ value }); this.jet = new JetWindow(r, images, video); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(22, 1, .1, 60);
    const g = this.u = { uEye: N(new THREE.Vector3()), uT: N(0), uTrail: N(null), uGrain: N(grainTex()) };
    // the body: the outline, .066 thick with a .0125 chamfer; front face at z = 0
    let geo = new THREE.ExtrudeGeometry(outline(new THREE.Shape(), x => x, y => -y), { depth: DEPTH - 2 * BEV, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelOffset: -BEV, bevelSegments: 2, curveSegments: 10 });
    geo.translate(0, 0, BEV - DEPTH); geo = toCreasedNormals(geo, .5);
    const P = geo.attributes.position, f = new Float32Array(P.count); // which side a triangle is on: 1 front, -1 back, 0 edge
    for (let i = 0; i < P.count; i += 3) { const z = [0, 1, 2].map(k => P.getZ(i + k)); f[i] = f[i + 1] = f[i + 2] = z.every(a => a > -1e-4) ? 1 : z.every(a => a < -DEPTH + 1e-4) ? -1 : 0; } geo.setAttribute('aF', new THREE.BufferAttribute(f, 1));
    const p = tex(print); p.premultiplyAlpha = true;
    this.card = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...g, uCol: N(tex(face.color)), uMat: N(tex(face.mat)), uRel: N(tex(face.relief)), uBack: N(tex(back)), uPrint: N(p), uFoil: N(tex(foil)), uFilm: N(this.jet.film) }, vertexShader: VS, fragmentShader: cardFS })); this.scene.add(this.card);
    this.air = { uFilm: N(this.jet.film), uSurge: N(0), uT: g.uT, uAsp: N(1), uView: N(2) };
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.air, depthTest: false, depthWrite: false, fragmentShader: airFS, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,1.,1.); }' })); bg.frustumCulled = false; bg.renderOrder = -2; this.scene.add(bg);
    const n = 150, at = new Float32Array(n * 3), s = new Float32Array(n); let q = 3; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; // dust drifting with the trail
    for (let i = 0; i < n; i++) { at[i * 3] = (rnd() - .5) * 7; at[i * 3 + 1] = (rnd() - .5) * 4; at[i * 3 + 2] = -3.5 + rnd() * 5; s[i] = .4 + rnd(); }
    const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.BufferAttribute(at, 3)); d.setAttribute('s', new THREE.BufferAttribute(s, 1));
    const dust = new THREE.Points(d, new THREE.ShaderMaterial({ uniforms: { uT: g.uT, uPx: this.px = N(1) }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: live + 'attribute float s; uniform float uT,uPx; varying float a; varying vec3 k; void main(){ vec3 p=position; p.xy+=vec2(-.438,-.899)*uT*.05*s; p.y=mod(p.y+2.,4.)-2.; p.x=mod(p.x+3.5,7.)-3.5; k=vec3(.8,.88,1.)+liveC(p.xy)*2.5; vec4 m=viewMatrix*vec4(p,1.); float f=abs(-m.z-6.2); a=s*.16/(1.+f*f*.5); gl_PointSize=uPx*(1.3+f*1.1)*s; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying float a; varying vec3 k; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(k*a*smoothstep(.5,.1,d),1.); }' })); dust.frustumCulled = false; this.scene.add(dust);
    this.comp = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.comp.addPass(new RenderPass(this.scene, this.cam)); this.comp.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), .13, .55, .86)); this.fin = new ShaderPass(FINAL); this.comp.addPass(this.fin);
  }
  size(w, h, d = Math.min(1.75, devicePixelRatio)) { // the whole ticket always fits: 2.3 ticket widths of height, or 1.28 of width on a narrow screen; d = pixels per CSS pixel
    const view = Math.max(2.3 * h / (h - 80), 1.28 * h / w); this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.comp.setPixelRatio(d); this.comp.setSize(w, h); this.px.value = d; this.air.uAsp.value = w / h; this.air.uView.value = view;
    this.cam.aspect = w / h; this.cam.position.set(0, 0, view / 2 / Math.tan(this.cam.fov * Math.PI / 360)); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); this.u.uEye.value.copy(this.cam.position);
  }
  pose(x, y, z, lift = 0) { this.card.rotation.set(x, y, z, 'YXZ'); this.card.position.y = lift; this.card.updateMatrixWorld(); }
  render(t, dt = 0) { this.jet.step(dt); this.u.uTrail.value = this.jet.rt.texture; this.air.uSurge.value = this.jet.S; this.u.uT.value = this.fin.uniforms.uT.value = t; this.comp.render(); }
}
