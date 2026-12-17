// ============================================================================
// Free P2P Room-Code Networking (PeerJS WebRTC + Manual WebRTC Fallback)
// Hardened: reliable channel, schema validation, 6-digit retry, heartbeat,
// dual-CDN timeout, generation race guard, TextEncoder VB1. SDP encoding.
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

export function sanitizeProfile(p) {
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

  const civId = CIVILIANS[p?.civId] ? p.civId : 'boy';
  const loadout = {};
  for (const slot of ['head', 'top', 'bottom', 'shoes']) {
    const sid = p?.loadout?.[slot];
    loadout[slot] = EQUIP_SETS[sid] ? sid : 'veg';
  }

  let squad = [];
  if (Array.isArray(p?.squad) && p.squad.length > 0) {
    squad = p.squad.slice(0, VOTER_COUNT).map((id) => (CIVILIANS[id] ? id : 'boy'));
  }
  while (squad.length < VOTER_COUNT) {
    squad.push(DEFAULT_BLUE_SQUAD[squad.length] || CIVILIAN_ORDER[0]);
  }

  return {
    skinIdx,
    face,
    civId,
    loadout,
    squad,
    winQuote: String(p?.winQuote || '').slice(0, 60),
    loseQuote: String(p?.loseQuote || '').slice(0, 60)
  };
}

export function encodeSdpToken(desc) {
  const json = JSON.stringify(desc);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return 'VB1.' + b64url;
}

export function decodeSdpToken(token) {
  const trimmed = String(token || '').trim();
  if (!trimmed.startsWith('VB1.')) {
    throw new Error('連線碼格式不正確或版本過舊（需為 VB1. 開頭）');
  }
  let b64 = trimmed.slice(4).replace(/-/g, '+').replace(/_/g, '/');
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
    this._lastRxTs = 0;
    this._lastSnapSeq = -1;
    this._seenMatchIds = new Set();
  }

  _emitStatus(msg, isError = false) {
    if (this.cb.onStatus) this.cb.onStatus(msg, isError);
  }

  _stopHeartbeat() {
    if (this._hbTimer) {
      clearInterval(this._hbTimer);
      this._hbTimer = null;
    }
  }

  _startHeartbeat() {
    this._stopHeartbeat();
    this._lastRxTs = performance.now();
    this._hbTimer = setInterval(() => {
      if (!this.connected) return;
      this.send({ t: 'ping', ts: Date.now() });
      if (performance.now() - this._lastRxTs > 6000) {
        this._handleDisconnect('連線逾時（超過 6 秒無回應）');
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
    this._stopHeartbeat();
    this.connected = false;
    this.roomCode = '';
    this._lastSnapSeq = -1;
    this._seenMatchIds.clear();
    try { if (this.conn) this.conn.close(); } catch (_) {}
    try { if (this.peer) this.peer.destroy(); } catch (_) {}
    try { if (this.dc) this.dc.close(); } catch (_) {}
    try { if (this.pc) this.pc.close(); } catch (_) {}
    this.conn = null;
    this.peer = null;
    this.dc = null;
    this.pc = null;
    this.role = null;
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
          const peer = new Peer(ROOM_PREFIX + digits);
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
              if (this.conn) {
                try { conn.close(); } catch (_) {}
                return;
              }
              this.conn = conn;
              this._wirePeerConn(conn);
            });
            peer.on('disconnected', () => {
              if (this.connected) this._handleDisconnect('與信令伺服器斷線');
            });
            peer.on('error', (err) => {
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
      const peer = new Peer();
      this.peer = peer;

      peer.on('open', () => {
        if (gen !== this._gen) return;
        const conn = peer.connect(ROOM_PREFIX + clean, { reliable: true });
        this.conn = conn;
        this._wirePeerConn(conn);
      });
      peer.on('disconnected', () => {
        if (this.connected) this._handleDisconnect('與信令伺服器斷線');
      });
      peer.on('error', (err) => {
        if (gen !== this._gen) return;
        this._emitStatus(`加入失敗：${err.message || err.type}`, true);
      });
    } catch (err) {
      if (gen === this._gen) this._emitStatus(err.message, true);
    }
  }

  _wirePeerConn(conn) {
    conn.on('open', () => {
      this.connected = true;
      this._lastSnapSeq = -1;
      this._startHeartbeat();
      this._emitStatus(`已連線成功（${this.role === 'host' ? '房主 1P 藍方' : '訪客 2P 紅方'}）！`);
      if (this.cb.onConnected) this.cb.onConnected(this.role);
    });
    conn.on('data', (pkt) => this._handlePacket(pkt));
    conn.on('error', (err) => {
      this._handleDisconnect(`通道錯誤：${err?.message || '已斷線'}`);
    });
    conn.on('close', () => {
      this._handleDisconnect('對方已離開房間');
    });
  }

  // ---- Zero-Server Manual WebRTC Offer / Answer Fallback ----
  async createManualOffer() {
    this.close();
    const gen = this._gen;
    this.role = 'host';
    this._emitStatus('正在產生手動 WebRTC 邀請碼（最多等待 5 秒蒐集網路位址）...');
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc = pc;
    this._wirePeerConnectionEvents(pc);
    const dc = pc.createDataChannel('vote-brawl', { ordered: true });
    this.dc = dc;
    this._wireDataChannel(dc);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this._waitIce(pc, 5000);
    if (gen !== this._gen) return '';
    this._emitStatus('已產生 VB1 邀請碼，請傳給 2P 貼上並回傳應答碼');
    return encodeSdpToken(pc.localDescription);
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
        this.dc = ev.channel;
        this._wireDataChannel(this.dc);
      };
      await pc.setRemoteDescription(desc);
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      await this._waitIce(pc, 5000);
      if (gen !== this._gen) return '';
      this._emitStatus('應答碼已產生，請傳回給房主貼上完成連線');
      return encodeSdpToken(pc.localDescription);
    } catch (err) {
      this._emitStatus(`建立應答碼失敗：${err.message}`, true);
      return '';
    }
  }

  async finishManualAnswer(answerToken) {
    if (!this.pc || this.role !== 'host') {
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
      await this.pc.setRemoteDescription(desc);
      return true;
    } catch (err) {
      this._emitStatus(`套用應答碼失敗：${err.message}`, true);
      return false;
    }
  }

  _wirePeerConnectionEvents(pc) {
    const checkState = () => {
      const st = pc.connectionState || pc.iceConnectionState;
      if (st === 'failed' || st === 'disconnected' || st === 'closed') {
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
      this.connected = true;
      this._lastSnapSeq = -1;
      this._startHeartbeat();
      this._emitStatus(`WebRTC 直連成功（${this.role === 'host' ? '房主 1P' : '訪客 2P'}）！`);
      if (this.cb.onConnected) this.cb.onConnected(this.role);
    };
    dc.onmessage = (ev) => {
      try {
        this._handlePacket(JSON.parse(ev.data));
      } catch (_) {}
    };
    dc.onerror = () => {
      this._handleDisconnect('WebRTC 資料通道錯誤');
    };
    dc.onclose = () => {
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
    }
    return false;
  }

  _handlePacket(pkt) {
    if (!pkt || typeof pkt !== 'object' || Array.isArray(pkt)) return;
    this._lastRxTs = performance.now();

    if (pkt.t === 'ping') {
      this.send({ t: 'pong', ts: Number(pkt.ts) || 0 });
      return;
    }
    if (pkt.t === 'pong') return;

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
        ts: performance.now()
      });
      return;
    }

    if (pkt.t === 'snap') {
      const s = pkt.s;
      if (
        !s || typeof s !== 'object' ||
        !Array.isArray(s.voters) || s.voters.length > 64 ||
        !s.leaders || typeof s.leaders.blue !== 'object' || typeof s.leaders.red !== 'object'
      ) return;
      const seq = Number(s.seq);
      if (Number.isFinite(seq)) {
        if (seq <= this._lastSnapSeq) return; // drop stale out-of-order snapshot
        this._lastSnapSeq = seq;
      }
      this.cb.onSnapshot?.(pkt);
      return;
    }

    if (pkt.t === 'meta') {
      if (pkt.proto !== NET_PROTO_VERSION || pkt.v !== APP_VERSION) {
        this._emitStatus(`版本或協定不符（對方 ${pkt.v || '未知'} / 本機 ${APP_VERSION}），請雙方重新整理！`, true);
        return;
      }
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
      }
      this.cb.onMeta?.(clean);
    }
  }
}
