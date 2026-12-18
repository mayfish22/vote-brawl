// ============================================================================
// 《投票冰的啦》(Vote Brawl) - Main Simulation, UI, Controls & Press Conference
// ============================================================================

import * as THREE from './vendor/three.module.min.js';
import {
  APP_VERSION, HALF_W, HALF_D, MATCH_DURATION, VOTER_COUNT, VOTER_MAX_HP,
  LEADER_MAX_HP, LEADER_RESPAWN, SPAWN_INVULN, CONVERT_TIME, STUN_TIME,
  SWING_INTERVAL, AIRDROP_INTERVAL, BLUE_SPAWN_X, RED_SPAWN_X,
  MODES, STAGES, DIFF_CONFIG, SKIN_TONES
} from './config.js';
import { CIVILIANS, CIVILIAN_ORDER, DEFAULT_BLUE_SQUAD, DEFAULT_RED_SQUAD, BOSSES, BOSS_ORDER } from './civilians.js';
import { EQUIP_SETS, EQUIP_SET_ORDER, PRESS_QUOTES, getSetResonance, getEquipItem } from './equipment.js';
import { AIRDROP_ITEMS, AIRDROP_ORDER, DANMAKU_POOL } from './items.js';
import { PaperDollRenderer } from './paperDoll.js';
import { Scene3D } from './scene3d.js';
import { SFX } from './sfx.js';
import { NetRoom, NET_PROTO_VERSION, sanitizeProfile, hasOwn } from './net.js';

const SAVE_KEY = 'vote_brawl_save_v1';
const MAX_VOTERS_ON_FIELD = 28;
const INPUT_BUFFER_MS = 150;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist2D = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const round2 = (n) => Math.round(n * 100) / 100;
let uidSeq = 1;
const nextUid = () => uidSeq++;

// ============================================================================
// Asset Loader (P1-9: 1 retry on error, naturalWidth checks)
// ============================================================================
const ASSETS = {
  civilians: {},
  face: {},
  themesAtlas: null,
  boss: {},
  stages: {}
};

function loadImage(src) {
  const img = new Image();
  img.dataset.retried = '0';
  let retryTimer = null;
  img.onload = () => {
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    img.dataset.failed = '0';
  };
  img.onerror = () => {
    if (img.dataset.retried === '0') {
      img.dataset.retried = '1';
      retryTimer = setTimeout(() => { img.src = src + '?r=1'; }, 400);
    } else {
      img.dataset.failed = '1';
    }
  };
  img.src = src;
  return img;
}

function preloadAssets() {
  for (const cid of CIVILIAN_ORDER) {
    ASSETS.civilians[cid] = loadImage(`./assets/civilians/${cid}.webp`);
  }
  for (const part of ['hair', 'eyes', 'nose', 'mouth']) {
    ASSETS.face[part] = loadImage(`./assets/face/${part}.webp`);
  }
  ASSETS.themesAtlas = loadImage('./assets/equip/themes_atlas.webp');
  for (const bid of BOSS_ORDER) {
    ASSETS.boss[bid] = loadImage(`./assets/boss/${bid}.webp`);
  }
  ASSETS.stages.rallySkyline = loadImage('./assets/stages/rally_skyline.webp');
  ASSETS.stages.rallyStageArt = loadImage('./assets/stages/rally_stage_art.webp');
}

// ============================================================================
// Persistent Profile & Record (P1-7, P2-10)
// ============================================================================
function defaultProfile() {
  return {
    skinIdx: 0,
    face: {
      hair: { row: 0, col: 0 },
      eyes: { row: 0, col: 0 },
      nose: { row: 0, col: 0 },
      mouth: { row: 0, col: 0 }
    },
    civId: 'boy',
    loadout: { head: 'veg', top: 'veg', bottom: 'veg', shoes: 'veg' },
    squad: [...DEFAULT_BLUE_SQUAD],
    winQuote: '',
    loseQuote: ''
  };
}

function loadSave() {
  const base = {
    wins: 0,
    losses: 0,
    bestVotes: 0,
    touchSwapped: false,
    profile: defaultProfile()
  };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    base.wins = Math.max(0, Number(raw.wins) || 0);
    base.losses = Math.max(0, Number(raw.losses) || 0);
    base.bestVotes = Math.max(0, Number(raw.bestVotes) || 0);
    base.touchSwapped = Boolean(raw.touchSwapped);
    if (raw.profile) {
      base.profile = sanitizeProfile(raw.profile, { padSquad: false });
    }
  } catch (_) {}
  return base;
}

const SAVE = loadSave();
function persistSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE));
  } catch (_) {}
}

// ============================================================================
// Global App & Match State
// ============================================================================
const app = {
  phase: 'prep', // 'prep' | 'playing' | 'paused' | 'press'
  mode: 'vs_ai',
  stageId: 'rally',
  diffId: 'normal',
  bossOption: 'egg_on',
  touchMode: 'auto', // 'auto' | 'on' | 'off'
  activeTab: 'face',
  activeFacePart: 'hair',
  activeEquipSlot: 'head',
  activeEquipRole: 'all',
  remoteProfile: null,
  _lastLoopErrTs: 0,
  pressWinnerTeam: 'blue'
};

let scene3d = null;
const prepDoll = new PaperDollRenderer();
const pressWinDoll = new PaperDollRenderer();
const pressLoseDoll = new PaperDollRenderer();

const hudCanvas = document.getElementById('hud-canvas');
const hudCtx = hudCanvas.getContext('2d');
const hudProjVec = new THREE.Vector3();
const hudViewport = document.getElementById('viewport-wrap');

// Cached DOM refs for updateLiveUI (P2-9)
const DOM = {};
function cacheDom() {
  const ids = [
    'hud-blue-votes', 'hud-red-votes', 'hud-timer', 'live-banner',
    'rally-morale-pct', 'rally-morale-fill', 'blackout-overlay', 'danmaku-overlay',
    'desk-cd-civ', 'desk-cd-head', 'desk-cd-ult', 'desk-lbl-item', 'desk-cd-item',
    'mob-cd-civ', 'mob-cd-head', 'mob-cd-ult', 'mob-btn-item', 'mob-icon-item',
    'desk-lbl-civ', 'desk-lbl-head', 'desk-lbl-ult', 'mob-icon-civ', 'mob-icon-head', 'mob-icon-ult',
    'boot-error-banner', 'prep-doll-canvas', 'press-win-canvas', 'press-lose-canvas',
    'hud-stage-chip', 'rally-morale-wrap', 'net-room-code-display'
  ];
  for (const id of ids) DOM[id] = document.getElementById(id);
}

const netRoom = new NetRoom({
  onStatus(msg, isError) {
    const box = document.getElementById('net-status-box');
    if (box) {
      box.textContent = msg;
      box.className = `px-2.5 py-1.5 rounded-lg bg-slate-900 border text-xs font-bold ${
        isError ? 'border-rose-500 text-rose-300' : 'border-emerald-500/60 text-emerald-200'
      }`;
    }
  },
  onConnected(role) {
    app.mode = 'online';
    syncModeUI();
    netRoom.send({
      t: 'meta',
      v: APP_VERSION,
      proto: NET_PROTO_VERSION,
      profile: SAVE.profile,
      stageId: app.stageId
    });
    const box = document.getElementById('net-status-box');
    if (box) {
      box.textContent = role === 'host'
        ? '✅ 2P 已連線！房主可直接按左側「立即開票開戰」'
        : '✅ 已連上房主！等待房主按下開戰...';
    }
  },
  onMeta(pkt) {
    if (pkt.profile) app.remoteProfile = sanitizeProfile(pkt.profile);
    if (netRoom.role === 'guest' && pkt.startMatch) {
      if (pkt.stageId && hasOwn(STAGES, pkt.stageId)) app.stageId = pkt.stageId;
      beginMatch(true);
    }
  },
  onInput(pkt) {
    if (netRoom.role === 'host' && match) {
      match.remoteInput = pkt;
    }
  },
  onSnapshot(pkt) {
    if (netRoom.role === 'guest' && match) {
      applySnapshot(pkt.s);
    }
  },
  onClose(reason) {
    app.remoteProfile = null;
    const cd = DOM['net-room-code-display'] || document.getElementById('net-room-code-display');
    if (cd) cd.textContent = '----';
    if (match) {
      match.remoteInput = null;
      if (app.phase === 'playing') {
        pushBanner(`⚠️ 連線中斷（${reason || '對方已離開'}）`, 4.0);
        setPaused(true, '2P 連線中斷，可返回總部或改玩單機');
      }
    }
  }
});

// ============================================================================
// Input Handling (Keyboard + 150ms Buffer + Mobile Touch) — P0-5, P1-2
// ============================================================================
const keys = new Set();
const bufferedKeys = new Map(); // code -> timestamp ms
const touchJoy = { active: false, pointerId: null, originX: 0, originY: 0, dx: 0, dz: 0 };
const touchBtns = { atk: false, civ: false, head: false, ult: false, conv: false, item: false };
const touchPulse = { atk: 0, civ: 0, head: 0, ult: 0, item: 0 }; // timestamp ms

function clearAllInputs() {
  keys.clear();
  bufferedKeys.clear();
  touchJoy.active = false;
  touchJoy.pointerId = null;
  touchJoy.dx = 0;
  touchJoy.dz = 0;
  for (const k of Object.keys(touchBtns)) touchBtns[k] = false;
  for (const k of Object.keys(touchPulse)) touchPulse[k] = 0;
  const knob = document.getElementById('mobile-joy-knob');
  if (knob) knob.style.transform = 'translate(0px, 0px)';
}

function consumeBufferedKey(code) {
  const ts = bufferedKeys.get(code);
  if (!ts) return false;
  if (performance.now() - ts <= INPUT_BUFFER_MS) {
    bufferedKeys.delete(code);
    return true;
  }
  bufferedKeys.delete(code);
  return false;
}

function hasBufferedKey(code) {
  const ts = bufferedKeys.get(code);
  return Boolean(ts && performance.now() - ts <= INPUT_BUFFER_MS);
}

function consumeTouchPulse(key) {
  const ts = touchPulse[key];
  if (!ts) return false;
  if (performance.now() - ts <= INPUT_BUFFER_MS) {
    touchPulse[key] = 0;
    return true;
  }
  touchPulse[key] = 0;
  return false;
}

function hasTouchPulse(key) {
  const ts = touchPulse[key];
  return Boolean(ts && performance.now() - ts <= INPUT_BUFFER_MS);
}

window.addEventListener('blur', clearAllInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearAllInputs();
  else netRoom.notifyForeground();
});

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (app.phase === 'playing' && ['Enter', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.repeat) return;

  if (!keys.has(e.code)) bufferedKeys.set(e.code, performance.now());
  keys.add(e.code);

  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (app.phase === 'playing') setPaused(true);
    else if (app.phase === 'paused') setPaused(false);
  }
  // P1-2: In vs_2p, KeyM is 2P's civilian skill key — don't toggle mute during match
  if (e.code === 'KeyM' && !(app.phase === 'playing' && match?.mode === 'vs_2p')) {
    toggleMute();
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

function isTouchDevice() {
  return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 || window.innerWidth <= 900;
}

function updateTouchVisibility() {
  const useTouch = app.touchMode === 'on' || (app.touchMode === 'auto' && isTouchDevice());
  const mob = document.getElementById('mobile-hud-overlay');
  const desk = document.getElementById('desktop-skill-bar');
  const btn = document.getElementById('btn-toggle-touch');
  if (app.phase === 'playing') {
    mob.classList.toggle('hidden', !useTouch);
    desk.classList.toggle('hidden', useTouch);
  } else {
    mob.classList.add('hidden');
    desk.classList.add('hidden');
  }
  btn.textContent = app.touchMode === 'auto' ? '觸控：自動' : app.touchMode === 'on' ? '觸控：開' : '觸控：關';
}

function applyHandSwapUI() {
  document.body.classList.toggle('touch-swapped', SAVE.touchSwapped);
  const btn = document.getElementById('btn-swap-hands');
  btn.textContent = SAVE.touchSwapped ? '⇄ 右方向/左技能' : '⇄ 左方向/右技能';
}

function wireTouchControls() {
  const zone = document.getElementById('mobile-joystick-zone');
  const base = document.getElementById('mobile-joy-base');
  const knob = document.getElementById('mobile-joy-knob');

  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    SFX.unlock();
    if (touchJoy.active) return;
    const rect = base.getBoundingClientRect();
    touchJoy.active = true;
    touchJoy.pointerId = e.pointerId;
    touchJoy.originX = rect.left + rect.width / 2;
    touchJoy.originY = rect.top + rect.height / 2;
    zone.setPointerCapture(e.pointerId);
    updateJoyMove(e);
  });

  function updateJoyMove(e) {
    if (!touchJoy.active || e.pointerId !== touchJoy.pointerId) return;
    const maxR = 40;
    const vx = e.clientX - touchJoy.originX;
    const vy = e.clientY - touchJoy.originY;
    const dist = Math.hypot(vx, vy);
    const scale = dist > maxR ? maxR / dist : 1;
    const cx = vx * scale;
    const cy = vy * scale;
    knob.style.transform = `translate(${cx}px, ${cy}px)`;
    touchJoy.dx = Math.abs(cx) < 6 ? 0 : cx / maxR;
    touchJoy.dz = Math.abs(cy) < 6 ? 0 : cy / maxR;
  }

  zone.addEventListener('pointermove', updateJoyMove);
  const endJoy = (e) => {
    if (e.pointerId !== touchJoy.pointerId) return;
    touchJoy.active = false;
    touchJoy.pointerId = null;
    touchJoy.dx = 0;
    touchJoy.dz = 0;
    knob.style.transform = 'translate(0px, 0px)';
  };
  zone.addEventListener('pointerup', endJoy);
  zone.addEventListener('pointercancel', endJoy);

  const bindBtn = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      SFX.unlock();
      touchBtns[key] = true;
      if (key in touchPulse) touchPulse[key] = performance.now();
    });
    const up = (e) => {
      e.preventDefault();
      touchBtns[key] = false;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  };

  bindBtn('mob-btn-atk', 'atk');
  bindBtn('mob-btn-civ', 'civ');
  bindBtn('mob-btn-head', 'head');
  bindBtn('mob-btn-ult', 'ult');
  bindBtn('mob-btn-conv', 'conv');
  bindBtn('mob-btn-item', 'item');

  document.getElementById('desk-btn-civ').onclick = (e) => { e.currentTarget.blur(); touchPulse.civ = performance.now(); };
  document.getElementById('desk-btn-head').onclick = (e) => { e.currentTarget.blur(); touchPulse.head = performance.now(); };
  document.getElementById('desk-btn-ult').onclick = (e) => { e.currentTarget.blur(); touchPulse.ult = performance.now(); };
  document.getElementById('desk-btn-item').onclick = (e) => { e.currentTarget.blur(); touchPulse.item = performance.now(); };
  const convEl = document.getElementById('desk-btn-conv');
  convEl.addEventListener('pointerdown', () => { touchBtns.conv = true; });
  convEl.addEventListener('pointerup', () => { touchBtns.conv = false; });
  convEl.addEventListener('pointerleave', () => { touchBtns.conv = false; });
}

// ============================================================================
// Prep Room UI Builder & Live PaperDoll Preview (P2-9 thumbnail guard)
// ============================================================================
function drawThumbWhenReady(img, drawFn, tries = 0) {
  if (!img || img.dataset?.failed === '1') return;
  if (img.complete && img.naturalWidth > 0) {
    drawFn();
    return;
  }
  if (tries < 30) {
    setTimeout(() => drawThumbWhenReady(img, drawFn, tries + 1), 150);
  }
}

function renderPrepDoll(nowSec) {
  const c = DOM['prep-doll-canvas'] || document.getElementById('prep-doll-canvas');
  if (!c) return;
  prepDoll.render(ASSETS, SAVE.profile, 'idle', nowSec, { team: 'blue', noGround: true }, c);
}

function updatePrepSummary() {
  const p = SAVE.profile;
  const res = getSetResonance(p.loadout);
  const resEl = document.getElementById('prep-resonance-badge');
  resEl.textContent = res.active ? `✨ 套裝共鳴：${res.setName}` : '⚡ 極限混搭流';
  resEl.className = `px-2 py-0.5 rounded-full text-[10px] font-black border ${
    res.active ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-800 border-slate-600 text-slate-300'
  }`;

  const civ = CIVILIANS[p.civId] || CIVILIANS.boy;
  const head = getEquipItem(p.loadout.head, 'head');
  const top = getEquipItem(p.loadout.top, 'top');
  const b = getEquipItem(p.loadout.bottom, 'bottom');
  const s = getEquipItem(p.loadout.shoes, 'shoes');

  document.getElementById('prep-skill-summary').innerHTML = `
    <div class="text-sky-300 font-bold truncate">⭐ 路人技：${civ.name}・${civ.skill1.name}</div>
    <div class="text-emerald-300 font-bold truncate">🧢 頭主動：${head.skillName} (${head.cd}s)</div>
    <div class="text-purple-300 font-bold truncate">💥 大絕招：${top.skillName}</div>
    <div class="text-amber-200 truncate">👖 ${b.passiveName} ／ 👟 ${s.passiveName}</div>
  `;

  document.getElementById('header-record-badge').textContent =
    `${SAVE.wins}勝 ${SAVE.losses}敗｜最高 ${SAVE.bestVotes} 票`;
}

function syncModeUI() {
  const grid = document.getElementById('prep-mode-grid');
  grid.innerHTML = '';
  for (const m of Object.values(MODES)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const sel = app.mode === m.id;
    btn.className = `px-2 py-1.5 rounded-lg text-[11px] font-black border-2 transition cursor-pointer ${
      sel ? 'border-amber-400 bg-amber-500/25 text-amber-200' : 'border-slate-700 bg-slate-800 text-slate-300'
    }`;
    btn.textContent = m.name;
    btn.onclick = () => {
      SFX.click();
      app.mode = m.id;
      syncModeUI();
      if (m.id === 'online') switchTab('online');
    };
    grid.appendChild(btn);
  }
  const isBoss = app.mode === 'boss';
  document.getElementById('prep-diff-label').textContent = isBoss ? 'Boss 強度' : 'AI 難度';
}

function switchTab(tabId) {
  app.activeTab = tabId;
  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tabId);
  });
  for (const id of ['face', 'equip', 'squad', 'online']) {
    document.getElementById(`tab-${id}`).classList.toggle('hidden', id !== tabId);
  }
}

function buildFaceGrid() {
  const grid = document.getElementById('face-grid');
  grid.innerHTML = '';
  const part = app.activeFacePart;
  const atlas = ASSETS.face[part];
  const cur = SAVE.profile.face[part];

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 10; col++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSel = cur.row === row && cur.col === col;
      btn.className = `card-tile p-1 flex items-center justify-center aspect-square ${isSel ? 'selected' : ''}`;
      const cv = document.createElement('canvas');
      cv.width = 56;
      cv.height = 56;
      cv.className = 'w-11 h-11';
      drawThumbWhenReady(atlas, () => {
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, 56, 56);
        ctx.drawImage(atlas, col * 128, row * 128, 128, 128, 0, 0, 56, 56);
      });
      btn.appendChild(cv);
      btn.onclick = () => {
        SFX.click();
        SAVE.profile.face[part] = { row, col };
        persistSave();
        buildFaceGrid();
        updatePrepSummary();
      };
      grid.appendChild(btn);
    }
  }
}

function buildSkinPicker() {
  const box = document.getElementById('skin-picker');
  box.innerHTML = '';
  SKIN_TONES.forEach((hex, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `w-6 h-6 rounded-full border-2 cursor-pointer ${SAVE.profile.skinIdx === idx ? 'border-amber-300 scale-110' : 'border-slate-600'}`;
    b.style.background = hex;
    b.onclick = () => {
      SFX.click();
      SAVE.profile.skinIdx = idx;
      persistSave();
      buildSkinPicker();
    };
    box.appendChild(b);
  });
}

function buildLeaderCivGrid() {
  const grid = document.getElementById('leader-civ-grid');
  grid.innerHTML = '';
  for (const cid of CIVILIAN_ORDER) {
    const c = CIVILIANS[cid];
    const sel = SAVE.profile.civId === cid;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `card-tile p-1.5 text-left flex items-center gap-2 ${sel ? 'selected' : ''}`;

    const cv = document.createElement('canvas');
    cv.width = 48;
    cv.height = 48;
    cv.className = 'w-10 h-10 shrink-0 rounded-lg bg-slate-900';
    const img = ASSETS.civilians[cid];
    drawThumbWhenReady(img, () => {
      cv.getContext('2d').drawImage(img, 0, 0, 200, 200, 0, 0, 48, 48);
    });

    const info = document.createElement('div');
    info.className = 'min-w-0';
    info.innerHTML = `
      <div class="text-[11px] font-black text-amber-200 truncate">${c.skill1.icon} ${c.name}</div>
      <div class="text-[10px] text-sky-300 truncate">${c.skill1.name}</div>
    `;
    card.append(cv, info);
    card.onclick = () => {
      SFX.click();
      SAVE.profile.civId = cid;
      persistSave();
      buildLeaderCivGrid();
      updatePrepSummary();
    };
    grid.appendChild(card);
  }
}

function buildQuickSetBar() {
  const bar = document.getElementById('quick-set-bar');
  bar.innerHTML = '';
  for (const sid of EQUIP_SET_ORDER) {
    const s = EQUIP_SETS[sid];
    const res = getSetResonance(SAVE.profile.loadout);
    const active = res.active && res.setId === sid;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `px-2 py-0.5 rounded-lg text-[10px] font-black border cursor-pointer ${
      active ? 'bg-amber-400 text-amber-950 border-yellow-200' : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-slate-500'
    }`;
    b.textContent = s.name.split('／')[0];
    b.onclick = () => {
      SFX.click();
      SAVE.profile.loadout = { head: sid, top: sid, bottom: sid, shoes: sid };
      persistSave();
      buildQuickSetBar();
      buildEquipGrid();
      updatePrepSummary();
    };
    bar.appendChild(b);
  }
}

function buildEquipGrid() {
  const grid = document.getElementById('equip-grid');
  grid.innerHTML = '';
  const slot = app.activeEquipSlot;
  const role = app.activeEquipRole;
  const colMap = { head: 0, top: 1, bottom: 2, shoes: 3 };

  for (const sid of EQUIP_SET_ORDER) {
    const s = EQUIP_SETS[sid];
    if (role !== 'all' && s.role !== role) continue;
    const item = s.items[slot];
    const sel = SAVE.profile.loadout[slot] === sid;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `card-tile p-2 text-left flex items-start gap-2 ${sel ? 'selected' : ''}`;

    const thumb = document.createElement('div');
    thumb.className = 'w-12 h-12 rounded-xl bg-slate-950 border border-slate-700 shrink-0 flex items-center justify-center overflow-hidden';
    if (s.isTheme) {
      const cv = document.createElement('canvas');
      cv.width = 48; cv.height = 48;
      drawThumbWhenReady(ASSETS.themesAtlas, () => {
        cv.getContext('2d').drawImage(ASSETS.themesAtlas, colMap[slot] * 128, s.atlasRow * 128, 128, 128, 0, 0, 48, 48);
      });
      thumb.appendChild(cv);
    } else {
      thumb.innerHTML = `<span class="text-2xl">${item.icon || s.palette.badge}</span>`;
    }

    const titleText = slot === 'head' || slot === 'top' ? item.skillName : item.passiveName;
    const info = document.createElement('div');
    info.className = 'min-w-0 flex-1';
    info.innerHTML = `
      <div class="flex items-center justify-between gap-1">
        <span class="text-[11px] font-black text-amber-300 truncate">${titleText}</span>
        <span class="text-[9px] px-1 rounded bg-slate-800 text-slate-300 shrink-0">${s.roleLabel}</span>
      </div>
      <div class="text-[10px] font-bold text-slate-400 truncate">${s.name.split('／')[0]}・${item.name}</div>
      <div class="text-[10px] text-slate-200 leading-tight mt-0.5 line-clamp-2">${item.desc}</div>
    `;
    card.append(thumb, info);
    card.onclick = () => {
      SFX.click();
      SAVE.profile.loadout[slot] = sid;
      persistSave();
      buildQuickSetBar();
      buildEquipGrid();
      updatePrepSummary();
    };
    grid.appendChild(card);
  }
}

function buildSquadBuilder() {
  const chips = document.getElementById('squad-selected-chips');
  chips.innerHTML = '';
  document.getElementById('squad-count-lbl').textContent = `${SAVE.profile.squad.length}/${VOTER_COUNT}`;
  SAVE.profile.squad.forEach((cid, idx) => {
    const c = CIVILIANS[cid] || CIVILIANS.boy;
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'px-2 py-0.5 rounded-full bg-sky-950 border border-sky-400/60 text-[10px] font-black text-sky-200 cursor-pointer';
    chip.textContent = `${idx + 1}. ${c.skill1.icon} ${c.name} ✕`;
    chip.title = '點擊從編隊移除';
    chip.onclick = () => {
      SFX.click();
      if (SAVE.profile.squad.length > 1) {
        SAVE.profile.squad.splice(idx, 1);
        persistSave();
        buildSquadBuilder();
      }
    };
    chips.appendChild(chip);
  });

  const grid = document.getElementById('squad-civ-grid');
  grid.innerHTML = '';
  for (const cid of CIVILIAN_ORDER) {
    const c = CIVILIANS[cid];
    const cnt = SAVE.profile.squad.filter((x) => x === cid).length;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `card-tile p-2 text-left flex items-start gap-2 ${cnt > 0 ? 'selected' : ''}`;

    const cv = document.createElement('canvas');
    cv.width = 52; cv.height = 52;
    cv.className = 'w-12 h-12 rounded-lg bg-slate-950 shrink-0';
    const img = ASSETS.civilians[cid];
    drawThumbWhenReady(img, () => {
      cv.getContext('2d').drawImage(img, 0, 0, 200, 200, 0, 0, 52, 52);
    });

    const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
    const info = document.createElement('div');
    info.className = 'min-w-0 flex-1';
    info.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-xs font-black text-amber-200">${c.name} ${cnt > 0 ? `<span class="text-sky-300">×${cnt}</span>` : ''}</span>
        <span class="text-[9px] text-slate-400">${c.role}</span>
      </div>
      <div class="text-[9px] text-slate-300">血:${stars(c.hpStar)} 攻:${stars(c.atkStar)} 速:${stars(c.spdStar)} 吸:${stars(c.pullStar)}</div>
      <div class="text-[10px] text-sky-300 truncate mt-0.5">${c.skill1.icon} ${c.skill1.name} / ${c.skill2.icon} ${c.skill2.name}</div>
    `;
    card.append(cv, info);
    card.onclick = () => {
      SFX.click();
      // P1-18: max 2 identical civilians per squad
      if (cnt >= 2) return;
      if (SAVE.profile.squad.length < VOTER_COUNT) {
        SAVE.profile.squad.push(cid);
      } else {
        SAVE.profile.squad.shift();
        SAVE.profile.squad.push(cid);
      }
      persistSave();
      buildSquadBuilder();
    };
    grid.appendChild(card);
  }
}

function initPrepUI() {
  document.getElementById('app-version-badge').textContent = APP_VERSION;
  document.getElementById('btn-mute').textContent = SFX.isMuted() ? '🔇' : '🔊';
  applyHandSwapUI();
  syncModeUI();

  const stSel = document.getElementById('prep-stage-select');
  stSel.innerHTML = '';
  for (const st of Object.values(STAGES)) {
    const opt = document.createElement('option');
    opt.value = st.id;
    opt.textContent = `${st.badge} ${st.name}`;
    stSel.appendChild(opt);
  }
  stSel.value = app.stageId;
  document.getElementById('prep-stage-desc').textContent = STAGES[app.stageId].desc;
  stSel.onchange = () => {
    app.stageId = stSel.value;
    document.getElementById('prep-stage-desc').textContent = STAGES[app.stageId].desc;
    if (scene3d) scene3d.setStage(app.stageId);
  };

  document.getElementById('prep-diff-select').onchange = (e) => { app.diffId = e.target.value; };
  document.getElementById('prep-boss-select').onchange = (e) => { app.bossOption = e.target.value; };

  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => { SFX.click(); switchTab(b.dataset.tab); };
  });
  document.querySelectorAll('[data-fpart]').forEach((b) => {
    b.onclick = () => {
      SFX.click();
      app.activeFacePart = b.dataset.fpart;
      document.querySelectorAll('[data-fpart]').forEach((x) => x.classList.toggle('active', x === b));
      buildFaceGrid();
    };
  });
  document.querySelectorAll('[data-eslot]').forEach((b) => {
    b.onclick = () => {
      SFX.click();
      app.activeEquipSlot = b.dataset.eslot;
      document.querySelectorAll('[data-eslot]').forEach((x) => x.classList.toggle('active', x === b));
      buildEquipGrid();
    };
  });
  document.querySelectorAll('[data-erole]').forEach((b) => {
    b.onclick = () => {
      SFX.click();
      app.activeEquipRole = b.dataset.erole;
      document.querySelectorAll('[data-erole]').forEach((x) => x.classList.toggle('active', x === b));
      buildEquipGrid();
    };
  });

  document.getElementById('btn-random-face').onclick = () => {
    SFX.click();
    SAVE.profile.skinIdx = Math.floor(Math.random() * SKIN_TONES.length);
    for (const k of ['hair', 'eyes', 'nose', 'mouth']) {
      SAVE.profile.face[k] = { row: Math.floor(Math.random() * 4), col: Math.floor(Math.random() * 10) };
    }
    persistSave();
    buildSkinPicker();
    buildFaceGrid();
  };

  const wq = document.getElementById('input-win-quote');
  const lq = document.getElementById('input-lose-quote');
  wq.value = SAVE.profile.winQuote;
  lq.value = SAVE.profile.loseQuote;
  wq.oninput = () => { SAVE.profile.winQuote = wq.value.slice(0, 60); persistSave(); };
  lq.oninput = () => { SAVE.profile.loseQuote = lq.value.slice(0, 60); persistSave(); };

  document.getElementById('btn-squad-rec').onclick = () => {
    SFX.click();
    SAVE.profile.squad = [...DEFAULT_BLUE_SQUAD];
    persistSave();
    buildSquadBuilder();
  };
  document.getElementById('btn-squad-rand').onclick = () => {
    SFX.click();
    const pool = [...CIVILIAN_ORDER, ...CIVILIAN_ORDER];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    SAVE.profile.squad = pool.slice(0, VOTER_COUNT);
    persistSave();
    buildSquadBuilder();
  };

  // Online room buttons (P1-13: catch async errors cleanly)
  document.getElementById('btn-net-host').onclick = async () => {
    SFX.click();
    try {
      const code = await netRoom.hostPeerRoom();
      document.getElementById('net-room-code-display').textContent = code || '------';
    } catch (err) {
      netRoom._emitStatus(`建房錯誤：${err.message}`, true);
    }
  };
  document.getElementById('btn-net-join').onclick = async () => {
    SFX.click();
    try {
      await netRoom.joinPeerRoom(document.getElementById('input-room-code').value);
    } catch (err) {
      netRoom._emitStatus(`加入錯誤：${err.message}`, true);
    }
  };
  document.getElementById('btn-sdp-offer').onclick = async () => {
    try {
      document.getElementById('txt-sdp-io').value = await netRoom.createManualOffer();
    } catch (err) {
      netRoom._emitStatus(`產生邀請碼失敗：${err.message}`, true);
    }
  };
  document.getElementById('btn-sdp-accept').onclick = async () => {
    try {
      const val = document.getElementById('txt-sdp-io').value;
      if (val) {
        const ans = await netRoom.acceptManualOffer(val);
        if (ans) document.getElementById('txt-sdp-io').value = ans;
      }
    } catch (err) {
      netRoom._emitStatus(`解析邀請碼失敗：${err.message}`, true);
    }
  };
  document.getElementById('btn-sdp-finish').onclick = async () => {
    try {
      const val = document.getElementById('txt-sdp-io').value;
      if (val) await netRoom.finishManualAnswer(val);
    } catch (err) {
      netRoom._emitStatus(`完成連線失敗：${err.message}`, true);
    }
  };

  // Header buttons (blur on click so Enter/Space never re-triggers)
  document.getElementById('btn-swap-hands').onclick = (e) => {
    e.currentTarget.blur();
    SFX.click();
    SAVE.touchSwapped = !SAVE.touchSwapped;
    persistSave();
    applyHandSwapUI();
  };
  document.getElementById('btn-toggle-touch').onclick = (e) => {
    e.currentTarget.blur();
    SFX.click();
    app.touchMode = app.touchMode === 'auto' ? 'on' : app.touchMode === 'on' ? 'off' : 'auto';
    updateTouchVisibility();
  };
  document.getElementById('btn-mute').onclick = (e) => { e.currentTarget.blur(); toggleMute(); };
  document.getElementById('btn-help').onclick = (e) => { e.currentTarget.blur(); SFX.click(); document.getElementById('modal-help').classList.remove('hidden'); };
  document.getElementById('btn-close-help').onclick = () => { SFX.click(); document.getElementById('modal-help').classList.add('hidden'); };
  document.getElementById('btn-pause').onclick = (e) => { e.currentTarget.blur(); SFX.click(); setPaused(app.phase !== 'paused'); };
  document.getElementById('btn-resume').onclick = () => { SFX.click(); setPaused(false); };
  document.getElementById('btn-pause-restart').onclick = () => { setPaused(false); startMatchFromUI(); };
  document.getElementById('btn-pause-home').onclick = returnToPrep;
  document.getElementById('btn-home').onclick = (e) => { e.currentTarget.blur(); returnToPrep(); };

  document.getElementById('btn-start-match').onclick = startMatchFromUI;
  document.getElementById('btn-press-rematch').onclick = startMatchFromUI;
  document.getElementById('btn-press-prep').onclick = returnToPrep;

  buildSkinPicker();
  buildFaceGrid();
  buildLeaderCivGrid();
  buildQuickSetBar();
  buildEquipGrid();
  buildSquadBuilder();
  updatePrepSummary();
}

function toggleMute() {
  const m = SFX.toggleMute();
  document.getElementById('btn-mute').textContent = m ? '🔇' : '🔊';
}

function startMatchFromUI() {
  SFX.unlock();
  SFX.click();
  if (app.mode === 'online' && netRoom.connected) {
    if (netRoom.role === 'host') {
      const matchId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      netRoom.send({
        t: 'meta',
        v: APP_VERSION,
        proto: NET_PROTO_VERSION,
        profile: SAVE.profile,
        stageId: app.stageId,
        startMatch: true,
        matchId
      });
      beginMatch(false);
    } else {
      showBootNotice('⏳ 連線對戰請由房主發起開戰或再戰！', false);
    }
    return;
  }
  beginMatch(false);
}

function returnToPrep() {
  SFX.click();
  clearAllInputs();
  app.phase = 'prep';
  if (scene3d) scene3d.clearUnits();
  document.getElementById('screen-prep').classList.remove('hidden');
  document.getElementById('screen-press').classList.add('hidden');
  document.getElementById('modal-pause').classList.add('hidden');
  document.getElementById('header-match-hud').classList.add('hidden');
  document.getElementById('btn-pause').classList.add('hidden');
  document.getElementById('btn-home').classList.add('hidden');
  document.getElementById('rally-morale-wrap').classList.add('hidden');
  document.getElementById('live-banner').classList.add('hidden');
  document.getElementById('blackout-overlay').classList.remove('active');
  document.getElementById('danmaku-overlay').classList.remove('active');
  for (const sp of danmakuPool) {
    sp._expireAt = 0;
    sp.style.display = 'none';
  }
  updateTouchVisibility();
  updatePrepSummary();
}

function setPaused(flag, errorMsg = '') {
  if (app.phase !== 'playing' && app.phase !== 'paused') return;
  app.phase = flag ? 'paused' : 'playing';
  document.getElementById('modal-pause').classList.toggle('hidden', !flag);
  const note = document.getElementById('pause-error-note');
  if (errorMsg) {
    note.textContent = errorMsg;
    note.classList.remove('hidden');
  } else {
    note.classList.add('hidden');
  }
  clearAllInputs(); // P1-2: clear keys on BOTH pause & resume
}

// ============================================================================
// Match Setup
// ============================================================================
let match = null;

function randomEnemyProfile() {
  const themeId = EQUIP_SET_ORDER[Math.floor(Math.random() * EQUIP_SET_ORDER.length)];
  const mix = Math.random() < 0.35;
  const pickSet = () => (mix ? EQUIP_SET_ORDER[Math.floor(Math.random() * EQUIP_SET_ORDER.length)] : themeId);
  return {
    skinIdx: Math.floor(Math.random() * SKIN_TONES.length),
    face: {
      hair: { row: Math.floor(Math.random() * 4), col: Math.floor(Math.random() * 10) },
      eyes: { row: Math.floor(Math.random() * 4), col: Math.floor(Math.random() * 10) },
      nose: { row: Math.floor(Math.random() * 4), col: Math.floor(Math.random() * 10) },
      mouth: { row: Math.floor(Math.random() * 4), col: Math.floor(Math.random() * 10) }
    },
    civId: CIVILIAN_ORDER[Math.floor(Math.random() * CIVILIAN_ORDER.length)],
    loadout: { head: pickSet(), top: pickSet(), bottom: pickSet(), shoes: pickSet() },
    squad: [...DEFAULT_RED_SQUAD],
    winQuote: '',
    loseQuote: ''
  };
}

function getLeaderStats(profile) {
  const l = profile.loadout;
  const bStat = EQUIP_SETS[l.bottom]?.items.bottom.stat || {};
  const sStat = EQUIP_SETS[l.shoes]?.items.shoes.stat || {};
  const civ = CIVILIANS[profile.civId] || CIVILIANS.boy;
  let hpBonus = (bStat.hpBonus || 0) + (bStat.teamHpBonus || 0);
  let spdBonus = (sStat.spdBonus || 0);
  const cdReduce = (bStat.cdReduce || 0);
  const res = getSetResonance(l);
  if (res.active) { hpBonus += 0.06; spdBonus += 0.05; }
  return {
    maxHp: Math.round(LEADER_MAX_HP * (1 + hpBonus)),
    speed: 12.2 * (0.88 + civ.spdMult * 0.14) * (1 + spdBonus),
    cdScale: Math.max(0.65, 1 - cdReduce),
    bStat,
    sStat,
    civ,
    res
  };
}

function makeLeader(team, profile, isAI = false, bossId = null) {
  const x = team === 'blue' ? BLUE_SPAWN_X : RED_SPAWN_X;
  if (bossId && BOSSES[bossId]) {
    const b = BOSSES[bossId];
    return {
      team, isLeader: true, isBoss: true, bossId, isAI,
      profile,
      x, z: 0, vx: 0, vz: 0,
      facing: team === 'blue' ? 1 : -1,
      hp: b.hp, maxHp: b.hp, speed: b.speed,
      cdScale: 1, bStat: {}, sStat: {}, civ: CIVILIANS.temple, res: { active: false },
      ult: 0, civCd: 0, headCd: 0, atkCd: 0,
      anim: 'idle', animTimer: 0, stunTimer: 0, deadTimer: 0, invulnTimer: SPAWN_INVULN,
      hitFlash: 0, shieldTimer: 0, giantTimer: 0, speedBoostTimer: 0, confuseTimer: 0,
      slowTimer: 0, atkSlowTimer: 0, blindTimer: 0, superArmorTimer: 0, standStillTimer: 0,
      convertBuffTimer: 0, castBoostTimer: 0, evadeTimer: 0, ultOnHitCd: 0, ultVoterHitCd: 0,
      convertTargetUid: null, convertProg: 0, heldItem: null,
      voterLossStacks: 0, stealth: false,
      aiTimer: 0.2, aiAggroOk: true, aiGoal: null, aiConvertRollUid: null, aiConvertAllow: false
    };
  }
  const st = getLeaderStats(profile);
  return {
    team, isLeader: true, isBoss: false, bossId: null, isAI,
    profile,
    x, z: 0, vx: 0, vz: 0,
    facing: team === 'blue' ? 1 : -1,
    hp: st.maxHp, maxHp: st.maxHp, speed: st.speed,
    cdScale: st.cdScale, bStat: st.bStat, sStat: st.sStat, civ: st.civ, res: st.res,
    ult: 25, civCd: 0, headCd: 0, atkCd: 0,
    anim: 'idle', animTimer: 0, stunTimer: 0, deadTimer: 0, invulnTimer: SPAWN_INVULN,
    hitFlash: 0, shieldTimer: 0, giantTimer: 0, speedBoostTimer: 0, confuseTimer: 0,
    slowTimer: 0, atkSlowTimer: 0, blindTimer: 0, superArmorTimer: 0, standStillTimer: 0,
    convertBuffTimer: 0, castBoostTimer: 0, evadeTimer: 0, ultOnHitCd: 0, ultVoterHitCd: 0,
    convertTargetUid: null, convertProg: 0, heldItem: null,
    voterLossStacks: 0, stealth: false,
    aiTimer: 0.2, aiAggroOk: true, aiGoal: null, aiConvertRollUid: null, aiConvertAllow: false
  };
}

function makeVoter(team, civId, x, z, isSwing = false) {
  const civ = CIVILIANS[civId] || CIVILIANS.boy;
  const teamHpBonus = (team !== 'neutral' && match?.leaders[team]?.bStat?.teamHpBonus) ? match.leaders[team].bStat.teamHpBonus : 0;
  // P1-15/P1-16: Use civ.hpMult for survivability while keeping vote calculation proportional (100 max votes per voter)
  const hp = Math.round(VOTER_MAX_HP * civ.hpMult * (1 + teamHpBonus));
  return {
    uid: nextUid(),
    isLeader: false,
    team, // 'blue' | 'red' | 'neutral'
    origTeam: team,
    recoverTeam: team, // P0-2: team to restore if un-converted stun expires
    isSwing,
    civId: civ.id,
    x, z, vx: 0, vz: 0,
    facing: team === 'red' ? -1 : 1,
    hp, maxHp: hp,
    atkCd: 0.6 + Math.random() * 0.8,
    skill1Cd: 2.5 + Math.random() * 3.0,
    skill2Cd: 5.5 + Math.random() * 4.0,
    globalSkillCd: 0,
    stunTimer: 0,
    animFrame: 0,
    animTimer: 0,
    slowTimer: 0,
    atkSlowTimer: 0,
    speedBoostTimer: 0,
    confuseTimer: 0,
    antiStunTimer: 0,
    superArmorTimer: 0,
    justConvertedTimer: 0,
    vestShield: 0,
    vestTimer: 0,
    attractToTeam: null,
    attractTimer: 0,
    stealth: false
  };
}

function beginMatch(isGuest = false) {
  clearAllInputs();
  netRoom.resetMatchSync();
  document.activeElement?.blur?.(); // P0-5
  app._lastLoopErrTs = 0;

  const localTeam = (app.mode === 'online' && (isGuest || netRoom.role === 'guest')) ? 'red' : 'blue';
  const localProfile = sanitizeProfile(SAVE.profile);
  const remoteProfile = (app.mode === 'online' && app.remoteProfile)
    ? sanitizeProfile(app.remoteProfile)
    : randomEnemyProfile();
  const blueProfile = localTeam === 'blue' ? localProfile : remoteProfile;
  const redProfile = localTeam === 'red' ? localProfile : remoteProfile;

  let bossId = null;
  if (app.mode === 'boss') {
    bossId = BOSSES[app.bossOption] ? app.bossOption : BOSS_ORDER[Math.floor(Math.random() * BOSS_ORDER.length)];
  }

  match = {
    mode: app.mode,
    stageId: app.stageId,
    diff: DIFF_CONFIG[app.diffId] || DIFF_CONFIG.normal,
    localTeam,
    isGuest,
    timeLeft: MATCH_DURATION,
    elapsed: 0,
    swingTimer: 6.0,
    swingSide: 1,
    airdropTimer: 10.0,
    foodSide: 1,
    pickupOrderFlip: false,
    bossIntrudeDone: false,
    rallyMorale: 0,
    rallyFever: false,
    rallyFeverTimer: 0,
    foodCartTimer: 12.0,
    ketagalan: { floatX: 0, floatCd: 0, droneX: 0, droneZ: 0, droneTimer: 0, barricadeUp: false, barTimer: 10 },
    blackoutTeam: null, blackoutTimer: 0,
    danmakuTeam: null, danmakuTimer: 0, danmakuSpawnCd: 0,
    bannerText: '', bannerTimer: 0,
    leaders: { blue: null, red: null },
    voters: [],
    airdrops: [],
    spawnPreviews: [],
    projectiles: [],
    zones: [],
    floatTexts: [],
    remoteInput: null,
    snapSeq: 0,
    snapTimer: 0,
    guestInputTimer: 0,
    lastSnapTs: performance.now(),
    guestTargets: null
  };

  match.leaders.blue = makeLeader('blue', blueProfile, false, null);
  const redIsAI = app.mode === 'vs_ai' || app.mode === 'boss';
  match.leaders.red = makeLeader('red', redProfile, redIsAI, bossId);

  // P1-7: Pad partial squad with defaults instead of discarding user selections
  const squadBlue = [...(blueProfile.squad || []), ...DEFAULT_BLUE_SQUAD].slice(0, VOTER_COUNT);
  const squadRed = [...(redProfile.squad || []), ...DEFAULT_RED_SQUAD].slice(0, VOTER_COUNT);
  for (let i = 0; i < VOTER_COUNT; i++) {
    const oz = (i - 2.5) * 2.6;
    match.voters.push(makeVoter('blue', squadBlue[i], BLUE_SPAWN_X + 4 + (i % 2) * 2.2, oz));
    match.voters.push(makeVoter('red', squadRed[i], RED_SPAWN_X - 4 - (i % 2) * 2.2, oz));
  }

  app.phase = 'playing';
  document.getElementById('screen-prep').classList.add('hidden');
  document.getElementById('screen-press').classList.add('hidden');
  document.getElementById('modal-pause').classList.add('hidden');
  document.getElementById('header-match-hud').classList.remove('hidden');
  document.getElementById('btn-pause').classList.remove('hidden');
  document.getElementById('btn-home').classList.remove('hidden');
  document.getElementById('hud-stage-chip').textContent = `${STAGES[app.stageId].badge} ${STAGES[app.stageId].shortName}`;
  document.getElementById('rally-morale-wrap').classList.toggle('hidden', app.stageId !== 'rally');

  if (scene3d) {
    scene3d.clearUnits();
    scene3d.setStage(app.stageId);
  }
  updateTouchVisibility();
  updateMatchSkillLabels();
  pushBanner(`🗳️ ${STAGES[app.stageId].name} 開票大戰開始！`, 3.0);
}

function pushBanner(text, dur = 2.6) {
  if (!match) return;
  match.bannerText = text;
  match.bannerTimer = dur;
}

function addFloatText(x, z, text, color = '#fef08a', y = 3.8) {
  if (!match) return;
  match.floatTexts.push({ x, y, z, text, color, life: 1.25 });
}

function addMorale(amount) {
  if (!match || match.stageId !== 'rally' || match.rallyFever) return;
  match.rallyMorale = Math.min(100, match.rallyMorale + amount);
  if (match.rallyMorale >= 100) {
    match.rallyFever = true;
    match.rallyFeverTimer = 12.0;
    SFX.fever();
    scene3d?.triggerShake(0.45, 0.35);
    scene3d?.spawnBurst(0, 6.0, -8, 0xfacc15, 36);
    pushBanner('🔥 凍蒜！全場士氣 100% 狂熱狀態（冷卻-35%＋跑速+25%）！', 3.5);
  }
}

// ============================================================================
// Combat, Skills, Airdrops & Voter Conversion
// ============================================================================
function getVotes(team) {
  if (!match) return 0;
  let sum = 0;
  for (const v of match.voters) {
    if (v.team === team && v.stunTimer <= 0) {
      // P1-16: Proportional votes so opening total is always 600 regardless of hpMult/teamHpBonus
      sum += Math.max(0, Math.round((v.hp / (v.maxHp || VOTER_MAX_HP)) * VOTER_MAX_HP));
    }
  }
  return sum;
}

function dealDamageToLeader(attackerTeam, target, rawDmg, knockDir = 0, knockForce = 0, opts = {}) {
  if (!target || target.deadTimer > 0 || target.invulnTimer > 0) return false;

  // Coser shoes evade check
  if (target.evadeTimer > 0 && target.sStat?.dashEvade && Math.random() < target.sStat.dashEvade) {
    addFloatText(target.x, target.z, '⚡ 閃避！', '#c084fc');
    return false;
  }

  let dmg = rawDmg;
  const attacker = match.leaders[attackerTeam];

  // P1-1: Apply AI difficulty damage multiplier
  if (attacker?.isAI) dmg *= match.diff.dmgMult;

  // P1-15: meleeDmgBonus, farDmgBonus, critOnStun (leader-sourced attacks only)
  if (opts.fromLeader && attacker) {
    if (opts.isMelee && attacker.bStat?.meleeDmgBonus) dmg *= (1 + attacker.bStat.meleeDmgBonus);
    if (opts.isRanged && attacker.bStat?.farDmgBonus) {
      const dRatio = clamp(dist2D(attacker.x, attacker.z, target.x, target.z) / 18, 0, 1);
      dmg *= (1 + attacker.bStat.farDmgBonus * dRatio);
    }
    if (attacker.bStat?.critOnStun && (target.stunTimer > 0 || target.slowTimer > 0 || target.confuseTimer > 0 || target.blindTimer > 0)) {
      dmg *= (1 + attacker.bStat.critOnStun);
    }
    if (attacker.bStat?.shieldDmgBonus && target.shieldTimer > 0) {
      dmg *= (1 + attacker.bStat.shieldDmgBonus);
    }
    if (getVotes(target.team) - getVotes(attackerTeam) >= 180) {
      dmg *= 1.12;
    }
  }

  // Defensive passives & Stage spotlight
  if (target.shieldTimer > 0) dmg *= 0.45;
  if (target.sStat?.selfDefPerVoter) {
    const nearAllies = match.voters.filter((v) => v.team === target.team && v.stunTimer <= 0 && dist2D(v.x, v.z, target.x, target.z) < 7).length;
    dmg *= (1 - Math.min(0.12, nearAllies * target.sStat.selfDefPerVoter));
  }
  if (match.stageId === 'ketagalan' && dist2D(target.x, target.z, match.ketagalan.droneX, match.ketagalan.droneZ) < 3.6) {
    dmg *= 1.25;
  }

  const finalDmg = Math.max(4, Math.round(dmg));
  target.hp -= finalDmg;
  target.hitFlash = 0.14;

  // P1-18: Ult charge on actual hit
  if (attacker && attacker.team !== target.team) attacker.ult = Math.min(100, attacker.ult + 6);
  // P1-18: Sunflower shoes 1s ICD
  if (target.sStat?.ultOnHit && target.ultOnHitCd <= 0) {
    target.ult = Math.min(100, target.ult + target.sStat.ultOnHit);
    target.ultOnHitCd = 1.0;
  }

  if (knockForce > 0 && target.superArmorTimer <= 0) {
    let kb = knockForce;
    if (target.bStat?.kbResistHome && ((target.team === 'blue' && target.x < 0) || (target.team === 'red' && target.x > 0))) {
      kb *= (1 - target.bStat.kbResistHome);
    }
    if (target.sStat?.kbResistSkill && target.animTimer > 0) {
      kb *= (1 - target.sStat.kbResistSkill);
    }
    target.x = clamp(target.x + knockDir * kb, -HALF_W + 2, HALF_W - 2);
  }

  addFloatText(target.x, target.z, `-${finalDmg}`, '#fb7185');
  SFX.hit(finalDmg >= 55);
  if (finalDmg >= 48) {
    scene3d?.triggerShake(0.32, 0.18);
    scene3d?.spawnBurst(target.x, 2.2, target.z, 0xfb7185, 10);
  }
  addMorale(5);

  if (target.hp <= 0) {
    target.hp = 0;
    target.deadTimer = LEADER_RESPAWN;
    target.convertTargetUid = null;
    target.convertProg = 0;
    pushBanner(`💥 ${target.team === 'blue' ? '藍方' : '紅方'}主將倒地！5 秒後從宣傳車復活`, 2.2);
    for (const v of match.voters) {
      if (v.isSwing && v.team === target.team && v.stunTimer <= 0) {
        v.team = 'neutral';
        v.recoverTeam = 'neutral';
        addFloatText(v.x, v.z, '主將倒了！回歸中立', '#cbd5e1');
      }
    }
  }
  return true;
}

function dealDamageToVoter(attackerTeam, v, rawDmg, knockDir = 0, stunBonus = false, opts = {}) {
  if (!v || v.stunTimer > 0) return;
  if (v.vestShield > 0 && v.vestTimer > 0) {
    v.vestShield -= 1;
    addFloatText(v.x, v.z, '🦺 護盾擋下！', '#34d399');
    return;
  }

  let dmg = rawDmg;
  const attacker = match.leaders[attackerTeam];
  if (attacker?.isAI) dmg *= match.diff.dmgMult;

  if (opts.fromLeader && attacker) {
    if (opts.isMelee && attacker.bStat?.meleeDmgBonus) dmg *= (1 + attacker.bStat.meleeDmgBonus);
    if (opts.isRanged && attacker.bStat?.farDmgBonus) {
      const dRatio = clamp(dist2D(attacker.x, attacker.z, v.x, v.z) / 18, 0, 1);
      dmg *= (1 + attacker.bStat.farDmgBonus * dRatio);
    }
    if (attacker.bStat?.critOnStun && (v.slowTimer > 0 || v.confuseTimer > 0 || v.atkSlowTimer > 0)) {
      dmg *= (1 + attacker.bStat.critOnStun);
    }
    const enemyTeam = attackerTeam === 'blue' ? 'red' : 'blue';
    if (getVotes(enemyTeam) - getVotes(attackerTeam) >= 180) {
      dmg *= 1.12;
    }
  }

  if (v.team !== 'neutral') {
    const owner = match.leaders[v.team];
    if (owner?.bStat?.voterDefBonus) dmg *= (1 - owner.bStat.voterDefBonus);
    if (owner?.bStat?.defPerVoter) {
      const near = match.voters.filter((x) => x.team === v.team && dist2D(x.x, x.z, owner.x, owner.z) < 7).length;
      dmg *= (1 - Math.min(0.15, near * owner.bStat.defPerVoter));
    }
  }
  if (v.superArmorTimer > 0) dmg *= 0.65;
  if (v.justConvertedTimer > 0) dmg *= 0.60;

  const finalDmg = Math.max(4, Math.round(dmg));
  v.hp = Math.max(0, v.hp - finalDmg);
  if (attacker && attacker.team !== v.team && opts.fromLeader && attacker.ultVoterHitCd <= 0) {
    attacker.ult = Math.min(100, attacker.ult + 2);
    attacker.ultVoterHitCd = 0.35;
  }

  if (knockDir !== 0 && v.superArmorTimer <= 0) {
    v.x = clamp(v.x + knockDir * 0.9, -HALF_W + 1.5, HALF_W - 1.5);
  }
  addFloatText(v.x, v.z, `-${finalDmg}`, '#fde047', 3.0);

  if (v.isSwing && v.team !== 'neutral' && v.team !== attackerTeam && v.hp > 0) {
    v.team = 'neutral';
    v.recoverTeam = 'neutral';
    addFloatText(v.x, v.z, '被打跑了！變回中立', '#cbd5e1');
  }

  // P1-17: Will Head antiStunTimer saves voter at 1 HP instead of getting stunned!
  if (v.antiStunTimer > 0 && v.hp <= 0) {
    v.hp = 1;
    addFloatText(v.x, v.z, '🛡️ 意志護罩撐住！', '#10b981', 3.3);
    return;
  }

  if (v.hp <= 0 || (stunBonus && v.hp <= Math.round(v.maxHp * 0.22) && v.antiStunTimer <= 0)) {
    v.hp = 0;
    v.recoverTeam = v.isSwing ? 'neutral' : v.team; // P0-2: remember current owner before stun
    v.stunTimer = STUN_TIME;
    SFX.stun();
    addFloatText(v.x, v.z, '💫 暈眩可挖角！', '#facc15', 3.4);
    if (v.origTeam !== 'neutral' && match.leaders[v.origTeam]?.bStat?.stackAtkOnVoterDown) {
      const own = match.leaders[v.origTeam];
      own.voterLossStacks = Math.min(5, (own.voterLossStacks || 0) + 1);
    }
  }
}

function spawnProjectile(team, x, z, vx, vz, opts = {}) {
  match.projectiles.push({
    uid: nextUid(),
    team,
    x, z, y: opts.y || 1.3,
    vx, vz,
    radius: opts.radius || 0.45,
    hitRadius: opts.hitRadius || 1.8,
    dmg: opts.dmg || 26,
    life: opts.life || 1.2,
    colorHex: opts.colorHex || 0xfde047,
    shape: opts.shape || 'orb',
    pierce: Boolean(opts.pierce),
    boomerang: Boolean(opts.boomerang),
    isRanged: opts.isRanged !== false,
    onHitEffect: opts.onHitEffect || null,
    hitSet: new Set()
  });
}

function spawnZone(team, x, z, radius, duration, kind, colorHex, visual = 'ring', fromLeader = false) {
  match.zones.push({
    uid: nextUid(),
    team, x, z, radius, life: duration, maxLife: duration,
    kind, colorHex, visual, tickCd: 0, fromLeader
  });
}

function triggerLeaderBasicAttack(l) {
  if (l.deadTimer > 0 || l.stunTimer > 0 || l.atkCd > 0) return;
  const isRanged = l.civ?.isRanged || l.giantTimer > 0;
  // P1-15: apply atkSpdBonus, atkSlowTimer & azhi skill2 speedBoost
  let atkRate = 1 + (l.bStat?.atkSpdBonus || 0);
  if (l.speedBoostTimer > 0 && l.civ?.id === 'azhi') atkRate += 0.5;
  if (l.atkSlowTimer > 0) atkRate *= 0.7;
  l.atkCd = 0.38 / atkRate;
  l.anim = 'attack';
  l.animTimer = 0.24;
  SFX.attack(isRanged);

  if (l.blindTimer > 0 && Math.random() < 0.5) {
    addFloatText(l.x, l.z, '🕶️ 失明揮空！', '#94a3b8');
    return;
  }

  if (isRanged && l.sStat?.castSpeedBoost) {
    l.castBoostTimer = Math.max(l.castBoostTimer, 1.5);
  }

  if (match.stageId === 'polling' && Math.abs(l.x) < 5.2 && Math.abs(l.z) < 3.6) {
    l.slowTimer = Math.max(l.slowTimer, 2.0);
    SFX.whistle();
    addFloatText(l.x, l.z, '📣 進入30公分警戒線！吹哨減速', '#facc15');
  }

  let atkMult = 1 + (l.voterLossStacks || 0) * 0.10;
  if (l.giantTimer > 0) atkMult += 0.30;
  if (l.speedBoostTimer > 0 && l.civ?.id === 'azhi') atkMult += 0.35;
  if (match.stageId === 'ketagalan' && dist2D(l.x, l.z, match.ketagalan.droneX, match.ketagalan.droneZ) < 3.6) {
    atkMult += 0.30;
  }

  if (isRanged) {
    const spd = 24 * (1 + (l.bStat?.projBoost || 0));
    spawnProjectile(l.team, l.x + l.facing * 1.4, l.z, l.facing * spd, 0, {
      dmg: 26 * atkMult,
      colorHex: l.team === 'blue' ? 0x38bdf8 : 0xfb7185,
      life: 0.72 * (1 + (l.bStat?.projBoost || 0)),
      isRanged: true,
      fromLeader: true
    });
  } else {
    const reach = 3.8 + (l.giantTimer > 0 ? 1.2 : 0);
    const enemyTeam = l.team === 'blue' ? 'red' : 'blue';
    const el = match.leaders[enemyTeam];
    if (el && el.deadTimer <= 0 && Math.abs(el.x - l.x) < reach && Math.abs(el.z - l.z) < 2.6) {
      dealDamageToLeader(l.team, el, 34 * atkMult, l.facing, 1.2, { isMelee: true, fromLeader: true });
    }
    for (const v of match.voters) {
      if (v.team !== l.team && v.team !== 'neutral' && Math.abs(v.x - l.x) < reach && Math.abs(v.z - l.z) < 2.5) {
        dealDamageToVoter(l.team, v, 28 * atkMult, l.facing, false, { isMelee: true, fromLeader: true });
      }
    }
  }
}

function executeCivilianSkill(actor, civId, which = 1) {
  const c = CIVILIANS[civId] || CIVILIANS.boy;
  const team = actor.team;
  if (team === 'neutral') return;
  const enemyTeam = team === 'blue' ? 'red' : 'blue';
  const dir = actor.facing || 1;
  const fromLeader = Boolean(actor.isLeader);
  const mult = fromLeader ? 1.15 : 0.72;
  const label = which === 1 ? c.skill1.name : c.skill2.name;
  addFloatText(actor.x, actor.z, `${c.skill1.icon} ${label}`, '#7dd3fc', 3.4);

  if (civId === 'uncle' || civId === 'auntie' || civId === 'temple' || civId === 'grandma' || civId === 'bossman') {
    if (civId === 'uncle' && which === 2) {
      spawnZone(team, actor.x, actor.z, 5.2, 4.0, 'slow_field', 0x94a3b8, 'ring', fromLeader);
    } else if (civId === 'grandma' && which === 2) {
      spawnZone(team, actor.x, actor.z, 5.5, 4.0, 'lotus_heal', 0xf9a8d4, 'ring', fromLeader);
    } else if (civId === 'bossman' && which === 2) {
      for (const v of match.voters) {
        if ((v.team === 'neutral' || v.stunTimer > 0) && dist2D(v.x, v.z, actor.x, actor.z) < 12) {
          v.attractToTeam = team;
          v.attractTimer = 3.2;
        }
      }
    } else if (civId === 'temple' && which === 2) {
      actor.superArmorTimer = 4.0;
    } else {
      const rad = 4.4;
      const el = match.leaders[enemyTeam];
      if (el && dist2D(el.x, el.z, actor.x, actor.z) < rad) {
        dealDamageToLeader(team, el, 36 * mult, Math.sign(el.x - actor.x) || dir, 2.4, { isMelee: true, fromLeader });
      }
      for (const v of match.voters) {
        if (v.team === enemyTeam && dist2D(v.x, v.z, actor.x, actor.z) < rad) {
          dealDamageToVoter(team, v, 32 * mult, Math.sign(v.x - actor.x) || dir, civId === 'temple', { isMelee: true, fromLeader });
        }
      }
      if (civId === 'auntie' && which === 2) {
        spawnZone(team, actor.x + dir * 2.5, actor.z, 3.6, 4.0, 'slip_stun', 0x4ade80, 'ring', fromLeader);
      }
    }
  } else if (civId === 'girl') {
    if (which === 1) {
      for (let i = -1; i <= 1; i++) {
        spawnProjectile(team, actor.x + dir, actor.z + i * 0.5, dir * 22, i * 2.2, { dmg: 18 * mult, colorHex: 0x3b2f2f, fromLeader });
      }
    } else {
      // P1-17: Heal lowest HP% 3 allied voters within range by 25% + speed boost
      const candidates = match.voters
        .filter((v) => v.team === team && v.stunTimer <= 0 && dist2D(v.x, v.z, actor.x, actor.z) < 9)
        .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))
        .slice(0, 3);
      for (const v of candidates) {
        v.hp = Math.min(v.maxHp, v.hp + Math.round(v.maxHp * 0.25));
        v.speedBoostTimer = Math.max(v.speedBoostTimer || 0, 3.0);
      }
    }
  } else if (civId === 'boy') {
    if (which === 1) {
      spawnZone(team, actor.x, actor.z, 4.2, 0.5, 'stun_burst', 0x38bdf8, 'ring', fromLeader);
    } else {
      const el = match.leaders[enemyTeam];
      if (el && dist2D(el.x, el.z, actor.x, actor.z) < 7) el.blindTimer = 1.5;
      actor.speedBoostTimer = 2.5;
    }
  } else if (civId === 'azhi') {
    if (which === 1) {
      // P1-5: actor is the real object (no shallow copy), so x moves visibly!
      actor.x = clamp(actor.x + dir * 4.5, -HALF_W + 2, HALF_W - 2);
      const el = match.leaders[enemyTeam];
      if (el && dist2D(el.x, el.z, actor.x, actor.z) < 3.6) {
        dealDamageToLeader(team, el, 42 * mult, dir, 1.5, { isMelee: true, fromLeader });
        if (!el.sStat?.convertUninterruptible) el.convertTargetUid = null;
      }
      for (const v of match.voters) {
        if (v.team === enemyTeam && dist2D(v.x, v.z, actor.x, actor.z) < 3.4) {
          dealDamageToVoter(team, v, 30 * mult, dir, false, { isMelee: true, fromLeader });
        }
      }
    } else {
      actor.speedBoostTimer = 5.0;
    }
  } else if (civId === 'betel') {
    if (which === 1) {
      spawnProjectile(team, actor.x + dir, actor.z, dir * 20, 0, { dmg: 26 * mult, colorHex: 0xf472b6, onHitEffect: 'stunBonus', fromLeader });
    } else {
      for (const v of match.voters) {
        if ((v.team === 'neutral' || v.stunTimer > 0) && dist2D(v.x, v.z, actor.x, actor.z) < 11) {
          v.attractToTeam = team;
          v.attractTimer = 3.2;
        }
      }
    }
  } else if (civId === 'delivery') {
    if (which === 1) {
      spawnProjectile(team, actor.x + dir, actor.z, dir * 23, 0, { dmg: 28 * mult, colorHex: 0xf59e0b, boomerang: true, pierce: true, life: 1.4, fromLeader });
    } else {
      actor.speedBoostTimer = 5.0;
    }
  } else if (civId === 'protester') {
    if (which === 1) {
      spawnProjectile(team, actor.x + dir, actor.z, dir * 21, 0, { dmg: 30 * mult, colorHex: 0xfef08a, onHitEffect: 'confuse', fromLeader });
    } else {
      spawnZone(team, actor.x + dir * 4.5, actor.z, 4.4, 4.2, 'slip_stun', 0xfde047, 'ring', fromLeader);
    }
  } else if (civId === 'boba') {
    if (which === 1) {
      spawnZone(team, actor.x, actor.z, 4.2, 2.2, 'slow_field', 0xa16207, 'ring', fromLeader);
    } else {
      spawnZone(team, actor.x + dir * 4.5, actor.z, 4.6, 5.0, 'slow_field', 0xd97706, 'ring', fromLeader);
    }
  }
}

function triggerLeaderCivSkill(l) {
  if (l.deadTimer > 0 || l.stunTimer > 0 || l.civCd > 0) return;
  const cdMult = (match.rallyFever ? 0.65 : 1) * l.cdScale;
  if (l.isBoss) {
    l.civCd = 5.5 * cdMult;
    l.anim = 'skill1';
    l.animTimer = 0.4;
    SFX.skill();
    if (l.bossId === 'rocket') {
      spawnProjectile(l.team, l.x + l.facing * 1.6, l.z, l.facing * 23, 0, { dmg: 55, radius: 0.7, colorHex: 0xef4444, fromLeader: true });
    } else if (l.bossId === 'tycoon') {
      l.shieldTimer = 3.5;
      spawnZone(l.team, l.x + l.facing * 2.5, l.z, 3.8, 4.0, 'tetrapod_wall', 0xf59e0b, 'tetrapod', true);
    } else {
      spawnZone(l.team, l.x, l.z, 4.5, 0.8, 'stun_burst', 0x38bdf8, 'ring', true);
    }
    return;
  }
  l.civCd = l.civ.skill1.cd * cdMult;
  l.anim = 'cast';
  l.animTimer = 0.35;
  if (l.sStat?.castSpeedBoost) l.castBoostTimer = Math.max(l.castBoostTimer, 1.5);
  SFX.skill();
  executeCivilianSkill(l, l.civ.id, 1); // P1-5: pass real leader object!
  addMorale(8);
}

function triggerLeaderHeadSkill(l) {
  if (l.deadTimer > 0 || l.stunTimer > 0 || l.headCd > 0) return;
  // P1-18: Boss uses dedicated head behavior instead of random loadout
  if (l.isBoss) {
    l.headCd = 6.5;
    l.anim = 'skill1';
    l.animTimer = 0.4;
    SFX.skill();
    const enemyTeam = l.team === 'blue' ? 'red' : 'blue';
    const el = match.leaders[enemyTeam];
    addFloatText(l.x, l.z, `👑 ${BOSSES[l.bossId].skill1Name}！`, '#facc15', 4.0);
    if (el && dist2D(el.x, el.z, l.x, l.z) < 4.5) {
      dealDamageToLeader(l.team, el, 48, l.facing, 2.5, { isMelee: true, fromLeader: true });
    }
    return;
  }

  const head = getEquipItem(l.profile.loadout.head, 'head');
  let cdMult = (match.rallyFever ? 0.65 : 1) * l.cdScale;
  if (l.sStat?.trailingCdBoost && getVotes(l.team) < getVotes(l.team === 'blue' ? 'red' : 'blue')) {
    cdMult *= (1 - l.sStat.trailingCdBoost);
  }
  l.headCd = head.cd * cdMult;
  l.anim = 'cast';
  l.animTimer = 0.38;
  SFX.skill();

  // P1-15: veggie shoes castSpeedBoost (+22% via dedicated castBoostTimer)
  if (l.sStat?.castSpeedBoost) l.castBoostTimer = Math.max(l.castBoostTimer, 1.5);

  const hid = l.profile.loadout.head;
  const radBoost = (match.stageId === 'legislature' && Math.abs(l.x) < 5 && Math.abs(l.z) < 4) ? 1.25 : 1.0;
  const enemyTeam = l.team === 'blue' ? 'red' : 'blue';
  const el = match.leaders[enemyTeam];
  addFloatText(l.x, l.z, `${head.icon} ${head.skillName}！`, '#4ade80', 4.0);
  addMorale(10);

  if (hid === 'sunflower') {
    l.shieldTimer = 2.0;
    spawnZone(l.team, l.x, l.z, 4.5 * radBoost, 1.5, 'stun_burst', 0xfacc15, 'ring', true);
  } else if (hid === 'tetrapod' || hid === 'wild') {
    if (l.sStat?.meleeSuperArmor) l.superArmorTimer = 1.6;
    l.x = clamp(l.x + l.facing * 4.5, -HALF_W + 2, HALF_W - 2);
    const dmg = hid === 'wild' ? 55 * (1 + (1 - l.hp / l.maxHp)) : 52;
    if (el && dist2D(el.x, el.z, l.x, l.z) < 4.5 * radBoost) dealDamageToLeader(l.team, el, dmg, l.facing, 3.2, { isMelee: true, fromLeader: true });
    for (const v of match.voters) {
      if (v.team === enemyTeam && dist2D(v.x, v.z, l.x, l.z) < 4.5 * radBoost) dealDamageToVoter(l.team, v, 48, l.facing, true, { isMelee: true, fromLeader: true });
    }
  } else if (hid === 'egg' || hid === 'veggie' || hid === 'cyberarmy' || hid === 'mega') {
    const spd = 25 * (1 + (l.bStat?.projBoost || 0));
    const dmg = (hid === 'egg' ? 46 : 42) * (l.standStillTimer > 1.0 && l.sStat?.sniperBonus ? 1.2 : 1.0);
    spawnProjectile(l.team, l.x + l.facing * 1.4, l.z, l.facing * spd, 0, {
      dmg,
      radius: 0.65,
      colorHex: hid === 'cyberarmy' ? 0xa855f7 : hid === 'veggie' ? 0x22c55e : 0xfde047,
      pierce: hid === 'mega',
      isRanged: true,
      fromLeader: true,
      onHitEffect: hid === 'cyberarmy' ? 'confuse' : hid === 'egg' ? 'blind' : 'slow'
    });
  } else if (hid === 'parade') {
    l.speedBoostTimer = 4.0;
    spawnZone(l.team, l.x, l.z, 6.0 * radBoost, 4.0, 'rally_aura', 0xf97316, 'ring', true);
  } else if (hid === 'veg') {
    l.convertBuffTimer = 5.0; // P1-17: 5s +50% convert speed buff
    spawnZone(l.team, l.x, l.z, 5.5 * radBoost, 1.2, 'attract_convert', 0x38bdf8, 'ring', true);
  } else if (hid === 'roar') {
    spawnZone(l.team, l.x + l.facing * 2.2, l.z, 4.8 * radBoost, 0.8, 'stun_burst', 0xeab308, 'ring', true);
    if (el && !el.sStat?.convertUninterruptible) el.convertTargetUid = null;
  } else if (hid === 'will') {
    const nearAllies = match.voters
      .filter((v) => v.team === l.team && v.stunTimer <= 0)
      .sort((a, b) => dist2D(a.x, a.z, l.x, l.z) - dist2D(b.x, b.z, l.x, l.z))
      .slice(0, 3);
    for (const v of nearAllies) v.antiStunTimer = 3.5;
    l.shieldTimer = 2.5;
  } else if (hid === 'doc') {
    l.civCd = 0;
    l.shieldTimer = 2.5;
  } else if (hid === 'logic') {
    spawnZone(l.team, l.x + l.facing * 6.5, l.z, 4.5 * radBoost, 3.5, 'confuse_trap', 0xec4899, 'ring', true);
  } else if (hid === 'coser') {
    spawnZone(l.team, l.x, l.z, 4.0, 0.9, 'blind_flash', 0xc084fc, 'ring', true);
    l.x = clamp(l.x - l.facing * 5.2, -HALF_W + 2, HALF_W - 2);
    if (l.sStat?.dashEvade) {
      l.speedBoostTimer = 1.8;
      l.evadeTimer = 1.8;
    }
  } else if (hid === 'bear') {
    spawnZone(l.team, l.x + l.facing * 6.0, l.z, 6.0 * radBoost, 3.0, 'confuse_trap', 0x34d399, 'ring', true);
  }
}

function triggerLeaderUltimate(l) {
  if (l.deadTimer > 0 || l.stunTimer > 0 || l.ult < 100) return;
  l.ult = 0;
  l.anim = 'ult';
  l.animTimer = 0.65;
  SFX.ult();
  scene3d?.triggerShake(0.55, 0.30);
  scene3d?.spawnBurst(l.x, 2.4, l.z, l.team === 'blue' ? 0x38bdf8 : 0xfb7185, 22);
  addMorale(18);

  if (l.isBoss) {
    const b = BOSSES[l.bossId];
    pushBanner(`🚨 Boss 奧義：${b.name}「${b.skill2Name}」！`, 2.6);
    if (l.bossId === 'rocket') {
      spawnZone(l.team, 0, 0, 7.5, 1.5, 'stun_burst', 0xef4444, 'ring', true);
    } else if (l.bossId === 'tycoon') {
      spawnProjectile(l.team, l.x + l.facing * 2, l.z, l.facing * 26, 0, { dmg: 78, radius: 1.1, shape: 'beam', pierce: true, colorHex: 0xf59e0b, fromLeader: true });
    } else {
      spawnZone(l.team, l.x + l.facing * 4, l.z, 6.8, 3.5, 'slow_field', 0x38bdf8, 'ring', true);
    }
    return;
  }

  const top = getEquipItem(l.profile.loadout.top, 'top');
  const tid = l.profile.loadout.top;
  const radBoost = (match.stageId === 'legislature' && Math.abs(l.x) < 5 && Math.abs(l.z) < 4) ? 1.25 : 1.0;
  pushBanner(`💥 ${l.team === 'blue' ? '藍方' : '紅方'}施放大絕：${top.skillName}！`, 2.6);

  if (tid === 'veg') {
    spawnZone(l.team, l.x + l.facing * 3, l.z, 7.5 * radBoost, 4.0, 'attract_convert', 0xf472b6, 'ferris', true);
  } else if (tid === 'roar' || tid === 'sunflower') {
    l.superArmorTimer = 4.5;
    l.shieldTimer = 4.5;
    spawnZone(l.team, l.x, l.z, 6.8 * radBoost, 4.5, tid === 'roar' ? 'stun_burst' : 'dome_protect', tid === 'roar' ? 0xeab308 : 0x34d399, 'dome', true);
  } else if (tid === 'will' || tid === 'parade') {
    for (const v of match.voters) {
      if (v.team === l.team && v.stunTimer <= 0) {
        v.superArmorTimer = 5.0;
        v.antiStunTimer = 5.0;
      }
    }
    spawnZone(l.team, l.x, l.z, 7.2 * radBoost, 5.0, 'dome_protect', 0x10b981, 'dome', true);
  } else if (tid === 'doc') {
    l.speedBoostTimer = 6.0;
    l.superArmorTimer = 6.0;
    spawnZone(l.team, l.x, l.z, 4.5, 6.0, 'dash_ram', 0x06b6d4, 'ring', true);
  } else if (tid === 'wild') {
    l.hp = Math.max(40, Math.round(l.hp * 0.8));
    for (const v of match.voters) {
      if (v.stunTimer > 0 && v.team !== l.team && dist2D(v.x, v.z, l.x, l.z) < 7.5 * radBoost) {
        convertVoter(v, l.team);
      }
    }
    spawnZone(l.team, l.x, l.z, 6.5 * radBoost, 1.4, 'stun_burst', 0xef4444, 'ring', true);
  } else if (tid === 'logic' || tid === 'coser') {
    spawnProjectile(l.team, l.x + l.facing * 2, l.z, l.facing * 32, 0, {
      dmg: 88, radius: 1.2, shape: 'beam', pierce: true, life: 1.0, fromLeader: true, isRanged: true,
      colorHex: tid === 'logic' ? 0xec4899 : 0xc084fc
    });
  } else if (tid === 'mega' || tid === 'cyberarmy') {
    spawnZone(l.team, l.x + l.facing * 4, l.z, 7.5 * radBoost, 4.0, 'attract_convert', tid === 'mega' ? 0x60a5fa : 0xa855f7, 'ring', true);
  } else if (tid === 'bear') {
    for (const v of match.voters) {
      if (v.team === l.team && v.stunTimer <= 0) {
        v.vestShield = 2;
        v.vestTimer = 6.0; // P1-17: expires after 6s
      }
    }
    addFloatText(l.x, l.z, '🦺 全民民防防彈背心 (6秒)！', '#34d399', 4.2);
  } else if (tid === 'tetrapod') {
    spawnZone(l.team, l.x + l.facing * 4.5, l.z, 5.8 * radBoost, 5.0, 'tetrapod_wall', 0x94a3b8, 'tetrapod', true);
  } else if (tid === 'egg' || tid === 'veggie') {
    spawnZone(l.team, l.x + l.facing * 5.0, l.z, 6.8 * radBoost, 5.0, 'slip_stun', tid === 'egg' ? 0xfde047 : 0x22c55e, 'ring', true);
  }
}

function convertVoter(v, newTeam) {
  v.team = newTeam;
  v.recoverTeam = newTeam; // P0-2
  v.stunTimer = 0;
  v.hp = v.maxHp;
  v.justConvertedTimer = 3.0;
  v.attractToTeam = null;
  v.attractTimer = 0;
  SFX.convert();
  scene3d?.spawnBurst(v.x, 2.0, v.z, newTeam === 'blue' ? 0x38bdf8 : 0xfb7185, 14);
  addFloatText(v.x, v.z, `🎉 +${VOTER_MAX_HP} 票歸順！`, newTeam === 'blue' ? '#38bdf8' : '#fb7185', 3.6);

  const l = match.leaders[newTeam];
  if (l?.bStat?.healOnConvert) {
    l.hp = Math.min(l.maxHp, l.hp + Math.round(l.maxHp * l.bStat.healOnConvert));
  }
}

function useAirdropItem(l) {
  if (!l || !l.heldItem || l.deadTimer > 0) return;
  const item = AIRDROP_ITEMS[l.heldItem];
  l.heldItem = null;
  if (!item) return;

  const enemyTeam = l.team === 'blue' ? 'red' : 'blue';
  addFloatText(l.x, l.z, `${item.icon} ${item.bubble}`, '#fef08a', 4.4);
  pushBanner(`${item.icon} ${l.team === 'blue' ? '藍方' : '紅方'}使用【${item.name}】：${item.bubble}`, 3.0);

  if (item.id === 'water') {
    l.hp = Math.min(l.maxHp, l.hp + Math.round(l.maxHp * 0.40));
    l.confuseTimer = 0; l.slowTimer = 0; l.blindTimer = 0;
    SFX.convert();
  } else if (item.id === 'steak') {
    l.giantTimer = 10.0;
    SFX.ult();
  } else if (item.id === 'bento') {
    // P1-17: boost BOTH leader and allied voters!
    l.speedBoostTimer = 8.0;
    for (const v of match.voters) {
      if (v.team === l.team && v.stunTimer <= 0) v.speedBoostTimer = Math.max(v.speedBoostTimer || 0, 8.0);
    }
    SFX.fever();
  } else if (item.id === 'squirrel') {
    match.blackoutTeam = enemyTeam;
    match.blackoutTimer = 3.0;
    SFX.blackout();
  } else if (item.id === 'keyboard') {
    match.danmakuTeam = enemyTeam;
    match.danmakuTimer = 5.0;
    match.danmakuSpawnCd = 0;
    SFX.skill();
  } else if (item.id === 'propaganda') {
    SFX.propaganda();
    for (const v of match.voters) {
      if (v.team !== l.team && dist2D(v.x, v.z, l.x, l.z) < 13) {
        v.attractToTeam = l.team;
        v.attractTimer = 4.0;
        if (v.stunTimer > 0 || v.team === 'neutral') convertVoter(v, l.team);
      }
    }
  }
}

// ============================================================================
// AI Logic (P1-1, P1-3, P1-4, P1-5, P1-6, P1-15, P1-18)
// ============================================================================
function updateLeaderAI(l, dt) {
  if (!l || l.deadTimer > 0 || l.stunTimer > 0) return;
  const enemyTeam = l.team === 'blue' ? 'red' : 'blue';
  const el = match.leaders[enemyTeam];

  if (match.blackoutTeam === l.team) {
    l.x = clamp(l.x + Math.sin(match.elapsed * 4) * 5 * dt, -HALF_W + 2, HALF_W - 2);
    return;
  }

  l.aiTimer -= dt;
  if (l.aiTimer <= 0) {
    l.aiTimer = match.diff.react;
    l.aiAggroOk = Math.random() < match.diff.aggro; // P1-1: roll once per react tick

    if (l.heldItem && Math.random() < match.diff.itemChance) {
      useAirdropItem(l);
    }

    // P1-3: Only convert enemy-stunned or neutral voters (never own stunned voters)
    let bestConvert = null;
    let bestConvertDist = 999;
    for (const v of match.voters) {
      if (v.team !== l.team && (v.stunTimer > 0 || v.team === 'neutral') && !(v.stealth && dist2D(v.x, v.z, l.x, l.z) > 2.5)) {
        const d = dist2D(v.x, v.z, l.x, l.z);
        if (d < bestConvertDist) { bestConvertDist = d; bestConvert = v; }
      }
    }

    if (bestConvert && bestConvertDist < 18) {
      if (l.aiConvertRollUid !== bestConvert.uid) {
        l.aiConvertRollUid = bestConvert.uid;
        l.aiConvertAllow = Math.random() < match.diff.convertChance;
      }
    } else {
      l.aiConvertRollUid = null;
      l.aiConvertAllow = false;
    }

    let nextGoal = null;
    if (l.aiGoal?.type === 'convert' && l.convertTargetUid === l.aiGoal.target?.uid && l.convertProg > 0
        && l.aiGoal.target.team !== l.team && (l.aiGoal.target.stunTimer > 0 || l.aiGoal.target.team === 'neutral')) {
      nextGoal = l.aiGoal;
    } else if (bestConvert && bestConvertDist < 18 && l.aiConvertAllow) {
      nextGoal = { type: 'convert', target: bestConvert };
    } else if (match.airdrops.length > 0 && !l.heldItem) {
      nextGoal = { type: 'airdrop', target: match.airdrops[0] };
    } else {
      // P1-4: Find NEAREST standing enemy voter (skipping stealthed targets beyond 2.5)
      let nearestVoter = null;
      let nearestD = 999;
      for (const v of match.voters) {
        if (v.team === enemyTeam && v.stunTimer <= 0 && !(v.stealth && dist2D(v.x, v.z, l.x, l.z) > 2.5)) {
          const d = dist2D(v.x, v.z, l.x, l.z);
          if (d < nearestD) { nearestD = d; nearestVoter = v; }
        }
      }
      const enemyLeaderVisible = el && el.deadTimer <= 0 && !(el.stealth && dist2D(el.x, el.z, l.x, l.z) > 2.5);
      nextGoal = { type: 'fight', target: nearestVoter || (enemyLeaderVisible ? el : null) };
    }

    // P1-4: Reset convertProg when switching goal or target
    if (!l.aiGoal || l.aiGoal.type !== nextGoal.type || l.aiGoal.target !== nextGoal.target) {
      l.convertTargetUid = null;
      l.convertProg = 0;
    }
    l.aiGoal = nextGoal;
  }

  const g = l.aiGoal;
  if (!g || !g.target) return;

  // Validate airdrop still exists
  if (g.type === 'airdrop' && !match.airdrops.includes(g.target)) {
    l.aiGoal = null;
    return;
  }

  const tx = g.target.x ?? 0;
  const tz = g.target.z ?? 0;
  const d = dist2D(tx, tz, l.x, l.z);
  l.facing = tx >= l.x ? 1 : -1;

  if (g.type === 'convert') {
    const validConvert = g.target.team !== l.team && (g.target.stunTimer > 0 || g.target.team === 'neutral');
    if (!validConvert) {
      l.convertTargetUid = null;
      l.convertProg = 0;
      l.aiGoal = null;
      return;
    }
    const convRange = 3.0 * (1 + (l.bStat?.convertRangeBonus || 0)); // P1-18 unified base 3.0
    if (d > convRange * 0.92) {
      l.convertTargetUid = null;
      l.convertProg = 0;
      moveEntity(l, (tx - l.x) / d, (tz - l.z) / d, dt);
    } else {
      l.convertTargetUid = g.target.uid;
      let rate = (l.civ?.pullMult || 1.0);
      if (l.sStat?.convertSpeedBonus) rate += l.sStat.convertSpeedBonus;
      if (l.convertBuffTimer > 0) rate += 0.50;
      if (getVotes(enemyTeam) - getVotes(l.team) >= 180) rate += 0.25;
      l.convertProg += dt * rate;
      l.anim = 'cast';
      if (l.convertProg >= CONVERT_TIME) {
        convertVoter(g.target, l.team);
        l.convertTargetUid = null;
        l.convertProg = 0;
      }
    }
    return;
  }

  const desiredRange = g.type === 'airdrop' ? 1.0 : (l.civ?.isRanged ? 8.0 : 2.6);
  if (d > desiredRange) {
    moveEntity(l, (tx - l.x) / d, (tz - l.z) / d, dt);
  } else if (g.type === 'fight' && l.aiAggroOk && l.blindTimer <= 0) {
    if (l.ult >= 100) triggerLeaderUltimate(l);
    else if (l.headCd <= 0) triggerLeaderHeadSkill(l);
    else if (l.civCd <= 0) triggerLeaderCivSkill(l);
    else triggerLeaderBasicAttack(l);
  }
}

function updateVoterAI(v, dt) {
  v.stealth = match.stageId === 'polling' && ((Math.abs(v.x + 18) < 2.6 || Math.abs(v.x - 18) < 2.6) && v.z < -0.2);
  v.justConvertedTimer = Math.max(0, (v.justConvertedTimer || 0) - dt);
  v.globalSkillCd = Math.max(0, (v.globalSkillCd || 0) - dt);
  if (v.vestTimer > 0) {
    v.vestTimer -= dt;
    if (v.vestTimer <= 0) v.vestShield = 0;
  }

  if (v.stunTimer > 0) {
    v.stunTimer -= dt;
    if (v.stunTimer <= 0) {
      v.stunTimer = 0;
      v.team = v.recoverTeam ?? v.origTeam; // P0-2
      v.hp = Math.round(v.maxHp * 0.40);
    }
    return;
  }

  v.slowTimer = Math.max(0, v.slowTimer - dt);
  v.atkSlowTimer = Math.max(0, v.atkSlowTimer - dt);
  v.speedBoostTimer = Math.max(0, v.speedBoostTimer - dt);
  v.confuseTimer = Math.max(0, v.confuseTimer - dt);
  v.antiStunTimer = Math.max(0, v.antiStunTimer - dt);
  v.superArmorTimer = Math.max(0, v.superArmorTimer - dt);
  v.atkCd = Math.max(0, v.atkCd - dt);
  v.skill1Cd = Math.max(0, v.skill1Cd - dt);
  v.skill2Cd = Math.max(0, v.skill2Cd - dt);

  if (v.attractTimer > 0 && v.attractToTeam) {
    v.attractTimer -= dt;
    const al = match.leaders[v.attractToTeam];
    if (al) {
      const d = dist2D(al.x, al.z, v.x, v.z);
      if (d > 2.2) {
        v.x = clamp(v.x + ((al.x - v.x) / d) * 6.5 * dt, -HALF_W + 1.5, HALF_W - 1.5);
        v.z = clamp(v.z + ((al.z - v.z) / d) * 6.5 * dt, -HALF_D + 1.5, HALF_D - 1.5);
      } else if (v.team === 'neutral') {
        convertVoter(v, v.attractToTeam);
      }
      return;
    }
  }

  if (v.team === 'neutral') {
    v.x = clamp(v.x + Math.sin(match.elapsed * 1.4 + v.uid) * 1.2 * dt, -HALF_W + 2, HALF_W - 2);
    return;
  }

  const civ = CIVILIANS[v.civId] || CIVILIANS.boy;
  const enemyTeam = v.team === 'blue' ? 'red' : 'blue';

  // P1-15: Check enemy leader auraSlow passive
  const enemyLeader = match.leaders[enemyTeam];
  let auraSlowMul = 1.0;
  if (enemyLeader && enemyLeader.deadTimer <= 0 && enemyLeader.bStat?.auraSlow && dist2D(enemyLeader.x, enemyLeader.z, v.x, v.z) < 5.0) {
    auraSlowMul = 1 - enemyLeader.bStat.auraSlow;
  }

  const aiSpdMul = match.leaders[v.team]?.isAI ? match.diff.spdMult : 1.0;
  const spd = 6.2 * civ.spdMult
    * aiSpdMul
    * (v.slowTimer > 0 ? 0.55 : 1)
    * auraSlowMul
    * (v.speedBoostTimer > 0 ? 1.38 : 1)
    * (match.rallyFever ? 1.2 : 1);

  if (match.blackoutTeam === v.team || v.confuseTimer > 0) {
    v.x = clamp(v.x + Math.cos(match.elapsed * 5 + v.uid) * spd * dt, -HALF_W + 1.5, HALF_W - 1.5);
    return;
  }

  let target = null;
  let bestD = 999;
  for (const ov of match.voters) {
    if (ov.team === enemyTeam && ov.stunTimer <= 0 && !(ov.stealth && dist2D(ov.x, ov.z, v.x, v.z) > 2.5)) {
      const d = dist2D(ov.x, ov.z, v.x, v.z);
      if (d < bestD) { bestD = d; target = ov; }
    }
  }
  const ownLeader = match.leaders[v.team];
  if (!target && ownLeader && ownLeader.deadTimer <= 0) {
    const d = dist2D(ownLeader.x, ownLeader.z, v.x, v.z);
    if (d > 4.2) {
      v.facing = ownLeader.x >= v.x ? 1 : -1;
      v.x = clamp(v.x + ((ownLeader.x - v.x) / d) * spd * dt, -HALF_W + 1.5, HALF_W - 1.5);
      v.z = clamp(v.z + ((ownLeader.z - v.z) / d) * spd * dt, -HALF_D + 1.5, HALF_D - 1.5);
    }
    return;
  }

  if (target) {
    const rng = civ.isRanged ? 6.5 : 2.3;
    v.facing = target.x >= v.x ? 1 : -1;
    if (bestD > rng) {
      v.x = clamp(v.x + ((target.x - v.x) / bestD) * spd * dt, -HALF_W + 1.5, HALF_W - 1.5);
      v.z = clamp(v.z + ((target.z - v.z) / bestD) * spd * dt, -HALF_D + 1.5, HALF_D - 1.5);
      v.animFrame = 0;
    } else {
      const slowAtk = (v.atkSlowTimer > 0 || auraSlowMul < 1) ? 1.45 : 1.0;
      const fastAzhi = (v.speedBoostTimer > 0 && civ.id === 'azhi') ? 0.55 : 1.0;
      const azhiDmgMul = (v.speedBoostTimer > 0 && civ.id === 'azhi') ? 1.35 : 1.0;
      if (v.skill2Cd <= 0 && v.globalSkillCd <= 0) {
        v.skill2Cd = civ.skill2.cd; // P1-15: real civ.skill2.cd!
        v.globalSkillCd = 1.2;
        v.animFrame = 2;
        v.animTimer = 0.45;
        executeCivilianSkill(v, v.civId, 2);
      } else if (v.skill1Cd <= 0 && v.globalSkillCd <= 0) {
        v.skill1Cd = civ.skill1.cd; // P1-15: real civ.skill1.cd!
        v.globalSkillCd = 1.2;
        v.animFrame = 1;
        v.animTimer = 0.45;
        executeCivilianSkill(v, v.civId, 1);
      } else if (v.atkCd <= 0) {
        v.atkCd = 1.05 * slowAtk * fastAzhi;
        v.animFrame = 1;
        v.animTimer = 0.25;
        dealDamageToVoter(v.team, target, 11 * civ.atkMult * azhiDmgMul, v.facing);
      }
    }
  }
  if (v.animTimer > 0) {
    v.animTimer -= dt;
    if (v.animTimer <= 0) v.animFrame = 0;
  }
}

// ============================================================================
// Main Frame Update & Input Handling
// ============================================================================
function moveEntity(l, dx, dz, dt) {
  const len = Math.hypot(dx, dz);
  if (len < 0.01) {
    l.anim = 'idle';
    l.standStillTimer += dt;
    return;
  }
  l.standStillTimer = 0;
  let ndx = dx / len;
  let ndz = dz / len;
  if (l.confuseTimer > 0) { ndx = -ndx; ndz = -ndz; }

  let spd = l.speed;
  if (l.isAI) spd *= match.diff.spdMult; // P1-1
  if (l.slowTimer > 0 && !(l.sStat?.trapImmune)) {
    spd *= l.sStat?.slowResist ? 0.78 : 0.55;
  }
  if (l.speedBoostTimer > 0) spd *= 1.38;
  if (l.castBoostTimer > 0) spd *= 1.22;
  if (match.rallyFever) spd *= 1.25;
  if (l.sStat?.lowHpSpeed && l.hp / l.maxHp < 0.40) spd *= (1 + l.sStat.lowHpSpeed);
  if (l.sStat?.neutralChaseSpeed && match.voters.some((v) => v.team === 'neutral')) spd *= (1 + l.sStat.neutralChaseSpeed);

  let nx = clamp(l.x + ndx * spd * dt, -HALF_W + 1.8, HALF_W - 1.8);
  const nz = clamp(l.z + ndz * spd * dt, -HALF_D + 1.8, HALF_D - 1.8);

  if (match.stageId === 'ketagalan' && match.ketagalan.barricadeUp && Math.abs(nz) < 3.5) {
    if ((Math.abs(nx + 14) < 1.1) || (Math.abs(nx - 14) < 1.1)) nx = l.x;
  }

  l.x = nx;
  l.z = nz;
  if (Math.abs(ndx) > 0.1) l.facing = ndx > 0 ? 1 : -1;
  if (l.animTimer <= 0) l.anim = 'walk';
}

function readPlayerInput(team, useP1Bindings = false) {
  const isP1 = useP1Bindings || team === 'blue';
  let dx = 0, dz = 0;
  if (isP1) {
    if (keys.has('KeyA') || (match.mode !== 'vs_2p' && keys.has('ArrowLeft'))) dx -= 1;
    if (keys.has('KeyD') || (match.mode !== 'vs_2p' && keys.has('ArrowRight'))) dx += 1;
    if (keys.has('KeyW') || (match.mode !== 'vs_2p' && keys.has('ArrowUp'))) dz -= 1;
    if (keys.has('KeyS') || (match.mode !== 'vs_2p' && keys.has('ArrowDown'))) dz += 1;
    if (touchJoy.dx !== 0 || touchJoy.dz !== 0) { dx = touchJoy.dx; dz = touchJoy.dz; }
    return {
      dx, dz,
      atk: keys.has('KeyJ') || touchBtns.atk || consumeTouchPulse('atk'),
      civ: hasBufferedKey('KeyK') || hasTouchPulse('civ'),
      head: hasBufferedKey('KeyL') || hasTouchPulse('head'),
      ult: hasBufferedKey('KeyU') || hasTouchPulse('ult'),
      conv: keys.has('KeyE') || touchBtns.conv,
      item: hasBufferedKey('KeyQ') || hasTouchPulse('item'),
      _p1: true
    };
  }
  if (keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('ArrowRight')) dx += 1;
  if (keys.has('ArrowUp')) dz -= 1;
  if (keys.has('ArrowDown')) dz += 1;
  return {
    dx, dz,
    atk: keys.has('KeyN') || keys.has('Numpad1'),
    civ: hasBufferedKey('KeyM') || hasBufferedKey('Numpad2'),
    head: hasBufferedKey('Comma') || hasBufferedKey('Numpad3'),
    ult: hasBufferedKey('Period') || hasBufferedKey('Numpad4'),
    conv: keys.has('Enter') || keys.has('Numpad0'),
    item: hasBufferedKey('ShiftRight'),
    _p1: false
  };
}

function applyLeaderInput(l, inp, dt) {
  if (!l || l.deadTimer > 0 || l.stunTimer > 0) return;

  if (inp.conv) {
    const convRange = 3.0 * (1 + (l.bStat?.convertRangeBonus || 0)); // P1-18 unified 3.0
    // P1-3: Never convert own stunned voters
    let target = match.voters.find((v) => v.uid === l.convertTargetUid && v.team !== l.team && (v.stunTimer > 0 || v.team === 'neutral') && dist2D(v.x, v.z, l.x, l.z) < convRange);
    if (!target) {
      target = match.voters.find((v) => v.team !== l.team && (v.stunTimer > 0 || v.team === 'neutral') && dist2D(v.x, v.z, l.x, l.z) < convRange);
      l.convertTargetUid = target ? target.uid : null;
      l.convertProg = 0;
    }
    if (target) {
      if (l.sStat?.convertUninterruptible) l.superArmorTimer = Math.max(l.superArmorTimer, 0.2);
      let rate = l.civ?.pullMult || 1.0; // P1-15: apply pullMult
      if (l.sStat?.convertSpeedBonus) rate += l.sStat.convertSpeedBonus;
      if (l.convertBuffTimer > 0) rate += 0.50;
      const enemyTeam = l.team === 'blue' ? 'red' : 'blue';
      if (getVotes(enemyTeam) - getVotes(l.team) >= 180) rate += 0.25;
      l.convertProg += dt * rate;
      l.anim = 'cast';
      if (l.convertProg >= CONVERT_TIME) {
        convertVoter(target, l.team);
        l.convertTargetUid = null;
        l.convertProg = 0;
      }
      return;
    }
  } else {
    l.convertTargetUid = null;
    l.convertProg = 0;
  }

  moveEntity(l, inp.dx, inp.dz, dt);
  if (inp.atk) triggerLeaderBasicAttack(l);

  // Consume buffered skill inputs ONLY when skill/ult is actually ready (P1-2)
  if (inp.civ && l.civCd <= 0) {
    if (inp._p1) { consumeBufferedKey('KeyK'); consumeTouchPulse('civ'); }
    else { consumeBufferedKey('KeyM'); consumeBufferedKey('Numpad2'); }
    triggerLeaderCivSkill(l);
  }
  if (inp.head && l.headCd <= 0) {
    if (inp._p1) { consumeBufferedKey('KeyL'); consumeTouchPulse('head'); }
    else { consumeBufferedKey('Comma'); consumeBufferedKey('Numpad3'); }
    triggerLeaderHeadSkill(l);
  }
  if (inp.ult && l.ult >= 100) {
    if (inp._p1) { consumeBufferedKey('KeyU'); consumeTouchPulse('ult'); }
    else { consumeBufferedKey('Period'); consumeBufferedKey('Numpad4'); }
    triggerLeaderUltimate(l);
  }
  if (inp.item && l.heldItem) {
    if (inp._p1) { consumeBufferedKey('KeyQ'); consumeTouchPulse('item'); }
    else { consumeBufferedKey('ShiftRight'); }
    useAirdropItem(l);
  }
}

function updateMatch(dt) {
  match.elapsed += dt;
  match.timeLeft = Math.max(0, match.timeLeft - dt);
  if (match.bannerTimer > 0) match.bannerTimer -= dt;

  // P0-3: Guest runs FIRST before any spawner/stage/boss/combat logic!
  if (match.isGuest) {
    if (match.blackoutTimer > 0) match.blackoutTimer = Math.max(0, match.blackoutTimer - dt);
    if (match.danmakuTimer > 0) {
      match.danmakuTimer = Math.max(0, match.danmakuTimer - dt);
      match.danmakuSpawnCd -= dt;
    }
    const inp = readPlayerInput('red', true); // Guest uses P1 bindings (WASD + touch)
    match.guestInputTimer += dt;
    const hasPulse = inp.civ || inp.head || inp.ult || inp.item;
    if (hasPulse || match.guestInputTimer >= 0.033) {
      match.guestInputTimer = 0;
      netRoom.send({
        t: 'input',
        dx: inp.dx, dz: inp.dz,
        atk: inp.atk, civ: inp.civ, head: inp.head, ult: inp.ult, conv: inp.conv, item: inp.item
      });
      if (inp.civ) { consumeBufferedKey('KeyK'); consumeTouchPulse('civ'); }
      if (inp.head) { consumeBufferedKey('KeyL'); consumeTouchPulse('head'); }
      if (inp.ult) { consumeBufferedKey('KeyU'); consumeTouchPulse('ult'); }
      if (inp.item) { consumeBufferedKey('KeyQ'); consumeTouchPulse('item'); }
    }
    // P1-14: Smooth guest interpolation toward latest snapshot targets
    if (match.guestTargets) {
      const a = 1 - Math.exp(-dt * 18);
      for (const t of ['blue', 'red']) {
        const gt = match.guestTargets[t];
        const l = match.leaders[t];
        if (gt && l) {
          l.x += (gt.x - l.x) * a;
          l.z += (gt.z - l.z) * a;
        }
      }
      for (const v of match.voters) {
        const gv = match.guestTargets.voters.get(v.uid);
        if (gv) {
          v.x += (gv.x - v.x) * a;
          v.z += (gv.z - v.z) * a;
        }
      }
    }
    // P0-3 Watchdog: if timer hits 0 and no snapshot arrived for >2s, finish match locally
    if (match.timeLeft <= 0 && performance.now() - match.lastSnapTs > 2000) {
      finishMatchToPressConference();
    }
    return;
  }

  if (match.blackoutTimer > 0) {
    match.blackoutTimer -= dt;
    if (match.blackoutTimer <= 0) match.blackoutTeam = null;
  }
  if (match.danmakuTimer > 0) {
    match.danmakuTimer -= dt;
    match.danmakuSpawnCd -= dt;
    if (match.danmakuTimer <= 0) match.danmakuTeam = null;
  }

  if (match.rallyFever) {
    match.rallyFeverTimer -= dt;
    if (match.rallyFeverTimer <= 0) {
      match.rallyFever = false;
      match.rallyMorale = 0;
    }
  }

  if (match.stageId === 'rally') {
    match.foodCartTimer -= dt;
    if (match.foodCartTimer <= 0) {
      match.foodCartTimer = 16.0;
      const itemId = Math.random() < 0.5 ? 'steak' : 'water';
      const fx = match.foodSide * 14 + (Math.random() - 0.5) * 3;
      match.foodSide *= -1; // P1-18: alternate left/right stall fairness
      match.airdrops.push({ uid: nextUid(), x: fx, z: -HALF_D + 5.5, fallY: 3.0, itemId, isSupply: true });
      pushBanner('🍢 夜市香腸攤車冒煙了！附近出現香腸／冬瓜茶補給！', 2.4);
    }
  }

  if (match.stageId === 'ketagalan') {
    const k = match.ketagalan;
    k.droneTimer += dt;
    k.droneX = Math.sin(k.droneTimer * 0.45) * 20;
    k.droneZ = Math.cos(k.droneTimer * 0.7) * 6;
    k.floatCd = Math.max(0, k.floatCd - dt);
    k.barTimer -= dt;
    if (k.barTimer <= 0) {
      k.barTimer = 11;
      k.barricadeUp = !k.barricadeUp;
      pushBanner(k.barricadeUp ? '🚧 凱道蛇籠拒馬升起！請從兩側繞行！' : '🚧 凱道拒馬降下，中央大道暢通！', 2.2);
    }
    let blueNear = 0, redNear = 0;
    if (match.leaders.blue.deadTimer <= 0 && dist2D(match.leaders.blue.x, match.leaders.blue.z, k.floatX, -3.5) < 7) blueNear += 2;
    if (match.leaders.red.deadTimer <= 0 && dist2D(match.leaders.red.x, match.leaders.red.z, k.floatX, -3.5) < 7) redNear += 2;
    for (const v of match.voters) {
      if (v.stunTimer <= 0 && dist2D(v.x, v.z, k.floatX, -3.5) < 7) {
        if (v.team === 'blue') blueNear += 0.5;
        else if (v.team === 'red') redNear += 0.5;
      }
    }
    if (blueNear !== redNear) {
      k.floatX = clamp(k.floatX + (blueNear > redNear ? 1 : -1) * 3.4 * dt, -26, 26);
    }
    // P1-6: Reaching endpoint (±22) triggers float rally breakthrough reward!
    if (k.floatCd <= 0 && Math.abs(k.floatX) >= 22) {
      const winner = k.floatX > 0 ? 'blue' : 'red';
      k.floatCd = 6.0;
      k.floatX = 0;
      SFX.fever();
      for (const v of match.voters) {
        if (v.team === winner && v.stunTimer <= 0) v.hp = Math.min(v.maxHp, v.hp + 35);
      }
      pushBanner(`🚚 ${winner === 'blue' ? '藍方' : '紅方'}宣傳戰車突破終點！全隊選民回復 +35 HP！`, 3.0);
    }
  }

  // Neutral Swing Voter Spawner (P1-18: symmetrical alternating sides + 28 voter cap)
  match.swingTimer -= dt;
  if (match.swingTimer <= 2.0 && match.voters.length < MAX_VOTERS_ON_FIELD && !match.spawnPreviews.some((s) => s.kind === 'swing')) {
    const side = match.swingSide;
    match.swingSide *= -1;
    match.spawnPreviews.push({ uid: nextUid(), kind: 'swing', x: side * 30, z: (Math.random() - 0.5) * 12, timer: 2.0 });
  }
  if (match.swingTimer <= 0) {
    match.swingTimer = SWING_INTERVAL;
    const prev = match.spawnPreviews.find((s) => s.kind === 'swing');
    if (match.voters.length < MAX_VOTERS_ON_FIELD) {
      const sx = prev ? prev.x : (Math.random() < 0.5 ? -30 : 30);
      const sz = prev ? prev.z : (Math.random() - 0.5) * 10;
      const count = (Math.random() < 0.45 && match.voters.length + 2 <= MAX_VOTERS_ON_FIELD) ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const cid = CIVILIAN_ORDER[Math.floor(Math.random() * CIVILIAN_ORDER.length)];
        match.voters.push(makeVoter('neutral', cid, sx + i * 2.0, sz, true));
      }
      pushBanner(`🩶 ${sx < 0 ? '左側' : '右側'}出現 ${count} 名灰色中間選民！快跑過去感化！`, 2.5);
    }
    match.spawnPreviews = match.spawnPreviews.filter((s) => s.kind !== 'swing');
  }

  // Mystery Airdrop Spawner (P1-18: weighted 3x comeback when diff >= 200)
  match.airdropTimer -= dt;
  if (match.airdropTimer <= 2.0 && !match.spawnPreviews.some((s) => s.kind === 'airdrop')) {
    match.spawnPreviews.push({ uid: nextUid(), kind: 'airdrop', x: (Math.random() - 0.5) * 14, z: (Math.random() - 0.5) * 8, timer: 2.0 });
  }
  if (match.airdropTimer <= 0) {
    match.airdropTimer = AIRDROP_INTERVAL;
    const prev = match.spawnPreviews.find((s) => s.kind === 'airdrop');
    const ax = prev ? prev.x : (Math.random() - 0.5) * 12;
    const az = prev ? prev.z : (Math.random() - 0.5) * 8;
    const diff = Math.abs(getVotes('blue') - getVotes('red'));
    const pool = diff >= 200
      ? AIRDROP_ORDER.flatMap((id) => (AIRDROP_ITEMS[id].kind === 'comeback' ? [id, id, id] : [id]))
      : AIRDROP_ORDER;
    const itemId = pool[Math.floor(Math.random() * pool.length)];
    match.airdrops.push({ uid: nextUid(), x: ax, z: az, fallY: 9.0, itemId, isSupply: false });
    match.spawnPreviews = match.spawnPreviews.filter((s) => s.kind !== 'airdrop');
    SFX.airdrop();
    pushBanner('📦 中央戰區空投神秘逆轉道具箱！快去搶！', 2.5);
  }

  match.spawnPreviews.forEach((p) => { p.timer = Math.max(0, p.timer - dt); });

  if (app.mode === 'vs_ai' && app.bossOption === 'egg_on' && !match.bossIntrudeDone && match.timeLeft <= 55) {
    match.bossIntrudeDone = true;
    const bid = BOSS_ORDER[Math.floor(Math.random() * BOSS_ORDER.length)];
    pushBanner(`🚨 神秘彩蛋亂入！【${BOSSES[bid].name}】發射場外干擾彈幕！`, 3.5);
    SFX.ult();
    for (let i = -2; i <= 2; i++) {
      spawnProjectile('neutral_boss', i * 8, -11, 0, 14, { dmg: 22, radius: 0.85, colorHex: 0xef4444, life: 2.0 });
    }
  }

  // Expire stale remoteInput (>0.5s) — P1-12
  if (match.remoteInput && performance.now() - (match.remoteInput.ts || 0) > 500) {
    match.remoteInput = null;
  }

  // Update both Leaders
  for (const team of ['blue', 'red']) {
    const l = match.leaders[team];
    if (!l) continue;
    l.civCd = Math.max(0, l.civCd - dt);
    l.headCd = Math.max(0, l.headCd - dt);
    l.atkCd = Math.max(0, l.atkCd - dt);
    l.invulnTimer = Math.max(0, l.invulnTimer - dt);
    l.hitFlash = Math.max(0, l.hitFlash - dt);
    l.shieldTimer = Math.max(0, l.shieldTimer - dt);
    l.giantTimer = Math.max(0, l.giantTimer - dt);
    l.speedBoostTimer = Math.max(0, l.speedBoostTimer - dt);
    l.confuseTimer = Math.max(0, l.confuseTimer - dt);
    l.slowTimer = Math.max(0, l.slowTimer - dt);
    l.atkSlowTimer = Math.max(0, l.atkSlowTimer - dt);
    l.blindTimer = Math.max(0, l.blindTimer - dt);
    l.superArmorTimer = Math.max(0, l.superArmorTimer - dt);
    l.convertBuffTimer = Math.max(0, l.convertBuffTimer - dt);
    l.castBoostTimer = Math.max(0, l.castBoostTimer - dt);
    l.evadeTimer = Math.max(0, l.evadeTimer - dt);
    l.ultOnHitCd = Math.max(0, l.ultOnHitCd - dt);
    l.ultVoterHitCd = Math.max(0, l.ultVoterHitCd - dt);
    l.ult = Math.min(100, l.ult + dt * 3.8);

    if (l.animTimer > 0) {
      l.animTimer -= dt;
      if (l.animTimer <= 0) l.anim = 'idle';
    }
    if (l.deadTimer > 0) {
      l.deadTimer -= dt;
      if (l.deadTimer <= 0) {
        l.deadTimer = 0;
        l.hp = l.maxHp;
        l.x = team === 'blue' ? BLUE_SPAWN_X : RED_SPAWN_X;
        l.z = 0;
        l.invulnTimer = SPAWN_INVULN;
      }
      continue;
    }
    if (l.stunTimer > 0) {
      l.stunTimer -= dt;
      continue;
    }

    l.stealth = match.stageId === 'polling' && ((Math.abs(l.x + 18) < 2.6 || Math.abs(l.x - 18) < 2.6) && l.z < -0.2);

    if (l.isAI) {
      updateLeaderAI(l, dt);
    } else if (team === 'red' && match.mode === 'online') {
      applyLeaderInput(l, match.remoteInput || { dx: 0, dz: 0 }, dt);
    } else {
      applyLeaderInput(l, readPlayerInput(team, false), dt);
    }
  }

  // Update Voters
  for (const v of match.voters) updateVoterAI(v, dt);

  // Update Airdrops (P1-18: alternate team check order + don't overwrite already held item)
  const teamOrder = match.pickupOrderFlip ? ['red', 'blue'] : ['blue', 'red'];
  match.pickupOrderFlip = !match.pickupOrderFlip;
  for (let i = match.airdrops.length - 1; i >= 0; i--) {
    const d = match.airdrops[i];
    if (d.fallY > 0) d.fallY = Math.max(0, d.fallY - dt * 6.0);
    if (d.fallY <= 0.4) {
      for (const team of teamOrder) {
        const l = match.leaders[team];
        if (l && l.deadTimer <= 0 && !l.heldItem && dist2D(l.x, l.z, d.x, d.z) < 2.4) {
          l.heldItem = d.itemId;
          SFX.airdrop();
          addFloatText(l.x, l.z, `撿到 ${AIRDROP_ITEMS[d.itemId].icon} ${AIRDROP_ITEMS[d.itemId].name}`, '#4ade80', 4.0);
          match.airdrops.splice(i, 1);
          break;
        }
      }
    }
  }

  // Update Projectiles (P1-6 tetrapod wall block + P1-18 skip stunned/invuln targets)
  for (let i = match.projectiles.length - 1; i >= 0; i--) {
    const p = match.projectiles[i];
    p.life -= dt;
    if (p.boomerang && p.life < 0.7 && !p.reversed) {
      p.reversed = true; p.vx = -p.vx; p.hitSet.clear();
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    let remove = p.life <= 0 || Math.abs(p.x) > HALF_W + 2;

    // Tetrapod physical barriers block enemy projectiles!
    if (!remove && !p.pierce) {
      for (const z of match.zones) {
        if (z.kind === 'tetrapod_wall' && z.team !== p.team && dist2D(z.x, z.z, p.x, p.z) < z.radius * 0.55) {
          remove = true;
          break;
        }
      }
    }

    if (!remove) {
      for (const team of ['blue', 'red']) {
        if (team === p.team) continue;
        const l = match.leaders[team];
        if (l && l.deadTimer <= 0 && l.invulnTimer <= 0 && !p.hitSet.has('L_' + team) && dist2D(l.x, l.z, p.x, p.z) < p.hitRadius) {
          p.hitSet.add('L_' + team);
          const hitApplied = dealDamageToLeader(p.team, l, p.dmg, Math.sign(p.vx), 0.9, { isRanged: p.isRanged, fromLeader: Boolean(p.fromLeader) });
          if (hitApplied) {
            if (p.onHitEffect === 'confuse') l.confuseTimer = 2.5;
            if (p.onHitEffect === 'blind') l.blindTimer = 2.0;
            if (p.onHitEffect === 'slow') l.slowTimer = 2.5;
          }
          if (!p.pierce) remove = true;
        }
      }
      if (!remove || p.pierce) {
        for (const v of match.voters) {
          if (v.team !== p.team && v.team !== 'neutral' && v.stunTimer <= 0 && !p.hitSet.has(v.uid) && dist2D(v.x, v.z, p.x, p.z) < p.hitRadius) {
            p.hitSet.add(v.uid);
            dealDamageToVoter(p.team, v, p.dmg * 0.85, Math.sign(p.vx), p.onHitEffect === 'stunBonus', { isRanged: p.isRanged, fromLeader: Boolean(p.fromLeader) });
            if (p.onHitEffect === 'confuse') v.confuseTimer = 2.5;
            if (p.onHitEffect === 'slow') v.slowTimer = 2.5;
            if (!p.pierce) { remove = true; break; }
          }
        }
      }
    }
    if (remove) match.projectiles.splice(i, 1);
  }

  // Update Zones (P1-6: complete blind_flash, dome_protect, tetrapod_wall!)
  for (let i = match.zones.length - 1; i >= 0; i--) {
    const z = match.zones[i];
    z.life -= dt;
    z.tickCd -= dt;
    if (z.tickCd <= 0) {
      z.tickCd = 0.45;
      const enemyTeam = z.team === 'blue' ? 'red' : 'blue';
      const el = match.leaders[enemyTeam];
      const al = match.leaders[z.team];

      if (z.kind === 'stun_burst') {
        if (el && dist2D(el.x, el.z, z.x, z.z) < z.radius) {
          const hitApplied = dealDamageToLeader(z.team, el, 34, Math.sign(el.x - z.x) || 1, 2.0, { fromLeader: Boolean(z.fromLeader) });
          if (hitApplied) el.stunTimer = Math.max(el.stunTimer, 1.4);
        }
        for (const v of match.voters) {
          if (v.team === enemyTeam && dist2D(v.x, v.z, z.x, z.z) < z.radius) {
            dealDamageToVoter(z.team, v, 30, Math.sign(v.x - z.x) || 1, true, { fromLeader: Boolean(z.fromLeader) });
          }
        }
        z.tickCd = 99;
      } else if (z.kind === 'blind_flash') {
        if (el && dist2D(el.x, el.z, z.x, z.z) < z.radius) {
          el.blindTimer = Math.max(el.blindTimer, 1.8);
          addFloatText(el.x, el.z, '⚡ 致盲！', '#c084fc');
        }
        for (const v of match.voters) {
          if (v.team === enemyTeam && dist2D(v.x, v.z, z.x, z.z) < z.radius) v.confuseTimer = Math.max(v.confuseTimer, 1.5);
        }
        z.tickCd = 99;
      } else if (z.kind === 'dome_protect') {
        if (al && dist2D(al.x, al.z, z.x, z.z) < z.radius) al.shieldTimer = Math.max(al.shieldTimer, 0.7);
        for (const v of match.voters) {
          if (v.team === z.team && v.stunTimer <= 0 && dist2D(v.x, v.z, z.x, z.z) < z.radius) {
            v.superArmorTimer = Math.max(v.superArmorTimer, 0.7);
            v.antiStunTimer = Math.max(v.antiStunTimer, 0.7);
          }
        }
        if (el && dist2D(el.x, el.z, z.x, z.z) < z.radius * 0.75) {
          el.x = clamp(el.x + (Math.sign(el.x - z.x) || 1) * 1.4, -HALF_W + 2, HALF_W - 2);
        }
      } else if (z.kind === 'tetrapod_wall') {
        if (!z.slammed) {
          z.slammed = true;
          if (el && dist2D(el.x, el.z, z.x, z.z) < z.radius) {
            const hitApplied = dealDamageToLeader(z.team, el, 48, Math.sign(el.x - z.x) || 1, 2.5, { fromLeader: Boolean(z.fromLeader) });
            if (hitApplied) el.stunTimer = Math.max(el.stunTimer, 1.2);
          }
          for (const v of match.voters) {
            if (v.team === enemyTeam && dist2D(v.x, v.z, z.x, z.z) < z.radius) {
              dealDamageToVoter(z.team, v, 38, Math.sign(v.x - z.x) || 1, true, { fromLeader: Boolean(z.fromLeader) });
            }
          }
        }
        // Physical block: push enemy leader and voters out of wall zone
        if (el && dist2D(el.x, el.z, z.x, z.z) < z.radius * 0.7) {
          el.x = clamp(el.x + (Math.sign(el.x - z.x) || 1) * 2.2, -HALF_W + 2, HALF_W - 2);
        }
        for (const v of match.voters) {
          if (v.team === enemyTeam && v.stunTimer <= 0 && dist2D(v.x, v.z, z.x, z.z) < z.radius * 0.7) {
            v.x = clamp(v.x + (Math.sign(v.x - z.x) || 1) * 2.2, -HALF_W + 1.5, HALF_W - 1.5);
          }
        }
      } else if (z.kind === 'slip_stun' || z.kind === 'confuse_trap' || z.kind === 'slow_field') {
        if (el && dist2D(el.x, el.z, z.x, z.z) < z.radius && !el.sStat?.trapImmune) {
          if (z.kind === 'confuse_trap') el.confuseTimer = 2.2;
          else if (z.kind === 'slip_stun') {
            const hitApplied = dealDamageToLeader(z.team, el, 18, 0, 0, { fromLeader: Boolean(z.fromLeader) });
            if (hitApplied) el.stunTimer = Math.max(el.stunTimer, 1.1);
          } else {
            el.slowTimer = 1.2;
            el.atkSlowTimer = 1.5;
          }
        }
        for (const v of match.voters) {
          if (v.team === enemyTeam && dist2D(v.x, v.z, z.x, z.z) < z.radius) {
            if (z.kind === 'confuse_trap') v.confuseTimer = 2.2;
            else if (z.kind === 'slip_stun') dealDamageToVoter(z.team, v, 20, 0, true, { fromLeader: Boolean(z.fromLeader) });
            else { v.slowTimer = 1.5; v.atkSlowTimer = 1.5; }
          }
        }
      } else if (z.kind === 'attract_convert') {
        for (const v of match.voters) {
          if (v.team !== z.team && dist2D(v.x, v.z, z.x, z.z) < z.radius) {
            v.attractToTeam = z.team;
            v.attractTimer = 1.2;
            if (v.stunTimer > 0 || v.team === 'neutral') convertVoter(v, z.team);
          }
        }
      } else if (z.kind === 'lotus_heal' || z.kind === 'rally_aura') {
        for (const v of match.voters) {
          if (v.team === z.team && v.stunTimer <= 0 && dist2D(v.x, v.z, z.x, z.z) < z.radius) {
            v.hp = Math.min(v.maxHp, v.hp + 9);
            if (z.kind === 'rally_aura') v.speedBoostTimer = Math.max(v.speedBoostTimer || 0, 0.9);
          }
        }
      } else if (z.kind === 'dash_ram') {
        const own = match.leaders[z.team];
        if (own) { z.x = own.x; z.z = own.z; }
        if (el && dist2D(el.x, el.z, z.x, z.z) < z.radius) {
          dealDamageToLeader(z.team, el, 24, own?.facing || 1, 1.6, { isMelee: true, fromLeader: Boolean(z.fromLeader) });
        }
      }
    }
    if (z.life <= 0) match.zones.splice(i, 1);
  }

  for (let i = match.floatTexts.length - 1; i >= 0; i--) {
    match.floatTexts[i].life -= dt;
    match.floatTexts[i].y += dt * 1.4;
    if (match.floatTexts[i].life <= 0) match.floatTexts.splice(i, 1);
  }

  // Host sends slim snapshot at 20Hz (P1-14: seq + rounded coords, no profile re-send)
  if (app.mode === 'online' && netRoom.connected && netRoom.role === 'host') {
    match.snapTimer += dt;
    if (match.snapTimer >= 0.05) {
      match.snapTimer = 0;
      netRoom.send({ t: 'snap', s: packSnapshot() });
    }
  }

  if (match.timeLeft <= 0) {
    finishMatchToPressConference();
  }
}

function packSnapshot() {
  match.snapSeq += 1;
  return {
    seq: match.snapSeq,
    timeLeft: round2(match.timeLeft),
    bannerText: match.bannerText,
    bannerTimer: round2(match.bannerTimer),
    blackoutTeam: match.blackoutTeam,
    blackoutTimer: round2(match.blackoutTimer),
    danmakuTeam: match.danmakuTeam,
    danmakuTimer: round2(match.danmakuTimer),
    rallyMorale: Math.round(match.rallyMorale),
    rallyFever: match.rallyFever,
    ketagalan: {
      floatX: round2(match.ketagalan.floatX),
      droneX: round2(match.ketagalan.droneX),
      droneZ: round2(match.ketagalan.droneZ),
      barricadeUp: match.ketagalan.barricadeUp
    },
    leaders: {
      blue: compactLeader(match.leaders.blue),
      red: compactLeader(match.leaders.red)
    },
    voters: match.voters.map((v) => ({
      uid: v.uid, team: v.team, civId: v.civId,
      x: round2(v.x), z: round2(v.z), facing: v.facing,
      hp: Math.round(v.hp), maxHp: v.maxHp,
      stunTimer: round2(v.stunTimer), animFrame: v.animFrame, stealth: v.stealth
    })),
    airdrops: match.airdrops.map((d) => ({ uid: d.uid, x: round2(d.x), z: round2(d.z), fallY: round2(d.fallY), itemId: d.itemId, isSupply: d.isSupply })),
    projectiles: match.projectiles.map((p) => ({ uid: p.uid, x: round2(p.x), y: round2(p.y), z: round2(p.z), radius: p.radius, shape: p.shape, colorHex: p.colorHex })),
    zones: match.zones.map((z) => ({ uid: z.uid, x: round2(z.x), z: round2(z.z), radius: z.radius, colorHex: z.colorHex, visual: z.visual }))
  };
}

function compactLeader(l) {
  return {
    team: l.team, isBoss: l.isBoss, bossId: l.bossId,
    x: round2(l.x), z: round2(l.z), facing: l.facing, hp: Math.round(l.hp), maxHp: l.maxHp, ult: Math.round(l.ult),
    civCd: round2(l.civCd), headCd: round2(l.headCd), heldItem: l.heldItem, anim: l.anim,
    stunTimer: round2(l.stunTimer), deadTimer: round2(l.deadTimer), hitFlash: round2(l.hitFlash),
    stealth: l.stealth, giantTimer: round2(l.giantTimer), shieldTimer: round2(l.shieldTimer),
    blindTimer: round2(l.blindTimer), convertProg: round2(l.convertProg)
  };
}

function applySnapshot(s) {
  if (!match || !s) return;
  match.lastSnapTs = performance.now();
  match.timeLeft = Number.isFinite(s.timeLeft) ? s.timeLeft : match.timeLeft;
  match.bannerText = typeof s.bannerText === 'string' ? s.bannerText : '';
  match.bannerTimer = Number(s.bannerTimer) || 0;
  match.blackoutTeam = s.blackoutTeam === 'blue' || s.blackoutTeam === 'red' ? s.blackoutTeam : null;
  match.blackoutTimer = Number(s.blackoutTimer) || 0;
  match.danmakuTeam = s.danmakuTeam === 'blue' || s.danmakuTeam === 'red' ? s.danmakuTeam : null;
  match.danmakuTimer = Number(s.danmakuTimer) || 0;
  match.rallyMorale = Number(s.rallyMorale) || 0;
  match.rallyFever = Boolean(s.rallyFever);
  if (s.ketagalan && typeof s.ketagalan === 'object') {
    match.ketagalan.floatX = Number(s.ketagalan.floatX) || 0;
    match.ketagalan.droneX = Number(s.ketagalan.droneX) || 0;
    match.ketagalan.droneZ = Number(s.ketagalan.droneZ) || 0;
    match.ketagalan.barricadeUp = Boolean(s.ketagalan.barricadeUp);
  }

  // Whitelist scalar fields only (prototype-safe) and store lerp targets
  const targets = { blue: { x: s.leaders.blue.x, z: s.leaders.blue.z }, red: { x: s.leaders.red.x, z: s.leaders.red.z }, voters: new Map() };
  for (const t of ['blue', 'red']) {
    const src = s.leaders[t];
    const dst = match.leaders[t];
    if (!src || !dst) continue;
    dst.isBoss = Boolean(src.isBoss);
    dst.bossId = typeof src.bossId === 'string' ? src.bossId : null;
    dst.facing = src.facing === -1 ? -1 : 1;
    dst.hp = Number(src.hp) || 0;
    dst.maxHp = Number(src.maxHp) || dst.maxHp;
    dst.ult = Number(src.ult) || 0;
    dst.civCd = Number(src.civCd) || 0;
    dst.headCd = Number(src.headCd) || 0;
    dst.heldItem = typeof src.heldItem === 'string' ? src.heldItem : null;
    dst.anim = typeof src.anim === 'string' ? src.anim : 'idle';
    dst.stunTimer = Number(src.stunTimer) || 0;
    dst.deadTimer = Number(src.deadTimer) || 0;
    dst.hitFlash = Number(src.hitFlash) || 0;
    dst.stealth = Boolean(src.stealth);
    dst.giantTimer = Number(src.giantTimer) || 0;
    dst.shieldTimer = Number(src.shieldTimer) || 0;
    dst.blindTimer = Number(src.blindTimer) || 0;
    dst.convertProg = Number(src.convertProg) || 0;
    if (Math.hypot(src.x - dst.x, src.z - dst.z) > 8) {
      dst.x = src.x;
      dst.z = src.z;
    }
  }

  const prevMap = new Map(match.voters.map((v) => [v.uid, v]));
  match.voters = s.voters.map((sv) => {
    targets.voters.set(sv.uid, { x: sv.x, z: sv.z });
    const old = prevMap.get(sv.uid);
    const keepPos = old && Math.hypot(sv.x - old.x, sv.z - old.z) < 6;
    return {
      uid: Number(sv.uid) || 0,
      team: sv.team === 'blue' || sv.team === 'red' ? sv.team : 'neutral',
      civId: typeof sv.civId === 'string' && hasOwn(CIVILIANS, sv.civId) ? sv.civId : 'boy',
      x: keepPos ? old.x : sv.x,
      z: keepPos ? old.z : sv.z,
      facing: sv.facing === -1 ? -1 : 1,
      hp: Number(sv.hp) || 0,
      maxHp: Number(sv.maxHp) || VOTER_MAX_HP,
      stunTimer: Number(sv.stunTimer) || 0,
      animFrame: Number(sv.animFrame) || 0,
      stealth: Boolean(sv.stealth)
    };
  });
  match.guestTargets = targets;

  if (Array.isArray(s.airdrops)) {
    match.airdrops = s.airdrops.map((d) => ({
      uid: Number(d?.uid) || 0,
      x: Number(d?.x) || 0,
      z: Number(d?.z) || 0,
      fallY: Number(d?.fallY) || 0,
      itemId: typeof d?.itemId === 'string' ? d.itemId : 'water',
      isSupply: Boolean(d?.isSupply)
    }));
  }
  if (Array.isArray(s.projectiles)) {
    match.projectiles = s.projectiles.map((p) => ({
      uid: Number(p?.uid) || 0,
      x: Number(p?.x) || 0,
      y: Number(p?.y) || 0,
      z: Number(p?.z) || 0,
      radius: Number(p?.radius) || 0.5,
      shape: typeof p?.shape === 'string' ? p.shape : 'orb',
      colorHex: Number(p?.colorHex) || 0xfde047
    }));
  }
  if (Array.isArray(s.zones)) {
    match.zones = s.zones.map((z) => ({
      uid: Number(z?.uid) || 0,
      x: Number(z?.x) || 0,
      z: Number(z?.z) || 0,
      radius: Number(z?.radius) || 3,
      colorHex: Number(z?.colorHex) || 0x38bdf8,
      visual: typeof z?.visual === 'string' ? z.visual : 'ring'
    }));
  }
  if (match.timeLeft <= 0) finishMatchToPressConference();
}

// ============================================================================
// 2D Overlay HUD & Press Conference (P2-9 cached DOM refs)
// ============================================================================
function updateMatchSkillLabels() {
  if (!match) return;
  const l = match.leaders[match.localTeam];
  if (!l) return;
  const head = getEquipItem(l.profile.loadout.head, 'head');
  const top = getEquipItem(l.profile.loadout.top, 'top');
  DOM['desk-lbl-civ'].textContent = `${l.civ.skill1.icon} ${l.civ.skill1.name}`;
  DOM['desk-lbl-head'].textContent = `${head.icon} ${head.skillName}`;
  DOM['desk-lbl-ult'].textContent = `${top.icon} ${top.skillName}`;
  DOM['mob-icon-civ'].textContent = l.civ.skill1.icon;
  DOM['mob-icon-head'].textContent = head.icon;
  DOM['mob-icon-ult'].textContent = top.icon;
}

const danmakuPool = [];
function ensureDanmakuPool(dm) {
  if (danmakuPool.length > 0 || !dm) return;
  for (let i = 0; i < 18; i++) {
    const sp = document.createElement('div');
    sp.className = 'danmaku-msg text-xl sm:text-3xl';
    sp.style.display = 'none';
    sp._expireAt = 0;
    dm.appendChild(sp);
    danmakuPool.push(sp);
  }
}

function updateLiveUI() {
  const bv = getVotes('blue');
  const rv = getVotes('red');
  DOM['hud-blue-votes'].textContent = bv;
  DOM['hud-red-votes'].textContent = rv;
  const sec = Math.ceil(match.timeLeft);
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  DOM['hud-timer'].textContent = `${mm}:${ss}`;

  const bEl = DOM['live-banner'];
  if (match.bannerTimer > 0 && match.bannerText) {
    bEl.textContent = match.bannerText;
    bEl.classList.remove('hidden');
  } else {
    bEl.classList.add('hidden');
  }

  if (match.stageId === 'rally') {
    DOM['rally-morale-pct'].textContent = match.rallyFever ? '狂熱中!' : `${Math.round(match.rallyMorale)}%`;
    DOM['rally-morale-fill'].style.width = `${match.rallyFever ? 100 : match.rallyMorale}%`;
  }

  DOM['blackout-overlay'].classList.toggle('active', match.blackoutTeam === match.localTeam && match.blackoutTimer > 0);

  const dm = DOM['danmaku-overlay'];
  const nowMs = performance.now();
  if (match.danmakuTeam === match.localTeam && match.danmakuTimer > 0) {
    dm.classList.add('active');
    ensureDanmakuPool(dm);
    for (const sp of danmakuPool) {
      if (sp._expireAt > 0 && nowMs >= sp._expireAt) {
        sp._expireAt = 0;
        sp.style.display = 'none';
      }
    }
    if (match.danmakuSpawnCd <= 0) {
      const free = danmakuPool.find((sp) => sp._expireAt === 0);
      if (free) {
        match.danmakuSpawnCd = 0.24;
        const item = DANMAKU_POOL[Math.floor(Math.random() * DANMAKU_POOL.length)];
        free.style.display = '';
        free.style.top = `${8 + Math.random() * 75}%`;
        free.style.color = item.color;
        free.textContent = item.text;
        free.style.animation = 'none';
        void free.offsetWidth;
        free.style.animation = '';
        free._expireAt = nowMs + 3900;
      }
    }
  } else {
    dm.classList.remove('active');
    for (const sp of danmakuPool) {
      if (sp._expireAt > 0) {
        sp._expireAt = 0;
        sp.style.display = 'none';
      }
    }
  }

  const l = match.leaders[match.localTeam];
  if (l) {
    const civTxt = l.civCd > 0 ? `${l.civCd.toFixed(1)}s` : '就緒';
    const headTxt = l.headCd > 0 ? `${l.headCd.toFixed(1)}s` : '就緒';
    const ultPct = `${Math.floor(l.ult)}%`;
    DOM['desk-cd-civ'].textContent = `K ${civTxt}`;
    DOM['desk-cd-head'].textContent = `L ${headTxt}`;
    DOM['desk-cd-ult'].textContent = `U ${ultPct}`;
    DOM['desk-lbl-item'].textContent = l.heldItem ? `${AIRDROP_ITEMS[l.heldItem].icon} ${AIRDROP_ITEMS[l.heldItem].name}` : '🎁 空投道具';
    DOM['desk-cd-item'].textContent = l.heldItem ? 'Q 發動!' : 'Q 空';

    const mc = DOM['mob-cd-civ'];
    mc.classList.toggle('hidden', l.civCd <= 0);
    if (l.civCd > 0) mc.textContent = l.civCd.toFixed(1);
    const mh = DOM['mob-cd-head'];
    mh.classList.toggle('hidden', l.headCd <= 0);
    if (l.headCd > 0) mh.textContent = l.headCd.toFixed(1);
    DOM['mob-cd-ult'].textContent = l.ult >= 100 ? '滿!放' : ultPct;
    DOM['mob-icon-item'].textContent = l.heldItem ? AIRDROP_ITEMS[l.heldItem].icon : '🎁';
    DOM['mob-btn-item'].classList.toggle('opacity-50', !l.heldItem);
  }
}

function renderHudCanvas() {
  const w = hudViewport.clientWidth;
  const h = hudViewport.clientHeight;
  if (hudCanvas.width !== w || hudCanvas.height !== h) {
    hudCanvas.width = w;
    hudCanvas.height = h;
  }
  hudCtx.clearRect(0, 0, w, h);
  if (!match || !scene3d || scene3d.failed) return;

  const project = (wx, wy, wz) => {
    hudProjVec.set(wx, wy, wz);
    hudProjVec.project(scene3d.camera);
    return {
      x: (hudProjVec.x * 0.5 + 0.5) * w,
      y: (-hudProjVec.y * 0.5 + 0.5) * h,
      visible: hudProjVec.z < 1
    };
  };

  const localL = match.leaders[match.localTeam];
  if (localL?.sStat?.spawnPreview) {
    for (const sp of match.spawnPreviews) {
      const p = project(sp.x, 0.2, sp.z);
      if (!p.visible) continue;
      hudCtx.save();
      hudCtx.strokeStyle = '#34d399';
      hudCtx.lineWidth = 3;
      hudCtx.setLineDash([6, 4]);
      hudCtx.beginPath();
      hudCtx.ellipse(p.x, p.y, 34, 16, 0, 0, Math.PI * 2);
      hudCtx.stroke();
      hudCtx.fillStyle = '#34d399';
      hudCtx.font = '900 11px "Noto Sans TC", sans-serif';
      hudCtx.textAlign = 'center';
      hudCtx.fillText(`🐻 預警 ${sp.timer.toFixed(1)}s`, p.x, p.y - 18);
      hudCtx.restore();
    }
  }

  for (const v of match.voters) {
    if (v.stealth && v.team !== match.localTeam) continue;
    const p = project(v.x, 3.6, v.z);
    if (!p.visible) continue;

    if (v.stunTimer > 0) {
      hudCtx.save();
      hudCtx.font = '900 16px sans-serif';
      hudCtx.textAlign = 'center';
      hudCtx.fillStyle = '#fde047';
      hudCtx.fillText(`❓ ${v.stunTimer.toFixed(1)}s`, p.x, p.y - 4);
      hudCtx.restore();
    } else {
      const bw = 42, bh = 6;
      hudCtx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      hudCtx.fillRect(p.x - bw / 2, p.y, bw, bh);
      hudCtx.fillStyle = v.team === 'blue' ? '#38bdf8' : v.team === 'red' ? '#fb7185' : '#cbd5e1';
      hudCtx.fillRect(p.x - bw / 2, p.y, bw * clamp(v.hp / v.maxHp, 0, 1), bh);
      const pts = Math.round((v.hp / (v.maxHp || VOTER_MAX_HP)) * VOTER_MAX_HP);
      hudCtx.font = '900 10px monospace';
      hudCtx.textAlign = 'center';
      hudCtx.fillStyle = '#fff';
      hudCtx.fillText(`${pts}票`, p.x, p.y - 4);
    }
  }

  for (const team of ['blue', 'red']) {
    const l = match.leaders[team];
    if (!l || l.deadTimer > 0) continue;
    if (l.stealth && team !== match.localTeam) continue;
    const p = project(l.x, 4.9, l.z);
    if (!p.visible) continue;

    const bw = 66, bh = 8;
    hudCtx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    hudCtx.fillRect(p.x - bw / 2 - 1, p.y - 1, bw + 2, bh + 2);
    hudCtx.fillStyle = team === 'blue' ? '#0ea5e9' : '#f43f5e';
    hudCtx.fillRect(p.x - bw / 2, p.y, bw * clamp(l.hp / l.maxHp, 0, 1), bh);

    hudCtx.font = '900 11px "Noto Sans TC", sans-serif';
    hudCtx.textAlign = 'center';
    hudCtx.fillStyle = team === 'blue' ? '#bae6fd' : '#fecdd3';
    const tag = l.isBoss ? BOSSES[l.bossId].name : (team === 'blue' ? '1P 主將' : '2P 主將');
    hudCtx.fillText(tag, p.x, p.y - 5);

    if (l.convertProg > 0) {
      const pct = clamp(l.convertProg / CONVERT_TIME, 0, 1);
      hudCtx.strokeStyle = '#fbbf24';
      hudCtx.lineWidth = 4;
      hudCtx.beginPath();
      hudCtx.arc(p.x, p.y + 38, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      hudCtx.stroke();
      hudCtx.fillStyle = '#fef08a';
      hudCtx.fillText('🤝 感化中…', p.x, p.y + 68);
    }
  }

  for (const ft of match.floatTexts) {
    const p = project(ft.x, ft.y, ft.z);
    if (!p.visible) continue;
    hudCtx.save();
    hudCtx.globalAlpha = clamp(ft.life * 1.4, 0, 1);
    hudCtx.font = '900 13px "Noto Sans TC", sans-serif';
    hudCtx.textAlign = 'center';
    hudCtx.strokeStyle = '#0f172a';
    hudCtx.lineWidth = 3;
    hudCtx.strokeText(ft.text, p.x, p.y);
    hudCtx.fillStyle = ft.color;
    hudCtx.fillText(ft.text, p.x, p.y);
    hudCtx.restore();
  }

  if (localL && localL.blindTimer > 0) {
    const grad = hudCtx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.14, w / 2, h / 2, Math.max(w, h) * 0.65);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.18)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0.86)');
    hudCtx.save();
    hudCtx.fillStyle = grad;
    hudCtx.fillRect(0, 0, w, h);
    hudCtx.font = '900 18px "Noto Sans TC", sans-serif';
    hudCtx.textAlign = 'center';
    hudCtx.fillStyle = '#fde047';
    hudCtx.fillText('🕶️ 視線受阻！', w / 2, h * 0.22);
    hudCtx.restore();
  }
}

// ============================================================================
// Post-Match Ballot Tally & Press Conference
// ============================================================================
function finishMatchToPressConference() {
  if (app.phase === 'press') return;
  app.phase = 'press';
  clearAllInputs();
  DOM['blackout-overlay'].classList.remove('active');
  DOM['danmaku-overlay'].classList.remove('active');
  updateTouchVisibility();

  const blueVotes = getVotes('blue');
  const redVotes = getVotes('red');
  const winnerTeam = blueVotes >= redVotes ? 'blue' : 'red';
  const loserTeam = winnerTeam === 'blue' ? 'red' : 'blue';
  app.pressWinnerTeam = winnerTeam;

  const localWon = winnerTeam === match.localTeam;
  if (localWon) SAVE.wins += 1; else SAVE.losses += 1;
  SAVE.bestVotes = Math.max(SAVE.bestVotes, getVotes(match.localTeam));
  persistSave();

  const screen = document.getElementById('screen-press');
  screen.classList.remove('hidden');

  document.getElementById('press-result-title').textContent =
    blueVotes === redVotes ? '⚖️ 票數平手・藍方依主場判定險勝！' : winnerTeam === 'blue' ? '🎉 藍方高票當選！' : '🎉 紅方逆轉勝選！';
  document.getElementById('press-blue-votes').textContent = blueVotes;
  document.getElementById('press-red-votes').textContent = redVotes;

  const detail = document.getElementById('press-ballot-detail');
  detail.innerHTML = '';
  for (const v of match.voters) {
    if (v.team === 'neutral') continue;
    const c = CIVILIANS[v.civId];
    const pts = v.stunTimer > 0 ? 0 : Math.round((v.hp / (v.maxHp || VOTER_MAX_HP)) * VOTER_MAX_HP);
    const pill = document.createElement('span');
    pill.className = `px-2 py-0.5 rounded-full border font-bold ${
      v.team === 'blue' ? 'bg-sky-950 border-sky-500/50 text-sky-200' : 'bg-rose-950 border-rose-500/50 text-rose-200'
    }`;
    pill.textContent = `${c?.name || '選民'}: ${pts > 0 ? `${pts}票` : '0票(廢票)'}`;
    detail.appendChild(pill);
  }

  const wL = match.leaders[winnerTeam];
  const lL = match.leaders[loserTeam];
  const wRes = getSetResonance(wL.profile.loadout);
  const lRes = getSetResonance(lL.profile.loadout);
  const wKey = wRes.active ? wRes.setId : (EQUIP_SETS[wL.profile.loadout.top] ? wL.profile.loadout.top : 'custom');
  const lKey = lRes.active ? lRes.setId : (EQUIP_SETS[lL.profile.loadout.top] ? lL.profile.loadout.top : 'custom');
  const wQ = PRESS_QUOTES[wKey] || PRESS_QUOTES.custom;
  const lQ = PRESS_QUOTES[lKey] || PRESS_QUOTES.custom;

  const winText = wL.isBoss ? BOSSES[wL.bossId].winQuote : (wL.profile.winQuote || wQ.win);
  const loseText = lL.isBoss ? BOSSES[lL.bossId].loseQuote : (lL.profile.loseQuote || lQ.lose);

  document.getElementById('press-win-prop').textContent = `${wQ.propIcon} ${wQ.propDesc}`;
  document.getElementById('press-win-quote').textContent = `「${winText}」`;
  document.getElementById('press-win-set').textContent = wL.isBoss ? BOSSES[wL.bossId].name : wRes.setName;

  document.getElementById('press-lose-prop').textContent = `${lQ.propIcon} ${lQ.propDesc}`;
  document.getElementById('press-lose-quote').textContent = `「${loseText}」`;
  document.getElementById('press-lose-set').textContent = lL.isBoss ? BOSSES[lL.bossId].name : lRes.setName;

  const rain = document.getElementById('press-rain-layer');
  rain.innerHTML = '';
  for (let i = 0; i < 16; i++) {
    const r = document.createElement('div');
    r.className = 'rain-streak';
    r.style.left = `${Math.random() * 100}%`;
    r.style.animationDelay = `${Math.random() * 0.8}s`;
    rain.appendChild(r);
  }

  const wc = document.getElementById('press-win-canvas');
  const lc = document.getElementById('press-lose-canvas');
  if (!wL.isBoss) pressWinDoll.render(ASSETS, wL.profile, 'victory', 0.5, { team: winnerTeam, noGround: true }, wc);
  else if (ASSETS.boss[wL.bossId]?.complete && ASSETS.boss[wL.bossId].naturalWidth > 0) {
    const ctx = wc.getContext('2d'); ctx.clearRect(0, 0, 220, 220);
    ctx.drawImage(ASSETS.boss[wL.bossId], 0, 0, 240, 200, 10, 10, 200, 200);
  }
  if (!lL.isBoss) pressLoseDoll.render(ASSETS, lL.profile, 'bow', 0.5, { team: loserTeam, noGround: true }, lc);
  else if (ASSETS.boss[lL.bossId]?.complete && ASSETS.boss[lL.bossId].naturalWidth > 0) {
    const ctx = lc.getContext('2d'); ctx.clearRect(0, 0, 220, 220);
    ctx.drawImage(ASSETS.boss[lL.bossId], 0, 600, 240, 200, 10, 10, 200, 200);
  }

  SFX.shutter();
  setTimeout(() => (localWon ? SFX.victory() : SFX.defeat()), 180);
}

// ============================================================================
// Boot & Main Loop (rAF-first + P0-4 recurring error recovery + WebGL fallback)
// ============================================================================
let lastTs = 0;
let bootNoticeTimer = null;

function showBootNotice(msg, persist = true) {
  const b = DOM['boot-error-banner'] || document.getElementById('boot-error-banner');
  if (!b) return;
  if (bootNoticeTimer) {
    clearTimeout(bootNoticeTimer);
    bootNoticeTimer = null;
  }
  b.textContent = msg;
  b.classList.remove('hidden');
  if (!persist) {
    bootNoticeTimer = setTimeout(() => {
      b.classList.add('hidden');
      bootNoticeTimer = null;
    }, 4000);
  }
}

function mainLoop(ts) {
  requestAnimationFrame(mainLoop);
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
  lastTs = ts;
  const nowSec = ts / 1000;

  try {
    if (app.phase === 'prep') {
      renderPrepDoll(nowSec);
    } else if (app.phase === 'playing' && match) {
      updateMatch(dt);
      if (scene3d) scene3d.syncWorld(match, ASSETS, nowSec, dt);
      updateLiveUI();
      renderHudCanvas();
    } else if (app.phase === 'press' && match) {
      const wc = DOM['press-win-canvas'] || document.getElementById('press-win-canvas');
      const winnerTeam = app.pressWinnerTeam;
      const wL = match.leaders[winnerTeam];
      if (wL && !wL.isBoss) pressWinDoll.render(ASSETS, wL.profile, 'victory', nowSec, { team: winnerTeam, noGround: true }, wc);
    }
  } catch (err) {
    const now = performance.now();
    if (now - app._lastLoopErrTs > 5000) {
      app._lastLoopErrTs = now;
      console.error('[vote-brawl] frame error:', err);
    }
    if (app.phase === 'playing') {
      setPaused(true, '偵測到畫面異常已自動暫停，可繼續或返回總部');
    } else {
      showBootNotice(`畫面渲染異常：${err.message || err}`, false);
    }
  }
}

function boot() {
  try {
    cacheDom();
    preloadAssets();

    try {
      scene3d = new Scene3D(document.getElementById('gl-canvas'), {
        onContextLost: () => {
          if (app.phase === 'playing') {
            setPaused(true, 'WebGL 顯示環境中斷，正在等待恢復…');
          }
          showBootNotice('⚠️ 偵測到 WebGL 顯示環境中斷，正在等待瀏覽器恢復…');
        },
        onContextRestored: () => {
          showBootNotice('✅ 3D 顯示環境已恢復！', false);
        }
      });
      scene3d.setStage(app.stageId);
    } catch (err) {
      scene3d = null;
      console.error('[vote-brawl] WebGL init failed:', err);
      showBootNotice('⚠️ 此裝置／瀏覽器不支援 WebGL 3D 加速（您仍可於競選總部捏臉配裝，開戰畫面將無法顯示 3D 場景）。');
    }

    window.addEventListener('resize', () => {
      if (scene3d) scene3d.resize();
      updateTouchVisibility();
    });

    window.addEventListener('error', (ev) => {
      showBootNotice(`載入或執行錯誤：${ev.message || '未知錯誤'}`, false);
    });

    initPrepUI();
    wireTouchControls();
    window.__voteBrawlBooted = true;
    requestAnimationFrame(mainLoop);
  } catch (err) {
    console.error('[vote-brawl] boot failed:', err);
    showBootNotice(`⚠️ 遊戲初始化失敗：${err.message || err}`);
  }
}

boot();
