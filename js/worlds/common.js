/* 世界共用零件：地形、天氣、人物、動物、可撿的物件 */
import { THREE, U, cam, solid, box, cyl, keepAlpha, rand, clamp, lerp, settings, player, addLabel, clearLabels, G, AMBER } from '../core.js';

/* ---------- 地形：高度只在 JS 算一次，頂點直接位移（世界和走路共用同一個函式） ---------- */
const terrainVS = `
  varying vec3 vN; varying vec3 vW;
  void main(){ vN = normal; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const terrainFS = `
  uniform float uTime, uScan, uContour, uNight, uMist, uFar, uChecker, uBase, uSeaY; uniform vec2 uScanC; uniform vec3 uSun, uCamPos, uMistCol;
  uniform vec2 uTrail[64]; uniform int uTN;
  varying vec3 vN; varying vec3 vW;
  float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-4),0.0,1.0); return length(pa-ba*h); }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  void main(){
    vec3 n = normalize(vN); vec2 p = vW.xz;
    float dif = max(dot(n, uSun), 0.0);
    vec3 col = vec3(uBase) * (0.07 + dif*0.85);
    if(vW.y < uSeaY + 0.05) col = vec3(0.2)*(0.25+0.5*dif) * (0.8 + 0.2*sin(p.x*0.8+uTime*1.5)*sin(p.y*0.6+uTime));
    if(uChecker > 0.0){
      // 黑白格地面（峽谷長廊）
      vec2 q = floor(p / 2.4); vec2 f = fract(p / 2.4);
      float lit = step(0.86, hash(q));
      float line = 1.0 - step(0.04, f.x) * step(0.04, f.y);
      col = mix(vec3(0.05), vec3(0.9), lit) * (0.5 + 0.5*dif) + line * 0.35;
    }
    float f = vW.y*1.1; float w = fwidth(f);
    float cl = 1.0 - smoothstep(w*0.6, w*1.8, abs(fract(f+0.5)-0.5));
    col += vec3(0.4)*cl*uContour;
    if(uScan > 0.0){ float r = length(p-uScanC); col += vec3(1.0)*exp(-pow((r-uScan)/1.4,2.0))*0.9; }
    float d = 99.0;
    for(int i=0;i<63;i++){ if(i>=uTN-1) break; d = min(d, seg(p, uTrail[i], uTrail[i+1])); }
    float tr = 1.0 - smoothstep(0.35, 0.65, d / max(1.0, uFar/80.0));
    col = mix(col, vec3(1.0,0.6,0.16)*(0.45+dif*0.6), tr);
    col *= 1.0 - uNight*0.7;
    float dist = length(vW - uCamPos);
    col *= 1.0 - smoothstep(uFar*0.35, uFar, dist);
    float mn = 0.5 + 0.5*sin(vW.x*0.23 + uTime*0.25)*sin(vW.z*0.19 - uTime*0.2);
    col = mix(col, uMistCol*(0.8+0.4*mn), uMist*smoothstep(3.0, 26.0, dist));
    gl_FragColor = vec4(col, 0.2);
  }`;
export function makeTerrain({ size = 150, seg = 200, height, checker = 0, base = 0.55, seaY = -99 }) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U, uChecker: { value: checker }, uBase: { value: base }, uSeaY: { value: seaY } }, vertexShader: terrainVS, fragmentShader: terrainFS, extensions: { derivatives: true } });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  const pos = geo.attributes.position;
  const rebuild = () => { for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i))); pos.needsUpdate = true; geo.computeVertexNormals(); };
  rebuild();
  return { mesh, mat, rebuild };
}

/* ---------- 世界外殼 ---------- */
export function makeWorld(opt) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(opt.fogCol ?? 0x101010, opt.fog?.[0] ?? 10, opt.fog?.[1] ?? 160);
  const sun = new THREE.DirectionalLight(0xffffff, opt.sunI ?? 2.4); scene.add(sun);
  const hemi = new THREE.HemisphereLight(0xb8b8b8, 0x0c0c0c, opt.hemiI ?? 0.8); scene.add(hemi);
  const w = {
    key: opt.key, name: opt.name, scene, sun, hemi, look: opt.look, hooks: [],
    ground: opt.ground, clampPos: opt.clampPos,
    add(o) { scene.add(o); return o; },
    label(text, obj, cls = '', onClick) { const L = addLabel(text, obj, cls, onClick, opt.key); L.scene0 = scene; return L; },
    update(dt, t) { sun.position.copy(U.uSun.value).multiplyScalar(60); for (const h of w.hooks) h(dt, t); },
    dispose() {
      clearLabels(opt.key);
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.onBeforeCompile && o.material.dispose) o.material.dispose(); });
    },
  };
  return w;
}

/* ---------- 人物（NPC） ---------- */
export function person(color = 0xe6e6e6, level = 4) {
  const m = solid(color, level);
  const g = new THREE.Group();
  const legL = box(0.16, 0.8, 0.16, m), legR = legL.clone(); legL.position.set(-0.12, 0.4, 0); legR.position.set(0.12, 0.4, 0);
  const body = box(0.52, 0.75, 0.3, m); body.position.y = 1.18;
  const head = box(0.32, 0.32, 0.32, m); head.position.y = 1.78;
  const armL = box(0.13, 0.7, 0.13, m); armL.position.set(-0.36, 1.15, 0);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.7, 0.13).translate(0, -0.3, 0), m); armR.position.set(0.36, 1.45, 0);
  g.add(legL, legR, body, head, armL, armR);
  g.userData = { armL, armR, head };
  return g;
}
/* NPC：面向你、輪到他時揮手 */
export function makeNpc(world, name, x, z, { color, prop } = {}) {
  const g = person(color); g.position.set(x, world.ground(x, z), z); world.add(g);
  if (prop) g.add(prop);
  const lab = world.label(name, g, 'npc'); lab.off = 2.4; lab.maxDist = 34;
  const npc = { g, lab, name, x, z, active: false };
  world.hooks.push((dt, t) => {
    const d = Math.hypot(player.x - x, player.z - z);
    if (d < 16) g.rotation.y = Math.atan2(player.x - x, player.z - z);
    g.userData.armR.rotation.z = (npc.active && d < 24) ? 2.6 + Math.sin(t * 6) * 0.4 : 0;
  });
  return npc;
}

/* ---------- 鳥群（海鳥、蝙蝠） ---------- */
export function makeFlock(world, n = 14, { height = 16, radius = 22, color = 0xdedede, speed = 9 } = {}) {
  const m = solid(color, 3); const birds = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); const body = box(0.3, 0.1, 0.12, m);
    const wl = new THREE.Group(), wr = new THREE.Group(); const w1 = box(0.12, 0.03, 0.6, m); w1.position.z = 0.3; wl.add(w1); const w2 = w1.clone(); w2.position.z = -0.3; wr.add(w2);
    g.add(body, wl, wr); world.add(g);
    birds.push({ g, wl, wr, off: new THREE.Vector3(rand(-4, 4), rand(-1.5, 1.5), rand(-4, 4)), ph: rand(0, 6) });
  }
  const up = new THREE.Vector3(0, 1, 0), c = new THREE.Vector3(), p = new THREE.Vector3(), prev = new THREE.Vector3();
  world.hooks.push((dt, t) => {
    c.set(player.x + Math.cos(t * 0.15) * radius, height + Math.sin(t * 0.4) * 2, player.z + Math.sin(t * 0.15) * radius);
    for (const b of birds) {
      p.copy(b.off).applyAxisAngle(up, t * 0.3).add(c);
      prev.copy(b.g.position); b.g.position.lerp(p, 0.04);
      const vx = b.g.position.x - prev.x, vz = b.g.position.z - prev.z; if (vx * vx + vz * vz > 1e-6) b.g.rotation.y = Math.atan2(-vz, vx);
      const f = Math.sin(t * speed + b.ph) * 0.7; b.wl.rotation.x = f; b.wr.rotation.x = -f;
    }
  });
  return birds;
}

/* ---------- 四足動物（羊、鹿） ---------- */
export function quadruped({ color = 0xeaeaea, size = 1, level = 2 } = {}) {
  const m = solid(color, level), dm = solid(0x555555, level);
  const g = new THREE.Group();
  const body = box(1.0 * size, 0.55 * size, 0.5 * size, m); body.position.y = 0.75 * size;
  const head = box(0.32 * size, 0.26 * size, 0.26 * size, m); head.position.set(0.62 * size, 1.1 * size, 0);
  const legs = []; for (const [lx, lz] of [[0.35, 0.18], [0.35, -0.18], [-0.35, 0.18], [-0.35, -0.18]]) { const l = box(0.12 * size, 0.5 * size, 0.12 * size, dm); l.position.set(lx * size, 0.25 * size, lz * size); legs.push(l); g.add(l); }
  g.add(body, head); g.userData = { legs, head, size };
  return g;
}
export function animateLegs(g, phase, sp) { g.userData.legs.forEach((l, i) => l.rotation.z = Math.sin(phase + (i % 2) * Math.PI) * 0.5 * clamp(sp, 0, 1)); }

/* ---------- 天氣：雨、風、閃電 ---------- */
export function makeWeather(world, { rain = 0, wind = 0 } = {}) {
  const st = { rain, wind, rainT: rain, windT: wind, flash: 0, next: 5 };
  const R = 1400, rp = new Float32Array(R * 6), rs = new Float32Array(R * 3);
  for (let i = 0; i < R; i++) { rs[i * 3] = rand(-22, 22); rs[i * 3 + 1] = rand(0, 22); rs[i * 3 + 2] = rand(-22, 22); }
  const rg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rm = keepAlpha(new THREE.LineBasicMaterial({ color: 0xd0d0d0, opacity: 0 }));
  const rl = new THREE.LineSegments(rg, rm); rl.frustumCulled = false; world.add(rl);
  const N = 240, wp = new Float32Array(N * 6), ws = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { ws[i * 4] = rand(-30, 30); ws[i * 4 + 1] = rand(0.3, 6); ws[i * 4 + 2] = rand(-30, 30); ws[i * 4 + 3] = rand(0.6, 2.2); }
  const wg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(wp, 3));
  const wm = keepAlpha(new THREE.LineBasicMaterial({ color: 0xc0c0c0, opacity: 0 }));
  const wl = new THREE.LineSegments(wg, wm); wl.frustumCulled = false; world.add(wl);
  world.hooks.push((dt, t) => {
    st.rain = lerp(st.rain, st.rainT, dt * 0.8); st.wind = lerp(st.wind, st.windT, dt * 0.8);
    rm.opacity = 0.7 * st.rain; rl.visible = st.rain > 0.02;
    if (rl.visible) {
      for (let i = 0; i < R; i++) {
        let y = rs[i * 3 + 1] - (t * 16 + i) % 22; y = ((y % 22) + 22) % 22;
        const x = cam.position.x + rs[i * 3], z = cam.position.z + rs[i * 3 + 2], yy = cam.position.y - 4 + y;
        rp[i * 6] = x; rp[i * 6 + 1] = yy; rp[i * 6 + 2] = z; rp[i * 6 + 3] = x + 0.12; rp[i * 6 + 4] = yy - 0.9; rp[i * 6 + 5] = z;
      }
      rg.attributes.position.needsUpdate = true;
    }
    if (st.rain > 0.6 && !settings.calm) { st.next -= dt; if (st.next < 0) { st.flash = 1; st.next = rand(6, 12); } }
    st.flash = Math.max(0, st.flash - dt * 5);
    world.hemi.intensity = (world.look?.hemiI ?? 0.8) + st.flash * 3;
    wm.opacity = 0.55 * st.wind; wl.visible = st.wind > 0.05;
    if (wl.visible) {
      for (let i = 0; i < N; i++) {
        const L = ws[i * 4 + 3]; let x = ws[i * 4] + (t * 9 * (0.6 + L * 0.3)) % 60; x = ((x + 30) % 60) - 30;
        const px = cam.position.x + x, pz = cam.position.z + ws[i * 4 + 2], py = world.ground(px, pz) + ws[i * 4 + 1];
        wp[i * 6] = px; wp[i * 6 + 1] = py; wp[i * 6 + 2] = pz; wp[i * 6 + 3] = px + L; wp[i * 6 + 4] = py + Math.sin(t * 2 + i) * 0.1; wp[i * 6 + 5] = pz;
      }
      wg.attributes.position.needsUpdate = true;
    }
  });
  return st;
}

/* ---------- 可撿的物件：靠近就撿起（手機不用點） ---------- */
export function makePickup(world, { x, z, text, shape = 'box', kind = 'item', lift = 0.5 }) {
  const m = solid(0xf2f2f2, 4);
  let mesh;
  if (shape === 'bottle') { mesh = new THREE.Group(); const b = cyl(0.16, 0.16, 0.5, m, 8); const n = cyl(0.07, 0.07, 0.18, m, 6); n.position.y = 0.33; mesh.add(b, n); mesh.rotation.z = 1.2; }
  else if (shape === 'stone') mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35), m);
  else if (shape === 'card') mesh = box(0.5, 0.36, 0.04, m);
  else mesh = box(0.5, 0.36, 0.36, m);
  const g = new THREE.Group(); g.add(mesh); world.add(g);
  const y0 = world.ground(x, z) + lift; g.position.set(x, y0, z);
  const lab = world.label(text, g, 'item'); lab.off = 0.7; lab.maxDist = 16;
  const it = { g, mesh, lab, text, kind, x, z, taken: false };
  world.hooks.push((dt, t) => { if (it.taken) return; g.position.y = y0 + Math.sin(t * 2 + x) * 0.12; g.rotation.y += dt * 0.8; });
  it.near = (r = 1.9) => !it.taken && Math.hypot(player.x - x, player.z - z) < r;
  return it;
}
/* 物件被撿起：飛到手上，標籤變琥珀色 */
export function takePickup(it, hands) {
  it.taken = true; it.lab.el.classList.add('amber');
  it.g.parent && it.g.parent.remove(it.g);
  const small = it.mesh.clone(); small.scale.setScalar(0.35); small.material = new THREE.MeshBasicMaterial({ color: AMBER });
  hands.hold(small);
  it.lab.hidden = true;
}
