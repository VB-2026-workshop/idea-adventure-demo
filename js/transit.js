/* 轉場：世界出口（燈塔的光、風車、洞口）→ 線框隧道（依兩個世界換元素）；方塊像素碎裂（腰點） */
import { THREE, G, cam, asciiMat, tween, ease, rand, say, setTarget, settings, hands, keepAlpha, AMBER } from './core.js';

const tScene = new THREE.Scene();
const tCam = new THREE.PerspectiveCamera(70, 1, 0.1, 400);
const LEN = 300;
const segs = (pts, mat) => new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), mat);
const white = new THREE.LineBasicMaterial({ color: 0xffffff });
const dim = new THREE.LineBasicMaterial({ color: 0x8a8a8a });

/* 共用：一圈一圈的方框＋往消失點衝的長線＋漂浮方塊 */
const frames = new THREE.Group();
{
  const pts = [];
  for (let z = 0; z < LEN; z += 6) {
    const s = 3 + Math.sin(z * 0.07) * 0.6; const c = [[-s, -s], [s, -s], [s, s], [-s, s]];
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; pts.push(a[0], a[1], -z, b[0], b[1], -z); }
  }
  for (let i = 0; i < 70; i++) {
    const a = rand(0, Math.PI * 2), r = rand(2.5, 9), z0 = rand(0, LEN), l = rand(6, 30);
    const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.7; pts.push(x, y, -z0, x, y, -z0 - l);
  }
  frames.add(segs(pts, white));
  const bm = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
  for (let i = 0; i < 60; i++) {
    const s = rand(0.4, 1.4), m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), bm);
    const a = rand(0, Math.PI * 2), r = rand(4, 10); m.position.set(Math.cos(a) * r, Math.sin(a) * r, -rand(0, LEN)); frames.add(m);
  }
}
tScene.add(frames);
tScene.add(new THREE.DirectionalLight(0xffffff, 2).translateZ(5).translateY(3));
tScene.add(new THREE.AmbientLight(0xffffff, 0.5));

/* 海岸 → 草原：燈塔的光變成隧道中央的琥珀光柱，出口長出被風吹斜的草 */
const beam = new THREE.Group();
{
  const mat = keepAlpha(new THREE.MeshBasicMaterial({ color: AMBER, opacity: 0.0, fog: false }));
  mat.side = THREE.DoubleSide;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, LEN, 16, 1, true), mat); core.rotation.x = Math.PI / 2; core.position.set(0, -1.7, -LEN / 2); beam.add(core);
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, LEN, 16, 1, true), keepAlpha(new THREE.MeshBasicMaterial({ color: AMBER, opacity: 0.0, fog: false, side: THREE.DoubleSide })));
  halo.rotation.x = Math.PI / 2; halo.position.set(0, -1.7, -LEN / 2); beam.add(halo);
  beam.userData.mats = [mat, halo.material];
  const g = []; for (let i = 0; i < 900; i++) { const x = rand(-9, 9), z = -rand(140, LEN); const h = rand(0.5, 1.4); g.push(x, -3, z, x + h * 0.5, -3 + h, z); }
  const grass = segs(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); beam.add(grass); beam.userData.grass = grass;
}
tScene.add(beam);

/* 草原 → 峽谷：方框換成旋轉的風車葉片，斜斜的風線；出口開始下雨，地面變成黑白格 */
const wind = new THREE.Group();
{
  const sails = [];
  const sm = new THREE.MeshLambertMaterial({ color: 0x9a9a9a });
  for (let z = 10; z < LEN; z += 18) {
    const hub = new THREE.Group(); hub.position.z = -z;
    for (let i = 0; i < 3; i++) { const arm = new THREE.Group(); arm.rotation.z = i * Math.PI * 2 / 3; const s = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.5, 0.08), sm); s.position.set(0, 3.4, 0); arm.add(s); hub.add(arm); }
    const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 10), sm); nub.rotation.x = Math.PI / 2; hub.add(nub); hub.position.y = 1.5;
    hub.userData.dir = (z / 18) % 2 ? 1 : -1; sails.push(hub); wind.add(hub);
  }
  wind.userData.sails = sails;
  const w = []; for (let i = 0; i < 160; i++) { const x = rand(-10, 10), y = rand(-5, 6), z = -rand(0, LEN), l = rand(3, 9); w.push(x, y, z, x + l * 0.8, y - l * 0.15, z - l * 0.3); }
  const lines = segs(w, dim); wind.add(lines); wind.userData.lines = lines;
  const r = []; for (let i = 0; i < 500; i++) { const x = rand(-9, 9), y = rand(-4, 30), z = -rand(150, LEN); r.push(x, y, z, x - 0.15, y - 1.6, z); }
  const rain = segs(r, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); wind.add(rain); wind.userData.rain = rain;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#bbb'; x.fillRect(i * 8, j * 8, 8, 8); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 20); tex.magFilter = THREE.NearestFilter;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 150), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -3.4, -LEN + 75); wind.add(floor); wind.userData.floor = floor;
}
tScene.add(wind);

/* 峽谷 → 交會島：雨線往下落，越往後越慢、縮成星星；出口是一圈石頭 */
const rainT = new THREE.Group();
{
  const r = []; for (let i = 0; i < 900; i++) { const x = rand(-10, 10), y = rand(-6, 40), z = -rand(0, LEN * 0.6); r.push(x, y, z, x - 0.1, y - 2, z); }
  const rain = segs(r, new THREE.LineBasicMaterial({ color: 0xcfcfcf, transparent: true, opacity: 1 })); rainT.add(rain); rainT.userData.rain = rain;
  const sp = []; for (let i = 0; i < 700; i++) sp.push(rand(-14, 14), rand(-6, 12), -rand(LEN * 0.45, LEN));
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), keepAlpha(new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, opacity: 0 })));
  rainT.add(stars); rainT.userData.stars = stars;
  const sm = new THREE.MeshLambertMaterial({ color: 0x5a5a5a });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const s = new THREE.Mesh(new THREE.BoxGeometry(0.9, rand(1.4, 2.6), 0.9), sm); s.position.set(Math.cos(a) * 4.5, -2.5, -LEN + 8 + Math.sin(a) * 4.5); rainT.add(s); }
}
tScene.add(rainT);

const THEMES = {
  mist: { show: [frames], fly() {} },
  back: { show: [frames], fly() {} },
  beam: {
    show: [frames, beam],
    fly(k) { const [a, b] = beam.userData.mats; a.opacity = 0.55 * (1 - k * 0.4); b.opacity = 0.12 * (1 - k * 0.5); beam.userData.grass.material.opacity = Math.max(0, (k - 0.45) * 2); frames.children[0].material = k > 0.6 ? dim : white; },
  },
  wind: {
    show: [wind],
    fly(k, t) { wind.userData.sails.forEach(s => s.rotation.z += 0.02 * s.userData.dir * (1 + 4 * (1 - k))); wind.userData.lines.position.x = -((t * 14) % 8); wind.userData.rain.material.opacity = Math.max(0, (k - 0.45) * 2); wind.userData.rain.position.y = -((t * 30) % 1.6) * 10; wind.userData.floor.material.opacity = Math.max(0, (k - 0.55) * 2.2); },
  },
  rain: {
    show: [frames, rainT],
    fly(k, t) { const sp = 34 * Math.max(0.05, 1 - k * 1.2); rainT.userData.rain.position.y = -((t * sp) % 20); rainT.userData.rain.material.opacity = Math.max(0, 1 - k * 1.6); rainT.userData.stars.material.opacity = Math.max(0, (k - 0.4) * 1.8); frames.children[0].material = k > 0.5 ? dim : white; },
  },
};

/* 世界出口：轉頭看向那個世界的元素，往它飛進去（燈塔的光、風車中心、洞口） */
export async function exitLead(w) {
  if (!w || !w.exitAt) return;
  setTarget(null); hands.visible = false; G.update = null; w.exiting = true;
  const p = w.exitAt(), from = cam.position.clone(), fq = cam.quaternion.clone();
  const look = (pos) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, p, new THREE.Vector3(0, 1, 0)));
  await tween(settings.calm ? 1400 : 1000, k => cam.quaternion.slerpQuaternions(fq, look(from), ease(k)));
  await tween(1200, () => {});      // 讓光、風、雨先演一下
  const end = p.clone().add(from.clone().sub(p).normalize().multiplyScalar(0.8));
  await tween(settings.calm ? 2400 : 1700, k => { cam.position.lerpVectors(from, end, k * k); cam.quaternion.copy(look(cam.position)); });
}

/* 穿過隧道：前半段飛行，中間呼叫 mid()（建立下一個世界），後半段飛出，顏色從上一個世界漸變到下一個 */
export async function tunnel(title, sub, mid, theme = 'mist') {
  setTarget(null);
  const th = THEMES[theme] || THEMES.mist;
  for (const g of [frames, beam, wind, rainT]) g.visible = th.show.includes(g);
  frames.children[0].material = white;
  const prevScene = G.scene, prevCam = G.camera;
  tCam.aspect = innerWidth / innerHeight; tCam.updateProjectionMatrix();
  tCam.position.set(0, 0, 5); tCam.rotation.set(0, 0, 0);
  G.scene = tScene; G.camera = tCam;
  say(title, sub, 3200);
  const speed = settings.calm ? 0.5 : 1, t0 = performance.now();
  const tint = asciiMat.uniforms.uTint.value, c0 = tint.clone();
  const fly = k => { tCam.position.z = 5 - k * 260 * speed; tCam.rotation.z = settings.calm ? 0 : Math.sin(k * 6) * (theme === 'wind' ? 0.18 : 0.08); th.fly(k, (performance.now() - t0) / 1000); };
  const midP = mid ? mid() : Promise.resolve(null);   // mid 回傳下一個世界
  await tween(1600, k => fly(ease(k) * 0.5));
  const next = await midP;
  const c1 = next && next.look && next.look.tint != null ? new THREE.Color(next.look.tint) : c0;
  await tween(1400, k => { fly(0.5 + ease(k) * 0.5); tint.copy(c0).lerp(c1, ease(k)); });
  if (next) enterScene(next); else { G.scene = prevScene; G.camera = prevCam; }
  return next;
}
export function enterScene(world) { G.world = world; G.scene = world.scene; G.camera = world.cam || cam; world.scene.add(cam); }

/* 方塊像素碎裂：字元格子合併成大方塊、變暗，換場景，再組回來 */
export async function shatter(mid) {
  const u = asciiMat.uniforms;
  await tween(1300, k => { u.uBlock.value = 1 + Math.floor(ease(k) * 14); u.uFade.value = 1 - k * 0.85; });
  if (mid) await mid();
  await tween(1100, k => { u.uBlock.value = Math.max(1, Math.round(15 * (1 - ease(k)))); u.uFade.value = 0.15 + 0.85 * k; });
  u.uBlock.value = 1; u.uFade.value = 1;
}
