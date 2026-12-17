// ============================================================================
// 12 Taiwanese Civilians + 3 Hidden International Bosses (Slides 7, 9 & Assets)
// Each civilian serves BOTH as AI Voter minions AND Leader's Archetype Skill!
// ============================================================================

export const CIVILIANS = {
  uncle: {
    id: 'uncle',
    name: '路口阿伯',
    role: '陣地防守型',
    hpStar: 4, atkStar: 3, spdStar: 2, pullStar: 3,
    hpMult: 1.15, atkMult: 1.0, spdMult: 0.88, pullMult: 1.0,
    isRanged: false,
    color: '#94a3b8',
    skill1: {
      name: '捲報紙重擊',
      cd: 5.5,
      desc: '用力揮舞捲報紙痛擊前方並強力擊退敵人',
      icon: '🗞️'
    },
    skill2: {
      name: '想當年說教',
      cd: 11.0,
      desc: '原地長篇大論，音波領域內敵方選民移速/攻速 -40%（4秒）',
      icon: '💤'
    }
  },
  girl: {
    id: 'girl',
    name: '年輕人(女)',
    role: '遠程輔助型',
    hpStar: 2, atkStar: 3, spdStar: 4, pullStar: 4,
    hpMult: 0.88, atkMult: 1.0, spdMult: 1.10, pullMult: 1.15,
    isRanged: true,
    color: '#f472b6',
    skill1: {
      name: '珍珠連發射擊',
      cd: 5.0,
      desc: '用吸管朝前方連射 3 顆大珍珠遠距離干擾對手',
      icon: '🧋'
    },
    skill2: {
      name: '半糖少冰分享',
      cd: 11.0,
      desc: '替周圍 3 名低血我方選民回復 25% 血量並加速',
      icon: '🥤'
    }
  },
  boy: {
    id: 'boy',
    name: '年輕人(男)',
    role: '均衡全能型',
    hpStar: 3, atkStar: 3, spdStar: 3, pullStar: 4,
    hpMult: 1.0, atkMult: 1.0, spdMult: 1.0, pullMult: 1.15,
    isRanged: false,
    color: '#38bdf8',
    skill1: {
      name: '耳機重低音震波',
      cd: 5.5,
      desc: '釋放重低音氣浪，震暈周圍貼身敵人 1.5 秒',
      icon: '🎧'
    },
    skill2: {
      name: '社群限動打卡',
      cd: 10.5,
      desc: '全場閃光自拍致盲前方敵人 1.5 秒，並加快感化中立選民',
      icon: '📸'
    }
  },
  azhi: {
    id: 'azhi',
    name: '阿志頭',
    role: '高速刺客型',
    hpStar: 2, atkStar: 5, spdStar: 5, pullStar: 2,
    hpMult: 0.88, atkMult: 1.25, spdMult: 1.22, pullMult: 0.88,
    isRanged: false,
    color: '#1e293b',
    skill1: {
      name: '金項鍊滑步突襲',
      cd: 5.0,
      desc: '壓低重心高速向前衝刺揮拳，打斷對手感化讀條',
      icon: '⛓️'
    },
    skill2: {
      name: '你是在看啥小',
      cd: 11.5,
      desc: '怒瞪爆氣變紅 5 秒，普攻速度翻倍、暴擊率大增',
      icon: '💢'
    }
  },
  auntie: {
    id: 'auntie',
    name: '菜市場阿姨',
    role: '團戰攪局型',
    hpStar: 5, atkStar: 3, spdStar: 2, pullStar: 3,
    hpMult: 1.25, atkMult: 1.0, spdMult: 0.88, pullMult: 1.0,
    isRanged: false,
    color: '#16a34a',
    skill1: {
      name: '茄芷袋大風車',
      cd: 5.5,
      desc: '拎著紅綠藍茄芷袋旋轉 2 圈，掃飛周圍所有敵人與選民',
      icon: '🛍️'
    },
    skill2: {
      name: '買蔥送蒜大放送',
      cd: 11.0,
      desc: '撒出青蔥與大蒜，踩到的敵方選民滑倒暈眩 2 秒',
      icon: '🧄'
    }
  },
  betel: {
    id: 'betel',
    name: '檳榔西施',
    role: '魅惑吸票型',
    hpStar: 2, atkStar: 2, spdStar: 4, pullStar: 5,
    hpMult: 0.88, atkMult: 0.88, spdMult: 1.12, pullMult: 1.32,
    isRanged: true,
    color: '#ec4899',
    skill1: {
      name: '熱情揮手飛吻',
      cd: 5.2,
      desc: '發射愛心飛行道具，重創敵方選民並使忠誠度動搖',
      icon: '💋'
    },
    skill2: {
      name: '買一盒送兩粒',
      cd: 11.0,
      desc: '擺出閃亮招牌姿勢，吸引周圍灰色與暈眩選民自動走過來',
      icon: '💖'
    }
  },
  temple: {
    id: 'temple',
    name: '8+9宮廟少年',
    role: '近戰爆發型',
    hpStar: 3, atkStar: 5, spdStar: 4, pullStar: 2,
    hpMult: 1.02, atkMult: 1.22, spdMult: 1.12, pullMult: 0.88,
    isRanged: false,
    color: '#ef4444',
    skill1: {
      name: '陣頭棍法連擊',
      cd: 5.5,
      desc: '木棍三連揮擊附帶震地，把殘血敵方選民打進暈眩',
      icon: '🥢'
    },
    skill2: {
      name: '八家將護體神威',
      cd: 12.0,
      desc: '腳踩七星步浮現金色光環 4 秒，完全免疫擊退與暈眩',
      icon: '🔥'
    }
  },
  delivery: {
    id: 'delivery',
    name: '外送員',
    role: '全場游擊型',
    hpStar: 2, atkStar: 2, spdStar: 5, pullStar: 5,
    hpMult: 0.88, atkMult: 0.88, spdMult: 1.25, pullMult: 1.30,
    isRanged: true,
    color: '#f59e0b',
    skill1: {
      name: '外送箱飛盤投擲',
      cd: 5.0,
      desc: '甩出保溫箱迴旋飛盤，往返擊中敵人並打斷感化',
      icon: '📦'
    },
    skill2: {
      name: '使命必達超時衝刺',
      cd: 10.5,
      desc: '看訂單進入暴走衝刺 5 秒，移速全場第一專搶中間選民',
      icon: '🛵'
    }
  },
  protester: {
    id: 'protester',
    name: '抗議青年',
    role: '遠程消耗型',
    hpStar: 2, atkStar: 4, spdStar: 4, pullStar: 3,
    hpMult: 0.88, atkMult: 1.12, spdMult: 1.08, pullMult: 1.0,
    isRanged: true,
    color: '#e2e8f0',
    skill1: {
      name: '精準蛋洗',
      cd: 5.2,
      desc: '投擲生雞蛋命中造成高傷並讓敵方選民黏蛋殼亂走 2 秒',
      icon: '🥚'
    },
    skill2: {
      name: '整箱雞蛋大放送',
      cd: 11.5,
      desc: '扇形拋出 5 顆雞蛋留下滑溜蛋液區 4 秒，踩入滑倒暈眩 1.5 秒',
      icon: '🍳'
    }
  },
  boba: {
    id: 'boba',
    name: '手搖飲店員',
    role: '節奏控場型',
    hpStar: 3, atkStar: 3, spdStar: 3, pullStar: 3,
    hpMult: 1.0, atkMult: 1.0, spdMult: 1.02, pullMult: 1.0,
    isRanged: true,
    color: '#a16207',
    skill1: {
      name: '雪克杯狂搖音浪',
      cd: 5.5,
      desc: '冰塊撞擊聲波讓周圍敵人陷入節奏混亂 2 秒（攻速大降）',
      icon: '🧊'
    },
    skill2: {
      name: '全糖去冰甜蜜炸彈',
      cd: 11.0,
      desc: '丟出全糖珍奶留下黏膩糖漿區 5 秒，敵方選民減速 60%',
      icon: '🍯'
    }
  },
  grandma: {
    id: 'grandma',
    name: '公園太極阿嬤',
    role: '反擊防禦型',
    hpStar: 4, atkStar: 2, spdStar: 2, pullStar: 4,
    hpMult: 1.18, atkMult: 0.88, spdMult: 0.90, pullMult: 1.18,
    isRanged: false,
    color: '#f9a8d4',
    skill1: {
      name: '太極雲手推掌',
      cd: 5.8,
      desc: '順勢借力將貼身敵方主將與選民一併甩飛出去',
      icon: '☯️'
    },
    skill2: {
      name: '早安長輩圖結界',
      cd: 11.5,
      desc: '蓮花「認同請分享」結界 4 秒，圈內友軍回血且推開敵人',
      icon: '🪷'
    }
  },
  bossman: {
    id: 'bossman',
    name: '台客大老闆',
    role: '撒幣吸票型',
    hpStar: 3, atkStar: 2, spdStar: 3, pullStar: 5,
    hpMult: 1.02, atkMult: 0.92, spdMult: 1.0, pullMult: 1.35,
    isRanged: false,
    color: '#eab308',
    skill1: {
      name: '公事包重砸',
      cd: 5.5,
      desc: '猛力揮擊公事包並震出額外補給金幣或掉落道具',
      icon: '💼'
    },
    skill2: {
      name: '霸氣紅包大撒幣',
      cd: 12.0,
      desc: '漫天撒出紅包，周圍灰色與暈眩選民立刻衝過來自動歸順！',
      icon: '🧧'
    }
  }
};

export const CIVILIAN_ORDER = [
  'uncle', 'girl', 'boy', 'azhi', 'auntie', 'betel',
  'temple', 'delivery', 'protester', 'boba', 'grandma', 'bossman'
];

export const DEFAULT_BLUE_SQUAD = ['boy', 'girl', 'uncle', 'auntie', 'delivery', 'grandma'];
export const DEFAULT_RED_SQUAD = ['azhi', 'temple', 'protester', 'betel', 'boba', 'bossman'];

// 3 Hidden International Bosses (Challenge Mode & Mid-match Intrusion Easter Egg)
export const BOSSES = {
  rocket: {
    id: 'rocket',
    name: '火箭元帥',
    title: '神秘飛彈首領',
    hp: 950,
    speed: 10.5,
    color: '#ef4444',
    sheet: './assets/boss/rocket.webp',
    skill1Name: '煙火飛彈發射',
    skill2Name: '核按鈕震地重擊',
    winQuote: '全部的選票都進入我的飛彈發射井了！',
    loseQuote: '可惡！這次一定是發射角度算錯了！'
  },
  tycoon: {
    id: 'tycoon',
    name: '黃金大亨',
    title: '關稅高牆霸主',
    hp: 980,
    speed: 10.0,
    color: '#f59e0b',
    sheet: './assets/boss/tycoon.webp',
    skill1Name: '高牆防禦砌磚',
    skill2Name: "YOU'RE FIRED! 開除聲波",
    winQuote: '這是一場史上最棒的勝選，沒有人比我更懂搶票！',
    loseQuote: '假新聞！開票機絕對被動了手腳，我要加徵 200% 關稅！'
  },
  frost: {
    id: 'frost',
    name: '寒冬大帝',
    title: '極地柔道宗師',
    hp: 960,
    speed: 11.0,
    color: '#38bdf8',
    sheet: './assets/boss/frost.webp',
    skill1Name: '柔道過肩摔技',
    skill2Name: '寒冬極凍能量波',
    winQuote: '在絕對零度面前，沒有任何中間選民能保持溫熱。',
    loseQuote: '這點挫折只是戰術性撤退……冬天還沒結束。'
  }
};

export const BOSS_ORDER = ['rocket', 'tycoon', 'frost'];
