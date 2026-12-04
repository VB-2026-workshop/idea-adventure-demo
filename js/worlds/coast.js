/* 世界 1：迷霧海岸（對象或議題）——霧中剪影，撿 3 個漂流物點亮燈塔 */
import { THREE, solid, box, cyl, keepAlpha, sstep, clamp, rand, lerp, tween, player, U, AMBER, cam } from '../core.js';
import { makeTerrain, makeWorld, makeNpc, makeFlock, makePickup, quadruped } from './common.js';

const hill = (x, z, cx, cz, h, r) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
function height(x, z) {
  let h = 0.25 * Math.sin(x * 0.15) * Math.sin(z * 0.13) + 0.12 * Math.sin(x * 0.5 + z * 0.3);
  h += lerp(-1.6, 2.2, sstep(24, -26, z));                     // 往北慢慢升高，南邊是海
  h += hill(x, z, -24, -30, 9, 11) + hill(x, z, 34, -40, 7, 14) + hill(x, z, -50, 0, 5, 12);
  for (const [rx, rz] of [[-8, 19], [10, 21], [24, 17], [-30, 16]]) h += hill(x, z, rx, rz, 1.2, 1.6);   // 礁石
  return Math.max(h, -0.9);
}
export const LIGHT_POS = [-24, -30];
export const NPC_POS = [-19, -23];

export function build({ items = [], mini = false } = {}) {
  const w = makeWorld({
    key: 'coast', name: '迷霧海岸', fogCol: 0x141a20, fog: [6, 60],
    look: { tint: 0x9fb3c6, sun: [0.85, 0.2, -0.5], sky: 0x0e1216, mistCol: 0x1a2128, hemiI: 0.8 },
    ground: height, clampPos: p => { p.x = clamp(p.x, -60, 60); p.z = clamp(p.z, -60, 25); },
  });
  const ter = makeTerrain({ size: 170, seg: 190, height, seaY: -0.88, base: 0.5 }); w.add(ter.mesh);
  w.spawn = { x: 0, z: 23, yaw: 0 };
  w.mist = mini ? 0.2 : 0.75;

  // 燈塔（岬角上）
  const L = new THREE.Group(); const dark = solid(0x2c2c2c, 1), light = solid(0x8a8a8a, 2);
  const t1 = cyl(1.4, 1.8, 5, light), t2 = cyl(1.1, 1.4, 5, dark), t3 = cyl(0.9, 1.1, 4, light); t1.position.y = 2.5; t2.position.y = 7.5; t3.position.y = 12; L.add(t1, t2, t3);
  const room = box(2, 1.5, 2, solid(0x1a1a1a, 3)); room.position.y = 14.7; L.add(room);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.6, 6), light); roof.position.y = 16.3; L.add(roof);
  const beamMat = keepAlpha(new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: mini ? 0.3 : 0.06, side: THREE.DoubleSide, fog: false }));
  if (mini) beamMat.color.copy(AMBER);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(3.4, 30, 16, 1, true), beamMat); beam.rotation.z = Math.PI / 2; beam.position.x = 15;
  const pivot = new THREE.Group(); pivot.position.y = 14.7; pivot.add(beam); L.add(pivot);
  L.position.set(LIGHT_POS[0], height(...LIGHT_POS) - 0.3, LIGHT_POS[1]); w.add(L);
  w.label('燈塔', room, 'small').off = 2.5;

  // 擱淺的船
  const boat = new THREE.Group(); const hull = box(6, 1.4, 2.2, solid(0x333333, 0)); hull.position.y = 0.6; boat.add(hull);
  const mast = cyl(0.1, 0.1, 5, light, 5); mast.position.set(0.5, 3, 0); boat.add(mast);
  boat.position.set(14, height(14, 6) - 0.2, 6); boat.rotation.set(0.15, 0.6, 0.25); w.add(boat);
  w.label('擱淺的船', mast, 'small').off = 2.8;
  // 礁石、木樁
  for (let i = 0; i < 26; i++) {
    const x = rand(-55, 55), z = rand(8, 22); const r = box(rand(0.6, 2), rand(0.5, 1.8), rand(0.6, 1.6), solid(0x2a2a2a, i % 5));
    r.rotation.set(rand(0, 0.4), rand(0, 3), rand(0, 0.4)); r.position.set(x, height(x, z), z); w.add(r);
  }
  for (let i = 0; i < 9; i++) { const x = -4 + i * 1.6, z = 4 - i * 2.4; const p = cyl(0.12, 0.12, 1.4, dark, 5); p.position.set(x, height(x, z) + 0.5, z); w.add(p); }

  // 螃蟹：在沙灘上橫著跑，你靠近就躲
  const crabs = [];
  for (let i = 0; i < 6; i++) { const g = new THREE.Group(); const b = box(0.4, 0.15, 0.3, solid(0xbdbdbd, 3)); b.position.y = 0.12; g.add(b); const x = rand(-20, 25), z = rand(12, 20); g.position.set(x, height(x, z), z); w.add(g); crabs.push({ g, x, z, dir: rand(0, 6) }); }
  w.hooks.push((dt, t) => {
    beamMat.opacity = lerp(beamMat.opacity, w.lit ? 0.32 : (mini ? 0.3 : 0.06), dt);
    if (w.exiting) { const lp = room.getWorldPosition(new THREE.Vector3()); const dir = cam.position.clone().sub(lp).normalize(); pivot.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir), Math.min(1, dt * 3)); beamMat.opacity = lerp(beamMat.opacity, 0.7, dt * 2); }
    else pivot.rotation.y += dt * 0.6;
    for (const c of crabs) {
      const d = Math.hypot(player.x - c.x, player.z - c.z);
      const sp = d < 4 ? 3 : (Math.sin(t + c.dir) > 0.6 ? 0.6 : 0);
      if (d < 4) c.dir = Math.atan2(c.z - player.z, c.x - player.x);
      c.x += Math.cos(c.dir) * sp * dt; c.z = clamp(c.z + Math.sin(c.dir) * sp * dt, 8, 22);
      c.g.position.set(c.x, height(c.x, c.z), c.z);
    }
  });
  makeFlock(w, 12, { height: 14, radius: 20 });

  // NPC
  const prop = new THREE.Group(); const lamp = box(0.22, 0.3, 0.22, new THREE.MeshBasicMaterial({ color: 0xffffff })); lamp.position.set(0.45, 0.9, 0.2); prop.add(lamp);
  w.npc = makeNpc(w, '燈塔守護者', ...NPC_POS, { prop });

  // 小任務：霧裡的 3 個漂流物
  w.pickups = [];
  if (!mini) {
    const P = [[-14, 13], [19, 12], [5, -7]], shapes = ['bottle', 'box', 'bottle'];
    items.forEach((text, i) => w.pickups.push(makePickup(w, { x: P[i][0], z: P[i][1], text, shape: shapes[i] })));
  }
  w.exitAt = () => room.getWorldPosition(new THREE.Vector3());
  w.reward = () => { w.lit = true; tween(1500, k => beamMat.color.lerpColors(new THREE.Color(1, 1, 1), AMBER, k)); };
  w.task = { name: '撿 3 個漂流物', unit: '個漂流物', need: 3, what: '漂流物' };
  return w;
}
export const DEF = {
  key: 'coast', type: '關心的對象或議題', name: '迷霧海岸', npc: '燈塔守護者',
  intro: '霧很濃。海浪把一些東西沖上了岸。',
  q: '旅人，霧這麼濃，你是為了誰而來的？\n說一個你最想關心的人、族群，或議題。',
  ex: ['獨居長者', '偏鄉學童', '數位落差'],
  done: '燈塔亮了，霧散開了',
};
