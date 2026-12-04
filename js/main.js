/* 主流程：開始畫面 → 三個世界（階段 1）→ 交會島（階段 2）→ 右鑽石（階段 3–5） */
import { $, sleep, G, U, cam, player, ctl, hands, setLook, setTarget, getTarget, resetTrail, firstPerson, facePoint, askCard, say, toast, hint, quest, questOff, setWalk, isTouch, turnWord, enableGyro, start, store, settings } from './core.js';
import { rec, save, loadSave, restore, clearSave, STAGE_NAME } from './state.js';
import { AI, aiDriftItems, aiSceneCards, aiLimitStones, aiFollowUp, aiAskNpc } from './ai.js';
import { tunnel, enterScene, exitLead } from './transit.js';
import { audio } from './audio.js';
import { takePickup } from './worlds/common.js';
import * as coast from './worlds/coast.js';
import * as meadow from './worlds/meadow.js';
import * as canyon from './worlds/canyon.js';
import * as hubMod from './worlds/hub.js';
import { runHub } from './stage2.js';
import { runRight } from './right.js';

const LV = [
  { mod: coast, gen: aiDriftItems },
  { mod: meadow, gen: aiSceneCards },
  { mod: canyon, gen: aiLimitStones },
];
rec.offer = rec.offer || {};
let hubWorld = null;

/* 套用一個世界的外觀、聲音，把你放到出生點 */
export function enterWorld(w, { spawn = true } = {}) {
  enterScene(w);
  setLook(w.look); U.uMist.value = w.mist ?? 0; U.uNight.value = w.key === 'hub' ? 0.3 : 0; U.uFar.value = 80;
  resetTrail(w.key); audio.set(w.key); hands.visible = true; hands.hold(null);
  if (spawn) { player.set(w.spawn.x, 0, w.spawn.z); ctl.yaw = ctl.tYaw = w.spawn.yaw; ctl.pitch = ctl.tPitch = -0.05; }
}
async function buildLevel(i, mini = false) {
  const { mod, gen } = LV[i], key = mod.DEF.key;
  if (!mini && !rec.offer[key]) rec.offer[key] = await gen();
  return mod.build({ items: mini ? [] : rec.offer[key], mini });
}
export function getHub() { if (!hubWorld) hubWorld = hubMod.build(); return hubWorld; }

/* ---------- 一個世界：小任務 → NPC → 關鍵字 → 追問 ---------- */
function taskState(i, w) {
  const key = LV[i].mod.DEF.key;
  if (key === 'meadow') {
    const left = w.lostSheep.filter(s => !s.penned);
    const following = left.filter(s => s.follow);
    for (const s of left) {
      const d = Math.hypot(player.x - s.x, player.z - s.z);
      if (!s.follow && d < 2.6) { s.follow = true; toast(`「${s.card}」的羊跟著你了，帶牠回圍欄`); }
      if (s.follow && Math.hypot(s.x - meadow.PEN[0], s.z - meadow.PEN[1]) < 6.5) {
        s.follow = false; s.penned = true; s.lab.el.classList.add('amber'); s.lab.maxDist = 30;
        rec.items.meadow.push(s.card); toast(`帶回「${s.card}」（${rec.items.meadow.length}／3）`);
      }
    }
    const n = rec.items.meadow.length;
    if (n >= 3) return { done: true, prog: '3／3 隻羊回家了' };
    if (following.length) return { target: { x: meadow.PEN[0], z: meadow.PEN[1], name: '圍欄', h: 2 }, prog: `${n}／3 隻羊回家了` };
    const near = left.filter(s => !s.follow).sort((a, b) => Math.hypot(player.x - a.x, player.z - a.z) - Math.hypot(player.x - b.x, player.z - b.z))[0];
    return { target: near && { x: near.x, z: near.z, name: '走散的羊', h: 2.2 }, prog: `${n}／3 隻羊回家了` };
  }
  // 海岸、峽谷：靠近就撿起
  for (const it of w.pickups) if (it.near()) { takePickup(it, hands); rec.items[key].push(it.text); toast(`撿到「${it.text}」`); if (key === 'coast') w.mist = Math.max(0.35, w.mist - 0.13); }
  const n = rec.items[key].length, need = w.task.need;
  const left = w.pickups.filter(p => !p.taken).sort((a, b) => Math.hypot(player.x - a.x, player.z - a.z) - Math.hypot(player.x - b.x, player.z - b.z));
  if (n >= need) return { done: true, prog: key === 'canyon' ? `撿了 ${n} 塊（還可以再撿）` : `${n}／${need}` };
  return { target: left[0] && { x: left[0].x, z: left[0].z, name: w.task.what, h: 1.6 }, prog: `${n}／${need}` };
}
async function playLevel(i, w) {
  const D = LV[i].mod.DEF; save(D.key);
  enterWorld(w);
  quest(`階段 1　關卡 ${i + 1}／3`, D.name, w.task.name);
  say(D.name, D.intro, 3600);
  hint(isTouch ? `按住右下角前進，${turnWord()}轉頭；跟著橘色箭頭` : 'WASD 移動、Shift 跑步、拖曳或滑鼠到邊緣轉頭；跟著橘色箭頭');
  setWalk(true);
  await new Promise(resolve => {
    let talking = false, wasDone = false;
    G.update = (dt) => {
      firstPerson(dt, { move: !talking });
      if (talking) return;
      U.uMist.value += ((w.lit ? 0.04 : w.mist) - U.uMist.value) * dt;
      const st = taskState(i, w);
      if (st.done) {
        if (!wasDone) { wasDone = true; w.npc.active = true; quest(`階段 1　關卡 ${i + 1}／3`, D.name, `去找${D.npc}`); toast(`任務完成，去找${D.npc}`); }
        setTarget({ x: w.npc.x, z: w.npc.z, name: D.npc, h: 3 });
        $('qDist').dataset.prog = st.prog;
        if (Math.hypot(player.x - w.npc.x, player.z - w.npc.z) < 3.6) { talking = true; meet(i, w).then(resolve); }
      } else {
        quest(`階段 1　關卡 ${i + 1}／3`, D.name, `${w.task.name}（${st.prog}）`);
        setTarget(st.target || null);
        if (Math.hypot(player.x - w.npc.x, player.z - w.npc.z) < 3 && !w.npc.warned) { w.npc.warned = true; toast(`${D.npc}：先${w.task.name}，再來找我吧`); }
      }
    };
  });
}
async function meet(i, w) {
  const D = LV[i].mod.DEF; setTarget(null); setWalk(false);
  facePoint(w.npc.x, w.npc.z); ctl.tPitch = -0.08;
  const chips = [...new Set([...rec.items[D.key], ...D.ex])].slice(0, 5);
  const kw = await askCard(D.npc, D.q, chips, { chips: true, placeholder: `寫一個${D.type}（關鍵字或網址）` });
  hint(`${D.npc}正在想……`);
  const fu = await aiFollowUp(D.type, kw);
  hint('');
  const det = await askCard(D.npc, fu.q, fu.options);
  rec.keywords[i] = kw; rec.kwTypes[i] = D.type; rec.details[i] = det;
  w.reward();
  say(D.done, `你帶走了「${kw}」`, 3000);
  quest(`階段 1　關卡 ${i + 1}／3　完成`, D.name, '');
  save(i < 2 ? LV[i + 1].mod.DEF.key : 'hub');
  await sleep(3200);
}

/* ---------- 整趟旅程 ---------- */
async function journey(from = 'coast') {
  const order = ['coast', 'meadow', 'canyon'];
  let idx = order.indexOf(from);
  if (idx >= 0) {
    let w = await tunnel(LV[idx].mod.DEF.name, LV[idx].mod.DEF.type, () => buildLevel(idx), 'mist');
    for (; idx < 3; idx++) {
      await playLevel(idx, w);
      const old = w; await exitLead(w);
      if (idx < 2) w = await tunnel(LV[idx + 1].mod.DEF.name, LV[idx + 1].mod.DEF.type, async () => { G.update = null; old.dispose(); return buildLevel(idx + 1); }, ['beam', 'wind'][idx]);
      else { await tunnel('交會島', '三個關鍵字在這裡交會', async () => { G.update = null; old.dispose(); return getHub(); }, 'rain'); }
    }
    from = 'hub';
  } else if (from === 'hub' || ['ideas', 'trial', 'board'].includes(from)) {
    G.scene = null; enterScene(getHub());
  }
  const hub = getHub();
  if (from === 'hub') { enterWorld(hub); await runHub(hub, { enterWorld }); }
  else enterWorld(hub, { spawn: false });
  await runRight(hub, { from: from === 'hub' ? 'ideas' : from, visitWorld, enterWorld });
}

/* 階段 4 答不出來：回到那個世界找提示，再回到交會島 */
/* 和 NPC 對話：先給固定提示，玩家可以一直問問題，問夠了再帶著提示回去 */
async function talkNpc(k, D, hintText, ctx) {
  const history = [];
  let text = `${hintText}\n\n想不到的話，也可以直接問我。`;
  while (true) {
    const v = await askCard(D.npc, text, [], { placeholder: ctx ? `問${D.npc}一個問題（例如：可以舉個例子嗎？）` : null, extra: [{ label: '帶著提示回去', value: '__back', cls: 'amber' }] });
    if (v === '__back' || !ctx) return;
    hint(`${D.npc}正在想……`);
    const a = await aiAskNpc(k, ctx.idea, ctx.q, v, history);
    hint(''); history.push({ q: v, a });
    text = `你問：「${v}」\n\n${a}`;
  }
}
async function visitWorld(k, hintText, ctx = null) {
  const hub = getHub();
  const prevUpdate = G.update;
  const w = await tunnel(LV[k].mod.DEF.name, '回去找答案', async () => { G.update = null; return buildLevel(k, true); }, 'back');
  enterWorld(w); w.npc.active = true;
  const D = LV[k].mod.DEF;
  quest('回去找答案', D.name, `找到${D.npc}`); setWalk(true);
  player.set(w.npc.x, 0, w.npc.z + 18); facePoint(w.npc.x, w.npc.z); ctl.yaw = ctl.tYaw;
  await new Promise(res => {
    let talking = false;
    G.update = dt => {
      firstPerson(dt, { move: !talking, trail: false });
      setTarget(talking ? null : { x: w.npc.x, z: w.npc.z, name: D.npc, h: 3 });
      if (!talking && Math.hypot(player.x - w.npc.x, player.z - w.npc.z) < 3.6) { talking = true; setWalk(false); talkNpc(k, D, hintText, ctx).then(res); }
    };
  });
  await tunnel('交會島', '再回答一次', async () => { G.update = null; w.dispose(); return hub; });
  enterWorld(hub, { spawn: false }); G.update = prevUpdate;
}

/* ---------- 開始畫面 ---------- */
function boot() {
  start();
  // 開始畫面背景：交會島的夜空慢慢轉
  const hub = getHub(); enterScene(hub); setLook(hub.look); U.uNight.value = 0.3; hands.visible = false;
  let a = 0; G.update = dt => { a += dt * 0.05; cam.position.set(Math.sin(a) * 40, 14, Math.cos(a) * 40); cam.lookAt(0, 0, 0); };
  const s = loadSave();
  if (s) { const b = $('resumeBtn'); b.style.display = ''; b.textContent = `接續上次：${STAGE_NAME[s.rec.stage] || s.rec.stage}`; b.onclick = () => go(s); }
  $('topic').value = store.get('ie-topic', '');
  $('startBtn').onclick = () => go(null);
  $('sReset').onclick = () => { clearSave(); location.reload(); };
  AI.init();
}
async function go(saveData) {
  enableGyro(); audio.start();
  $('start').style.display = 'none';
  if (saveData) { restore(saveData); rec.offer = rec.offer || {}; }
  else { clearSave(); rec.topic = $('topic').value.trim(); store.set('ie-topic', rec.topic); }
  G.update = null; hands.visible = true;
  const from = saveData ? saveData.rec.stage : 'coast';
  if (from === 'hub' || ['ideas', 'trial', 'board'].includes(from)) {
    const hub = getHub();
    rec.keywords.forEach((k, i) => k && hub.plantBeacon(i, k, true));
  }
  await journey(from);
}
boot();

/* 測試用掛鉤 */
window.__dbg = { getTarget, G, U, rec, player, ctl, settings, getHub, journey, LV, visitWorld, taskState, save };
