// ============================================================================
// 《投票冰的啦》(Vote Brawl) - Core Rules, Stages, Difficulty & Mode Config
// ============================================================================

export const APP_VERSION = 'v1.2.0';

// 2.5-screen wide oblique 3D arena (World coordinates: X in [-42, 42], Z in [-13, 13])
export const WORLD_W = 84;
export const WORLD_D = 26;
export const HALF_W = WORLD_W / 2;
export const HALF_D = WORLD_D / 2;

export const MATCH_DURATION = 120; // 2 minutes (120 seconds)
export const VOTER_COUNT = 6;
export const VOTER_MAX_HP = 100; // 1 HP = 1 Vote (600 starting votes each)
export const LEADER_MAX_HP = 620;
export const LEADER_RESPAWN = 5.0;
export const SPAWN_INVULN = 2.0;
export const CONVERT_TIME = 1.0; // 1s handshake channel
export const STUN_TIME = 5.0; // 5s dizzy question-mark state
export const SWING_INTERVAL = 15.0; // Neutral swing voters spawn every 15s
export const AIRDROP_INTERVAL = 22.0; // Mystery airdrop every 22s

export const BLUE_SPAWN_X = -37;
export const RED_SPAWN_X = 37;

export const MODES = {
  vs_ai: {
    id: 'vs_ai',
    name: '單機 AI 對戰',
    badge: '1P VS AI',
    desc: '自訂主將與 6 名鐵票選民，2 分鐘搶票決戰 AI 對手'
  },
  vs_2p: {
    id: 'vs_2p',
    name: '同鍵盤雙人',
    badge: '1P VS 2P',
    desc: '雙人同鍵盤現場開戰（1P WASD+JKLUEQ vs 2P 方向鍵+NM,.+Enter+右Shift）'
  },
  boss: {
    id: 'boss',
    name: '隱藏 Boss 戰',
    badge: 'BOSS 挑戰',
    desc: '迎戰三大國際隱藏 Boss（火箭元帥／黃金大亨／寒冬大帝）'
  },
  online: {
    id: 'online',
    name: '房號雙人連線',
    badge: 'ONLINE P2P',
    desc: '免費 WebRTC 6碼房號 P2P 連線對戰（支援一鍵房號與 VB1 手動連線）'
  }
};

export const STAGES = {
  legislature: {
    id: 'legislature',
    name: '立法院議場中央',
    shortName: '立法院議場',
    badge: '🏛️',
    desc: '中央主席台「麥克風擴音」範圍+25%，經典公平對決舞台！',
    skyHex: 0x162032,
    floorHex: '#3b151a',
    ambient: 0xffeedd
  },
  polling: {
    id: 'polling',
    name: '投票所（風雨操場）',
    shortName: '投票所操場',
    badge: '🗳️',
    desc: '藍色圈票布簾提供隱身盲區（AI 無法遠距鎖定）；中央「30公分警戒線」內攻擊會被吹哨減速！',
    skyHex: 0x172536,
    floorHex: '#234237',
    ambient: 0xe2f1ff
  },
  rally: {
    id: 'rally',
    name: '造勢場合（夜市大舞台）',
    shortName: '夜市造勢場',
    badge: '🏮',
    desc: '「凍蒜！」士氣滿 100% 觸發 12 秒戰歌狂熱（冷卻-35%、跑速+25%）＋左右夜市攤車輪流送補給！',
    skyHex: 0x1b1026,
    floorHex: '#1f2937',
    ambient: 0xffe4c4
  },
  ketagalan: {
    id: 'ketagalan',
    name: '凱達格蘭大道',
    shortName: '凱達格蘭大道',
    badge: '🛣️',
    desc: '護送中央「宣傳戰車」推進端點觸發全軍士氣回血、動態升降拒馬、空拍機「電視直播中」(+30%攻/-25%防)！',
    skyHex: 0x0f1b2e,
    floorHex: '#182230',
    ambient: 0xdbeafe
  }
};

export const DIFF_CONFIG = {
  easy: {
    id: 'easy',
    name: '簡單',
    react: 0.65,
    aggro: 0.45,
    dmgMult: 0.72,
    spdMult: 0.85,
    convertChance: 0.45,
    itemChance: 0.50
  },
  normal: {
    id: 'normal',
    name: '普通',
    react: 0.35,
    aggro: 0.72,
    dmgMult: 0.95,
    spdMult: 1.0,
    convertChance: 0.78,
    itemChance: 0.78
  },
  hard: {
    id: 'hard',
    name: '困難',
    react: 0.16,
    aggro: 0.92,
    dmgMult: 1.12,
    spdMult: 1.08,
    convertChance: 0.95,
    itemChance: 0.95
  }
};

export const SKIN_TONES = [
  '#f8d5b8',
  '#f1c29b',
  '#e2a97e',
  '#c98c63',
  '#f7dec8'
];
