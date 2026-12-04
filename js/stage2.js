/* 階段 2（交會島）：信標落下 → 回到石圈 → AI 思考 → 3 塊路牌＋駐足不前 → 源泉、瞭望台、山頂 → 腰點 */
import { THREE, $, sleep, G, U, player, ctl, solid, box, cyl, keepAlpha, rand, clamp, lerp, ease, tween, firstPerson, setTarget, askCard, say, toast, hint, quest, setWalk, isTouch, turnWord, decode, addLabel, removeLabel, facePoint } from './core.js';
import { rec, save } from './state.js';
import { aiDirections, aiQuestions, aiSentence, STOPS } from './ai.js';
import { CENTER, BEACON_POS } from './worlds/hub.js';

export async function runHub(hub) {
  save('hub');
  setWalk(true);
  G.update = dt => firstPerson(dt);
  // 1. 三個關鍵字落下
  say('交會島', '你帶來的三個關鍵字，落在這座島上', 3200);
  quest('階段 2', '交會島', '看關鍵字落下');
  for (let i = 0; i < rec.keywords.length; i++) if (rec.keywords[i] && !hub.beacons[i]) { hub.plantBeacon(i, rec.keywords[i]); await sleep(900); }
  await sleep(1500);
  // 2. 走回石圈
  quest('階段 2', '交會島', '走到三道波交會的中央石圈');
  hint(isTouch ? '按住右下角，跟著橘色箭頭' : '跟著橘色箭頭走');
  await walkTo(CENTER[0], CENTER[1], '中央石圈', 3.5);
  // 3. 思考 → 路牌（駐足不前會回到這裡）
  let choice;
  while (true) {
    const dirs = await think(hub);
    choice = await showSigns(hub, dirs);
    if (!choice.stay) break;
    await stayStill(hub);
  }
  rec.direction = choice.d; save('hub');
  await stops(hub, choice.d, choice.a);
}
function walkTo(x, z, name, r = 3.5) {
  return new Promise(res => {
    setTarget({ x, z, name, h: 3 });
    G.update = dt => { firstPerson(dt); if (Math.hypot(player.x - x, player.z - z) < r) { setTarget(null); G.update = dt2 => firstPerson(dt2, { move: false }); res(); } };
  });
}
async function think(hub) {
  setWalk(false); setTarget(null);
  quest('階段 2　AI 思考中', '中央石圈', '');
  hint('等高線正在找出關鍵字之間的關聯');
  U.uScanC.value.set(CENTER[0], CENTER[1]);
  let scanning = true;
  (async () => { while (scanning) { const t0 = performance.now(); while (performance.now() - t0 < 2400 && scanning) { U.uScan.value = (performance.now() - t0) / 2400 * 55; U.uContour.value = Math.min(1, U.uContour.value + 0.01); await sleep(16); } } U.uScan.value = -1; })();
  G.update = dt => firstPerson(dt, { move: false });
  const dirs = await aiDirections(); rec.directions = dirs;
  await sleep(500); scanning = false; hint('');
  return dirs;
}
let signs = [];
function clearSigns(hub) { signs.forEach(s => { hub.scene.remove(s.g); removeLabel(s.lab); }); signs = []; }
function showSigns(hub, dirs) {
  return new Promise(res => {
    say('你想前往哪個方向？', '', 2600);
    quest('階段 2', '你想前往哪個方向', '轉頭看路牌，點一塊');
    hint(isTouch ? `${turnWord()}看路牌，點一塊選方向` : '拖曳或把滑鼠移到畫面邊緣轉頭，點一塊路牌');
    clearSigns(hub);
    const all = [...dirs.map(d => ({ d })), { stay: true }];
    const n = all.length, R = 7, base = ctl.yaw + ctl.gyro;
    all.forEach((o, i) => {
      const a = base + (i - (n - 1) / 2) * (Math.PI * 0.9 / (n - 1));
      const x = player.x - Math.sin(a) * R, z = player.z - Math.cos(a) * R;
      const g = new THREE.Group();
      const post = box(0.18, 2.4, 0.18, solid(0x555555, i % 5)); post.position.y = 1.2; g.add(post);
      const board = box(1.8, 0.8, 0.12, solid(o.stay ? 0x222222 : 0x6a6a6a, (i + 2) % 5)); board.position.y = 2.25; g.add(board);
      const y1 = hub.ground(x, z); g.position.set(x, y1 - 3, z); g.lookAt(player.x, y1 - 3, player.z); hub.add(g);
      const lab = hub.label('', board, 'sign', () => pick(o, a)); lab.maxDist = 40;
      signs.push({ g, lab, o });
      tween(900, k => g.position.y = lerp(y1 - 3, y1, ease(k)));
      setTimeout(() => decode(lab.el, o.stay ? '駐足不前\n（修改或多帶 2 個關鍵字）' : o.d.title, 1200), 300 + i * 180);
    });
    setWalk(false);
    let picked = false;
    function pick(o, a) {
      if (picked) return; picked = true;
      signs.forEach(s => { if (s.o !== o) { s.lab.el.style.opacity = 0.2; s.lab.el.style.pointerEvents = 'none'; } });
      hint(''); res({ ...o, a });
    }
  });
}
async function stayStill(hub) {
  quest('駐足不前', '在石圈旁紮營', '');
  say('你在石圈旁紮營……', '', 2400);
  await tween(1200, k => U.uNight.value = 0.3 + 0.5 * k);
  signs.forEach(s => s.lab.el.style.opacity = 0);
  await tween(1800, k => { signs.forEach(s => s.g.position.y -= 0.05); U.uContour.value = 1 - k; });
  clearSigns(hub);
  const f = $('editF'); f.innerHTML = '';
  const names = ['關心的對象或議題', '情境或場所', '條件或限制', '補充 1', '補充 2'];
  names.forEach((nm, i) => { const row = document.createElement('div'); row.className = 'f'; const s = document.createElement('span'); s.textContent = nm; const inp = document.createElement('input'); inp.value = rec.keywords[i] || ''; inp.placeholder = i < 3 ? '' : '（可不填）'; inp.maxLength = 60; row.append(s, inp); f.appendChild(row); });
  $('edit').classList.add('on');
  await new Promise(r => $('editGo').onclick = r);
  const vals = [...f.querySelectorAll('input')].map(i => i.value.trim());
  $('edit').classList.remove('on');
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i]; if (!v) continue;
    if (hub.beacons[i]) { if (v !== rec.keywords[i]) { rec.keywords[i] = v; hub.relabel(i, v); } }
    else { rec.keywords[i] = v; rec.kwTypes[i] = '補充'; rec.details[i] = ''; hub.plantBeacon(i, v); }
  }
  save('hub');
  await tween(1000, k => U.uNight.value = 0.8 - 0.5 * k);
  say('天亮了', '帶著新的行囊，再想一次', 2400);
  await sleep(1200);
}

/* 選好方向：沿著那個方向走過三個地標 */
async function stops(hub, dir, a) {
  const dx = -Math.sin(a), dz = -Math.cos(a);
  const at = d => { let x = player.x + dx * d, z = player.z + dz * d; const r = Math.hypot(x, z); if (r > 44) { x *= 44 / r; z *= 44 / r; } return new THREE.Vector2(x, z); };
  const P = [at(13), at(26), at(39)];
  hub.addMark(P[2].x, P[2].y, 7, 90);
  const mk = [];
  { const g = new THREE.Group(); for (let i = 0; i < 9; i++) { const s = box(0.5, rand(0.4, 0.9), 0.5, solid(0x5a5a5a, i % 5)); const aa = i / 9 * 6.28; s.position.set(Math.cos(aa) * 1.6, 0.3, Math.sin(aa) * 1.6); g.add(s); } const water = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.1, 16), solid(0x9a9a9a, 2)); water.position.y = 0.1; g.add(water); mk.push(g); }
  { const g = new THREE.Group(); const t = box(0.9, 7, 0.9, solid(0x3a3a3a, 1)); t.position.y = 3.5; g.add(t); const p = box(2.4, 0.3, 2.4, solid(0x7a7a7a, 3)); p.position.y = 7; g.add(p); mk.push(g); }
  { const g = new THREE.Group(); const pole = cyl(0.07, 0.07, 4, solid(0x8a8a8a, 2)); pole.position.y = 2; g.add(pole); const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), solid(0xdddddd, 4)); flag.material.side = THREE.DoubleSide; flag.position.set(0.8, 3.5, 0); g.add(flag); mk.push(g); }
  const S = P.map((p, i) => {
    const g = mk[i]; hub.add(g);
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 120, 10, 1, true), keepAlpha(new THREE.MeshBasicMaterial({ color: 0xffb347, opacity: 0, fog: false })));
    pil.position.y = 60; g.add(pil);
    const stele = box(1.1, 1.8, 0.25, solid(0x2a2a2a, (i + 1) % 5)); stele.position.set(2.2, 0.9, 0); g.add(stele);
    const lab = hub.label('', stele, 'stele'); lab.hidden = true; lab.maxDist = 90;
    const nm = hub.label(STOPS[i].name, g, 'small'); nm.off = 3.4;
    return { p, g, pil, stele, lab, nm };
  });
  const place = () => S.forEach(s => s.g.position.set(s.p.x, hub.ground(s.p.x, s.p.y), s.p.y));
  place();
  say(dir.title, '沿著路走，抵達源泉、瞭望台、山頂', 3200);
  hint(isTouch ? '按住右下角往前走，跟著橘色箭頭' : '按 W 往前走，跟著橘色箭頭');
  setWalk(true);
  for (let i = 0; i < 3; i++) {
    quest(`階段 2　${i + 1}／3`, dir.title, `前往${STOPS[i].name}（${STOPS[i].sub}）`);
    await new Promise(res => {
      setTarget({ x: P[i].x, z: P[i].y, name: STOPS[i].name, h: 4 });
      G.update = dt => { place(); firstPerson(dt); if (Math.hypot(player.x - P[i].x, player.z - P[i].y) < 4.5) { setTarget(null); G.update = d2 => { place(); firstPerson(d2, { move: false }); }; res(); } };
    });
    setWalk(false);
    quest(`階段 2　${STOPS[i].name}`, dir.title, STOPS[i].sub);
    hint('AI 正在想問題……');
    const qs = await aiQuestions(i, dir); hint('');
    const qa = [];
    for (const q of qs) { const ans = await askCard(STOPS[i].name, q.q, q.options); qa.push({ q: q.q, a: ans }); rec.answers.push({ stop: STOPS[i].key, q: q.q, a: ans }); toast(`你選了：${ans}`); }
    const sen = await aiSentence(i, dir, qa);
    rec.sentences[STOPS[i].key] = sen; save('hub');
    const s = S[i]; s.lab.hidden = false;
    await decode(s.lab.el, `設計${STOPS[i].key}\n${sen}`, 1500);
    await tween(900, k => s.pil.material.opacity = k * 0.35);
    setWalk(true);
  }
  setWalk(false);
  // 腰點：站上山頂，三句話成為右鑽石的題目
  quest('腰點', '山頂', '');
  say('三道光在山頂交會', '設計目標，就是接下來要解的題目', 3600);
  await sleep(3800);
  hub.stops = S;
}
