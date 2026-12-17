// ============================================================================
// Free P2P Room-Code Networking (PeerJS WebRTC + Manual WebRTC Fallback)
// v1.2.0: Prototype-safe whitelists, deep snap validation, seq rematch reset,
// old-conn identity guards, ICE 4s grace, 15s heartbeat, VB1 checksum.
// ============================================================================

import { APP_VERSION, VOTER_COUNT, SKIN_TONES } from './config.js';
import { CIVILIAN_ORDER, CIVILIANS, DEFAULT_BLUE_SQUAD } from './civilians.js';
import { EQUIP_SETS } from './equipment.js';

export const NET_PROTO_VERSION = 1;

const PEERJS_CDNS = [
  'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'
];
const ROOM_PREFIX = 'vote-brawl-bdl-';
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' }
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const isPlainObj = (v) => Boolean(v && typeof v === 'object' && !Array.isArray(v));
export const hasOwn = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

export function sanitizeProfile(p, opts = {}) {
  const padSquad = opts.padSquad !== false;
  const skinLen = SKIN_TONES.length;
  const rawSkin = Number.isFinite(Number(p?.skinIdx)) ? Math.floor(Number(p.skinIdx)) : 0;
  const skinIdx = ((rawSkin % skinLen) + skinLen) % skinLen;

  const face = {};
  for (const k of ['hair', 'eyes', 'nose', 'mouth']) {
    const f = p?.face?.[k];
    face[k] = {
      row: clamp(Number.isFinite(Number(f?.row)) ? Math.floor(Number(f.row)) : 0, 0, 3),
      col: clamp(Number.isFinite(Number(f?.col)) ? Math.floor(Number(f.col)) : 0, 0, 9)
    };
  }

  const civId = hasOwn(CIVILIANS, p?.civId) ? p.civId : 'boy';
  const loadout = {};
  for (const slot of ['head', 'top', 'bottom', 'shoes']) {
    const sid = p?.loadout?.[slot];
    loadout[slot] = hasOwn(EQUIP_SETS, sid) ? sid : 'veg';
  }

  const squad = [];
  const counts = {};
  if (Array.isArray(p?.squad) && p.squad.length > 0) {
    for (const rawId of p.squad) {
      if (squad.length >= VOTER_COUNT) break;
      const cid = hasOwn(CIVILIANS, rawId) ? rawId : 'boy';
      if ((counts[cid] || 0) >= 2) continue;
      counts[cid] = (counts[cid] || 0) + 1;
      squad.push(cid);
    }
  }
  if (padSquad || squad.length === 0) {
    const padPool = [...DEFAULT_BLUE_SQUAD, ...CIVILIAN_ORDER];
    for (const cid of padPool) {
      if (squad.length >= VOTER_COUNT) break;
      if ((counts[cid] || 0) >= 2) continue;
      counts[cid] = (counts[cid] || 0) + 1;
      squad.push(cid);
    }
  }

  return {
    skinIdx,
    face,
    civId,
    loadout,
    squad,
    winQuote: typeof p?.winQuote === 'string' ? p.winQuote.slice(0, 60) : '',
    loseQuote: typeof p?.loseQuote === 'string' ? p.loseQuote.slice(0, 60) : ''
  };
}

function fnv1aHex(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function encodeSdpToken(desc) {
  const json = JSON.stringify(desc);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `VB1.${b64url}.${fnv1aHex(b64url)}`;
}

export function decodeSdpToken(token) {
  const trimmed = String(token || '').trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts[0] !== 'VB1') {
    throw new Error('連線碼格式不正確或版本過舊（需為 VB1.<內容>.<校驗碼>）');
  }
  const [, payload, chk] = parts;
  if (fnv1aHex(payload) !== chk.toLowerCase()) {
    throw new Error('連線碼校驗失敗，請確認是否複製完整或有字元缺漏');
  }
  let b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json);
}

function loadScriptWithTimeout(src, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      s.remove();
      reject(new Error(`CDN 載入逾時 (${src})`));
    }, timeoutMs);
    s.onload = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (window.Peer) resolve(window.Peer);
      else {
        s.remove();
        reject(new Error('PeerJS 腳本已載入但未定義 Peer'));
      }
    };
    s.onerror = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      s.remove();
      reject(new Error(`無法下載 PeerJS CDN (${src})`));
    };
    document.head.appendChild(s);
  });
}

async function loadPeerJS() {
  if (window.Peer) return window.Peer;
  let lastErr = null;
  for (const url of PEERJS_CDNS) {
    try {
      return await loadScriptWithTimeout(url, 8000);
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(lastErr ? `${lastErr.message}（可改用下方手動連線碼）` : '無法載入 PeerJS CDN');
}

function random6Digits() {
  const arr = new Uint32Array(1);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    arr[0] = Math.floor(Math.random() * 900000);
  }
  return String(100000 + (arr[0] % 900000));
}

export class NetRoom {
  constructor(callbacks = {}) {
    this.cb = callbacks; // { onStatus, onConnected, onInput, onSnapshot, onMeta, onClose }
    this.role = null; // 'host' | 'guest'
    this.roomCode = '';
    this.peer = null;
    this.conn = null;
    this.pc = null;
    this.dc = null;
    this.connected = false;
    this._gen = 0;
    this._hbTimer = null;
    this._iceGraceTimer = null;
    this._lastRxTs = 0;
    this._lastSnapSeq = -1;
    this._seenMatchIds = new Set();
    this._peerVersionOk = false;
    this._rxWindowTs = 0;
    this._rxCount = 0;
  }

  _emitStatus(msg, isError = false) {
    if (this.cb.onStatus) this.cb.onStatus(msg, isError);
  }

  resetMatchSync() {
    this._lastSnapSeq = -1;
  }

  notifyForeground() {
    this._lastRxTs = performance.now();
  }

  _stopTimers() {
    if (this._hbTimer) {
      clearInterval(this._hbTimer);
      this._hbTimer = null;
    }
    if (this._iceGraceTimer) {
      clearTimeout(this._iceGraceTimer);
      this._iceGraceTimer = null;
    }
  }

  _startHeartbeat() {
    this._stopTimers();
    this._lastRxTs = performance.now();
    this._hbTimer = setInterval(() => {
      if (!this.connected) return;
      this.send({ t: 'ping', ts: Date.now() });
      if (performance.now() - this._lastRxTs > 15000) {
        this._handleDisconnect('連線逾時（超過 15 秒無回應）');
      }
    }, 2000);
  }

  _handleDisconnect(reason = '對方已離開房間') {
    const wasConnected = this.connected;
    this.close();
    this._emitStatus(reason, true);
    if (wasConnected && this.cb.onClose) this.cb.onClose(reason);
  }

  close() {
    this._gen++;
    this._stopTimers();
    this.connected = false;
    this.roomCode = '';
    this._lastSnapSeq = -1;
    this._seenMatchIds.clear();
    this._peerVersionOk = false;
    this._rxCount = 0;
    const oldConn = this.conn;
    const oldPeer = this.peer;
    const oldDc = this.dc;
    const oldPc = this.pc;
    this.conn = null;
    this.peer = null;
    this.dc = null;
    this.pc = null;
    this.role = null;
    try { if (oldConn) oldConn.close(); } catch (_) {}
    try { if (oldPeer) oldPeer.destroy(); } catch (_) {}
    try { if (oldDc) oldDc.close(); } catch (_) {}
    try { if (oldPc) oldPc.close(); } catch (_) {}
  }

  async hostPeerRoom() {
    this.close();
    const gen = this._gen;
    this.role = 'host';
    this._emitStatus('正在載入連線模組並向信令伺服器申請房號...');

    let Peer;
    try {
      Peer = await loadPeerJS();
    } catch (err) {
      if (gen === this._gen) this._emitStatus(err.message, true);
      return '';
    }
    if (gen !== this._gen) return '';

    for (let attempt = 0; attempt < 5; attempt++) {
      if (gen !== this._gen) return '';
      const digits = random6Digits();
      try {
        const openedCode = await new Promise((resolve, reject) => {
          const peer = new Peer(ROOM_PREFIX + digits, { config: { iceServers: ICE_SERVERS } });
          let settled = false;
          const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            try { peer.destroy(); } catch (_) {}
            reject(new Error('信令伺服器連線逾時'));
          }, 8000);

          peer.on('open', () => {
            if (settled || gen !== this._gen) {
              clearTimeout(timer);
              try { peer.destroy(); } catch (_) {}
              return;
            }
            settled = true;
            clearTimeout(timer);
            this.peer = peer;
            this.roomCode = digits;

            peer.on('connection', (conn) => {
              if (this.peer !== peer || gen !== this._gen) return;
              if (this.conn) {
                try { conn.close(); } catch (_) {}
                return;
              }
              this.conn = conn;
              this._wirePeerConn(conn);
            });
            peer.on('disconnected', () => {
              if (this.peer !== peer || gen !== this._gen) return;
              // Keep live P2P DataChannel alive; only reconnect signaling if waiting in lobby
              if (!this.connected) {
                try { peer.reconnect(); } catch (_) {}
              }
            });
            peer.on('error', (err) => {
              if (this.peer !== peer || gen !== this._gen) return;
              if (this.connected) this._handleDisconnect(`連線中斷：${err.message || err.type}`);
              else this._emitStatus(`連線錯誤：${err.message || err.type}`, true);
            });
            resolve(digits);
          });

          peer.on('error', (err) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            try { peer.destroy(); } catch (_) {}
            const e = new Error(err.message || err.type || 'Peer 錯誤');
            e.peerType = err.type;
            reject(e);
          });
        });

        this._emitStatus(`房間已建立！請對手輸入房號：BDL-${openedCode}`);
        return `BDL-${openedCode}`;
      } catch (err) {
        if (err.peerType === 'unavailable-id' && attempt < 4) continue;
        if (gen === this._gen) this._emitStatus(`建房失敗：${err.message}`, true);
        return '';
      }
    }
    return '';
  }

  async joinPeerRoom(codeInput) {
    const clean = String(codeInput || '').toUpperCase().replace(/[^0-9]/g, '');
    if (clean.length !== 6) {
      this._emitStatus('請輸入 6 位數字房號（例如 BDL-123456）', true);
      return;
    }

    this.close();
    const gen = this._gen;
    this.role = 'guest';
    this.roomCode = clean;
    this._emitStatus(`正在加入房間 BDL-${clean}...`);

    try {
      const Peer = await loadPeerJS();
      if (gen !== this._gen) return;
      const peer = new Peer({ config: { iceServers: ICE_SERVERS } });
      this.peer = peer;

      peer.on('open', () => {
        if (this.peer !== peer || gen !== this._gen) return;
        const conn = peer.connect(ROOM_PREFIX + clean, { reliable: true });
        this.conn = conn;
        this._wirePeerConn(conn);
      });
      peer.on('disconnected', () => {
        if (this.peer !== peer || gen !== this._gen) return;
        if (!this.connected) {
          try { peer.reconnect(); } catch (_) {}
        }
      });
      peer.on('error', (err) => {
        if (this.peer !== peer || gen !== this._gen) return;
        this._emitStatus(`加入失敗：${err.message || err.type}`, true);
      });
    } catch (err) {
      if (gen === this._gen) this._emitStatus(err.message, true);
    }
  }

  _wirePeerConn(conn) {
    conn.on('open', () => {
      if (this.conn !== conn) return;
      this.connected = true;
      this._lastSnapSeq = -1;
      this._startHeartbeat();
      this._emitStatus(`已連線成功（${this.role === 'host' ? '房主 1P 藍方' : '訪客 2P 紅方'}）！`);
      if (this.cb.onConnected) this.cb.onConnected(this.role);
    });
    conn.on('data', (pkt) => {
      if (this.conn !== conn) return;
      this._handlePacket(pkt);
    });
    conn.on('error', (err) => {
      if (this.conn !== conn) return;
      this._handleDisconnect(`通道錯誤：${err?.message || '已斷線'}`);
    });
    conn.on('close', () => {
      if (this.conn !== conn) return;
      this._handleDisconnect('對方已離開房間');
    });
  }

  // ---- Zero-Server Manual WebRTC Offer / Answer Fallback ----
  async createManualOffer() {
    this.close();
    const gen = this._gen;
    this.role = 'host';
    this._emitStatus('正在產生手動 WebRTC 邀請碼（最多等待 5 秒蒐集網路位址）...');
    try {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      this.pc = pc;
      this._wirePeerConnectionEvents(pc);
      const dc = pc.createDataChannel('vote-brawl', { ordered: true });
      this.dc = dc;
      this._wireDataChannel(dc);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this._waitIce(pc, 5000);
      if (this.pc !== pc || gen !== this._gen) return '';
      this._emitStatus('已產生 VB1 邀請碼，請傳給 2P 貼上並回傳應答碼');
      return encodeSdpToken(pc.localDescription);
    } catch (err) {
      if (gen === this._gen) this._emitStatus(`建立邀請碼失敗：${err.message}`, true);
      return '';
    }
  }

  async acceptManualOffer(offerToken) {
    let desc;
    try {
      desc = decodeSdpToken(offerToken);
    } catch (err) {
      this._emitStatus(err.message || '邀請碼格式錯誤，請確認完整複製', true);
      return '';
    }
    if (!desc || desc.type !== 'offer' || typeof desc.sdp !== 'string') {
      this._emitStatus('這不是有效的邀請碼（type 需為 offer）', true);
      return '';
    }

    this.close();
    const gen = this._gen;
    this.role = 'guest';
    this._emitStatus('正在解析邀請碼並產生應答碼...');
    try {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      this.pc = pc;
      this._wirePeerConnectionEvents(pc);
      pc.ondatachannel = (ev) => {
        if (this.pc !== pc || gen !== this._gen) return;
        this.dc = ev.channel;
        this._wireDataChannel(this.dc);
      };
      await pc.setRemoteDescription(desc);
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      await this._waitIce(pc, 5000);
      if (this.pc !== pc || gen !== this._gen) return '';
      this._emitStatus('應答碼已產生，請傳回給房主貼上完成連線');
      return encodeSdpToken(pc.localDescription);
    } catch (err) {
      if (gen === this._gen) this._emitStatus(`建立應答碼失敗：${err.message}`, true);
      return '';
    }
  }

  async finishManualAnswer(answerToken) {
    const pc = this.pc;
    const gen = this._gen;
    if (!pc || this.role !== 'host') {
      this._emitStatus('請先產生邀請碼再貼上應答碼', true);
      return false;
    }
    let desc;
    try {
      desc = decodeSdpToken(answerToken);
    } catch (err) {
      this._emitStatus(err.message || '應答碼格式錯誤，請確認完整複製', true);
      return false;
    }
    if (!desc || desc.type !== 'answer' || typeof desc.sdp !== 'string') {
      this._emitStatus('這不是有效的應答碼（type 需為 answer）', true);
      return false;
    }
    try {
      await pc.setRemoteDescription(desc);
      if (this.pc !== pc || gen !== this._gen) return false;
      return true;
    } catch (err) {
      if (gen === this._gen) this._emitStatus(`套用應答碼失敗：${err.message}`, true);
      return false;
    }
  }

  _wirePeerConnectionEvents(pc) {
    const checkState = () => {
      if (this.pc !== pc) return;
      const st = pc.connectionState || pc.iceConnectionState;
      if (st === 'connected' || st === 'completed') {
        if (this._iceGraceTimer) {
          clearTimeout(this._iceGraceTimer);
          this._iceGraceTimer = null;
        }
      } else if (st === 'disconnected') {
        if (this.connected && !this._iceGraceTimer) {
          this._iceGraceTimer = setTimeout(() => {
            this._iceGraceTimer = null;
            if (this.pc === pc && this.connected) {
              this._handleDisconnect('WebRTC 連線訊號中斷超過 4 秒');
            }
          }, 4000);
        }
      } else if (st === 'failed' || st === 'closed') {
        if (this.connected) this._handleDisconnect(`WebRTC 連線中斷 (${st})`);
      }
    };
    pc.onconnectionstatechange = checkState;
    pc.oniceconnectionstatechange = checkState;
  }

  _waitIce(pc, timeoutMs = 5000) {
    return new Promise((resolve) => {
      if (pc.iceGatheringState === 'complete') return resolve();
      const t = setTimeout(resolve, timeoutMs);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(t);
          resolve();
        }
      };
    });
  }

  _wireDataChannel(dc) {
    dc.onopen = () => {
      if (this.dc !== dc) return;
      this.connected = true;
      this._lastSnapSeq = -1;
      this._startHeartbeat();
      this._emitStatus(`WebRTC 直連成功（${this.role === 'host' ? '房主 1P' : '訪客 2P'}）！`);
      if (this.cb.onConnected) this.cb.onConnected(this.role);
    };
    dc.onmessage = (ev) => {
      if (this.dc !== dc) return;
      try {
        this._handlePacket(JSON.parse(ev.data));
      } catch (_) {}
    };
    dc.onerror = () => {
      if (this.dc !== dc) return;
      this._handleDisconnect('WebRTC 資料通道錯誤');
    };
    dc.onclose = () => {
      if (this.dc !== dc) return;
      this._handleDisconnect('WebRTC 連線已中斷');
    };
  }

  send(pkt) {
    if (!this.connected) {
      if (pkt?.t === 'meta') this._emitStatus('尚未建立連線，無法傳送對戰設定', true);
      return false;
    }
    try {
      if (this.conn && this.conn.open) {
        this.conn.send(pkt);
        return true;
      }
      if (this.dc && this.dc.readyState === 'open') {
        this.dc.send(JSON.stringify(pkt));
        return true;
      }
    } catch (err) {
      if (pkt?.t === 'meta') this._emitStatus(`傳送設定失敗：${err.message}`, true);
      return false;
    }
    if (pkt?.t === 'meta') this._emitStatus('通道尚未開啟，傳送對戰設定失敗', true);
    return false;
  }

  _handlePacket(pkt) {
    if (!isPlainObj(pkt)) return;

    const now = performance.now();
    if (now - this._rxWindowTs > 1000) {
      this._rxWindowTs = now;
      this._rxCount = 0;
    }
    if (++this._rxCount > 120) return; // Per-second packet rate limit

    this._lastRxTs = now;

    if (pkt.t === 'ping') {
      this.send({ t: 'pong', ts: Number(pkt.ts) || 0 });
      return;
    }
    if (pkt.t === 'pong') return;

    if (pkt.t === 'meta') {
      if (pkt.proto !== NET_PROTO_VERSION || pkt.v !== APP_VERSION) {
        this._peerVersionOk = false;
        this._emitStatus(`版本或協定不符（對方 ${pkt.v || '未知'} / 本機 ${APP_VERSION}），請雙方重新整理！`, true);
        return;
      }
      this._peerVersionOk = true;
      const clean = {
        v: pkt.v,
        proto: pkt.proto,
        profile: pkt.profile ? sanitizeProfile(pkt.profile) : null,
        stageId: typeof pkt.stageId === 'string' ? pkt.stageId : null,
        startMatch: Boolean(pkt.startMatch),
        matchId: typeof pkt.matchId === 'string' ? pkt.matchId.slice(0, 32) : ''
      };
      if (clean.startMatch) {
        if (!clean.matchId || this._seenMatchIds.has(clean.matchId)) return;
        this._seenMatchIds.add(clean.matchId);
        this._lastSnapSeq = -1; // Reset snapshot sequence for rematch!
      }
      this.cb.onMeta?.(clean);
      return;
    }

    if (!this._peerVersionOk) return;

    if (pkt.t === 'input') {
      const num = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);
      this.cb.onInput?.({
        dx: num(pkt.dx),
        dz: num(pkt.dz),
        atk: Boolean(pkt.atk),
        civ: Boolean(pkt.civ),
        head: Boolean(pkt.head),
        ult: Boolean(pkt.ult),
        conv: Boolean(pkt.conv),
        item: Boolean(pkt.item),
        ts: now
      });
      return;
    }

    if (pkt.t === 'snap') {
      const s = pkt.s;
      const numIn = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
      const leaderOk = (l) => (
        isPlainObj(l) &&
        numIn(l.x, -60, 60) && numIn(l.z, -60, 60) &&
        numIn(l.hp, 0, 9999) && numIn(l.maxHp, 1, 9999)
      );
      const voterOk = (v) => (
        isPlainObj(v) &&
        ['blue', 'red', 'neutral'].includes(v.team) &&
        numIn(v.x, -60, 60) && numIn(v.z, -60, 60) &&
        numIn(v.hp, 0, 9999)
      );
      const arrOk = (arr, maxLen, itemCheck) => (
        arr === undefined || (Array.isArray(arr) && arr.length <= maxLen && arr.every(itemCheck))
      );

      if (
        !isPlainObj(s) ||
        !numIn(s.seq, 0, 1e7) ||
        !Array.isArray(s.voters) || s.voters.length > 64 || !s.voters.every(voterOk) ||
        !isPlainObj(s.leaders) || !leaderOk(s.leaders.blue) || !leaderOk(s.leaders.red) ||
        !arrOk(s.projectiles, 256, (p) => isPlainObj(p) && numIn(p.x, -80, 80) && numIn(p.z, -80, 80)) ||
        !arrOk(s.zones, 64, (z) => isPlainObj(z) && numIn(z.x, -80, 80) && numIn(z.z, -80, 80)) ||
        !arrOk(s.airdrops, 32, (d) => isPlainObj(d) && numIn(d.x, -80, 80) && numIn(d.z, -80, 80)) ||
        (s.bannerText !== undefined && (typeof s.bannerText !== 'string' || s.bannerText.length > 200))
      ) return;

      if (s.seq <= this._lastSnapSeq) return;
      this._lastSnapSeq = s.seq;
      this.cb.onSnapshot?.(pkt);
    }
  }
}
