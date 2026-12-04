/* 世界 4：交會島——三個關鍵字的波交會成地形，夜晚。階段 2 與右鑽石都在這裡 */
import { THREE, solid, box, cyl, keepAlpha, clamp, rand, sstep, tween, ease, AMBER, U } from '../core.js';
import { makeTerrain, makeWorld, makeFlock } from './common.js';

export const CENTER = [0, 0];
export const BEACON_POS = [[-13, 9], [13, 9], [0, -15], [-17, -8], [17, -8]];
const waves = BEACON_POS.map(([x, z], i) => ({ x, z, a: 0, ph: i * 1.7 }));
const marks = [];   // 階段 2 的地標隆起 {x,z,h,r}
function height(x, z) {
  const r0 = Math.hypot(x, z);
  let h = 0.4 * Math.sin(x * 0.18) * Math.sin(z * 0.16) + 1.6 * Math.exp(-(r0 * r0) / 60);
  for (const b of waves) { if (!b.a) continue; const r = Math.hypot(x - b.x, z - b.z); h += b.a * (1.1 * Math.cos(r * 0.5 - b.ph) * Math.exp(-r / 24) * sstep(0, 4, r) + 1.3 * Math.exp(-r * r / 5)); }
  for (const m of marks) h += m.h * Math.exp(-((x - m.x) ** 2 + (z - m.z) ** 2) / m.r);
  return Math.max(h * (1 - sstep(48, 60, r0)) - 0.9 * sstep(52, 62, r0), -0.9);
}
export function build() {
  const w = makeWorld({
    key: 'hub', name: '交會島', fogCol: 0x07080b, fog: [20, 150],
    look: { tint: 0xc9c1b2, sun: [0.3, 0.5, -0.8], sky: 0x05060a, mistCol: 0x0a0b0e, hemiI: 0.55 },
    ground: height, clampPos: p => { const r = Math.hypot(p.x, p.z); if (r > 50) { p.x *= 50 / r; p.z *= 50 / r; } },
    sunI: 1.6, hemiI: 0.55,
  });
  const ter = makeTerrain({ size: 140, seg: 170, height, seaY: -0.85, base: 0.55 }); w.add(ter.mesh); w.terrain = ter;
  w.spawn = { x: 0, z: 34, yaw: 0 };
  w.mist = 0.04;
  // 星空：不描邊的點
  const sp = []; for (let i = 0; i < 700; i++) { const a = rand(0, Math.PI * 2), e = rand(0.08, 1.3), R = 300; sp.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), keepAlpha(new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, opacity: 0.9 })));
  stars.frustumCulled = false; w.add(stars);
  // 中央石圈
  const ring = new THREE.Group(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; const s = box(0.7, rand(0.8, 1.6), 0.7, solid(0x2e2e2e, i % 5)); s.position.set(Math.cos(a) * 4, 0.5, Math.sin(a) * 4); ring.add(s); }
  ring.position.set(0, height(0, 0) - 0.2, 0); w.add(ring); w.ring = ring;
  w.label('中央石圈', ring.children[0], 'small').off = 1.5;
  makeFlock(w, 6, { height: 22, radius: 30, color: 0x606060 });

  /* 信標：關鍵字落下，波擴散成地形 */
  w.beacons = [];
  w.plantBeacon = (i, text, instant = false) => {
    const b = waves[i]; const [x, z] = BEACON_POS[i];
    const g = new THREE.Group(); const am = new THREE.MeshBasicMaterial({ color: AMBER });
    const pole = cyl(0.1, 0.1, 3.4, am, 6); pole.position.y = 1.7; g.add(pole);
    const top = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), am); top.position.y = 3.6; g.add(top);
    w.add(g);
    const lab = w.label(text, top, 'amber'); lab.off = 0.5; lab.maxDist = 120;
    w.beacons[i] = { g, lab, text };
    const settle = () => { g.position.set(x, height(x, z) - 0.2, z); };
    if (instant) { b.a = 1; ter.rebuild(); settle(); return Promise.resolve(); }
    g.position.set(x, 40, z);
    return tween(700, k => g.position.y = 40 - 40 * k * k).then(() => tween(2000, k => { b.a = ease(k); ter.rebuild(); settle(); }));
  };
  w.relabel = (i, text) => { if (w.beacons[i]) { w.beacons[i].lab.el.textContent = text; w.beacons[i].text = text; } };
  w.addMark = (x, z, h, r) => { const m = { x, z, h: 0, r }; marks.push(m); return tween(2200, k => { m.h = h * ease(k); ter.rebuild(); }); };
  w.height = height;
  return w;
}
