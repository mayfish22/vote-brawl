// ============================================================================
// Free P2P Room-Code Networking (PeerJS lazy-loaded WebRTC + Manual WebRTC Fallback)
// Zero external calls unless user explicitly chooses Online Room mode.
// ============================================================================

const PEERJS_CDN = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const ROOM_PREFIX = 'vote-brawl-bdl-';

function loadPeerJS() {
  if (window.Peer) return Promise.resolve(window.Peer);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = PEERJS_CDN;
    s.async = true;
    s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error('PeerJS 載入失敗')));
    s.onerror = () => reject(new Error('無法連線至 PeerJS 免費信令伺服器（可改用下方手動連線碼）'));
    document.head.appendChild(s);
  });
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
  }

  _emitStatus(msg, isError = false) {
    if (this.cb.onStatus) this.cb.onStatus(msg, isError);
  }

  close() {
    this.connected = false;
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
    this.role = 'host';
    const digits = String(Math.floor(1000 + Math.random() * 9000));
    this.roomCode = digits;
    this._emitStatus(`正在建立免費房號 BDL-${digits}...`);
    try {
      const Peer = await loadPeerJS();
      this.peer = new Peer(ROOM_PREFIX + digits);
      this.peer.on('open', () => {
        this._emitStatus(`房間已建立！請對手輸入房號：BDL-${digits}`);
      });
      this.peer.on('connection', (conn) => {
        this.conn = conn;
        this._wirePeerConn(conn);
      });
      this.peer.on('error', (err) => {
        this._emitStatus(`連線錯誤：${err.message || err.type}`, true);
      });
    } catch (err) {
      this._emitStatus(err.message, true);
    }
    return `BDL-${digits}`;
  }

  async joinPeerRoom(codeInput) {
    this.close();
    this.role = 'guest';
    const clean = String(codeInput || '').toUpperCase().replace(/[^0-9]/g, '').slice(0, 4);
    if (clean.length !== 4) {
      this._emitStatus('請輸入 4 位數字房號（例如 1234 或 BDL-1234）', true);
      return;
    }
    this.roomCode = clean;
    this._emitStatus(`正在加入房間 BDL-${clean}...`);
    try {
      const Peer = await loadPeerJS();
      this.peer = new Peer();
      this.peer.on('open', () => {
        const conn = this.peer.connect(ROOM_PREFIX + clean, { reliable: false });
        this.conn = conn;
        this._wirePeerConn(conn);
      });
      this.peer.on('error', (err) => {
        this._emitStatus(`加入失敗：${err.message || err.type}`, true);
      });
    } catch (err) {
      this._emitStatus(err.message, true);
    }
  }

  _wirePeerConn(conn) {
    conn.on('open', () => {
      this.connected = true;
      this._emitStatus(`已連線成功（${this.role === 'host' ? '房主 1P 藍方' : '訪客 2P 紅方'}）！`);
      if (this.cb.onConnected) this.cb.onConnected(this.role);
    });
    conn.on('data', (pkt) => this._handlePacket(pkt));
    conn.on('close', () => {
      this.connected = false;
      this._emitStatus('對方已離開房間', true);
      if (this.cb.onClose) this.cb.onClose();
    });
  }

  // ---- Zero-Server Manual WebRTC Offer / Answer Fallback ----
  async createManualOffer() {
    this.close();
    this.role = 'host';
    this._emitStatus('正在產生手動 WebRTC 邀請碼...');
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    this.pc = pc;
    const dc = pc.createDataChannel('vote-brawl');
    this.dc = dc;
    this._wireDataChannel(dc);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this._waitIce(pc);
    this._emitStatus('已產生邀請碼，請傳給 2P 貼上並回傳應答碼');
    return btoa(unescape(encodeURIComponent(JSON.stringify(pc.localDescription))));
  }

  async acceptManualOffer(offerB64) {
    this.close();
    this.role = 'guest';
    this._emitStatus('正在解析邀請碼並產生應答碼...');
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    this.pc = pc;
    pc.ondatachannel = (ev) => {
      this.dc = ev.channel;
      this._wireDataChannel(this.dc);
    };
    const desc = JSON.parse(decodeURIComponent(escape(atob(offerB64.trim()))));
    await pc.setRemoteDescription(desc);
    const ans = await pc.createAnswer();
    await pc.setLocalDescription(ans);
    await this._waitIce(pc);
    this._emitStatus('應答碼已產生，請傳回給房主貼上完成連線');
    return btoa(unescape(encodeURIComponent(JSON.stringify(pc.localDescription))));
  }

  async finishManualAnswer(answerB64) {
    if (!this.pc) throw new Error('請先產生邀請碼');
    const desc = JSON.parse(decodeURIComponent(escape(atob(answerB64.trim()))));
    await this.pc.setRemoteDescription(desc);
  }

  _waitIce(pc) {
    return new Promise((resolve) => {
      if (pc.iceGatheringState === 'complete') return resolve();
      const t = setTimeout(resolve, 1800);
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
      this._emitStatus(`WebRTC 直連成功（${this.role === 'host' ? '房主 1P' : '訪客 2P'}）！`);
      if (this.cb.onConnected) this.cb.onConnected(this.role);
    };
    dc.onmessage = (ev) => {
      try {
        this._handlePacket(JSON.parse(ev.data));
      } catch (_) {}
    };
    dc.onclose = () => {
      this.connected = false;
      this._emitStatus('WebRTC 連線已中斷', true);
      if (this.cb.onClose) this.cb.onClose();
    };
  }

  send(pkt) {
    if (!this.connected) return;
    try {
      if (this.conn && this.conn.open) {
        this.conn.send(pkt);
      } else if (this.dc && this.dc.readyState === 'open') {
        this.dc.send(JSON.stringify(pkt));
      }
    } catch (_) {}
  }

  _handlePacket(pkt) {
    if (!pkt || typeof pkt !== 'object') return;
    if (pkt.t === 'input' && this.cb.onInput) this.cb.onInput(pkt);
    else if (pkt.t === 'snap' && this.cb.onSnapshot) this.cb.onSnapshot(pkt);
    else if (pkt.t === 'meta' && this.cb.onMeta) this.cb.onMeta(pkt);
  }
}
