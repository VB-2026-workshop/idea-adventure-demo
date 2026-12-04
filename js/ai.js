/* AI 轉接層：在 claude.ai Artifact 裡用真的 Claude（sample），否則用寫好的劇本 */
import { $, sleep } from './core.js';
import { rec } from './state.js';

/* 公開版：不在 claude.ai 裡（或網址加 ?demo）就完全不連 AI，全部用寫好的劇本假資料 */
export let DEMO = new URLSearchParams(location.search).has('demo');
export const AI = {
  live: null,
  async init() {
    try {
      if (!(window.claude && window.claude.use)) DEMO = true;
      if (!DEMO) {
        const s = await Promise.race([window.claude.use('sample'), sleep(6000).then(() => null)]);
        this.live = s || null;
      }
    } catch (e) { this.live = null; }
    this.badge();
  },
  badge() { $('ai').textContent = this.live ? 'AI：已連線' : DEMO ? '示範版：劇本假資料' : 'AI：劇本模式'; $('ai').classList.toggle('live', !!this.live); },
  async ask(prompt, fallback, check) {
    if (this.live) {
      try { const v = await this.live.json(prompt); if (!check || check(v)) return v; console.warn('AI 回傳格式不對，改用劇本', v); }
      catch (e) { console.warn('AI 失敗，改用劇本', e); if (e && e.code === 'not_granted') { this.live = null; this.badge(); } }
    }
    await sleep(700); return fallback();
  }
};
const SYS = '你是協助設計系學生發想產品設計提案的助教。一律用繁體中文，口吻親切、具體，不用艱澀術語。只回傳 JSON，不要任何其他文字。';
const arr = (v, k, n = 1) => v && Array.isArray(v[k]) && v[k].length >= n && v[k].every(x => x != null);
const ctx = () => {
  const kw = rec.keywords.map((k, i) => `${rec.kwTypes[i] || '補充'}：「${k}」${rec.details[i] ? `（${rec.details[i]}）` : ''}`).join('；');
  return `${rec.topic ? `工作營題目：「${rec.topic}」。` : ''}${kw ? `目前的關鍵字：${kw}。` : ''}`;
};
const pick3 = a => [...a].sort(() => Math.random() - 0.5).slice(0, 3);

/* ---------- 題材判斷（劇本用） ---------- */
export function theme() {
  const s = [rec.topic, ...rec.keywords, ...rec.details].join(' ');
  if (/科技|數位|手機|App|AI|網路|隱私|偏鄉|螢幕|點餐|支付/i.test(s)) return 'tech';
  return 'aid';
}
const S = {
  aid: {
    drift: ['獨居長者', '剛學寫字的孩子', '中風後單手不便的人', '輪椅使用者', '視力退化的長者', '照顧爸媽的上班族'],
    scene: ['深夜起床上廁所', '一個人在廚房開罐頭', '早上要吃好幾種藥', '外出用餐的時候', '在公車上站不穩', '洗澡的時候'],
    limit: ['長寬高小於25×25×25 cm', '500 元以內', '不用插電', '單手就能操作', '可以放進包包', '用一種材料做成'],
    dirs: [
      { title: '手部退化者的單手開罐輔具', who: ['類風濕關節炎的長者', '中風後單手不便的人', '手部受傷的上班族'] },
      { title: '長者夜間如廁防跌的小型感應燈', who: ['夜裡要起床的獨居長者', '剛動完手術的長者', '視力退化的長者'] },
      { title: '銀髮族藥物分裝提醒盒', who: ['每天吃多種藥的長者', '記憶力退化的長者', '照顧爸媽的子女'] },
    ],
    ideas: [
      ['壓一下就開的槓桿開罐器', '把「轉」改成「往下壓」，用槓桿放大力氣，握力小也能開。'],
      ['吸在桌面的固定底座', '底部吸盤把罐子固定住，只要一隻手轉蓋子。'],
      ['可調口徑的齒輪環', '一個環套進 3–9 cm 的瓶蓋，齒輪把力氣放大三倍。'],
      ['掛在冰箱上的開瓶站', '固定在冰箱側面，瓶子往上一頂就開。'],
      ['會發光的藥罐蓋', '晚上會微微發光，找得到也看得清楚藥名。'],
      ['軟矽膠防滑手套', '戴上後摩擦力變大，手指無力也抓得住。'],
      ['用腳踩的開罐台', '手沒力時改用腳的力氣，放在廚房地板。'],
      ['可以折成卡片的開瓶器', '折起來像一張悠遊卡，放錢包帶出門。'],
      ['自動計次的蓋子', '每打開一次就記一次，避免重複吃藥。'],
      ['手掌一拍就開的按壓蓋', '換掉原本的蓋子，整片手掌拍下就彈開。'],
    ],
  },
  tech: {
    drift: ['不會用手機的長者', '偏鄉學童', '被螢幕綁住的青少年', '擔心隱私的人', '不識字的移工', '視障者'],
    scene: ['自助點餐機前面', '全家吃飯各自滑手機', '只能線上掛號的時候', '沒有網路的教室', '睡前躺在床上', '只收行動支付的店'],
    limit: ['完全不用電', '不連網', '成本 300 元以內', '一個人就能學會', '不需要識字', '可以多人共用'],
    dirs: [
      { title: '讓長者不用手機也能點餐的實體點餐卡', who: ['不會用手機的長者', '視力不好的人', '不識字的移工'] },
      { title: '幫家人放下手機、回到餐桌對話的小物', who: ['吃飯一直滑手機的家人', '青春期的孩子', '雙薪父母'] },
      { title: '偏鄉學童用的無電力學習教具', who: ['沒有網路的學童', '資源少的小學老師', '家裡沒電腦的孩子'] },
    ],
    ideas: [
      ['翻牌式實體點餐卡', '像翻日曆一樣翻到想吃的餐點，店員看卡就懂。'],
      ['手機睡覺的小床', '吃飯時把手機放進去，蓋上被子才會亮起餐桌燈。'],
      ['不插電的投影學習盒', '用手電筒和膠片投出教材，沒有電腦也能上課。'],
      ['大字號圖卡掛號板', '用圖卡排出要看的科別，志工幫忙登記。'],
      ['輪流發言的沙漏杯墊', '沙漏流完前只聽一個人說話。'],
      ['可以手搖充電的共享收音機', '社區共用，播報重要公告。'],
      ['隱私遮罩貼', '貼在鏡頭和麥克風上，拉一下就遮住。'],
      ['紙本的通訊錄冊', '把重要電話寫在大字冊子上，停電也找得到人。'],
      ['桌遊式資訊課', '用卡牌學網路安全，不需要電腦。'],
      ['零錢與行動支付轉換站', '店家放一台，現金也能付給只收行動支付的攤位。'],
    ],
  },
};
const T = () => S[theme()];
const IDEAS_BY = {
  '長者夜間如廁防跌的小型感應燈': [
    ['踩到地板就亮的地墊燈', '床邊地墊一踩就亮，光沿地面一路指到廁所。'],
    ['夾在床沿的感應小夜燈', '手一伸出被子就亮，不用找開關。'],
    ['貼在牆角的光點導航', '一顆顆小光點像跑道燈，帶路到廁所門口。'],
    ['會亮的拐杖握把', '拿起拐杖就亮，照亮腳前一公尺。'],
    ['廁所門框的扶手燈條', '扶手本身就是燈，摸得到也看得到。'],
    ['跌倒會叫人的夜燈', '偵測到倒地就閃燈並通知家人。'],
  ],
  '銀髮族藥物分裝提醒盒': [
    ['會發光的藥罐蓋', '晚上會微微發光，找得到也看得清楚藥名。'],
    ['自動計次的蓋子', '每打開一次就記一次，避免重複吃藥。'],
    ['轉盤式一週藥盒', '轉到今天才打得開，不會吃錯天。'],
    ['用顏色分早午晚的藥夾', '早黃午橘晚藍，看顏色就知道吃哪包。'],
    ['掛在杯子上的提醒環', '倒水喝的時候順便看到該吃的藥。'],
    ['家人也看得到的藥盒', '藥盒打開時，家人手機收到一個小燈號。'],
  ],
};

/* ---------- 三個世界 ---------- */
export async function aiDriftItems() {
  const p = `${SYS}\n${ctx()}\n請想 3 個這個題目可能關心的「族群或議題」，每個 10 字內，彼此差異大。\nJSON：{"items":["...","...","..."]}`;
  return (await AI.ask(p, () => ({ items: pick3(T().drift) }), v => arr(v, 'items', 3))).items.slice(0, 3);
}
export async function aiSceneCards() {
  const p = `${SYS}\n${ctx()}\n請想 3 個和這個對象有關、可能發生困難的「情境或場所」（什麼時候、在哪裡），每個 12 字內。\nJSON：{"items":["...","...","..."]}`;
  return (await AI.ask(p, () => ({ items: pick3(T().scene) }), v => arr(v, 'items', 3))).items.slice(0, 3);
}
export async function aiLimitStones() {
  const p = `${SYS}\n${ctx()}\n請想 3 個做產品時可能的「條件或限制」（尺寸、預算、材料、能源、使用方式…），每個 12 字內，要具體。\nJSON：{"items":["...","...","..."]}`;
  return (await AI.ask(p, () => ({ items: pick3(T().limit) }), v => arr(v, 'items', 3))).items.slice(0, 3);
}
const FOLLOW = {
  '關心的對象或議題': kw => ({ q: `「${kw}」裡面，你最想幫的是哪一種人？`, options: ['年紀最大、最容易被忽略的', '剛開始遇到這個困難的', '身邊照顧他們的人'] }),
  '情境或場所': kw => ({ q: `「${kw}」的時候，最麻煩的是哪一刻？`, options: ['要用手出力的那一刻', '看不清楚、找不到的時候', '旁邊沒有人可以幫忙的時候'] }),
  '條件或限制': kw => ({ q: `「${kw}」這個限制，為什麼重要？`, options: ['使用者買得起', '帶得走、放得下', '學校作業規定的'] }),
};
export async function aiFollowUp(type, kw) {
  const p = `${SYS}\n${ctx()}\n使用者剛說了一個「${type}」：「${kw}」。請追問一題，讓它更具體（一次只問一件事），給 3 個具體選項（各 15 字內）。\nJSON：{"q":"...","options":["...","...","..."]}`;
  return AI.ask(p, () => FOLLOW[type](kw), v => v && typeof v.q === 'string' && arr(v, 'options', 2));
}

/* ---------- 交會島（階段 2） ---------- */
export async function aiDirections() {
  const p = `${SYS}\n${ctx()}\n請思考這些關鍵字在產品設計上可能的關聯（例如「年齡、輔具、長寬高小於25*25*25CM」→ 有哪些尺寸小於此、且和年齡議題有關的輔具），提出 3 個具體、彼此不同的設計方向。\n每個方向給：title（20 字內的具體產品方向）、who（3 個可能的目標使用者，各 15 字內）。\nJSON：{"directions":[{"title":"...","who":["...","...","..."]}, 共 3 個]}`;
  return (await AI.ask(p, () => ({ directions: T().dirs }), v => arr(v, 'directions', 3) && v.directions.every(d => d.title))).directions.slice(0, 3);
}
export const STOPS = [
  { key: '動機', name: '源泉', sub: '設計動機：為什麼要出發' },
  { key: '概念', name: '瞭望台', sub: '設計概念：要用什麼方式' },
  { key: '目標', name: '山頂', sub: '設計目標：做到什麼程度' },
];
function scriptQuestions(stop, dir) {
  if (stop === 0) return [
    { q: '你想幫的是誰？', options: dir.who || ['學生', '上班族', '長者'] },
    { q: '他們在什麼時候最困擾？', options: [rec.keywords[1] || '一個人的時候', '趕時間的時候', '晚上光線不好的時候'] },
  ];
  if (stop === 1) return [
    { q: '你想用什麼方式解決？', options: ['改變形狀與結構', '改變使用的動作', '加入提示或回饋'] },
    { q: '它要長什麼樣子？', options: ['放在桌上的', '拿在手上的', '固定在牆面或家具上的'] },
  ];
  return [
    { q: '怎樣算成功？', options: ['第一次用就會用', '比現在的做法快一倍', '使用者願意每天用'] },
    { q: '有什麼一定要遵守的限制？', options: [rec.keywords[2] || '價格 500 元以內', '不需要充電', '可以單手操作'] },
  ];
}
function scriptSentence(stop, dir, a) {
  const shape = s => s.replace(/的$/, '');
  if (stop === 0) return `${a[0]}，在${a[1].replace(/的時候$/, '')}的時候會遇到困難，現有的做法沒有照顧到他們。`;
  if (stop === 1) return `透過「${a[0]}」，做成${shape(a[1])}的「${dir.title}」。`;
  return `做到「${a[0]}」，同時${a[1]}。`;
}
export async function aiQuestions(stop, dir) {
  const goal = ['設計動機（為誰、在什麼情境、遇到什麼困難）', '設計概念（用什麼方式、什麼形式解決）', '設計目標（怎樣算成功、有什麼限制）'][stop];
  const p = `${SYS}\n${ctx()}\n設計方向：「${dir.title}」。已經回答：${rec.answers.map(a => `${a.q}→${a.a}`).join('；') || '（尚無）'}。\n現在要釐清「${goal}」。請提出 2 個問題，一次只問一件事，每題給 3 個具體、彼此不同的選項（每個 20 字內）。\nJSON：{"questions":[{"q":"...","options":["...","...","..."]},{"q":"...","options":["...","...","..."]}]}`;
  return (await AI.ask(p, () => ({ questions: scriptQuestions(stop, dir) }), v => arr(v, 'questions', 1) && v.questions.every(q => q.q && Array.isArray(q.options)))).questions.slice(0, 2);
}
export async function aiSentence(stop, dir, qa) {
  const p = `${SYS}\n設計方向：「${dir.title}」。剛剛的問答：${qa.map(x => `${x.q}→${x.a}`).join('；')}。\n請把它寫成一句「設計${STOPS[stop].key}」，40 字內，具體、像設計提案裡會寫的句子，不要加前綴。\nJSON：{"sentence":"..."}`;
  return (await AI.ask(p, () => ({ sentence: scriptSentence(stop, dir, qa.map(x => x.a)) }), v => v && typeof v.sentence === 'string')).sentence;
}

/* ---------- 右鑽石 ---------- */
const brief = () => `設計方向：「${rec.direction?.title || ''}」。設計動機：${rec.sentences.動機 || ''} 設計概念：${rec.sentences.概念 || ''} 設計目標：${rec.sentences.目標 || ''}`;
let ideaCursor = 0;
function nextScriptIdeas(n = 2) { const pool = IDEAS_BY[rec.direction?.title] || T().ideas; const out = []; for (let i = 0; i < n; i++) { const [title, desc] = pool[ideaCursor++ % pool.length]; out.push({ title, desc }); } return out; }
export async function aiCombine(parts) {
  const p = `${SYS}\n${ctx()}\n${brief()}\n使用者把這幾個線索放進熔爐組合：${parts.map(x => `「${x}」`).join('、')}。\n請根據設計目標，提出 2 個「把這些線索組合起來」的具體產品點子。title 16 字內，desc 40 字內，說明怎麼運作。\nJSON：{"ideas":[{"title":"...","desc":"..."},{"title":"...","desc":"..."}]}`;
  const mix = () => ({ ideas: [{ title: `${String(parts[0]).slice(0, 7)}×${String(parts[1]).slice(0, 7)}`, desc: `把「${parts[0]}」和「${parts[1]}」放在一起想：${rec.direction?.title ? `做成符合「${rec.direction.title}」的版本。` : '找出兩者共同的需求。'}` }, ...nextScriptIdeas(1)] });
  return (await AI.ask(p, mix, v => arr(v, 'ideas', 2) && v.ideas.every(i => i.title))).ideas.slice(0, 2);
}
export const SCAMPER = [
  { k: 'S', name: '替代', q: '換掉某個材料、零件或使用者' },
  { k: 'C', name: '結合', q: '和另一個東西或功能合在一起' },
  { k: 'A', name: '調整', q: '借用別的領域的做法' },
  { k: 'M', name: '修改', q: '放大、縮小、改形狀' },
  { k: 'P', name: '他用', q: '拿去做別的用途或給別的人用' },
  { k: 'E', name: '去除', q: '拿掉一個部分，讓它更簡單' },
  { k: 'R', name: '重組', q: '順序反過來、上下顛倒' },
];
export async function aiScamper(idea, s) {
  const p = `${SYS}\n${brief()}\n原本的點子：「${idea.title}」—${idea.desc}\n請用 SCAMPER 的「${s.name}」（${s.q}）改造它，提出 2 個變體。title 16 字內，desc 40 字內。\nJSON：{"ideas":[{"title":"...","desc":"..."},{"title":"...","desc":"..."}]}`;
  const fb = () => ({ ideas: [{ title: `${s.name}版：${idea.title}`.slice(0, 18), desc: `${s.q}——${idea.desc}`.slice(0, 44) }, ...nextScriptIdeas(1)] });
  return (await AI.ask(p, fb, v => arr(v, 'ideas', 2) && v.ideas.every(i => i.title))).ideas.slice(0, 2);
}
export const GUARDS = [
  { npc: '燈塔守護者', key: '使用者', weather: 'mist', world: 'coast' },
  { npc: '牧人', key: '情境', weather: 'wind', world: 'meadow' },
  { npc: '洞口的旅人', key: '限制', weather: 'rain', world: 'canyon' },
];
const SCRIPT_HOLES = [
  idea => `我手很痛、眼睛也不好。「${idea.title}」我第一次拿到，怎麼知道要怎麼用？`,
  idea => `${rec.keywords[1] || '那個時候'}，旁邊又沒人幫忙，「${idea.title}」真的派得上用場嗎？`,
  idea => `你說要「${rec.keywords[2] || '符合限制'}」。「${idea.title}」的零件加起來，真的做得到嗎？`,
];
export async function aiLoophole(idea, k) {
  const g = GUARDS[k];
  const p = `${SYS}\n${ctx()}\n${brief()}\n使用者選的點子：「${idea.title}」—${idea.desc}\n請扮演一位挑剔的使用者（${g.npc}），從「${g.key}」的角度找出這個點子最大的 1 個漏洞，用第一人稱、口語提問，40 字內。\nJSON：{"q":"..."}`;
  return (await AI.ask(p, () => ({ q: SCRIPT_HOLES[k](idea) }), v => v && typeof v.q === 'string')).q;
}
export async function aiJudge(idea, q, a) {
  const p = `${SYS}\n點子：「${idea.title}」—${idea.desc}\n使用者被問：「${q}」\n使用者回答：「${a}」\n請判斷回答有沒有具體解決這個漏洞（有提出做法、改變設計或合理理由就算通過；只說「會很好用」「不知道」就不算）。reply：用挑剔使用者的口吻回一句（30 字內）；hint：如果沒通過，給一個往哪裡想的提示（30 字內）。\nJSON：{"pass":true,"reply":"...","hint":"..."}`;
  const fb = () => {
    const ok = a.length >= 8 && !/不知道|答不出|不會|沒想過|隨便/.test(a);
    return ok ? { pass: true, reply: '嗯……這樣我可以接受。', hint: '' } : { pass: false, reply: '這樣還是沒有回答到我的問題。', hint: '回想你在那個世界撿到的線索，想一個具體的做法。' };
  };
  return AI.ask(p, fb, v => v && typeof v.pass === 'boolean');
}
export const BOARD_FIELDS = ['設計動機', '設計概念', '設計目標', '使用情境', '機構原理', '研究', '市場分析', 'SWOT'];
export async function aiBoard() {
  const idea = rec.ideas.find(i => i.id === rec.chosen) || rec.ideas[0] || { title: '', desc: '' };
  const p = `${SYS}\n${ctx()}\n${brief()}\n最後選的點子：「${idea.title}」—${idea.desc}\n收斂時的問答：${rec.trials.map(t => `${t.q}→${t.a}`).join('；')}\n小任務撿到的線索：${Object.values(rec.items).flat().join('、')}\n請幫使用者寫設計展板的初稿，每欄 60 字內，具體、可以直接放進展板。SWOT 用「優勢：…；劣勢：…；機會：…；威脅：…」。研究欄寫出關鍵字與發想過程。另外給「英文名」（產品的英文名稱，2–5 個英文字）、「標語」（16 字內、像產品海報的一句話）和「亮點」（3 個產品特色，各 12 字內）。\nJSON：{"英文名":"...","標語":"...","亮點":["...","...","..."],${BOARD_FIELDS.map(f => `"${f}":"..."`).join(',')}}`;
  const fb = () => ({
    英文名: IDEA_EN[idea.title] || IDEA_EN[String(idea.title).replace(/^.{1,3}版：/, '')] || '',
    標語: (idea.desc || idea.title).split(/[，。,]/)[0].slice(0, 18), 亮點: [`為${rec.keywords[0] || '使用者'}而做`, `適合${rec.keywords[1] || '日常'}`.slice(0, 14), `${rec.keywords[2] || '簡單好做'}`.slice(0, 14)],
    設計動機: rec.sentences.動機 || '', 設計概念: rec.sentences.概念 || '', 設計目標: rec.sentences.目標 || '',
    使用情境: `${rec.keywords[0] || '使用者'}在${rec.keywords[1] || '日常生活'}的時候，用「${idea.title}」解決困難。`,
    機構原理: idea.desc,
    研究: `關鍵字：${rec.keywords.join('、')}。線索：${Object.values(rec.items).flat().join('、')}。共發想 ${rec.ideas.length} 個點子。`,
    市場分析: '市面上的同類產品多半功能複雜或價格偏高，針對這群使用者、在這個情境下的簡單解法仍然少見。',
    SWOT: '優勢：簡單好上手；劣勢：功能單一；機會：高齡化帶來需求；威脅：大品牌可能推出類似產品。',
  });
  return AI.ask(p, fb, v => v && BOARD_FIELDS.every(f => typeof v[f] === 'string'));
}
export async function aiHint(k, idea, q) {
  const g = GUARDS[k];
  const p = `${SYS}\n${ctx()}\n點子：「${idea.title}」。${g.npc}問：「${q}」。使用者答不出來，回到了${g.npc}所在的世界。請以${g.npc}的身分，給一個溫和但具體的提示（40 字內），不要直接給答案。\nJSON：{"hint":"..."}`;
  const fb = () => ({ hint: [`想想${rec.keywords[0] || '使用者'}第一次拿到它時，手和眼睛會先碰到哪裡？`, `把${rec.keywords[1] || '那個情境'}從頭演一遍，哪一步最容易卡住？`, `把每個零件寫下來，算算尺寸和價錢，哪一個可以拿掉？`][k] });
  return (await AI.ask(p, fb, v => v && typeof v.hint === 'string')).hint;
}

/* 回去找答案時，玩家可以自己問 NPC 問題（可以問很多次） */
export async function aiAskNpc(k, idea, q, question, history = []) {
  const g = GUARDS[k];
  const past = history.slice(-4).map(h => `玩家：「${h.q}」／${g.npc}：「${h.a}」`).join('\n');
  const p = `${SYS}\n${ctx()}\n點子：「${idea.title}」—${idea.desc || ''}\n${g.npc}之前從「${g.key}」的角度問了：「${q}」，玩家答不出來，回來請教。\n${past ? `之前的對話：\n${past}\n` : ''}玩家現在問：「${question}」\n請以${g.npc}的身分回答（60 字內），口語、具體、可以舉例或反問一句，引導玩家自己想出答案，但不要直接替他寫好答案。\nJSON：{"a":"..."}`;
  const fb = () => {
    const s = question;
    const kw = rec.keywords[k] || g.key, det = rec.details[k] || '';
    let a;
    if (/誰|哪些人|使用者|對象/.test(s)) a = `我見過的「${rec.keywords[0] || '使用者'}」${rec.details[0] ? `，特別是${rec.details[0]}` : ''}。想像他們第一次拿到「${idea.title}」的表情。`;
    else if (/什麼時候|哪裡|場景|情境|地方/.test(s)) a = `「${rec.keywords[1] || '那個情境'}」的時候，光線、時間、旁邊有沒有人，都會影響它怎麼用。挑最糟的那一刻想。`;
    else if (/多少|尺寸|錢|預算|材料|零件|限制/.test(s)) a = `你說過「${rec.keywords[2] || '有限制'}」。把零件一個一個列出來，哪個最大、最貴？能不能拿掉或合併？`;
    else if (/怎麼|如何|方法|做法/.test(s)) a = `先別想整個東西。只看「${q.slice(0, 18)}…」這件事，找一個最小的改變就好，例如換個形狀、加個提示、換個位置。`;
    else if (/例子|舉例|類似|參考/.test(s)) a = `想想生活裡已經有的東西：門把、電燈開關、藥盒……它們怎麼讓人「不用想就會用」？借一個過來。`;
    else a = `你問得好。回到「${kw}」${det ? `（${det}）` : ''}來想：這個點子在這裡最容易出錯的是哪一步？先回答那一步就好。`;
    return { a };
  };
  return (await AI.ask(p, fb, v => v && typeof v.a === 'string')).a;
}

/* 劇本點子的英文名（展板雙語標題用） */
export const IDEA_EN = {
  '壓一下就開的槓桿開罐器': 'Press-to-Open Lever Opener', '吸在桌面的固定底座': 'Suction Grip Base', '可調口徑的齒輪環': 'Adjustable Gear Ring',
  '掛在冰箱上的開瓶站': 'Fridge-Mounted Opener Station', '會發光的藥罐蓋': 'Glow Pill Cap', '軟矽膠防滑手套': 'Soft Grip Glove',
  '用腳踩的開罐台': 'Foot-Pedal Jar Opener', '可以折成卡片的開瓶器': 'Fold-Flat Card Opener', '自動計次的蓋子': 'Dose-Count Cap', '手掌一拍就開的按壓蓋': 'Palm-Tap Pop Lid',
  '翻牌式實體點餐卡': 'Flip-Card Menu', '手機睡覺的小床': 'Phone Bedtime Cradle', '不插電的投影學習盒': 'Unplugged Projector Box',
  '大字號圖卡掛號板': 'Big-Picture Check-in Board', '輪流發言的沙漏杯墊': 'Talk-Turn Hourglass Coaster', '可以手搖充電的共享收音機': 'Hand-Crank Shared Radio',
  '隱私遮罩貼': 'Privacy Slide Cover', '紙本的通訊錄冊': 'Paper Contact Book', '桌遊式資訊課': 'Board-Game Digital Class', '零錢與行動支付轉換站': 'Cash-to-Pay Station',
  '踩到地板就亮的地墊燈': 'Step-On Night Mat', '夾在床沿的感應小夜燈': 'Bedside Clip Sensor Light', '貼在牆角的光點導航': 'Wall Dot Wayfinder',
  '會亮的拐杖握把': 'Glow Cane Handle', '廁所門框的扶手燈條': 'Grab-Bar Light Strip', '跌倒會叫人的夜燈': 'Fall-Alert Night Light',
  '轉盤式一週藥盒': 'Rotary Weekly Pill Box', '用顏色分早午晚的藥夾': 'Color-Coded Pill Clips', '掛在杯子上的提醒環': 'Cup Reminder Ring', '家人也看得到的藥盒': 'Family-Linked Pill Box',
};
