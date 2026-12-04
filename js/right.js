/* 右鑽石（交會島的夜裡）：階段 3 組合線索成點子 → 階段 4 三位守護者問漏洞 → 階段 5 展板＋心智圖 */
import { THREE, $, sleep, G, U, cam, player, hands, solid, box, cyl, keepAlpha, rand, clamp, lerp, ease, tween, askCard, say, toast, hint, quest, questOff, setTarget, setWalk, esc, AMBER, timing, afterRender, canvas, store } from './core.js';
import { rec, save } from './state.js';
import { aiCombine, aiScamper, SCAMPER, GUARDS, aiLoophole, aiJudge, aiHint, aiBoard, BOARD_FIELDS } from './ai.js';
import { shatter } from './transit.js';
import { makeWeather, person } from './worlds/common.js';
import { CENTER } from './worlds/hub.js';

let hub, weather, forge, view;
const invObjs = [], ideaObjs = [];
let selInv = new Set(), selIdea = null;

/* 固定鏡頭，慢慢呼吸 */
function setView(pos, look) { view = { pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...look) }; }
function fixedCam(dt, t) {
  const p = view.pos, l = view.look;
  cam.position.lerp(new THREE.Vector3(p.x + Math.sin(t * 0.2) * 0.4, p.y + Math.sin(t * 0.3) * 0.15, p.z), Math.min(1, dt * 2));
  const m = new THREE.Matrix4().lookAt(cam.position, l, new THREE.Vector3(0, 1, 0));
  cam.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(m), Math.min(1, dt * 3));
}
const gy = (x, z) => hub.ground(x, z);

export async function runRight(h, { from = 'ideas', visitWorld }) {
  hub = h; hands.visible = false; setWalk(false); setTarget(null);
  (hub.stops || []).forEach(s => { s.lab.hidden = true; s.nm.hidden = true; });
  if (!weather) weather = makeWeather(hub, { rain: 0, wind: 0 });
  buildForge();
  if (from === 'ideas') {
    await shatter(async () => { setView([0, gy(0, 0) + 7, 13], [0, gy(0, 0) + 1, 0]); cam.position.copy(view.pos); G.update = fixedCam; });
    await stage3();
    from = 'trial';
  } else { setView([0, gy(0, 0) + 7, 13], [0, gy(0, 0) + 1, 0]); cam.position.copy(view.pos); G.update = fixedCam; rebuildIdeas(); }
  if (from === 'trial') { await stage4(visitWorld); from = 'board'; }
  await stage5();
}

/* ---------- 熔爐與背包 ---------- */
function buildForge() {
  if (forge) return;
  const y = gy(0, 0);
  forge = new THREE.Group();
  const bowl = cyl(1.6, 1.1, 1, solid(0x2a2a2a, 2), 12); bowl.position.y = 0.5; forge.add(bowl);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.1, 16), new THREE.MeshBasicMaterial({ color: AMBER })); glow.position.y = 1.02; forge.add(glow);
  forge.userData.glow = glow;
  forge.position.set(0, y, 0); hub.add(forge);
  hub.label('熔爐', bowl, 'small').off = 1.6;
  // 背包：三個世界撿到的線索＋關鍵字，排在熔爐前面
  const all = [
    ...rec.items.coast.map(t => ({ t, w: 0 })), ...rec.items.meadow.map(t => ({ t, w: 1 })), ...rec.items.canyon.map(t => ({ t, w: 2 })),
    ...rec.keywords.filter(Boolean).map(t => ({ t, w: 3 })),
  ];
  const seen = new Set(); const list = all.filter(o => !seen.has(o.t) && seen.add(o.t));
  const n = list.length;
  list.forEach((o, i) => {
    const a = Math.PI * (0.15 + 0.7 * (n === 1 ? 0.5 : i / (n - 1)));
    const x = Math.cos(a) * 5.2 * -1, z = Math.sin(a) * 3.4 + 1.5;
    const geo = [new THREE.CylinderGeometry(0.16, 0.16, 0.5, 8), new THREE.BoxGeometry(0.5, 0.36, 0.05), new THREE.DodecahedronGeometry(0.3), new THREE.OctahedronGeometry(0.3)][o.w];
    const m = new THREE.Mesh(geo, solid(0xd8d8d8, i % 5)); m.position.set(x, gy(x, z) + 0.6, z); hub.add(m);
    const lab = hub.label(o.t, m, 'inv', () => toggleInv(obj)); lab.off = 0.45; lab.maxDist = 40;
    const obj = { m, lab, text: o.t, home: m.position.clone() };
    invObjs.push(obj);
  });
}
function toggleInv(o) {
  if (stageMode !== 3) return;
  if (selInv.has(o)) selInv.delete(o); else { if (selInv.size >= 3) { toast('最多放 3 個線索'); return; } selInv.add(o); }
  o.lab.el.classList.toggle('sel', selInv.has(o));
  refresh3();
}

/* ---------- 點子：每個長得不一樣的實心物件 ---------- */
function ideaMesh(seed) {
  const r = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(seed * 977 + 13);
  const g = new THREE.Group(); const parts = 2 + Math.floor(r() * 3);
  const G2 = [() => new THREE.BoxGeometry(0.4 + r() * 0.5, 0.3 + r() * 0.7, 0.4 + r() * 0.5), () => new THREE.CylinderGeometry(0.15 + r() * 0.3, 0.15 + r() * 0.3, 0.3 + r() * 0.7, 6 + Math.floor(r() * 6)), () => new THREE.ConeGeometry(0.2 + r() * 0.3, 0.4 + r() * 0.6, 4 + Math.floor(r() * 5)), () => new THREE.TorusGeometry(0.25 + r() * 0.2, 0.06 + r() * 0.06, 6, 12), () => new THREE.SphereGeometry(0.2 + r() * 0.25, 8, 6)];
  for (let i = 0; i < parts; i++) { const m = new THREE.Mesh(G2[Math.floor(r() * G2.length)](), solid([0x7a7a7a, 0xbdbdbd, 0x4a4a4a][i % 3], (seed + i) % 5)); m.position.set((r() - 0.5) * 0.6, i * 0.35, (r() - 0.5) * 0.4); m.rotation.set(r() * 1.5, r() * 3, r() * 1.5); g.add(m); }
  return g;
}
function shelfPos(i) { const a = Math.PI * (1.1 + 0.8 * ((i % 10) / 9)); const R = 7.5 + Math.floor(i / 10) * 2.5; const x = Math.cos(a) * R, z = Math.sin(a) * R * 0.7 - 1; return new THREE.Vector3(x, gy(x, z) + 1.6 + (i % 2) * 0.6, z); }
function addIdeaObj(idea, i, fromForge = true) {
  const g = ideaMesh(idea.id + 3); hub.add(g);
  const target = shelfPos(i);
  if (fromForge) { g.position.set(0, gy(0, 0) + 1.5, 0); tween(1200, k => g.position.lerpVectors(new THREE.Vector3(0, gy(0, 0) + 1.5 + Math.sin(k * Math.PI) * 3, 0), target, ease(k))); }
  else g.position.copy(target);
  const lab = hub.label(idea.title, g, 'idea', () => clickIdea(o)); lab.off = 1.4; lab.maxDist = 60;
  const o = { g, lab, idea, home: target };
  ideaObjs.push(o); return o;
}
function rebuildIdeas() { if (ideaObjs.length) return; rec.ideas.forEach((idea, i) => addIdeaObj(idea, i, false)); }
function clickIdea(o) {
  if (selIdea) selIdea.lab.el.classList.remove('sel');
  selIdea = selIdea === o ? null : o;
  if (selIdea) { selIdea.lab.el.classList.add('sel'); $('r3Msg').textContent = `「${o.idea.title}」：${o.idea.desc}`; }
  refresh3();
}

/* ---------- 階段 3：發散 ---------- */
let stageMode = 0;
const NEED_IDEAS = 3;   // 熔爐只要組出 3 個點子（SCAMPER 改造的也算），到齊就不能再加
function refresh3() {
  const n = rec.ideas.length, m = new Set(rec.scamperUsed).size;
  const full = n >= NEED_IDEAS;
  $('r3Prog').textContent = stageMode === 3 ? (full ? `三個點子到齊了（用過 SCAMPER ${m} 種），按「前往收斂」` : `點子 ${n}／${NEED_IDEAS}　·　SCAMPER 改造出來的也算`) : '點一個點子標籤，帶它去接受考驗';
  $('r3Fuse').disabled = stageMode !== 3 || selInv.size < 2 || full;
  $('r3Fuse').style.display = stageMode === 3 ? '' : 'none';
  $('r3Next').disabled = stageMode === 3 ? !full : !selIdea;
  $('r3Next').classList.toggle('amber', stageMode !== 3 || full);
  $('r3Next').textContent = stageMode === 3 ? '前往收斂' : '就決定是它';
  [...$('r3Sc').children].forEach(b => b.disabled = stageMode !== 3 || !selIdea || full);
  $('r3Sc').style.display = stageMode === 3 ? '' : 'none';
}
async function stage3() {
  save('ideas'); stageMode = 3;
  quest('階段 3　發散', '熔爐', '把線索放進熔爐，組合出 3 個點子');
  say('階段 3　發散', '你在三個世界撿到的線索，都在這裡', 3200);
  hint('點選 2–3 個白色的線索標籤，再按「放進熔爐」；點一個橘色點子，再按 SCAMPER 卡片可以改造它');
  const sc = $('r3Sc'); sc.innerHTML = '';
  SCAMPER.forEach(s => { const b = document.createElement('button'); b.innerHTML = `<b>${s.k}</b>${esc(s.name)}`; b.title = s.q; b.onclick = () => doScamper(s); sc.appendChild(b); });
  $('r3').classList.add('on');
  $('r3Msg').textContent = rec.direction ? `題目（設計目標）：${rec.sentences.目標 || rec.direction.title}` : '';
  rebuildIdeas(); refresh3();
  let busy = false;
  $('r3Fuse').onclick = async () => {
    if (busy || selInv.size < 2 || rec.ideas.length >= NEED_IDEAS) return; busy = true;
    const parts = [...selInv];
    parts.forEach(o => tween(800, k => o.m.position.lerpVectors(o.home, new THREE.Vector3(0, gy(0, 0) + 1.2, 0), ease(k))));
    hint('熔爐正在組合……');
    const ideas = await aiCombine(parts.map(o => o.text));
    parts.forEach(o => { o.m.position.copy(o.home); o.lab.el.classList.remove('sel'); }); selInv.clear();
    const pick = await askCard('熔爐', `${parts.map(o => `「${o.text}」`).join('＋')}\n組合出這兩個點子，選一個（也可以自己寫）`, ideas.map(i => `${i.title}｜${i.desc}`), { placeholder: '自己寫一個點子' });
    const found = ideas.find(i => pick.startsWith(i.title));
    addIdea(found ? { ...found } : { title: pick.slice(0, 18), desc: pick }, parts.map(o => o.text));
    hint(''); busy = false; refresh3();
  };
  async function doScamper(s) {
    if (busy || !selIdea || rec.ideas.length >= NEED_IDEAS) return; busy = true;
    hint(`用「${s.name}」改造中……`);
    const base = selIdea.idea;
    const ideas = await aiScamper(base, s);
    const pick = await askCard(`SCAMPER・${s.name}`, `「${base.title}」${s.q}，可以變成：`, ideas.map(i => `${i.title}｜${i.desc}`), { placeholder: '自己寫一個變體' });
    const found = ideas.find(i => pick.startsWith(i.title));
    rec.scamperUsed.push(s.k);
    addIdea(found ? { ...found } : { title: pick.slice(0, 18), desc: pick }, [base.title], s.k, base.id);
    hint(''); busy = false; refresh3();
  }
  await new Promise(res => { $('r3Next').onclick = () => { if (!$('r3Next').disabled) res(); }; });
}
function addIdea(idea, from, scamper = null, parent = null) {
  const it = { id: rec.ideas.length + 1, title: idea.title, desc: idea.desc || '', from, scamper, parent };
  rec.ideas.push(it); save('ideas');
  addIdeaObj(it, rec.ideas.length - 1, true);
  forge.userData.glow.scale.setScalar(1.3); tween(600, k => forge.userData.glow.scale.setScalar(1.3 - 0.3 * k));
  toast(`新點子：${it.title}`);
  if (rec.ideas.length === NEED_IDEAS) say('三個點子到齊了', '按右下角「前往收斂」', 2800);
}

/* ---------- 階段 4：收斂，三位守護者 ---------- */
async function stage4(visitWorld) {
  save('trial'); stageMode = 4;
  quest('階段 4　收斂', '選一個點子', '點一個橘色點子，帶它去接受考驗');
  say('階段 4　收斂', '選一個點子，三位守護者會回來考驗它', 3200);
  hint('點一個橘色的點子標籤，再按「就決定是它」');
  $('r3').classList.add('on'); $('r3Msg').textContent = '';
  if (selIdea) { selIdea.lab.el.classList.remove('sel'); selIdea = null; }
  refresh3();
  if (rec.chosen) selIdea = ideaObjs.find(o => o.idea.id === rec.chosen) || null;
  if (!selIdea) await new Promise(res => { $('r3Next').onclick = () => { if (selIdea) res(); }; });
  const chosen = selIdea; rec.chosen = chosen.idea.id; save('trial');
  $('r3').classList.remove('on'); hint('');
  // 其他點子退到暗處，選中的放到熔爐上
  ideaObjs.forEach(o => { if (o !== chosen) o.lab.hidden = true; }); invObjs.forEach(o => o.lab.hidden = true);
  const top = new THREE.Vector3(0, gy(0, 0) + 2.2, 0);
  await tween(1200, k => chosen.g.position.lerpVectors(chosen.home, top, ease(k)));
  setView([0, gy(0, 0) + 4.5, 9], [0, gy(0, 0) + 2, 0]);
  const idea = chosen.idea;
  for (let k = rec.trials.filter(t => t.pass).length; k < 3; k++) {
    const g = GUARDS[k];
    quest(`階段 4　考驗 ${k + 1}／3`, idea.title, `回答${g.npc}的問題`);
    // 守護者帶著天氣出現
    const npc = person(); const a = [-0.9, 0, 0.9][k]; const nx = Math.sin(a) * 4.5, nz = Math.cos(a) * 4.5 - 0.5;
    npc.position.set(nx, gy(nx, nz) - 3, nz); npc.rotation.y = Math.atan2(-nx, -nz); hub.add(npc);
    const nl = hub.label(g.npc, npc, 'npc'); nl.off = 2.4;
    tween(900, q => npc.position.y = gy(nx, nz) - 3 + 3 * ease(q));
    setWeather(g.weather, 1);
    say(g.npc, `從「${g.key}」的角度，找出漏洞`, 2600);
    hint(`${g.npc}正在想問題……`);
    const q = await aiLoophole(idea, k); hint('');
    chosen.lab.el.textContent = `！ ${idea.title}`;
    let crack = true; const flick = (dt, t) => { if (crack) chosen.g.visible = Math.sin(t * 22) > -0.6; else chosen.g.visible = true; };
    const prev = G.update; G.update = (dt, t) => { prev(dt, t); flick(dt, t); };
    let passed = false;
    while (!passed) {
      const ans = await askCard(g.npc, q, [], { multiline: true, placeholder: '寫下你的回答（Ctrl＋Enter 送出）', extra: [{ label: '我答不出來', value: '__give_up' }] });
      let res;
      if (ans === '__give_up') res = { pass: false, reply: '那就再想想吧。', hint: '' };
      else { hint('判斷中……'); res = await aiJudge(idea, q, ans); hint(''); }
      if (res.pass) { passed = true; rec.trials.push({ k, q, a: ans, pass: true }); save('trial'); toast(`${g.npc}：${res.reply}`); break; }
      const next = await askCard(g.npc, `${res.reply}${res.hint ? `\n（提示：${res.hint}）` : ''}`, ['再試一次', `回到${['迷霧海岸', '風之草原', '雨之峽谷'][k]}找答案`], { placeholder: null });
      if (next !== '再試一次') {
        hint('');
        const h = await aiHint(k, idea, q);
        G.update = prev; chosen.g.visible = true;
        await visitWorld(k, `${h}\n\n（問題：「${q}」）`, { idea, q });
        G.update = (dt, t) => { prev(dt, t); flick(dt, t); };
        setView([0, gy(0, 0) + 4.5, 9], [0, gy(0, 0) + 2, 0]); cam.position.copy(view.pos); cam.lookAt(view.look); hands.visible = false; setWalk(false);
        quest(`階段 4　考驗 ${k + 1}／3`, idea.title, `回答${g.npc}的問題`); invObjs.forEach(o => o.lab.hidden = true);
      }
    }
    crack = false; G.update = prev; chosen.g.visible = true; chosen.lab.el.textContent = idea.title;
    setWeather(g.weather, 0);
    tween(900, q2 => npc.position.y = gy(nx, nz) - 3 * ease(q2)).then(() => { hub.scene.remove(npc); nl.el.remove(); nl.hidden = true; });
    say(`${g.npc}點頭了`, `${3 - k - 1 > 0 ? `還有 ${2 - k} 位` : '三道考驗都通過了'}`, 2200);
    await sleep(2400);
  }
}
function setWeather(kind, on) {
  if (kind === 'mist') tween(1200, k => U.uMist.value = on ? 0.6 * k : 0.6 * (1 - k));
  if (kind === 'wind') weather.windT = on ? 1 : 0;
  if (kind === 'rain') weather.rainT = on ? 1 : 0;
}

/* ---------- 階段 5：展板（主）＋心智圖（次） ---------- */
let heroUrl = null;
async function stage5() {
  save('board'); stageMode = 5; $('r3').classList.remove('on');
  ideaObjs.forEach(o => o.lab.hidden = true); invObjs.forEach(o => o.lab.hidden = true);
  quest('階段 5', '展板', '');
  heroUrl = store.get('ie-hero', null);
  if (!heroUrl || !rec.board) heroUrl = await snapIdea();
  say('三個世界的光匯集到交會島', '你走過的路，就是你的思考', 3400);
  const from = cam.position.clone(), fq = cam.quaternion.clone();
  const over = new THREE.Vector3(0, 95, 40), look = new THREE.Vector3(0, 0, -4);
  const tq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(over, look, new THREE.Vector3(0, 1, 0)));
  G.update = null;
  const boardP = rec.board ? Promise.resolve(rec.board) : aiBoard();
  await tween(4200, k => { cam.position.lerpVectors(from, over, ease(k)); cam.quaternion.slerpQuaternions(fq, tq, ease(k)); U.uFar.value = lerp(80, 260, ease(k)); });
  hint('AI 正在寫展板初稿……');
  rec.board = await boardP; save('board');
  hint(''); questOff();
  showBoard();
}

/* 點子的字元特寫：當成展板的主視覺 */
async function snapIdea() {
  const o = ideaObjs.find(o => o.idea.id === rec.chosen); if (!o) return null;
  const prev = G.update; G.update = null;
  const pos0 = o.g.position.clone(), rot0 = o.g.rotation.y, night = U.uNight.value; o.g.position.set(0, gy(0, 0) + 60, 0); o.g.rotation.y = 0.7; o.g.scale.setScalar(2.4); U.uNight.value = 0; o.g.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(o.g), p = bb.getCenter(new THREE.Vector3()), rad = bb.getSize(new THREE.Vector3()).length() / 2;
  const keep = ideaObjs.filter(x => x !== o).map(x => [x, x.g.visible]); keep.forEach(([x]) => x.g.visible = false);
  const c0 = cam.position.clone(), q0 = cam.quaternion.clone(), mist = U.uMist.value; U.uMist.value = 0;
  cam.position.copy(p).add(new THREE.Vector3(0.45, -0.3, 1).normalize().multiplyScalar(rad * 2.3)); cam.lookAt(p);
  o.g.visible = true;
  await sleep(350);
  const url = await new Promise(res => afterRender.push(() => {
    try {
      const W = canvas.width, H = canvas.height, s = Math.floor(Math.min(W, H) * 0.8);
      const c = document.createElement('canvas'); c.width = c.height = 760;
      c.getContext('2d').drawImage(canvas, (W - s) / 2, (H - s) / 2, s, s, 0, 0, 760, 760);
      res(c.toDataURL('image/jpeg', 0.88));
    } catch (e) { res(null); }
  }));
  keep.forEach(([x, v]) => x.g.visible = v); o.g.position.copy(pos0); o.g.rotation.y = rot0; o.g.scale.setScalar(1); U.uNight.value = night;
  cam.position.copy(c0); cam.quaternion.copy(q0); U.uMist.value = mist; G.update = prev;
  if (url) store.set('ie-hero', url);
  return url;
}

/* 展板資料整理 */
/* 中英雙語標題 */
const EN = { 設計提案: 'Design Proposal', 設計目標: 'Design Goal', 設計概念: 'Design Concept', 設計動機: 'Motivation', 使用情境: 'User Scenario', 機構原理: 'Mechanism', 研究: 'Research', 市場分析: 'Market Analysis', SWOT: 'SWOT Analysis', 亮點: 'Key Features', 關鍵字: 'Keywords', 思考路徑: 'Thinking Path', 心智圖: 'Mind Map', 優勢: 'Strengths', 劣勢: 'Weaknesses', 機會: 'Opportunities', 威脅: 'Threats', 對象: 'Target', 情境: 'Scenario', 限制: 'Constraint', 考驗: 'Trials', 點子: 'Ideas', 方向: 'Direction', 最後的點子: 'Final Idea' };
const bi = t => `${esc(t)}<em class="en">${EN[t] || ''}</em>`;
const S4 = ['優勢', '劣勢', '機會', '威脅'];
function swotParts(s) {
  s = String(s || ''); const out = {};
  S4.forEach((k, i) => { const m = s.match(new RegExp(`${k}[:：]\\s*([^；;]*?)(?=[；;]?\\s*(${S4.filter(x => x !== k).join('|')})[:：]|$)`)); out[k] = m ? m[1].replace(/[；;。]\s*$/, '').trim() : ''; });
  if (!S4.some(k => out[k])) out['優勢'] = s;
  return out;
}
function B() {
  const b = rec.board || (rec.board = {});
  const idea = rec.ideas.find(i => i.id === rec.chosen) || {};
  if (!b.標題) b.標題 = idea.title || rec.direction?.title || '我的設計提案';
  if (!b.標語) b.標語 = String(idea.desc || '').split(/[，。,]/)[0].slice(0, 20);
  if (!Array.isArray(b.亮點) || b.亮點.length < 3) b.亮點 = [...(b.亮點 || []), `為${rec.keywords[0] || '使用者'}而做`, `適合${rec.keywords[1] || '日常'}`, `${rec.keywords[2] || '簡單好做'}`].slice(0, 3);
  return b;
}
const ed = (f, txt, cls = '', tag = 'p') => `<${tag} class="${cls}" contenteditable="true" spellcheck="false" data-f="${esc(f)}">${esc(txt || '')}</${tag}>`;

function showBoard(tab = 'board') {
  const b = B();
  const el = $('boardIn');
  el.innerHTML = `
    <div class="bbar"><div class="tabs"><button data-t="board">展板</button><button data-t="mind">心智圖</button></div>
      <div class="acts"><button id="bPng" class="amber">匯出 PNG</button><button id="bCopy">複製文字</button><button id="bMap">回到地圖</button><button id="bAgain">從頭再玩</button></div></div>
    <div class="note">文字都可以直接點進去改。要 PDF：匯出 PNG 後用「列印」選「另存為 PDF」。</div>
    <div id="boardBody"></div><div id="bOut"></div>`;
  el.querySelectorAll('.tabs button').forEach(bt => { bt.classList.toggle('on', bt.dataset.t === tab); bt.onclick = () => { collect(); showBoard(bt.dataset.t); }; });
  const body = $('boardBody');
  if (tab === 'board') {
    const sw = swotParts(b.SWOT);
    body.innerHTML = `<article class="poster">
      <header class="p-head">
        <div class="p-kick">${bi('設計提案')}　／　${esc(rec.direction?.title || '')}</div>
        ${ed('標題', b.標題, 'p-title', 'h1')}
        ${ed('英文名', b.英文名, 'p-en')}
        ${ed('標語', b.標語, 'p-slogan')}
      </header>
      <section class="p-hero">
        <figure class="p-img">${heroUrl ? `<img alt="點子的字元模型" src="${heroUrl}">` : '<div class="p-noimg">（點子模型）</div>'}<figcaption>交會島熔爐裡組合出的點子</figcaption></figure>
        <div class="p-heroTxt">
          <div class="p-lbl">${bi('設計目標')}</div>${ed('設計目標', b.設計目標, 'p-goal')}
          <div class="p-lbl">${bi('設計概念')}</div>${ed('設計概念', b.設計概念, 'p-body')}
        </div>
      </section>
      <div class="p-lbl p-featsLbl">${bi('亮點')}</div><section class="p-feats">${b.亮點.map((t, i) => `<div class="p-feat"><span class="p-num">0${i + 1}</span>${ed('亮點' + i, t, 'p-featTxt')}</div>`).join('')}</section>
      <section class="p-cols">
        ${['設計動機', '使用情境', '機構原理'].map(f => `<div><h3>${bi(f)}</h3>${ed(f, b[f], 'p-body')}</div>`).join('')}
      </section>
      <section class="p-low">
        <div class="p-lowL">
          <div><h4>${bi('研究')}</h4>${ed('研究', b.研究, 'p-small')}</div>
          <div><h4>${bi('市場分析')}</h4>${ed('市場分析', b.市場分析, 'p-small')}</div>
        </div>
        <div class="p-swot"><h4>${bi('SWOT')}</h4><div class="p-swotG">${S4.map((k, i) => `<div><b>${'SWOT'[i]}</b><span>${k} ${EN[k]}</span>${ed('SWOT' + k, sw[k], 'p-small')}</div>`).join('')}</div></div>
      </section>
      <footer class="p-foot">
        <div><div class="p-lbl">${bi('關鍵字')}</div><div class="p-tags">${rec.keywords.filter(Boolean).map(k => `<span>${esc(k)}</span>`).join('')}</div></div>
        <button class="p-mindThumb" id="bThumb" title="打開心智圖"><svg viewBox="0 0 1200 760" aria-hidden="true"></svg><span>思考路徑 Thinking Path（心智圖 Mind Map）</span></button>
      </footer>
    </article>`;
    drawMind(body.querySelector('#bThumb svg'), true);
    $('bThumb').onclick = () => { collect(); showBoard('mind'); };
  } else {
    body.innerHTML = `<article class="poster mind"><header class="p-head"><div class="p-kick">${bi('思考路徑')}</div><h1 class="p-title sm">${esc(b.標題)}</h1><p class="p-slogan">從三個世界的關鍵字，一路走到這個點子</p></header><svg id="mind" viewBox="0 0 1200 760" role="img" aria-label="旅程心智圖"></svg></article>`;
    drawMind($('mind'));
  }
  $('board').classList.add('on');
  $('bPng').onclick = () => { collect(); exportPng(tab); };
  $('bCopy').onclick = async () => { collect(); try { await navigator.clipboard.writeText(boardText()); toast('已複製'); } catch (e) { toast('瀏覽器不讓複製，請手動選取'); } };
  $('bMap').onclick = () => { collect(); $('board').classList.remove('on'); hint('按右下角「展板」回來'); showReturn(); };
  $('bAgain').onclick = () => { store.del && store.del('ie-hero'); import('./state.js').then(m => { m.clearSave(); location.reload(); }); };
}
function showReturn() {
  let b = $('backBoard'); if (!b) { b = document.createElement('button'); b.id = 'backBoard'; b.className = 'ui amber'; b.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:8'; b.textContent = '展板'; document.body.appendChild(b); }
  b.style.display = ''; b.onclick = () => { b.style.display = 'none'; hint(''); showBoard(); };
}
function collect() {
  const b = B();
  document.querySelectorAll('#boardBody [data-f]').forEach(t => {
    const f = t.dataset.f, v = t.innerText.trim();
    if (f.startsWith('亮點')) b.亮點[+f.slice(2)] = v;
    else if (f.startsWith('SWOT')) { (b._sw = b._sw || swotParts(b.SWOT))[f.slice(4)] = v; }
    else b[f] = v;
  });
  if (b._sw) { b.SWOT = S4.map(k => `${k}：${b._sw[k] || ''}`).join('；'); delete b._sw; }
  save('board');
}
function boardText() {
  const b = B();
  return [`# ${b.標題}`, b.標語, `方向：${rec.direction?.title || ''}`, `關鍵字：${rec.keywords.filter(Boolean).join('、')}`, `亮點：${b.亮點.join('／')}`, '', ...BOARD_FIELDS.map(f => `【${f}】\n${b[f] || ''}`)].join('\n');
}

/* ---------- 心智圖：中心（點子）＞ 六個分支（圓）＞ 葉子（小框），三層字級分明 ---------- */
const INK = '#1d1d1b', SUB = '#6b675f', LINE = '#cfc8b8', ACC = '#c8641e', PAPER = '#f3efe6';
function mindData() {
  const b = B();
  const uniq = (arr, n) => { const s = new Set(); return arr.map(x => String(x || '').trim()).filter(x => x && !s.has(x) && s.add(x)).slice(0, n); };
  const chosen = rec.chosen;
  return {
    center: b.標題,
    branches: [
      { name: '對象', sub: '迷霧海岸', kids: uniq([rec.keywords[0], rec.details[0], ...rec.items.coast], 4) },
      { name: '情境', sub: '風之草原', kids: uniq([rec.keywords[1], rec.details[1], ...rec.items.meadow], 4) },
      { name: '限制', sub: '雨之峽谷', kids: uniq([rec.keywords[2], rec.details[2], ...rec.items.canyon], 4) },
      { name: '考驗', sub: '三位守護者', kids: uniq(rec.trials.map(t => `${['使用者', '情境', '限制'][t.k]}：${t.a}`), 3) },
      { name: '點子', sub: `發想 ${rec.ideas.length} 個`, kids: uniq(rec.ideas.filter(i => i.id !== chosen).slice(-4).map(i => (i.scamper ? `${i.scamper}・` : '') + i.title), 4) },
      { name: '方向', sub: '交會島', kids: uniq([rec.direction?.title, rec.sentences.動機 && '動機：' + rec.sentences.動機, rec.sentences.目標 && '目標：' + rec.sentences.目標], 3) },
    ],
  };
}
function wrapLines(s, per = 11, max = 2) { const out = []; let t = String(s); while (t && out.length < max) { out.push(t.slice(0, per)); t = t.slice(per); } if (t) out[max - 1] = out[max - 1].slice(0, per - 1) + '…'; return out; }
function mindLayout() {
  const d = mindData(), C = { x: 600, y: 380 };
  const nodes = [];
  d.branches.forEach((br, i) => {
    const a = -Math.PI / 2 + Math.PI / 6 + i * Math.PI / 3;   // 避開正上下，左右各三支
    br.x = C.x + Math.cos(a) * 270; br.y = C.y + Math.sin(a) * 215; br.a = a;
    br.kids.forEach((k, j) => {
      const lines = wrapLines(k), w = Math.max(...lines.map(l => l.length)) * 14 + 20, h = lines.length * 18 + 14;
      const ka = a + (j - (br.kids.length - 1) / 2) * 0.34;
      nodes.push({ br, k, lines, w, h, first: j === 0 && i < 3, x: C.x + Math.cos(ka) * 440, y: C.y + Math.sin(ka) * 300 });
    });
  });
  // 葉子互相推開、也避開分支圓與中心
  const fixed = [{ x: C.x, y: C.y, w: 300, h: 90 }, ...d.branches.map(b => ({ x: b.x, y: b.y, w: 130, h: 130 }))];
  for (let it = 0; it < 120; it++) {
    for (const n of nodes) {
      for (const o of [...nodes, ...fixed]) {
        if (o === n) continue;
        const dx = n.x - o.x, dy = n.y - o.y, ox = (n.w + o.w) / 2 + 8 - Math.abs(dx), oy = (n.h + o.h) / 2 + 6 - Math.abs(dy);
        if (ox > 0 && oy > 0) { if (ox < oy) n.x += (dx >= 0 ? 1 : -1) * ox * (o.br === undefined && !o.k ? 1 : 0.5); else n.y += (dy >= 0 ? 1 : -1) * oy * (o.k ? 0.5 : 1); }
      }
      n.x = clamp(n.x, n.w / 2 + 10, 1190 - n.w / 2); n.y = clamp(n.y, n.h / 2 + 10, 750 - n.h / 2);
    }
  }
  return { d, C, nodes };
}
function drawMind(svg, thumb = false) {
  const { d, C, nodes } = mindLayout();
  let o = `<defs><marker id="ar${thumb ? 't' : ''}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${SUB}"/></marker>
    <pattern id="gr${thumb ? 't' : ''}" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#e4ded1" stroke-width="1"/></pattern></defs>
    <rect width="1200" height="760" fill="${PAPER}"/><rect width="1200" height="760" fill="url(#gr${thumb ? 't' : ''})"/>`;
  const mk = `url(#ar${thumb ? 't' : ''})`;
  // 線：中心→分支（粗、主色），分支→葉子（細、灰、箭頭）
  d.branches.forEach(b => { o += `<line x1="${C.x}" y1="${C.y}" x2="${b.x}" y2="${b.y}" stroke="${ACC}" stroke-width="4" stroke-linecap="round"/>`; });
  nodes.forEach(n => {
    const ang = Math.atan2(n.y - n.br.y, n.x - n.br.x), sx = n.br.x + Math.cos(ang) * 60, sy = n.br.y + Math.sin(ang) * 60;
    const t = Math.min((n.w / 2 + 4) / Math.abs(Math.cos(ang) || 1e-6), (n.h / 2 + 4) / Math.abs(Math.sin(ang) || 1e-6));
    o += `<line x1="${sx}" y1="${sy}" x2="${n.x - Math.cos(ang) * t}" y2="${n.y - Math.sin(ang) * t}" stroke="${SUB}" stroke-width="1.4" marker-end="${mk}"/>`;
  });
  // 第三層：葉子
  nodes.forEach(n => {
    o += `<rect x="${n.x - n.w / 2}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}" rx="3" fill="#fbf9f4" stroke="${n.first ? ACC : LINE}" stroke-width="${n.first ? 2 : 1.2}"/>`;
    n.lines.forEach((l, i) => { o += `<text x="${n.x}" y="${n.y - (n.lines.length - 1) * 9 + i * 18 + 5}" fill="${n.first ? INK : '#3a3833'}" font-size="14" font-weight="${n.first ? 700 : 400}" text-anchor="middle">${esc(l)}</text>`; });
  });
  // 第二層：分支圓
  d.branches.forEach(b => {
    o += `<circle cx="${b.x}" cy="${b.y}" r="58" fill="${PAPER}" stroke="${INK}" stroke-width="2.5"/>`;
    o += `<text x="${b.x}" y="${b.y - 4}" fill="${INK}" font-size="24" font-weight="700" text-anchor="middle" letter-spacing="2">${esc(b.name)}</text>`;
    o += `<text x="${b.x}" y="${b.y + 15}" fill="${ACC}" font-size="12" font-weight="700" text-anchor="middle" letter-spacing="1">${EN[b.name] || ''}</text>`;
    o += `<text x="${b.x}" y="${b.y + 33}" fill="${SUB}" font-size="11" text-anchor="middle">${esc(b.sub)}</text>`;
  });
  // 第一層：中心
  const tl = wrapLines(d.center, 12, 2);
  o += `<rect x="${C.x - 150}" y="${C.y - 44}" width="300" height="88" rx="6" fill="${ACC}"/>`;
  o += `<text x="${C.x}" y="${C.y - 22}" fill="#fff3e6" font-size="12" text-anchor="middle" letter-spacing="2">最後的點子 FINAL IDEA</text>`;
  tl.forEach((l, i) => { o += `<text x="${C.x}" y="${C.y + 8 + i * 28 - (tl.length - 1) * 10}" fill="#fff" font-size="${tl.length > 1 ? 22 : 26}" font-weight="800" text-anchor="middle">${esc(l)}</text>`; });
  svg.innerHTML = o;
}

/* ---------- 匯出：用 canvas 照展板的層級重畫（展板頁含心智圖縮圖；心智圖頁單獨一張） ---------- */
const FONT = s => `${s}px "Microsoft JhengHei","Noto Sans TC","PingFang TC",sans-serif`;
function loadImg(src) { return new Promise(r => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }
function mindImg() { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); s.setAttribute('viewBox', '0 0 1200 760'); s.setAttribute('width', '1200'); s.setAttribute('height', '760'); drawMind(s, true); s.querySelectorAll('text').forEach(t => t.setAttribute('font-family', 'Microsoft JhengHei, Noto Sans TC, PingFang TC, sans-serif')); return loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.outerHTML)); }
async function exportPng(tab) {
  const b = B();
  const Wd = 1400; let c = document.createElement('canvas'); const x = c.getContext('2d');
  const wrap = (txt, X, Y, maxW, lh, size, color = INK, weight = 400, dry = false) => { x.font = `${weight} ${FONT(size)}`; x.fillStyle = color; let line = '', y = Y; for (const ch of String(txt || '')) { if (ch === '\n' || x.measureText(line + ch + '　').width > maxW) { if (!dry) x.fillText(line, X, y); y += lh; line = ch === '\n' ? '' : ch; } else line += ch; } if (line) { if (!dry) x.fillText(line, X, y); y += lh; } return y; };
  const lbl = (t, X, Y, tail = '') => { x.font = `700 ${FONT(20)}`; x.fillStyle = ACC; const s = [...t].join(' '); x.fillText(s, X, Y); let w = X + x.measureText(s).width + 12; if (EN[t]) { x.font = `600 ${FONT(15)}`; x.fillText(EN[t].toUpperCase(), w, Y); w += x.measureText(EN[t].toUpperCase()).width + 12; } if (tail) { x.font = `700 ${FONT(20)}`; x.fillText(tail, w, Y); } };
  const head = (t, X, Y, size) => { x.font = `700 ${FONT(size)}`; x.fillStyle = INK; x.fillText(t, X, Y); const w = x.measureText(t).width; if (EN[t]) { x.font = `600 ${FONT(Math.round(size * 0.6))}`; x.fillStyle = SUB; x.fillText(EN[t], X + w + 10, Y); } };
  if (tab === 'mind') {
    c.width = Wd; c.height = 1080; x.fillStyle = PAPER; x.fillRect(0, 0, Wd, 1080);
    lbl('思考路徑', 80, 90); wrap(b.標題 + (b.英文名 ? '　' + b.英文名 : ''), 80, 150, Wd - 160, 56, 46, INK, 800);
    const im = await mindImg(); if (im) x.drawImage(im, 100, 210, 1200, 760);
  } else {
    c.width = Wd; c.height = 3200; x.fillStyle = PAPER; x.fillRect(0, 0, Wd, c.height);
    const M = 80, CW = Wd - M * 2;
    // 標題區（最大）
    lbl('設計提案', M, 96, `／　${rec.direction?.title || ''}`);
    let y = wrap(b.標題, M, 180, CW, 88, 80, INK, 800);
    if (b.英文名) y = wrap(b.英文名, M, y - 6, CW, 46, 36, ACC, 600);
    y = wrap(b.標語, M, y + 4, CW, 44, 32, SUB, 400);
    x.fillStyle = INK; x.fillRect(M, y + 10, CW, 3); y += 50;
    // 主視覺＋目標
    const imgS = 600, img = await loadImg(heroUrl);
    x.fillStyle = '#141414'; x.fillRect(M, y, imgS, imgS); if (img) x.drawImage(img, M, y, imgS, imgS);
    const tx = M + imgS + 50, tw = CW - imgS - 50;
    lbl('設計目標', tx, y + 30); let ty = wrap(b.設計目標, tx, y + 84, tw, 50, 36, INK, 700);
    lbl('設計概念', tx, ty + 30); wrap(b.設計概念, tx, ty + 76, tw, 38, 25, '#3a3833');
    y += imgS + 50;
    // 三個亮點（中）
    const fw = (CW - 60) / 3;
    b.亮點.forEach((t, i) => { const X = M + i * (fw + 30); x.font = `800 ${FONT(56)}`; x.fillStyle = ACC; x.fillText(`0${i + 1}`, X, y + 56); wrap(t, X, y + 104, fw, 38, 28, INK, 700); });
    y += 190; x.fillStyle = LINE; x.fillRect(M, y, CW, 2); y += 50;
    // 動機、情境、原理（中小）
    let maxY = y;
    ['設計動機', '使用情境', '機構原理'].forEach((f, i) => { const X = M + i * (fw + 30); head(f, X, y, 28); maxY = Math.max(maxY, wrap(b[f], X, y + 46, fw, 36, 23, '#3a3833')); });
    y = maxY + 30; x.fillStyle = LINE; x.fillRect(M, y, CW, 2); y += 46;
    // 研究、市場、SWOT（小）＋心智圖縮圖
    const lw = 560, rx = M + lw + 40, rw = CW - lw - 40;
    head('研究', M, y, 22); let ly = wrap(b.研究, M, y + 38, lw, 31, 20, '#3a3833');
    head('市場分析', M, ly + 20, 22); ly = wrap(b.市場分析, M, ly + 58, lw, 31, 20, '#3a3833');
    const sw = swotParts(b.SWOT); head('SWOT', rx, y, 22);
    const cw = (rw - 20) / 2; let sy = y + 20, rowH = 0;
    S4.forEach((k, i) => { const X = rx + (i % 2) * (cw + 20), Y = sy + Math.floor(i / 2) * 150; x.strokeStyle = LINE; x.lineWidth = 2; x.strokeRect(X, Y, cw, 140); x.font = `800 ${FONT(30)}`; x.fillStyle = ACC; x.fillText('SWOT'[i], X + 14, Y + 40); x.font = `700 ${FONT(18)}`; x.fillStyle = SUB; x.fillText(`${k} ${EN[k]}`, X + 46, Y + 38); wrap(sw[k], X + 14, Y + 72, cw - 28, 28, 19, '#3a3833'); });
    y = Math.max(ly, sy + 300) + 20; x.fillStyle = LINE; x.fillRect(M, y, CW, 2); y += 40;
    // 底部：左邊關鍵字標籤，右邊心智圖縮圖（次要）
    const mw = 560, mh = mw * 760 / 1200, mx = Wd - M - mw;
    head('關鍵字', M, y + 6, 20);
    let kx = M, ky = y + 30; x.font = FONT(20);
    rec.keywords.filter(Boolean).forEach(k => { const w = x.measureText(k).width + 28; if (kx + w > mx - 40) { kx = M; ky += 54; } x.strokeStyle = INK; x.lineWidth = 1.5; x.strokeRect(kx, ky, w, 40); x.fillStyle = INK; x.fillText(k, kx + 14, ky + 27); kx += w + 12; });
    const im = await mindImg(); if (im) { x.font = FONT(18); x.fillStyle = SUB; x.fillText('思考路徑 Thinking Path（心智圖 Mind Map）', mx, y + 6); x.drawImage(im, mx, y + 20, mw, mh); x.strokeStyle = LINE; x.lineWidth = 2; x.strokeRect(mx, y + 20, mw, mh); }
    y = Math.max(ky + 60, y + 20 + mh) + 50;
    x.font = FONT(18); x.fillStyle = SUB; x.fillText('點子探險　設計思考旅程', M, y);
    // 依內容高度裁切
    const out = document.createElement('canvas'); out.width = Wd; out.height = y + 50; const ox = out.getContext('2d'); ox.drawImage(c, 0, 0); c = out;
  }
  const url = c.toDataURL('image/png');
  const name = `${tab === 'mind' ? '心智圖' : '展板'}-${String(b.標題 || 'proposal').slice(0, 12)}.png`;
  let saved = false;
  try {
    if (window.claude && window.claude.use) {
      const dl = await Promise.race([window.claude.use('downloads'), sleep(3000).then(() => null)]);
      if (dl) { const blob = await new Promise(r => c.toBlob(r, 'image/png')); await dl.save({ filename: name, data: blob }); saved = true; toast('已存檔'); }
    } else { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); saved = true; }
  } catch (e) { console.warn('下載失敗', e); }
  $('bOut').innerHTML = `<div class="note">${saved ? '如果沒有看到檔案，' : ''}也可以在下面的圖片上按右鍵（手機長按）另存。</div><img class="out" alt="匯出的圖片" src="${url}">`;
}
