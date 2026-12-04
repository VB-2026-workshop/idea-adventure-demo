/* 共用核心：渲染、字元後製、設定、操控、標籤、任務指引、對話卡、轉場用的掛鉤 */
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;
export { THREE };

/* ---------- 小工具 ---------- */
export const $ = id => document.getElementById(id);
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
export const rand = (a, b) => a + Math.random() * (b - a);
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const isTouch = matchMedia('(pointer:coarse)').matches;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } },
};
export function tween(ms, f) { const t0 = performance.now(); return new Promise(res => (function g() { const k = clamp((performance.now() - t0) / ms, 0, 1); f(k); if (k < 1) requestAnimationFrame(g); else res(); })()); }

/* ---------- 畫面上的文字 ---------- */
export function say(text, sub = '', ms = 2800) {
  const el = $('say'); el.textContent = text;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; el.appendChild(s); }
  el.classList.add('on'); clearTimeout(say.t);
  if (ms) say.t = setTimeout(() => el.classList.remove('on'), ms);
}
export function toast(text, ms = 2200) { const el = $('toast'); el.textContent = text; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), ms); }
export function hint(t) { $('hint').textContent = t || ''; }
export function quest(lv, nm, tk) { $('quest').classList.add('on'); $('qLv').textContent = lv; $('qNm').textContent = nm; $('qTk').textContent = tk ? '任務：' + tk : ''; }
export function questOff() { $('quest').classList.remove('on'); }
const NOISE = '01#%&*+=/\\|~:;░▒';
export function decode(el, text, dur = 1200) {
  const t0 = performance.now(); const chars = [...text];
  return new Promise(res => (function f() {
    const k = clamp((performance.now() - t0) / dur, 0, 1);
    el.textContent = chars.map((c, i) => (c === '\n' || i / chars.length < k) ? c : NOISE[Math.floor(Math.random() * NOISE.length)]).join('');
    if (k < 1) requestAnimationFrame(f); else { el.textContent = text; res(); }
  })());
}

/* 對話卡：選項＋自己寫。opts.chips＝例子小按鈕；opts.extra＝額外按鈕 [{label, value}] */
export function askCard(who, q, options, opts = {}) {
  const { chips = false, placeholder = '自己寫…', extra = [], multiline = false, allowEmpty = false } = opts;
  return new Promise(res => {
    const card = $('card'); card.classList.add('on'); ctl.hold = false; ctl.keys = {};
    $('cardWho').textContent = who; decode($('cardQ'), q, 600);
    const box = $('cardOpts'); box.innerHTML = ''; box.classList.toggle('chips', chips);
    if (chips && options.length) { const l = document.createElement('div'); l.className = 'chiplab'; l.textContent = '例如（點一下直接用）：'; box.appendChild(l); }
    options.slice(0, 6).forEach(o => { const b = document.createElement('button'); b.textContent = o; b.onclick = () => done(o); box.appendChild(b); });
    const one = $('cardOwn'), area = $('cardArea');
    one.style.display = multiline ? 'none' : ''; area.style.display = multiline ? '' : 'none';
    const inp = multiline ? area : one;
    inp.value = ''; inp.placeholder = placeholder;
    $('cardOwnRow').style.display = placeholder === null ? 'none' : '';
    if (!isTouch && placeholder !== null) setTimeout(() => inp.focus(), 120);
    const send = () => { const v = inp.value.trim(); if (v || allowEmpty) done(v); };
    $('cardOwnGo').onclick = send;
    inp.onkeydown = e => { if (e.key === 'Enter' && (!multiline || e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } };
    const ex = $('cardExtra'); ex.innerHTML = '';
    extra.forEach(x => { const b = document.createElement('button'); b.textContent = x.label; if (x.cls) b.className = x.cls; b.onclick = () => done(x.value); ex.appendChild(b); });
    function done(v) { card.classList.remove('on'); inp.blur(); res(v); }
  });
}

/* ---------- 渲染器 ---------- */
export const canvas = $('gl');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
export const dpr = Math.min(2, window.devicePixelRatio || 1);
renderer.setPixelRatio(dpr);
export const cam = new THREE.PerspectiveCamera(62, 1, 0.05, 500);
export const EYE = 1.6;

/* 共用 uniform：每個世界的地形材質都引用同一份 */
export const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.45, 0.35, -0.82).normalize() },
  uMist: { value: 0 }, uMistCol: { value: new THREE.Color(0.08, 0.08, 0.08) }, uCamPos: { value: new THREE.Vector3() },
  uNight: { value: 0 }, uFar: { value: 80 }, uScan: { value: -1 }, uScanC: { value: new THREE.Vector2() }, uContour: { value: 0 },
  uTrail: { value: Array.from({ length: 64 }, () => new THREE.Vector2()) }, uTN: { value: 0 },
};
export const AMBER = new THREE.Color(1.0, 0.6, 0.16);
/* 半透明效果不改 alpha，才不會被描邊 */
export const keepAlpha = m => Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
/* 實心物件：alpha 寫入 0.6–1.0 的「物件層級」，不同物件之間也會描邊，前面的會擋住後面 */
const solidCache = new Map();
let solidN = 0;
export function solid(color = 0x3a3a3a, level = -1, basic = false) {
  if (level < 0) level = (solidN++) % 5;
  const key = color + ':' + level + ':' + basic;
  if (solidCache.has(key)) return solidCache.get(key);
  const m = basic ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color });
  const a = (0.6 + level * 0.1).toFixed(2);
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = ' + a + ';'); };
  m.customProgramCacheKey = () => 'solid' + a;
  solidCache.set(key, m); return m;
}
export const box = (w, h, d, m = solid()) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
export const cyl = (r1, r2, h, m = solid(), s = 8) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, s), m);

/* ---------- 字元後製 ---------- */
const CHARSET = " .'`\",:;Il!i+_-?][}{1)(|tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
const EDGE = '|/-\\';
const ALT = '*+x#o%@&=~';
let ramp = '';
function glyphFont(gh) { return `${gh < 16 ? 'bold ' : ''}${Math.max(5, Math.round(gh * 0.95))}px Consolas, "Cascadia Mono", "Courier New", monospace`; }
function buildRamp(gw, gh) {
  const c = document.createElement('canvas'); c.width = gw; c.height = gh;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.font = glyphFont(gh); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  const cov = [];
  for (const ch of CHARSET) { x.clearRect(0, 0, gw, gh); x.fillText(ch, gw / 2, gh / 2 + gh * 0.04); const d = x.getImageData(0, 0, gw, gh).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; cov.push({ ch, v: s / (gw * gh * 255) }); }
  cov.sort((a, b) => a.v - b.v);
  const max = cov[cov.length - 1].v, N = 24, out = [];
  for (let k = 0; k < N; k++) { const t = max * k / (N - 1); let best = cov[0]; for (const o of cov) if (Math.abs(o.v - t) < Math.abs(best.v - t)) best = o; if (!out.includes(best.ch)) out.push(best.ch); }
  return out.join('');
}
function makeAtlas(gw, gh) {
  ramp = buildRamp(gw, gh);
  const all = ramp + EDGE + ALT;
  const c = document.createElement('canvas'); c.width = gw * all.length; c.height = gh;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, gh);
  x.fillStyle = '#fff'; x.font = glyphFont(gh); x.textAlign = 'center'; x.textBaseline = 'middle';
  [...all].forEach((ch, i) => x.fillText(ch, i * gw + gw / 2, gh / 2 + gh * 0.04));
  const t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}
const NTRAIL = 12;
export const asciiMat = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: {
    tScene: { value: null }, tGlyph: { value: null }, uN: { value: 1 }, uTotal: { value: 1 },
    uCell: { value: new THREE.Vector2() }, uGrid: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() },
    uExp: { value: 2.6 }, uTime: { value: 0 }, uTrail: { value: Array.from({ length: NTRAIL }, () => new THREE.Vector3()) }, uRad: { value: 7 },
    uTint: { value: new THREE.Color(0.85, 0.85, 0.85) }, uBlock: { value: 1 }, uFade: { value: 1 },
  },
  vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tScene, tGlyph; uniform float uN, uTotal, uExp, uTime, uRad, uBlock, uFade; uniform vec2 uCell, uGrid, uRes; uniform vec3 uTint;
    uniform vec3 uTrail[${NTRAIL}];
    vec4 S(vec2 c){ c = clamp(c, vec2(0.0), uGrid - 1.0); return texture2D(tScene, vec2((c.x+0.5)/uGrid.x, 1.0-(c.y+0.5)/uGrid.y)); }
    float L(vec3 col){ return 1.0 - exp(-dot(col, vec3(0.299,0.587,0.114))*uExp); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float bayer4(vec2 p){ p = mod(p,4.0); int i = int(p.y*4.0+p.x); float b=0.0;
      if(i==0)b=0.;else if(i==1)b=8.;else if(i==2)b=2.;else if(i==3)b=10.;else if(i==4)b=12.;else if(i==5)b=4.;else if(i==6)b=14.;else if(i==7)b=6.;
      else if(i==8)b=3.;else if(i==9)b=11.;else if(i==10)b=1.;else if(i==11)b=9.;else if(i==12)b=15.;else if(i==13)b=7.;else if(i==14)b=13.;else b=5.;
      return b/16.0-0.47; }
    void main(){
      vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
      vec2 rawCell = floor(p / uCell);
      if(rawCell.x >= uGrid.x || rawCell.y >= uGrid.y){ gl_FragColor = vec4(0.0,0.0,0.0,1.0); return; }
      if(uBlock > 1.5){
        // 方塊像素碎裂轉場：字元格子合併成大方塊
        vec2 bc = floor(rawCell / uBlock) * uBlock + floor(uBlock*0.5);
        vec4 c = S(bc); float v = L(c.rgb);
        vec2 lp = fract(p / (uCell*uBlock)); float sq = step(0.08, lp.x)*step(lp.x, 0.92)*step(0.08, lp.y)*step(lp.y, 0.92);
        float acc = smoothstep(0.10, 0.28, c.r - c.b);
        vec3 ink = mix(uTint, vec3(1.0,0.66,0.24), acc);
        gl_FragColor = vec4(ink * sq * v * uFade, 1.0); return;
      }
      vec2 cell = rawCell; vec2 l = fract(p / uCell);
      float s = 0.0; vec2 push = vec2(0.0);
      for(int i=0;i<${NTRAIL};i++){ vec3 t = uTrail[i]; if(t.z<=0.0) continue;
        vec2 dv = cell - t.xy; dv.y *= 1.8; float d = length(dv)/uRad; float k = t.z*max(0.0, 1.0-d);
        if(k > s){ s = k; push = normalize(dv + 0.001); } }
      vec2 off = -push * s * 4.0 * (0.5 + hash(cell + floor(uTime*10.0)));
      vec4 c0 = S(cell + off);
      vec4 tl=S(cell+off+vec2(-1.,-1.)), tt=S(cell+off+vec2(0.,-1.)), tr=S(cell+off+vec2(1.,-1.)), ml=S(cell+off+vec2(-1.,0.)), mr=S(cell+off+vec2(1.,0.)), bl=S(cell+off+vec2(-1.,1.)), bb=S(cell+off+vec2(0.,1.)), br=S(cell+off+vec2(1.,1.));
      float v = L(c0.rgb);
      float lmax = max(max(max(L(tl.rgb),L(tt.rgb)),max(L(tr.rgb),L(ml.rgb))),max(max(L(mr.rgb),L(bl.rgb)),max(L(bb.rgb),L(br.rgb)))); lmax = max(lmax, v);
      float gx = (L(tr.rgb)+2.0*L(mr.rgb)+L(br.rgb))-(L(tl.rgb)+2.0*L(ml.rgb)+L(bl.rgb));
      float gy = (L(bl.rgb)+2.0*L(bb.rgb)+L(br.rgb))-(L(tl.rgb)+2.0*L(tt.rgb)+L(tr.rgb));
      // 物件遮罩：alpha 0.6–1.0＝實心物件（不同層級＝不同物件），0.2＝地形，0＝天空
      float m = c0.a;
      float maxA = max(max(max(tl.a,tt.a),max(tr.a,ml.a)),max(max(mr.a,bl.a),max(bb.a,br.a))); maxA = max(maxA, m);
      float mx = (tr.a+2.0*mr.a+br.a)-(tl.a+2.0*ml.a+bl.a), my = (bl.a+2.0*bb.a+br.a)-(tl.a+2.0*tt.a+tr.a);
      float sil = length(vec2(mx,my));
      bool obj = m > 0.5;
      float tone = pow(v, 0.9); float idx; float mag = length(vec2(gx,gy));
      bool alt = s > 0.15 && hash(cell + floor(uTime*8.0)) < s*1.3 && v > 0.04;
      if(alt){ idx = uN + 4.0 + floor(hash(cell*1.7 + floor(uTime*6.0))*${ALT.length}.0); tone = clamp(tone + 0.35*s, 0.0, 1.0); }
      else if(maxA > 0.5 && sil > 0.3){
        // 物件輪廓：亮邊。前面的實心物件會把後面的線擋掉
        float a = atan(my, mx) + 1.5707963; if(a < 0.0) a += 3.14159265; if(a >= 3.14159265) a -= 3.14159265;
        idx = uN + floor(mod(a/0.78539816 + 0.5, 4.0)); tone = clamp(0.3 + lmax*1.3, 0.0, 1.0);
      } else if(obj && mag > 0.45){
        float a = atan(gy, gx) + 1.5707963; if(a < 0.0) a += 3.14159265; if(a >= 3.14159265) a -= 3.14159265;
        idx = uN + floor(mod(a/0.78539816 + 0.5, 4.0)); tone = clamp(max(tone, 0.4) + mag*0.15, 0.0, 1.0);
      } else {
        if(obj) tone = max(tone*0.8, 0.12);        // 實心面：暗，但不是全黑
        else tone *= 0.72;                          // 地形退到背景
        float dith = obj ? 0.8 : 0.4;
        idx = floor(clamp(tone + dith*bayer4(cell)/uN, 0.0, 0.999) * uN);
      }
      float g = texture2D(tGlyph, vec2((idx + l.x)/uTotal, 1.0 - l.y)).r;
      float acc = smoothstep(0.10, 0.28, c0.r - c0.b) * step(0.02, c0.r);
      vec3 base = obj ? mix(uTint, vec3(1.0), 0.5) : uTint * 0.92;
      vec3 ink = mix(base, vec3(1.0,0.66,0.24), acc);
      gl_FragColor = vec4(ink * g * mix(0.35, 1.0, tone) * uFade, 1.0);
    }`
});
const postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), asciiMat));
const postCam = new THREE.Camera();
export const view = { W: 1, H: 1, CW: 5, CH: 9, rt: null };
export const settings = { den: store.get('ie-den2', 0), exp: store.get('ie-exp', 2.6), calm: store.get('ie-calm', false), scatter: store.get('ie-scatter', true), sound: store.get('ie-sound', true) };
export function resize() {
  const W = view.W = innerWidth, H = view.H = innerHeight;
  renderer.setSize(W, H, false);
  cam.aspect = W / H; cam.fov = cam.aspect < 1 ? 76 : 62; cam.updateProjectionMatrix();
  const CW = view.CW = settings.den || (W < 600 ? 3 : 4); const CH = view.CH = Math.round(CW * 1.8);
  const cols = Math.floor(W / CW), rows = Math.floor(H / CH);
  if (view.rt) view.rt.dispose();
  view.rt = new THREE.WebGLRenderTarget(cols * 2, rows * 2, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const u = asciiMat.uniforms; u.tScene.value = view.rt.texture;
  const old = u.tGlyph.value; u.tGlyph.value = makeAtlas(Math.max(3, Math.round(CW * dpr)), Math.max(5, Math.round(CH * dpr))); if (old) old.dispose();
  u.uN.value = ramp.length; u.uTotal.value = ramp.length + EDGE.length + ALT.length;
  u.uCell.value.set(CW * dpr, CH * dpr); u.uGrid.value.set(cols, rows);
  u.uRad.value = 40 / CW;
  renderer.getDrawingBufferSize(u.uRes.value);
  $('sDen').value = CW; $('sDenV').textContent = `　${CW}px`;
  hands.layout();
}
addEventListener('resize', () => resize());

/* ---------- 設定面板 ---------- */
const flip = (btn, on) => { btn.setAttribute('aria-pressed', on); btn.textContent = on ? '開' : '關'; };
export const onSetting = [];
function initSettings() {
  $('gear').onclick = e => { e.stopPropagation(); $('settings').classList.toggle('on'); };
  $('sDen').oninput = e => { settings.den = +e.target.value; store.set('ie-den2', settings.den); resize(); };
  $('sExp').value = settings.exp; asciiMat.uniforms.uExp.value = settings.exp;
  $('sExp').oninput = e => { settings.exp = +e.target.value; asciiMat.uniforms.uExp.value = settings.exp; store.set('ie-exp', settings.exp); };
  for (const [id, key] of [['sCalm', 'calm'], ['sScatter', 'scatter'], ['sSound', 'sound']]) {
    flip($(id), settings[key]);
    $(id).onclick = () => { settings[key] = !settings[key]; flip($(id), settings[key]); store.set('ie-' + key, settings[key]); onSetting.forEach(f => f(key)); };
  }
}

/* ---------- 世界外觀：代表色、太陽、天空、霧 ---------- */
export const look = { sky: new THREE.Color(0, 0, 0), skyAlpha: 0 };
export function setLook({ tint, sun, sky, mistCol, fogFar }) {
  if (tint) asciiMat.uniforms.uTint.value.set(tint);
  if (sun) U.uSun.value.set(...sun).normalize();
  if (sky != null) look.sky.set(sky);
  if (mistCol != null) U.uMistCol.value.set(mistCol);
  if (G.scene && G.scene.fog && fogFar) G.scene.fog.far = fogFar;
}

/* ---------- 遊戲狀態容器（main 與各世界共用） ---------- */
export const G = {
  scene: null,         // 目前要畫的場景
  camera: cam,
  world: null,         // 目前的世界物件 { ground, clampPos, update }
  update: null,        // 目前流程的每格更新
};

/* ---------- 你的手 ---------- */
export const hands = (() => {
  const g = new THREE.Group(); cam.add(g);
  const skin = solid(0xcfcfcf, 4);
  const mk = side => {
    const h = new THREE.Group();
    const arm = box(0.09, 0.09, 0.42, skin); arm.position.z = 0.16;
    const palm = box(0.13, 0.05, 0.14, skin); palm.position.z = -0.08;
    const thumb = box(0.04, 0.04, 0.08, skin); thumb.position.set(-0.08 * side, 0, -0.05); thumb.rotation.y = 0.5 * side;
    h.add(arm, palm, thumb); h.userData.side = side; return h;
  };
  const L = mk(-1), R = mk(1); g.add(L, R);
  const hold = new THREE.Group(); R.add(hold); hold.position.set(0, 0.07, -0.1);
  let held = null, phase = 0, show = true;
  return {
    g, L, R,
    layout() { const a = cam.aspect < 1 ? 0.22 : 0.34; L.position.set(-a, -0.32, -0.55); R.position.set(a, -0.32, -0.55); L.rotation.set(0.25, 0.15, 0.1); R.rotation.set(0.25, -0.15, -0.1); },
    set visible(v) { show = v; g.visible = v; },
    hold(obj) { if (held) hold.remove(held); held = obj; if (obj) { obj.position.set(0, 0, 0); hold.add(obj); } },
    get held() { return held; },
    update(dt, moving) {
      if (!show) return;
      phase += dt * (moving ? 9 : 1.5);
      const amp = settings.calm ? 0 : (moving ? 0.035 : 0.008);
      const a = cam.aspect < 1 ? 0.22 : 0.34;
      L.position.y = -0.32 + Math.sin(phase) * amp; R.position.y = -0.32 + Math.sin(phase + Math.PI) * amp;
      R.position.x = a; if (held) R.position.y += 0.05;
    }
  };
})();

/* ---------- 標籤（HTML 字疊在 3D 上） ---------- */
const labels = [];
export function addLabel(text, obj, cls = '', onClick, group = 'world') {
  const el = document.createElement('div'); el.className = 'lab ' + cls; el.textContent = text;
  if (onClick) el.addEventListener('click', e => { e.stopPropagation(); onClick(); });
  $('labels').appendChild(el);
  // 標籤記住自己屬於哪個場景，換場景（隧道）時自動藏起來
  const L = { el, obj, pos: new THREE.Vector3(), off: 0, hidden: false, maxDist: 60, group, scene0: G.scene };
  labels.push(L); return L;
}
export function removeLabel(L) { if (!L) return; L.el.remove(); const i = labels.indexOf(L); if (i >= 0) labels.splice(i, 1); }
export function clearLabels(group = 'world') { for (const L of [...labels]) if (L.group === group) removeLabel(L); }
const _v = new THREE.Vector3();
let labFrame = 0;
function updateLabels() {
  const c = G.camera; labFrame++;
  const shown = [];
  for (const L of labels) {
    if (L.obj) { L.obj.getWorldPosition(L.pos); L.pos.y += L.off; }
    _v.copy(L.pos).project(c);
    const d = L.pos.distanceTo(c.position);
    const vis = !L.hidden && G.scene === L.scene0 && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1 && d < L.maxDist;
    if (L.el.style.display !== (vis ? '' : 'none')) L.el.style.display = vis ? '' : 'none';
    if (vis) {
      if (L.mw == null || labFrame % 30 === 0 || L.mt !== L.el.textContent) { L.mw = L.el.offsetWidth; L.mh = L.el.offsetHeight; L.mt = L.el.textContent; }
      shown.push({ L, x: (_v.x + 1) / 2 * view.W, y: (1 - _v.y) / 2 * view.H, d });
    }
  }
  // 標籤互相推開：近的、畫面下方的先放，重疊的往上挪
  shown.sort((a, b) => b.y - a.y || a.d - b.d);
  const placed = [];
  for (const s of shown) {
    const w = s.L.mw + 6, h = s.L.mh + 4; let y = s.y;
    for (let k = 0; k < 14; k++) {
      const hit = placed.find(p => Math.abs(p.x - s.x) < (p.w + w) / 2 && y > p.y - p.h && y - h < p.y);
      if (!hit) break; y = hit.y - hit.h - 1;
    }
    placed.push({ x: s.x, y, w, h });
    s.L.el.style.left = s.x + 'px'; s.L.el.style.top = y + 'px';
  }
}

/* ---------- 任務指引：畫面內在目標上方，畫面外貼在左右邊緣 ---------- */
let target = null;
export function setTarget(t) { target = t; if (!t) { $('marker').style.display = 'none'; $('qDist').textContent = ''; } }
export const getTarget = () => target;
function updateMarker() {
  const m = $('marker');
  if (!target || !G.world || G.scene !== G.world.scene) { m.style.display = 'none'; return; }
  const gy = G.world.ground(target.x, target.z);
  const p = new THREE.Vector3(target.x, gy + (target.h || 3), target.z);
  const d = Math.hypot(player.x - target.x, player.z - target.z);
  $('qDist').textContent = `距離 ${Math.round(d)} 公尺`;
  _v.copy(p).project(cam);
  const x = (_v.x + 1) / 2 * view.W, y = (1 - _v.y) / 2 * view.H;
  const onScreen = _v.z < 1 && x > 30 && x < view.W - 30 && y > 70 && y < view.H - 90;
  m.style.display = 'block';
  if (onScreen) { m.textContent = `▼ ${target.name}　${Math.round(d)} m`; m.style.left = x + 'px'; m.style.top = y + 'px'; }
  else {
    const toT = Math.atan2(target.x - player.x, target.z - player.z);
    const yaw = ctl.yaw + ctl.gyro, facing = Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
    let rel = toT - facing; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const left = rel > 0;
    m.textContent = left ? `◀ ${target.name}` : `${target.name} ▶`;
    m.style.left = (left ? 70 : view.W - 70) + 'px'; m.style.top = (view.H * 0.45) + 'px';
  }
}

/* ---------- 操控 ---------- */
export const ctl = { yaw: 0, pitch: -0.05, tYaw: 0, tPitch: -0.05, gyro: 0, gyro0: null, gyroOK: false, keys: {}, hold: false, run: false, drag: null, mouse: null, bob: 0, lastTap: 0 };
const trail = [];
function initControls() {
  canvas.addEventListener('pointerdown', e => {
    $('settings').classList.remove('on');
    ctl.drag = { x: e.clientX, y: e.clientY, yaw: ctl.tYaw, pitch: ctl.tPitch, moved: false };
  });
  canvas.addEventListener('pointermove', e => {
    ctl.mouse = { x: e.clientX, y: e.clientY, type: e.pointerType };
    if (settings.scatter) { trail.unshift({ x: e.clientX / view.CW, y: e.clientY / view.CH, t: performance.now() }); if (trail.length > NTRAIL) trail.pop(); }
    if (ctl.drag && ctl.free !== false) {
      const dx = e.clientX - ctl.drag.x, dy = e.clientY - ctl.drag.y;
      if (Math.hypot(dx, dy) > 8) ctl.drag.moved = true;
      if (ctl.drag.moved) { ctl.tYaw = ctl.drag.yaw - dx * 0.005; ctl.tPitch = clamp(ctl.drag.pitch - dy * 0.003, -0.9, 0.6); }
    }
  });
  addEventListener('pointerup', () => { ctl.drag = null; });
  canvas.addEventListener('pointerleave', () => { ctl.mouse = null; });
  addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; ctl.keys[e.key.toLowerCase()] = true; });
  addEventListener('keyup', e => { ctl.keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { ctl.keys = {}; ctl.hold = false; });
  const wb = $('walk');
  wb.addEventListener('pointerdown', e => {
    e.preventDefault(); const now = performance.now(); ctl.run = now - ctl.lastTap < 320; ctl.lastTap = now;
    ctl.hold = true; wb.setPointerCapture(e.pointerId); wb.classList.toggle('run', ctl.run);
  });
  const up = () => { ctl.hold = false; ctl.run = false; wb.classList.remove('run'); };
  wb.addEventListener('pointerup', up); wb.addEventListener('pointercancel', up);
}
export const turnWord = () => ctl.gyroOK ? '左右轉動手機' : '左右滑動畫面';
function onOrient(e) {
  if (e.alpha == null) return; ctl.gyroOK = true;
  const a = e.alpha * Math.PI / 180; if (ctl.gyro0 == null) ctl.gyro0 = a;
  const d = a - ctl.gyro0; ctl.gyro = Math.atan2(Math.sin(d), Math.cos(d));
}
export async function enableGyro() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return; }
    addEventListener('deviceorientation', onOrient);
  } catch (e) { }
}
export function setWalk(on) { $('walk').classList.toggle('on', !!on && isTouch); if (!on) ctl.hold = false; }

export const player = new THREE.Vector3(0, 0, 0);
/* 走過的路（琥珀色）：每個世界各自一條 */
let lastTrailPt = null;
export const paths = {};
export function resetTrail(key) { U.uTN.value = 0; lastTrailPt = null; paths[key] = paths[key] || []; G.pathKey = key; }
function addTrailPoint(x, z) {
  if (lastTrailPt && Math.hypot(x - lastTrailPt.x, z - lastTrailPt.y) < 1.6) return;
  const arr = U.uTrail.value;
  if (U.uTN.value >= 64) { for (let i = 1; i < 64; i++) arr[i - 1].copy(arr[i]); U.uTN.value = 63; }
  arr[U.uTN.value].set(x, z); U.uTN.value++;
  lastTrailPt = new THREE.Vector2(x, z);
  if (G.pathKey) paths[G.pathKey].push([+x.toFixed(1), +z.toFixed(1)]);
}
export function facePoint(x, z) { ctl.tYaw = Math.atan2(-(x - player.x), -(z - player.z)) - ctl.gyro; }
export function firstPerson(dt, opts = {}) {
  if (ctl.mouse && ctl.mouse.type === 'mouse' && !ctl.drag) {
    const fx = ctl.mouse.x / view.W;
    if (fx < 0.07) ctl.tYaw += (0.07 - fx) / 0.07 * 1.5 * dt;
    if (fx > 0.93) ctl.tYaw -= (fx - 0.93) / 0.07 * 1.5 * dt;
  }
  if (ctl.keys['q']) ctl.tYaw += 1.6 * dt; if (ctl.keys['e']) ctl.tYaw -= 1.6 * dt;
  ctl.yaw += (ctl.tYaw - ctl.yaw) * Math.min(1, dt * 8); ctl.pitch += (ctl.tPitch - ctl.pitch) * Math.min(1, dt * 8);
  const yaw = ctl.yaw + ctl.gyro;
  let moving = false;
  if (opts.move !== false) {
    let f = 0, s = 0;
    if (ctl.keys['w'] || ctl.keys['arrowup'] || ctl.hold) f += 1;
    if (ctl.keys['s'] || ctl.keys['arrowdown']) f -= 1;
    if (ctl.keys['a'] || ctl.keys['arrowleft']) s -= 1;
    if (ctl.keys['d'] || ctl.keys['arrowright']) s += 1;
    if (f || s) {
      moving = true; const sp = ((ctl.keys['shift'] || ctl.run) ? 10 : 5.5) * dt;
      player.x += (-Math.sin(yaw) * f + Math.cos(yaw) * s) * sp; player.z += (-Math.cos(yaw) * f - Math.sin(yaw) * s) * sp;
      if (G.world && G.world.clampPos) G.world.clampPos(player);
      if (opts.trail !== false) addTrailPoint(player.x, player.z);
      ctl.bob += dt * 9;
    }
  }
  const bob = settings.calm ? 0 : Math.sin(ctl.bob) * 0.035;
  const gy = G.world ? G.world.ground(player.x, player.z) : 0;
  cam.position.set(player.x, gy + EYE + bob, player.z);
  cam.rotation.set(ctl.pitch, yaw, 0, 'YXZ');
  hands.update(dt, moving);
  return moving;
}

/* ---------- 主迴圈 ---------- */
const clock = new THREE.Clock();
const clearCol = new THREE.Color();
export const frameHooks = [];
export const afterRender = [];   // 一次性：畫完這一格後執行（截圖用）
export const timing = { t: 0 };
function tick() {
  const dt = Math.min(0.05, clock.getDelta()), t = timing.t = clock.elapsedTime;
  U.uTime.value = t; U.uCamPos.value.copy(cam.position);
  if (G.update) G.update(dt, t);
  if (G.world && G.world.update && G.scene === G.world.scene) G.world.update(dt, t);
  for (const f of frameHooks) f(dt, t);
  const now = performance.now(), tr = asciiMat.uniforms.uTrail.value;
  for (let i = 0; i < NTRAIL; i++) { const p = trail[i]; if (p) tr[i].set(p.x, p.y, Math.max(0, 1 - (now - p.t) / 900)); else tr[i].set(0, 0, 0); }
  asciiMat.uniforms.uTime.value = t;
  updateLabels(); updateMarker();
  if (G.scene) {
    clearCol.copy(look.sky);
    renderer.setClearColor(clearCol, 0);
    renderer.setRenderTarget(view.rt); renderer.render(G.scene, G.camera);
  }
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  for (const f of afterRender.splice(0)) f();
  requestAnimationFrame(tick);
}
export function start() { initSettings(); initControls(); resize(); tick(); }
