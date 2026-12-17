// ============================================================================
// 6 Mystery Airdrop Items (Slide 5): 3 Buffs + 3 Comeback Disrupters
// ============================================================================

export const AIRDROP_ITEMS = {
  water: {
    id: 'water',
    name: '沒光電的水庫水',
    icon: '💧',
    kind: 'buff',
    color: '#38bdf8',
    bubble: '喝一口水庫水，精神百倍！',
    desc: '主將瞬間回復 40% 血量，並淨化所有負面狀態（混亂、減速、致盲）。'
  },
  steak: {
    id: 'steak',
    name: '萊牛（頂級牛排）',
    icon: '🥩',
    kind: 'buff',
    color: '#f97316',
    bubble: '吃飽才有力氣拚選舉！',
    desc: '主將體型變大 14%、普攻轉遠距且攻擊力提升 30%，持續 10 秒。'
  },
  bento: {
    id: 'bento',
    name: '走路工愛心便當',
    icon: '🍱',
    kind: 'buff',
    color: '#22c55e',
    bubble: '便當發下去，全隊衝起來！',
    desc: '全隊（主將＋場上我方選民）移動速度提升 38%，持續 8 秒。'
  },
  squirrel: {
    id: 'squirrel',
    name: '松鼠啃斷的電纜',
    icon: '🐿️',
    kind: 'comeback',
    color: '#a855f7',
    bubble: '哎呀！又被小松鼠咬斷電線了！',
    desc: '對手畫面全黑停電 3 秒只剩像素松鼠亂竄，敵方 AI 單位失明亂走！'
  },
  keyboard: {
    id: 'keyboard',
    name: '網軍鍵盤',
    icon: '⌨️',
    kind: 'comeback',
    color: '#10b981',
    bubble: '看我的鍵盤出征！',
    desc: '召喚狂敲鍵盤猴子，對手螢幕噴出滿天藍綠白彈幕遮視線 5 秒！'
  },
  propaganda: {
    id: 'propaganda',
    name: '新聞大內宣',
    icon: '📺',
    kind: 'comeback',
    color: '#eab308',
    bubble: '來賓請掌聲鼓勵！',
    desc: '播放洗腦政論 BGM，讓附近暈眩／中立選民立即歸順、敵方清醒選民被吸引走過來！'
  }
};

export const AIRDROP_ORDER = ['water', 'steak', 'bento', 'squirrel', 'keyboard', 'propaganda'];

export const DANMAKU_POOL = [
  { text: '中共同路人', color: '#4ade80' },
  { text: '塔綠班', color: '#60a5fa' },
  { text: '1450 出征啦', color: '#60a5fa' },
  { text: '綠能你不能', color: '#93c5fd' },
  { text: '抗中保台！', color: '#4ade80' },
  { text: '藍白拖', color: '#22c55e' },
  { text: '側翼網軍來囉', color: '#f8fafc' },
  { text: '雙標仔退散', color: '#f8fafc' },
  { text: '草包發大財', color: '#4ade80' },
  { text: '小草集合！', color: '#f8fafc' },
  { text: '太離譜了！！', color: '#facc15' },
  { text: '青鳥飛出來', color: '#4ade80' }
];
