// ============================================================================
// 15 Equipment Sets x 4 Slots = 60 Items + Press Conference Quotes (Slides 3,4,16,17)
// Anti-Infringement Rule: Strictly original codenames only (ZERO real names).
// ============================================================================

export const EQUIP_SLOTS = ['head', 'top', 'bottom', 'shoes'];

export const EQUIP_SETS = {
  // ---------- 6 General Sets (Slide 16) ----------
  sunflower: {
    id: 'sunflower',
    name: '泰暘花靜坐套裝',
    role: 'melee',
    roleLabel: '近戰衝鋒',
    isTheme: false,
    color: '#facc15',
    palette: { hair: '#1e293b', top: '#18181b', accent: '#facc15', bottom: '#1e3a8a', shoes: '#334155', badge: '🌻' },
    items: {
      head: {
        name: '太陽花抗議頭帶',
        skillName: '和平靜坐反震',
        cd: 7.0,
        icon: '🌻',
        desc: '原地架起防禦姿態 1.5 秒，期間受擊觸發反震波震暈貼身敵人 2 秒'
      },
      top: {
        name: '黑色「退回重審」棉T',
        skillName: '太陽花守護結界',
        icon: '☀️',
        desc: '【大絕】腳下展開大型金色結界 5 秒，友軍高減傷且彈開敵方近戰攻擊'
      },
      bottom: {
        name: '深色牛仔長褲',
        passiveName: '堅守陣地',
        desc: '站立或於自家半場時，受到的擊退距離減少 50%',
        stat: { kbResistHome: 0.50 }
      },
      shoes: {
        name: '耐磨高筒帆布鞋',
        passiveName: '越挫越勇',
        desc: '每次格擋或受近戰傷害，額外回復 6% 大絕能量',
        stat: { ultOnHit: 6 }
      }
    }
  },

  tetrapod: {
    id: 'tetrapod',
    name: '海線消波塊套裝',
    role: 'melee',
    roleLabel: '近戰衝鋒',
    isTheme: false,
    color: '#64748b',
    palette: { hair: '#334155', top: '#0f172a', accent: '#fbbf24', bottom: '#1e293b', shoes: '#0f172a', badge: '🧱' },
    items: {
      head: {
        name: '粗金項鍊＋墨鏡',
        skillName: '請你去海邊吹風',
        cd: 7.5,
        icon: '🕶️',
        desc: '向前猛力衝撞揮重拳，把敵方主將狠狠撞飛並造成暈眩 1.6 秒'
      },
      top: {
        name: '緊身花襯衫＋防風背心',
        skillName: '海景第一排消波塊',
        icon: '🪨',
        desc: '【大絕】召喚 3 座巨大混凝土消波塊從天而降砸暈敵人並阻擋路徑 5 秒'
      },
      bottom: {
        name: '黑色西裝休閒褲',
        passiveName: '地方樁腳氣勢',
        desc: '主將基礎最大血量 +15%，靠近敵方選民時降低其攻速 20%',
        stat: { hpBonus: 0.15, auraSlow: 0.20 }
      },
      shoes: {
        name: '厚底休閒皮鞋',
        passiveName: '銅牆鐵壁',
        desc: '施放近戰技能期間獲得霸體，不會被普攻打斷',
        stat: { meleeSuperArmor: true }
      }
    }
  },

  egg: {
    id: 'egg',
    name: '憤怒丟雞蛋套裝',
    role: 'ranged',
    roleLabel: '遠程干擾',
    isTheme: false,
    color: '#fde047',
    palette: { hair: '#3f3f46', top: '#334155', accent: '#fde047', bottom: '#475569', shoes: '#ca8a04', badge: '🥚' },
    items: {
      head: {
        name: '防噴濺護目鏡＋鴨舌帽',
        skillName: '精準蛋洗狙擊',
        cd: 6.0,
        icon: '🥚',
        desc: '遠距投擲生雞蛋命中高傷並糊臉遮蔽視線 2 秒，打斷感化讀條'
      },
      top: {
        name: '斜背彈藥包＋防風夾克',
        skillName: '萬蛋齊發大轟炸',
        icon: '🍳',
        desc: '【大絕】扇形狂拋 12 顆雞蛋留下大片滑溜蛋液區 5 秒，敵軍全數滑倒'
      },
      bottom: {
        name: '多口袋工裝長褲',
        passiveName: '備用彈藥庫',
        desc: '所有遠程與頭部技能冷卻時間縮短 12%',
        stat: { cdReduce: 0.12 }
      },
      shoes: {
        name: '防水防滑雨靴',
        passiveName: '蛋液免疫',
        desc: '完全免疫地面滑倒與減速陷阱，且跑速提升 10%',
        stat: { trapImmune: true, spdBonus: 0.10 }
      }
    }
  },

  veggie: {
    id: 'veggie',
    name: '北農青菜套裝',
    role: 'ranged',
    roleLabel: '遠程干擾',
    isTheme: false,
    color: '#22c55e',
    palette: { hair: '#1f2937', top: '#2563eb', accent: '#4ade80', bottom: '#1e293b', shoes: '#166534', badge: '🥬' },
    items: {
      head: {
        name: '市場識別證頭帶＋毛巾',
        skillName: '高麗菜重砲投擲',
        cd: 6.5,
        icon: '🥬',
        desc: '舉起巨無霸高麗菜往前砸出，落地爆開造成小範圍重擊與擊退'
      },
      top: {
        name: '青果批發藍工作背心',
        skillName: '菜價崩盤狂風暴',
        icon: '🥕',
        desc: '【大絕】4 秒內化身無限火力砲台，連續朝前方狂丟高麗菜與紅蘿蔔'
      },
      bottom: {
        name: '防水工作圍裙長褲',
        passiveName: '產地直送',
        desc: '遠程投射物飛行速度與最大射程提升 18%',
        stat: { projBoost: 0.18 }
      },
      shoes: {
        name: '市場防滑膠鞋',
        passiveName: '靈活挑貨',
        desc: '每次施放遠程技能後，獲得 1.5 秒「邊走邊丟」加速效果',
        stat: { castSpeedBoost: 0.22 }
      }
    }
  },

  cyberarmy: {
    id: 'cyberarmy',
    name: '全網帶風向套裝',
    role: 'support',
    roleLabel: '支援控場',
    isTheme: false,
    color: '#a855f7',
    palette: { hair: '#312e81', top: '#4c1d95', accent: '#38bdf8', bottom: '#334155', shoes: '#94a3b8', badge: '⌨️' },
    items: {
      head: {
        name: '電競貓耳耳機＋黑眼圈',
        skillName: '鍵盤出征彈幕',
        cd: 7.0,
        icon: '💬',
        desc: '發射文字彈幕，擊中敵人使其心態炸裂（方向反轉混亂）2.5 秒'
      },
      top: {
        name: '宅宅帽T＋斜背機械鍵盤',
        skillName: '全網帶風向大內宣',
        icon: '📡',
        desc: '【大絕】釋放全場 Wi-Fi 洗腦電波 4 秒，將範圍內暈眩與中立選民隔空吸過來'
      },
      bottom: {
        name: '居家格子棉褲',
        passiveName: '遠端遙控',
        desc: '感化任何選民的有效距離增加 45%（隔空吸票！）',
        stat: { convertRangeBonus: 0.45 }
      },
      shoes: {
        name: '室內毛絨拖鞋',
        passiveName: '鍵盤俠手速',
        desc: '當我方選票落後時，技能冷卻速度額外提升 20%',
        stat: { trailingCdBoost: 0.20 }
      }
    }
  },

  parade: {
    id: 'parade',
    name: '廟口陣頭團長套裝',
    role: 'support',
    roleLabel: '支援控場',
    isTheme: false,
    color: '#f97316',
    palette: { hair: '#1e293b', top: '#dc2626', accent: '#fde047', bottom: '#7f1d1d', shoes: '#111827', badge: '🥁' },
    items: {
      head: {
        name: '刺繡民俗頭巾＋墨鏡',
        skillName: '鑼鼓喧天振奮曲',
        cd: 7.5,
        icon: '🥁',
        desc: '敲響鑼鼓產生聲波光環，提升身邊我方選民 25% 攻速與跑速 4 秒'
      },
      top: {
        name: '民俗刺繡戰甲背心',
        skillName: '神明遶境護體陣',
        icon: '🏮',
        desc: '【大絕】金色符咒光環籠罩全隊 5 秒，我方選民全體霸體並加速感化'
      },
      bottom: {
        name: '寬鬆民俗燈籠褲',
        passiveName: '陣頭氣勢',
        desc: '主將身邊每有 1 名選民，全隊基礎防禦力提升 2.5%',
        stat: { defPerVoter: 0.025 }
      },
      shoes: {
        name: '傳統黑布功夫鞋',
        passiveName: '踏步穩健',
        desc: '感化灰色中間選民時，不會被普攻輕易打斷且速度 +20%',
        stat: { convertSpeedBonus: 0.20, convertUninterruptible: true }
      }
    }
  },

  // ---------- 9 Theme Sets (Slide 17 + Atlas Rows 0..8) ----------
  veg: {
    id: 'veg',
    name: '蔬果大師／發大財戰神',
    role: 'support',
    roleLabel: '支援吸票',
    isTheme: true,
    atlasRow: 0,
    color: '#38bdf8',
    items: {
      head: {
        name: '發亮地中海光環',
        skillName: '庶民親切握手',
        cd: 6.5,
        icon: '🤝',
        desc: '釋放親和力波紋，對灰色與暈眩選民感化速度提升 50% 並小幅擊退敵將'
      },
      top: {
        name: '捲袖藍襯衫',
        skillName: '發大財摩天輪',
        icon: '🎡',
        desc: '【大絕】召喚巨大霓虹摩天輪 4 秒，吸引範圍內敵方與中立選民發呆並快速收編'
      },
      bottom: {
        name: '深藍西裝褲',
        passiveName: '越搶越補',
        desc: '每成功感化一名選民，主將與周圍友軍回復 10% 血量',
        stat: { healOnConvert: 0.10 }
      },
      shoes: {
        name: '正式黑皮鞋',
        passiveName: '跑攤達人',
        desc: '場上有灰色中間選民時，主將移動速度提升 15%',
        stat: { neutralChaseSpeed: 0.15 }
      }
    }
  },

  roar: {
    id: 'roar',
    name: '咆哮戰神／咆哮檢察官',
    role: 'melee',
    roleLabel: '近戰爆發',
    isTheme: true,
    atlasRow: 1,
    color: '#eab308',
    items: {
      head: {
        name: '粗黑框微捲頭',
        skillName: '太離譜了咆哮',
        cd: 6.5,
        icon: '📢',
        desc: '貼身發出高分貝「太離譜了！」怒吼，震暈前方敵人 2 秒並打斷讀條'
      },
      top: {
        name: '深色領帶西裝',
        skillName: '連珠炮拍桌質詢',
        icon: '💥',
        desc: '【大絕】狂暴化 5 秒，普攻變成連續重拳拍地，擊碎護盾並大範圍震飛'
      },
      bottom: {
        name: '直筒西裝褲',
        passiveName: '戰神氣場',
        desc: '對護盾與近戰傷害額外提升 20%（破盾 +30%）',
        stat: { shieldDmgBonus: 0.30, meleeDmgBonus: 0.15 }
      },
      shoes: {
        name: '亮面黑皮鞋',
        passiveName: '穩如泰山',
        desc: '施放近戰技能期間，受到的擊退效果減少 50%',
        stat: { kbResistSkill: 0.50 }
      }
    }
  },

  will: {
    id: 'will',
    name: '意志領袖／意志拳王',
    role: 'support',
    roleLabel: '支援護盾',
    isTheme: true,
    atlasRow: 2,
    color: '#10b981',
    items: {
      head: {
        name: '經典中分頭',
        skillName: '堅定意志光環',
        cd: 7.0,
        icon: '🛡️',
        desc: '替身邊 3 名選民套上「抗暈眩護罩」，3.5 秒內不會被打暈且減傷 30%'
      },
      top: {
        name: '綠領帶黑西裝',
        skillName: '守護台灣鐵壁陣',
        icon: '🔰',
        desc: '【大絕】展開大型光芒盾牌 5 秒，我方全體選民獲得完全霸體無法被挖角'
      },
      bottom: {
        name: '合身西裝長褲',
        passiveName: '穩健陣型',
        desc: '我方所有選民的基礎防禦力提升 15%',
        stat: { voterDefBonus: 0.15 }
      },
      shoes: {
        name: '正式黑皮鞋',
        passiveName: '團結一致',
        desc: '主將身邊每有 1 名選民，自身減傷提升 2%（最高 12%）',
        stat: { selfDefPerVoter: 0.02 }
      }
    }
  },

  doc: {
    id: 'doc',
    name: '急診阿北／SOP戰術師',
    role: 'melee',
    roleLabel: '近戰機動',
    isTheme: true,
    atlasRow: 3,
    color: '#06b6d4',
    items: {
      head: {
        name: '灰白抓頭細框鏡',
        skillName: '抓頭思考 SOP',
        cd: 8.0,
        icon: '🧠',
        desc: '原地抓頭重置大絕以外的技能冷卻，並獲得 2.5 秒護盾'
      },
      top: {
        name: '青綠競選背心',
        skillName: '嗡嗡嗡一日雙塔',
        icon: '🚴',
        desc: '【大絕】移速暴增 50% 持續 6 秒，高速衝撞路徑上的敵人並造成暈眩'
      },
      bottom: {
        name: '灰色西裝褲',
        passiveName: '7點半晨會',
        desc: '全隊攻擊速度與技能冷卻速度永久提升 10%（前 25 秒 18%）',
        stat: { cdReduce: 0.12, atkSpdBonus: 0.10 }
      },
      shoes: {
        name: '白色運動球鞋',
        passiveName: '全速前進',
        desc: '基礎移動速度永久提升 16%（全場跑速最快鞋子）',
        stat: { spdBonus: 0.16 }
      }
    }
  },

  wild: {
    id: 'wild',
    name: '狂野戰神／堅哥',
    role: 'melee',
    roleLabel: '近戰背水',
    isTheme: true,
    atlasRow: 4,
    color: '#ef4444',
    items: {
      head: {
        name: '狂野中分蓬鬆頭',
        skillName: 'Over My Dead Body',
        cd: 6.5,
        icon: '🔥',
        desc: '近身爆氣橫掃，自身血量越低，揮擊傷害與擊退力越強！'
      },
      top: {
        name: '敞領狂野西裝',
        skillName: '跳海級逆轉誓言',
        icon: '🌊',
        desc: '【大絕】消耗 20% 當前血量釋放神聖衝擊波，直接感化周圍所有暈眩選民'
      },
      bottom: {
        name: '深色西裝褲',
        passiveName: '扶龍王體質',
        desc: '每次我方選民倒下，主將近戰攻擊力提升 10%（最高 5 層）',
        stat: { stackAtkOnVoterDown: 0.10 }
      },
      shoes: {
        name: '經典紳士皮鞋',
        passiveName: '背水一戰',
        desc: '主將血量低於 40% 時，基礎移動速度提升 20%',
        stat: { lowHpSpeed: 0.20 }
      }
    }
  },

  logic: {
    id: 'logic',
    name: '理性戰神／邏輯戰士',
    role: 'ranged',
    roleLabel: '遠程控制',
    isTheme: true,
    atlasRow: 5,
    color: '#ec4899',
    items: {
      head: {
        name: '俐落短髮',
        skillName: '遠程邏輯陷阱',
        cd: 7.0,
        icon: '📐',
        desc: '在遠處地面丟出辯論邏輯圈，敵人踩中會方向反轉混亂 2.5 秒'
      },
      top: {
        name: '彩虹徽章西裝',
        skillName: '全方位論述光束',
        icon: '🌈',
        desc: '【大絕】向前方發射超長距離理性雷射光束，貫穿敵人並沉默 3 秒'
      },
      bottom: {
        name: '修身黑長褲',
        passiveName: '冷靜計算',
        desc: '所有主動技能冷卻時間縮短 15%',
        stat: { cdReduce: 0.15 }
      },
      shoes: {
        name: '簡約低跟皮鞋',
        passiveName: '定點狙擊',
        desc: '站立超過 1 秒時，遠程技能射程與傷害提升 20%',
        stat: { sniperBonus: 0.20 }
      }
    }
  },

  mega: {
    id: 'mega',
    name: '大聲公女戰神／魔法直笛手',
    role: 'ranged',
    roleLabel: '遠程音波',
    isTheme: true,
    atlasRow: 6,
    color: '#60a5fa',
    items: {
      head: {
        name: '俐落及肩短髮',
        skillName: '高分貝聲波砲',
        cd: 6.0,
        icon: '📣',
        desc: '發射直線穿透音波，擊中敵方選民使其減速 40% 並重創忠誠度'
      },
      top: {
        name: '白西裝外套',
        skillName: '魔法直笛魔音',
        icon: '🪈',
        desc: '【大絕】吹奏魔音 4 秒，前方大範圍敵方選民捂耳原地轉圈無法行動'
      },
      bottom: {
        name: '高腰深藍短裙',
        passiveName: '安全距離',
        desc: '距離敵人越遠，遠程技能造成的傷害越高（最高 +20%）',
        stat: { farDmgBonus: 0.20 }
      },
      shoes: {
        name: '白色休閒鞋',
        passiveName: '靈活步伐',
        desc: '受到減速效果的時間縮短 40%，不易被近戰黏住',
        stat: { slowResist: 0.40 }
      }
    }
  },

  coser: {
    id: 'coser',
    name: '次元Coser',
    role: 'ranged',
    roleLabel: '遠程突襲',
    isTheme: true,
    atlasRow: 7,
    color: '#c084fc',
    items: {
      head: {
        name: '紫挑染高馬尾',
        skillName: '二次元閃現拉打',
        cd: 6.0,
        icon: '⚡',
        desc: '瞬間向後或側邊閃現拉開距離，原地留下閃光彈致盲追擊者'
      },
      top: {
        name: '紫黑撞色連帽外套',
        skillName: '完全體月牙光刃',
        icon: '🌙',
        desc: '【大絕】5 秒內所有普攻進化為超遠距離紫色月牙光刃橫掃全場'
      },
      bottom: {
        name: '黑色工裝短褲',
        passiveName: '致命弱點',
        desc: '對暈眩中或負面狀態的敵人造成額外 25% 傷害',
        stat: { critOnStun: 0.25 }
      },
      shoes: {
        name: '厚底黑色軍靴',
        passiveName: '空氣動力',
        desc: '每次使用位移或閃現技能後，獲得 1.5 秒移速與閃避加成',
        stat: { dashEvade: 0.25 }
      }
    }
  },

  bear: {
    id: 'bear',
    name: '黑熊戰術師',
    role: 'support',
    roleLabel: '支援民防',
    isTheme: true,
    atlasRow: 8,
    color: '#34d399',
    items: {
      head: {
        name: '爆炸捲髮＋黑框鏡',
        skillName: '認知作戰干擾',
        cd: 7.0,
        icon: '🐻',
        desc: '丟出訊號彈讓敵方 AI 選民原地混亂亂走 3 秒，保護我方選民'
      },
      top: {
        name: '黑熊徽章戰術外套',
        skillName: '全民民防鐵壁',
        icon: '🦺',
        desc: '【大絕】讓我方所有選民穿上防彈背心護盾（抵擋大量傷害）持續 6 秒'
      },
      bottom: {
        name: '黑色工裝短褲',
        passiveName: '民防體能',
        desc: '我方所有選民與主將基礎血量上限提升 15%',
        stat: { teamHpBonus: 0.15 }
      },
      shoes: {
        name: '厚底戰術軍靴',
        passiveName: '戰術預警',
        desc: '提前 2 秒在地面標記「中間選民」與「空投補品」刷新位置搶先卡位',
        stat: { spawnPreview: true, spdBonus: 0.06 }
      }
    }
  }
};

export const EQUIP_SET_ORDER = [
  // 9 Theme Sets first, then 6 General Sets
  'veg', 'roar', 'will', 'doc', 'wild', 'logic', 'mega', 'coser', 'bear',
  'sunflower', 'tetrapod', 'egg', 'veggie', 'cyberarmy', 'parade'
];

// Press Conference Podium Props & Quotes (Slide 3 exact quotes + 6 general sets)
export const PRESS_QUOTES = {
  veg: {
    propIcon: '🥬🎡',
    propDesc: '講台旁擺一顆發光大高麗菜＋摩天輪剪影',
    win: '貨出去、人進來，全場選票進我口袋！今天晚上我們就一起出發去太平島挖石油！',
    lose: '可憐哪！對手根本是用屁眼在看這場比賽，莫忘世上苦人多啊！'
  },
  roar: {
    propIcon: '🎤💥',
    propDesc: '雙手用力拍桌子，把十幾支麥克風震飛',
    win: '我沒有咆哮！我只是比較大聲！這就是我們要的公平正義，爽啦！',
    lose: '太離譜了！真的太離譜了！這個計票系統根本睡著了，我的 D 槽已經準備好了！'
  },
  will: {
    propIcon: '🏛️🎆',
    propDesc: '紅白藍慶典牌樓＋金色聖光與煙火',
    win: '各位國人同胞！從開票年紀上來說，對手絕對不可能成為我們的祖國！這場勝利證明了，我們就是民主的『山巔之城』！',
    lose: '雖然今天遭遇逆境，但我們絕不退縮！就當作是在『做功德』，明天起我們繼續捲起袖子，務實打拚！'
  },
  doc: {
    propIcon: '🚲📋',
    propDesc: '邊講邊抓頭拉高腰褲，敗選旁停一台飛輪車',
    win: '這就是科學、理性、務實！感謝小草們的斗內，明天七點半準時開晨會，我先去踩飛輪了！',
    lose: '奇怪耶！這一定是會計師小數點點錯位了！3% 到 6% 都在誤差範圍內，這局不算！'
  },
  wild: {
    propIcon: '🚲🌊',
    propDesc: '食指霸氣指鏡頭，勝選掏迷你腳踏車／敗選海浪背景',
    win: '我早就說過了！想踏過我的屍體贏這場比賽？Over my dead body！（掏出一台迷你腳踏車送對手）',
    lose: '我這個人說到做到！既然輸了，我等一下就去跳海！……不過我先聲明，我是『扶龍王』，算你運氣好！'
  },
  logic: {
    propIcon: '👓⚖️',
    propDesc: '帥氣推眼鏡，敗選講完直接轉身小跑步開溜',
    win: '從數據跟法條邏輯來看，你這波操作漏洞百出，完全被我電爆了吧！',
    lose: '看起來情勢有點『苗頭不對』，我先撤退了！但請記住，這絕對是選區結構的問題！'
  },
  mega: {
    propIcon: '🪈📣',
    propDesc: '勝選掏出直笛吹走音曲／敗選撲向隊友假哭',
    win: '神擋殺神、佛擋殺佛！聽見我的魔法直笛了嗎？這就是蜜獾的戰鬥力！',
    lose: '嗚嗚嗚……我只是一個早餐店女孩，為什麼要這樣欺負我？'
  },
  coser: {
    propIcon: '⚡📸',
    propDesc: '勝選擺動漫中二 POSE／敗選自己撞倒麥克風架',
    win: '本公主代表二次元與光電能量制裁你！這場勝利的綠能已經完全滿載！',
    lose: '哎呀！（自己撞到麥克風架倒地）你為什麼推我！你幹嘛推我！這場比賽有暴力行為！'
  },
  bear: {
    propIcon: '🐻🎒',
    propDesc: '拿指揮棒在白板畫圈圈，高舉防災避難包',
    win: '我們成功防堵了第五縱隊的滲透！大家記得回家檢查防災包，準備種菜防禦！',
    lose: '這場開票絕對有境外勢力在背後操弄『認知作戰』！我已經把對手的 ID 列入高風險名單了！'
  },
  sunflower: {
    propIcon: '🌻📢',
    propDesc: '講台貼滿「退回重審」標語與黃色向日葵',
    win: '太陽花照亮開票所！這場公民大勝利我們守住了每一張選票！',
    lose: '程序不正義！退回重審！我們要在街頭靜坐到重新計票為止！'
  },
  tetrapod: {
    propIcon: '🧱🕶️',
    propDesc: '講台兩側直接擺兩顆迷你海景消波塊',
    win: '海景第一排就是這麼穩！敢來搶票的通通送去海邊吹風！',
    lose: '這一定是有黑箱在擋海風……算了，下次我們連消波塊一起搬來投！'
  },
  egg: {
    propIcon: '🥚🍳',
    propDesc: '講台擺一籃生雞蛋，桌上還有蛋殼裝飾',
    win: '萬蛋齊發大成功！這顆勝利的荷包蛋我請全場選民吃！',
    lose: '雞蛋都還沒丟完怎麼就結束了？肯定是滑倒判罰太嚴格！'
  },
  veggie: {
    propIcon: '🥬🥕',
    propDesc: '果菜市場批發箱疊成超高講台',
    win: '產地直送最新鮮的當選感言！今天菜價大漲、選票大豐收！',
    lose: '菜價崩盤就算了，連選票都被批發走……明天清晨三點再來拚！'
  },
  cyberarmy: {
    propIcon: '⌨️📡',
    propDesc: '講台上架著兩台發光RGB機械鍵盤與Wi-Fi天線',
    win: '全網風向都在我這邊！感謝鍵盤大軍 24 小時在線支援！',
    lose: '一定是對面網軍出征害系統延遲，我已經截圖準備發十篇爆文了！'
  },
  parade: {
    propIcon: '🥁🏮',
    propDesc: '講台後面兩排宮廟大鼓與神明金光陣頭旗',
    win: '鑼鼓喧天迎當選！感謝神明保佑與六位鐵票鄉親全力相挺！',
    lose: '今天只是忘記先看農民曆出門，下次遶境回來一定連本帶利討回來！'
  },
  custom: {
    propIcon: '🗳️✨',
    propDesc: '自由混搭專屬競選講台＋各家媒體麥克風',
    win: '自由配裝才是王道！這套獨一無二的戰術直接拿下全場最高票！',
    lose: '雖然這套混搭差了一點點票數，但我已經找到下一局的最強神裝組合了！'
  }
};

export function getSetResonance(loadout) {
  if (!loadout) return { active: false, setId: null, setName: '自由混搭流' };
  const h = loadout.head;
  if (h && loadout.top === h && loadout.bottom === h && loadout.shoes === h && EQUIP_SETS[h]) {
    return {
      active: true,
      setId: h,
      setName: EQUIP_SETS[h].name,
      set: EQUIP_SETS[h]
    };
  }
  return { active: false, setId: null, setName: '極限混搭流' };
}

export function getEquipItem(setId, slot) {
  const s = EQUIP_SETS[setId] || EQUIP_SETS.veg;
  return { ...s.items[slot], setId: s.id, set: s };
}
