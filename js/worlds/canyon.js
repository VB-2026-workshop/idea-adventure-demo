/* 世界 3：雨之峽谷（條件或限制）——一點透視的長廊、黑白格地面、高牆與漂浮方塊、大雨 */
import { THREE, solid, box, cyl, clamp, rand, lerp, player, settings, cam } from '../core.js';
import { makeTerrain, makeWorld, makeNpc, makeFlock, makeWeather, makePickup, quadruped, animateLegs } from './common.js';

export const END_Z = -82;
const ALC = [{ z: 14, side: -1 }, { z: -18, side: 1 }, { z: -48, side: -1 }];   // 三個岔口（凹室）
function height(x, z) { return 1.6 * Math.sin(z * 0.045) + 0.8 * Math.sin(z * 0.11 + 1); }   // 上下坡
const inAlcove = (z, side, x) => ALC.find(a => Math.abs(z - a.z) < 3.4 && Math.sign(x || side) === a.side);
export function build({ items = [], mini = false } = {}) {
  const w = makeWorld({
    key: 'canyon', name: '雨之峽谷', fogCol: 0x0f0d12, fog: [8, 90],
    look: { tint: 0xb3a7c4, sun: [-0.5, 0.35, -0.75], sky: 0x0d0b10, mistCol: 0x141118, hemiI: 0.7 },
    ground: height,
    clampPos: p => {
      p.z = clamp(p.z, END_Z + 2, 42);
      const a = ALC.find(a => Math.abs(p.z - a.z) < 3.2);
      const lo = a && a.side < 0 ? -10.5 : -4.2, hi = a && a.side > 0 ? 10.5 : 4.2;
      p.x = clamp(p.x, lo, hi);
    },
  });
  const ter = makeTerrain({ size: 40, seg: 140, height, checker: 1 }); ter.mesh.scale.set(1, 1, 3.6); ter.mesh.position.z = -20;
  // 地形縮放後高度要重算：直接用世界座標重建
  { const pos = ter.mesh.geometry.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i) * 3.6 - 20)); pos.needsUpdate = true; ter.mesh.geometry.computeVertexNormals(); }
  w.add(ter.mesh);
  w.spawn = { x: 0, z: 38, yaw: 0 };
  w.mist = mini ? 0.1 : 0.3;
  const weather = makeWeather(w, { rain: mini ? 0 : 1 }); w.weather = weather;

  // 兩側的高牆：一根一根的黑色方柱（參考圖 18）
  for (const side of [-1, 1]) {
    for (let z = 44; z > END_Z - 6; z -= 2.6) {
      const a = ALC.find(a => a.side === side && Math.abs(z - a.z) < 3.4);
      const x = side * (a ? 12 : 5.6 + rand(0, 1.5));
      const hgt = rand(8, 26), wd = rand(1.6, 2.8);
      const col = box(wd, hgt, 2.5, solid(0x161616, Math.floor(rand(0, 5)))); col.position.set(x + side * wd / 2, height(x, z) + hgt / 2 - 0.5, z); w.add(col);
      if (Math.random() < 0.35) { const s = rand(0.9, 2.2); const c = box(s, s, s, solid(0x1e1e1e, Math.floor(rand(0, 5)))); c.position.set(x + side * rand(0, 3), height(x, z) + rand(9, 24), z + rand(-1, 1)); c.rotation.set(rand(0, 1), rand(0, 1), 0); w.add(c); c.userData.float = rand(0, 6); }
      if (Math.random() < 0.3) { const s = rand(1, 1.6); const b = box(s * 1.4, s, s, solid(0x242424, Math.floor(rand(0, 5)))); b.position.set(side * rand(3, 4.2), height(side * 3.5, z) + s / 2, z); w.add(b); }
    }
  }
  // 凹室的側牆
  for (const a of ALC) for (const dz of [-3.6, 3.6]) { const wall = box(7, 14, 1, solid(0x141414, 2)); wall.position.set(a.side * 8.5, height(0, a.z) + 6.5, a.z + dz); w.add(wall); }
  // 漂浮方塊慢慢上下
  const floats = []; w.scene.traverse(o => { if (o.userData.float != null) floats.push(o); });
  // 終點：石拱與洞口
  const arch = new THREE.Group(); const p1 = box(1.6, 8, 1.6, solid(0x2a2a2a, 1)), p2 = p1.clone(); p1.position.set(-3.4, 4, 0); p2.position.set(3.4, 4, 0);
  const lin = box(9, 1.4, 2, solid(0x333333, 3)); lin.position.y = 8.6; const cave = box(5, 4.5, 0.5, new THREE.MeshBasicMaterial({ color: 0x000000 })); cave.position.set(0, 2.25, -1.4);
  arch.add(p1, p2, lin, cave); arch.position.set(0, height(0, END_Z), END_Z); w.add(arch);
  w.label('洞口', lin, 'small').off = 1.5;

  // 落石（只是演出）
  const rocks = []; let nextRock = 4;
  w.hooks.push((dt, t) => {
    for (const f of floats) f.position.y += Math.sin(t * 0.7 + f.userData.float) * 0.004;
    if (!mini && !w.calmed && !settings.calm) {
      nextRock -= dt;
      if (nextRock < 0) { nextRock = rand(6, 10); const r = box(rand(0.6, 1.2), rand(0.6, 1.2), rand(0.6, 1.2), solid(0x303030, 4)); const z = player.z - rand(8, 16), x = rand(-3, 3); r.position.set(x, height(x, z) + 22, z); w.add(r); rocks.push({ r, v: 0, y0: height(x, z) + 0.4 }); }
    }
    for (const k of rocks) { if (k.done) continue; k.v += 30 * dt; k.r.position.y -= k.v * dt; k.r.rotation.x += dt * 3; if (k.r.position.y <= k.y0) { k.r.position.y = k.y0; k.done = true; if (Math.abs(k.r.position.z - player.z) < 14) cam.position.y += 0.15; } }
  });
  // 動物：躲雨的鹿、蝙蝠
  const deer = quadruped({ color: 0xa0a0a0, size: 1.3, level: 3 }); const dz0 = -30; deer.position.set(-2.8, height(-2.8, dz0), dz0); w.add(deer);
  let dph = 0; w.hooks.push((dt, t) => { const d = Math.hypot(player.x - deer.position.x, player.z - deer.position.z); if (d < 6 && deer.position.z > END_Z + 8) { deer.position.z -= dt * 5; dph += dt * 18; deer.rotation.y = Math.PI / 2; } else deer.rotation.y = Math.PI / 2 + Math.sin(t * 0.3) * 0.2; deer.position.y = height(deer.position.x, deer.position.z); animateLegs(deer, dph, d < 6 ? 1 : 0); });
  makeFlock(w, 10, { height: 20, radius: 6, color: 0x707070, speed: 16 });

  w.npc = makeNpc(w, '洞口的旅人', 0, END_Z + 5);
  w.pickups = [];
  if (!mini) ALC.forEach((a, i) => { if (items[i]) w.pickups.push(makePickup(w, { x: a.side * 8.5, z: a.z, text: items[i], shape: 'stone', lift: 0.4 })); });
  w.exitAt = () => cave.getWorldPosition(new THREE.Vector3());
  w.reward = () => { w.calmed = true; weather.rainT = 0; };
  w.task = { name: '在岔口撿起限制石（至少 1 塊）', what: '限制石', need: 1, max: 3 };
  return w;
}
export const DEF = {
  key: 'canyon', type: '條件或限制', name: '雨之峽谷', npc: '洞口的旅人',
  intro: '雨下得很大。三個岔口各放著一塊刻了字的石頭。',
  q: '每一條路都有它的限制。\n你的作品有什麼條件？尺寸、預算、材料、使用方式都可以。',
  ex: ['長寬高小於25*25*25CM', '500 元以內', '不用插電'],
  done: '雨停了',
};
