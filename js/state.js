/* 旅程紀錄＋存檔接續 */
import { store } from './core.js';

export const rec = {
  topic: '',
  items: { coast: [], meadow: [], canyon: [] },   // 小任務撿到的東西（文字）
  keywords: [], kwTypes: [], details: [],           // 三關的關鍵字、類型、追問的回答
  directions: [], direction: null, answers: [], sentences: {},
  ideas: [],            // {id, title, desc, from:[...], scamper, parent}
  scamperUsed: [],
  chosen: null,         // 挑去收斂的點子 id
  trials: [],           // {k, q, a, pass}
  board: null,
  stage: 'start',
};
const KEY = 'ie-save-v2';
export function save(stage) {
  if (stage) rec.stage = stage;
  store.set(KEY, { t: Date.now(), rec });
}
export function loadSave() { const s = store.get(KEY, null); return s && s.rec && s.rec.stage && s.rec.stage !== 'start' ? s : null; }
export function restore(s) { Object.assign(rec, JSON.parse(JSON.stringify(s.rec))); }
export function clearSave() { store.del(KEY); }
export const STAGE_NAME = { coast: '迷霧海岸', meadow: '風之草原', canyon: '雨之峽谷', hub: '交會島', ideas: '階段 3 發散', trial: '階段 4 收斂', board: '階段 5 展板' };
