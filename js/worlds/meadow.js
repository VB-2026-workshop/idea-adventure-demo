/* 世界 2：風之草原（情境或場所）——線框丘陵，把 3 隻走散的羊帶回圍欄 */
import { THREE, solid, box, cyl, clamp, rand, lerp, player, keepAlpha } from '../core.js';
import { makeTerrain, makeWorld, makeNpc, makeFlock, makeWeather, quadruped, animateLegs } from './common.js';

const hill = (x, z, cx, cz, h, r) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
export const PEN = [0, -10];
function height(x, z) {
  let h = 1.1 * Math.sin(x * 0.09) * Math.sin(z * 0.08) + 0.5 * Math.sin(x * 0.21 + z * 0.13) + 0.25 * Math.sin(z * 0.4 - x * 0.3);
  h += hill(x, z, -40, -40, 12, 16) + hill(x, z, 42, -30, 9, 14) + hill(x, z, -45, 25, 7, 12) + hill(x, z, 45, 30, 6, 12);
  h *= 1 - 0.85 * Math.exp(-((x - PEN[0]) ** 2 + (z - PEN[1]) ** 2) / 120);   // 圍欄附近比較平
  return h;
}
export function build({ items = [], mini = false } = {}) {
  const w = makeWorld({
    key: 'meadow', name: '風之草原', fogCol: 0x101410, fog: [20, 140],
    look: { tint: 0xa9c0a0, sun: [0.3, 0.9, -0.35], sky: 0x141812, mistCol: 0x161a14, hemiI: 0.9 },
    ground: height, clampPos: p => { p.x = clamp(p.x, -62, 62); p.z = clamp(p.z, -62, 34); },
  });
  const ter = makeTerrain({ size: 170, seg: 190, height, base: 0.6 }); w.add(ter.mesh);
  w.spawn = { x: 0, z: 30, yaw: 0 };
  w.mist = 0.05;
  const weather = makeWeather(w, { wind: 1 }); w.weather = weather;

  // 線框建築：黑色實心＋亮邊。石牆、草堆、農舍、風車
  const dark = solid(0x262626, 0), mid = solid(0x4a4a4a, 1);
  for (let i = 0; i < 24; i++) {   // 圍欄
    const a = i / 24 * Math.PI * 2; if (i === 6) continue;   // 6 號是入口
    const x = PEN[0] + Math.cos(a) * 8, z = PEN[1] + Math.sin(a) * 8;
    const s = box(2.2, 1.1, 0.5, solid(0x3a3a3a, i % 5)); s.position.set(x, height(x, z) + 0.5, z); s.rotation.y = -a + Math.PI / 2; w.add(s);
  }
  const mill = new THREE.Group(); const tw = cyl(1.1, 1.8, 11, mid); tw.position.y = 5.5; mill.add(tw);
  const cap = box(2, 1.4, 2.4, dark); cap.position.y = 11.4; mill.add(cap);
  const hub = new THREE.Group(); hub.position.set(0, 11.4, 1.4);
  for (let i = 0; i < 4; i++) { const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; const sail = box(1.3, 6, 0.1, solid(0x8a8a8a, 3)); sail.position.y = 3.6; arm.add(sail); hub.add(arm); }
  mill.add(hub); mill.position.set(18, height(18, -24), -24); w.add(mill);
  w.label('風車', cap, 'small').off = 2;
  const house = new THREE.Group(); const hb = box(6, 4, 5, dark); hb.position.y = 2; const hr = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.6, 4), mid); hr.position.y = 5.3; hr.rotation.y = Math.PI / 4; house.add(hb, hr);
  house.position.set(-16, height(-16, -22), -22); w.add(house);
  for (let i = 0; i < 18; i++) {   // 草堆、石碑、石牆段
    const x = rand(-55, 55), z = rand(-55, 30); if (Math.hypot(x - PEN[0], z - PEN[1]) < 12) continue;
    const o = Math.random() < 0.5 ? cyl(1, 1.2, rand(1.2, 2), solid(0x5a5a5a, i % 5), 7) : box(rand(3, 7), rand(1, 1.6), 0.6, solid(0x333333, i % 5));
    o.rotation.y = rand(0, 3); o.position.set(x, height(x, z) + 0.6, z); w.add(o);
  }
  // 高草：被風吹斜的細線
  const gp = [];
  for (let i = 0; i < 900; i++) { const x = rand(-60, 60), z = rand(-60, 32), y = height(x, z); gp.push(x, y, z, x + 0.25, y + 0.7, z); }
  const grass = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)), keepAlpha(new THREE.LineBasicMaterial({ color: 0x9a9a9a, opacity: 0.8 })));
  grass.frustumCulled = false; w.add(grass);
  const gpos = grass.geometry.attributes.position;

  // 羊：圍欄裡 5 隻，外面走散 3 隻（身上掛著情境卡）
  const sheep = [];
  const addSheep = (x, z, card) => {
    const g = quadruped({ color: 0xe8e8e8, level: sheep.length % 5 }); w.add(g);
    const s = { g, x, z, dir: rand(0, 6), sp: 0, ph: rand(0, 6), card, follow: false, penned: !card, lab: null };
    if (card) { s.lab = w.label(card, g, 'item'); s.lab.off = 1.6; s.lab.maxDist = 22; }
    sheep.push(s); return s;
  };
  for (let i = 0; i < 5; i++) addSheep(PEN[0] + rand(-4, 4), PEN[1] + rand(-4, 4));
  const lost = [[-30, 12], [30, 6], [14, -40]];
  w.lostSheep = mini ? [] : items.map((t, i) => addSheep(lost[i][0], lost[i][1], t));
  w.hooks.push((dt, t) => {
    hub.rotation.z += dt * (w.exiting ? 9 : w.happy ? 2.2 : 0.7); if (w.exiting) weather.windT = 1;
    for (let i = 0; i < gpos.count; i += 2) { const bend = 0.25 + 0.15 * Math.sin(t * 2.4 + gpos.getX(i) * 0.3) * weather.wind; gpos.setX(i + 1, gpos.getX(i) + bend); }
    gpos.needsUpdate = true;
    for (const s of sheep) {
      const dx = s.x - player.x, dz = s.z - player.z, d = Math.hypot(dx, dz);
      let want = 0;
      if (s.follow) {   // 跟在你後面
        const tx = player.x, tz = player.z; const dd = Math.hypot(tx - s.x, tz - s.z);
        s.dir = Math.atan2(tz - s.z, tx - s.x); want = dd > 2.2 ? Math.min(7, dd * 1.6) : 0;
      } else if (s.penned) {
        const hd = Math.hypot(s.x - PEN[0], s.z - PEN[1]);
        if (hd > 5.5) s.dir = Math.atan2(PEN[1] - s.z, PEN[0] - s.x);
        else if (Math.random() < dt * 0.3) s.dir += rand(-1.2, 1.2);
        want = w.happy ? 2.5 : (Math.sin(t * 0.3 + s.ph) > 0.3 ? 0.6 : 0);
      } else {
        if (d < 3 && !s.card) { s.dir = Math.atan2(dz, dx); want = 3; }
        else { if (Math.random() < dt * 0.3) s.dir += rand(-1.2, 1.2); want = Math.sin(t * 0.3 + s.ph) > 0.4 ? 0.5 : 0; }
      }
      s.sp = lerp(s.sp, want, dt * 3);
      s.x += Math.cos(s.dir) * s.sp * dt; s.z += Math.sin(s.dir) * s.sp * dt;
      s.g.position.set(s.x, height(s.x, s.z) + (w.happy && s.penned ? Math.abs(Math.sin(t * 6 + s.ph)) * 0.5 : 0), s.z); s.g.rotation.y = -s.dir;
      s.ph += dt * s.sp * 4; animateLegs(s.g, s.ph, s.sp);
      s.g.userData.head.position.y = s.sp < 0.2 ? 0.75 + Math.sin(t * 2 + s.ph) * 0.05 : 1.1;
    }
  });
  makeFlock(w, 8, { height: 18, radius: 26 });
  w.npc = makeNpc(w, '牧人', PEN[0] + 1.5, PEN[1] + 10, { prop: (() => { const s = cyl(0.05, 0.05, 1.9, solid(0x777777, 2), 5); s.position.set(0.5, 0.95, 0.15); return s; })() });
  w.exitAt = () => hub.getWorldPosition(new THREE.Vector3());
  w.reward = () => { w.happy = true; weather.windT = 0.4; };
  w.task = { name: '把 3 隻走散的羊帶回圍欄', what: '羊', need: 3 };
  return w;
}
export const DEF = {
  key: 'meadow', type: '情境或場所', name: '風之草原', npc: '牧人',
  intro: '風很大，有 3 隻羊走散了，牠們身上掛著卡片。',
  q: '風把很多事情吹到這裡。\n你關心的這件事，是在什麼時候、在哪裡發生的？',
  ex: ['深夜的浴室', '一個人在廚房', '擁擠的公車上'],
  done: '羊都回家了，風車轉得好快',
};
