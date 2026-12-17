// ============================================================================
// Three.js r170 3D Taiwanese Stage Engine for 《投票冰的啦》(Vote Brawl)
// P1-8/P1-9/P2-1..6/P2-10: WebGL recovery, naturalWidth guards, no mipmaps on
// standees, pooled projectiles, depthWrite:false, dt-independent lerp, font ready.
// ============================================================================

import * as THREE from './vendor/three.module.min.js';
import {
  WORLD_W,
  WORLD_D,
  HALF_W,
  HALF_D,
  BLUE_SPAWN_X,
  RED_SPAWN_X,
  STAGES
} from './config.js';
import { PaperDollRenderer } from './paperDoll.js';

function disposeObject(obj) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    }
  });
}

function makeFallbackStandeeTex(label, colorHex = '#38bdf8') {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.arc(80, 74, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.font = '900 22px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(String(label || '選民').slice(0, 4), 80, 74);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function makeFloorTexture(stageId, maxAniso = 4) {
  const cw = 1536;
  const ch = 512;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d');

  const toPxX = (x) => ((x + HALF_W) / WORLD_W) * cw;
  const toPxZ = (z) => ((z + HALF_D) / WORLD_D) * ch;

  if (stageId === 'legislature') {
    ctx.fillStyle = '#4c141c';
    ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.lineWidth = 4;
    for (let r = 120; r <= 520; r += 95) {
      ctx.beginPath();
      ctx.ellipse(cw * 0.5, ch * 0.5, r * 1.4, r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.beginPath();
    ctx.ellipse(cw * 0.5, ch * 0.5, 125, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 5;
    ctx.stroke();
  } else if (stageId === 'polling') {
    ctx.fillStyle = '#1f4d3f';
    ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 5;
    ctx.strokeRect(36, 26, cw - 72, ch - 52);
    ctx.beginPath();
    ctx.moveTo(cw * 0.5, 26);
    ctx.lineTo(cw * 0.5, ch - 26);
    ctx.stroke();

    ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cw * 0.5, ch * 0.5, 130, 92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (stageId === 'rally') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 2;
    for (let x = 0; x < cw; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(220, 38, 38, 0.28)';
    ctx.fillRect(0, ch * 0.34, cw, ch * 0.32);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, ch * 0.34, cw, ch * 0.32);
  } else {
    ctx.fillStyle = '#172030';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, cw, 38);
    ctx.fillRect(0, ch - 38, cw, 38);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, ch * 0.49); ctx.lineTo(cw, ch * 0.49);
    ctx.moveTo(0, ch * 0.51); ctx.lineTo(cw, ch * 0.51);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.setLineDash([28, 24]);
    ctx.lineWidth = 3;
    for (const ratio of [0.26, 0.74]) {
      ctx.beginPath();
      ctx.moveTo(0, ch * ratio);
      ctx.lineTo(cw, ch * ratio);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
    for (let z = 54; z < ch - 60; z += 36) {
      ctx.fillRect(toPxX(-3), z, 28, 16);
      ctx.fillRect(toPxX(2), z, 28, 16);
    }
  }

  const drawPad = (wx, col) => {
    const px = toPxX(wx);
    const pz = toPxZ(0);
    const g = ctx.createRadialGradient(px, pz, 12, px, pz, 110);
    g.addColorStop(0, col + '77');
    g.addColorStop(1, col + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, pz, 110, 0, Math.PI * 2);
    ctx.fill();
  };
  drawPad(BLUE_SPAWN_X, '#38bdf8');
  drawPad(RED_SPAWN_X, '#fb7185');

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeSignTex(text, bg, border, fg = '#fef08a', w = 320, h = 96) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.font = '900 32px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export class Scene3D {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.contextLost = false;
    this.failed = false;

    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (err) {
      this.failed = true;
      throw err;
    }

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = false;
    this.maxAniso = this.renderer.capabilities?.getMaxAnisotropy?.() || 4;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.5, 220);

    this.ambient = new THREE.AmbientLight(0xffffff, 0.92);
    this.scene.add(this.ambient);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 0.85);
    this.dirLight.position.set(12, 34, 22);
    this.scene.add(this.dirLight);

    this.stageGroup = new THREE.Group();
    this.unitGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.stageGroup, this.unitGroup, this.fxGroup);

    this.leaderMeshes = {};
    this.voterMeshes = new Map();
    this.airdropMeshes = new Map();
    this.projMeshes = new Map();
    this.projPool = { sphere: [], beam: [] };
    this.sharedProjGeo = {
      sphere: new THREE.SphereGeometry(1, 10, 10),
      beam: new THREE.BoxGeometry(2.4, 0.7, 0.9)
    };
    this.zoneMeshes = new Map();
    this.stageDynamic = {};

    this.camX = 0;
    this.currentStageId = '';

    // Context lost/restored resilience
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      if (this.opts.onContextLost) this.opts.onContextLost();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      const st = this.currentStageId || 'rally';
      this.clearUnits();
      this.setStage(st, true);
      if (this.opts.onContextRestored) this.opts.onContextRestored();
    });

    // ResizeObserver & DPR change listener for monitor drag / mobile URL bar resize
    const parent = this.canvas.parentElement;
    if (parent && typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(parent);
    }
    this._watchDpr();

    // Re-bake signage once Google Font loads
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!this.failed && !this.contextLost && this.currentStageId) {
          this.setStage(this.currentStageId, true);
        }
      }).catch(() => {});
    }

    this.resize();
  }

  _watchDpr() {
    if (typeof window.matchMedia !== 'function') return;
    if (this._dprMq && this._dprCb) {
      this._dprMq.removeEventListener?.('change', this._dprCb);
    }
    this._dprMq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    this._dprCb = () => {
      this.resize();
      this._watchDpr();
    };
    this._dprMq.addEventListener?.('change', this._dprCb);
  }

  resize() {
    if (this.failed || !this.renderer) return;
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.fov = aspect < 1.0 ? 58 : aspect < 1.4 ? 50 : 42;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  setStage(stageId, force = false) {
    if (this.failed) return;
    const st = STAGES[stageId] || STAGES.legislature;
    if (!force && this.currentStageId === st.id && this.stageGroup.children.length > 0) {
      return;
    }
    this.currentStageId = st.id;

    while (this.stageGroup.children.length > 0) {
      const ch = this.stageGroup.children[0];
      this.stageGroup.remove(ch);
      disposeObject(ch);
    }
    this.stageDynamic = {};

    this.scene.background = new THREE.Color(st.skyHex);
    this.scene.fog = new THREE.Fog(st.skyHex, 48, 125);
    this.ambient.color.setHex(st.ambient);

    const floorTex = makeFloorTexture(st.id, this.maxAniso);
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88, metalness: 0.08 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W + 10, WORLD_D + 6), floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.stageGroup.add(floor);

    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_W + 12, 1.4, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 })
    );
    backWall.position.set(0, 0.7, -HALF_D - 1.2);
    this.stageGroup.add(backWall);

    this._buildCampaignTruck(BLUE_SPAWN_X - 4.2, 0, 'blue');
    this._buildCampaignTruck(RED_SPAWN_X + 4.2, 0, 'red');

    if (st.id === 'legislature') this._buildLegislature();
    else if (st.id === 'polling') this._buildPolling();
    else if (st.id === 'rally') this._buildRally();
    else this._buildKetagalan();

    try {
      this.renderer.compile(this.scene, this.camera);
    } catch (_) {}
  }

  _buildCampaignTruck(x, z, team) {
    const g = new THREE.Group();
    const isBlue = team === 'blue';
    const col = isBlue ? 0x0284c7 : 0xe11d48;
    const ledCol = isBlue ? 0x38bdf8 : 0xfb7185;

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.2, 3.2),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
    );
    cab.position.set(isBlue ? 1.5 : -1.5, 1.4, 0);
    g.add(cab);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 3.0, 3.5),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
    );
    body.position.set(isBlue ? -1.4 : 1.4, 1.9, 0);
    g.add(body);

    const ledTex = makeSignTex(isBlue ? '藍方戰車' : '紅方戰車', '#0f172a', isBlue ? '#38bdf8' : '#fb7185', '#fef08a', 256, 80);
    const ledMat = new THREE.MeshBasicMaterial({ map: ledTex });
    const ledSign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.4), ledMat);
    ledSign.position.set(isBlue ? -1.4 : 1.4, 2.3, 1.82);
    g.add(ledSign);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 10, 10),
      new THREE.MeshBasicMaterial({ color: ledCol })
    );
    beacon.position.set(0, 3.8, 0);
    g.add(beacon);

    g.position.set(x, 0, z - 2.2);
    this.stageGroup.add(g);
    this.stageDynamic[team + 'Beacon'] = beacon;
  }

  _buildLegislature() {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_W + 6, 12, 1),
      new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.75 })
    );
    wall.position.set(0, 6, -HALF_D - 2.4);
    this.stageGroup.add(wall);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 3.2),
      new THREE.MeshBasicMaterial({ map: makeSignTex('立法院議場・記名表決中', '#0f172a', '#fbbf24', '#fef08a', 512, 110) })
    );
    sign.position.set(0, 7.6, -HALF_D - 1.8);
    this.stageGroup.add(sign);

    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5, 4.0, 0.55, 24),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5 })
    );
    podium.position.set(0, 0.25, 0);
    this.stageGroup.add(podium);

    const mic = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.6 })
    );
    mic.position.set(0, 1.4, -2.5);
    this.stageGroup.add(mic);

    for (let x = -28; x <= 28; x += 14) {
      if (Math.abs(x) < 6) continue;
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 1.4, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 })
      );
      desk.position.set(x, 0.7, -HALF_D + 1.4);
      this.stageGroup.add(desk);
    }
  }

  _buildPolling() {
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_W + 4, 0.8, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155 })
    );
    roof.position.set(0, 10.5, -HALF_D + 2);
    this.stageGroup.add(roof);

    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 2.8),
      new THREE.MeshBasicMaterial({ map: makeSignTex('第 11 投開票所・請保持30cm', '#1e3a8a', '#facc15', '#fff', 512, 100) })
    );
    banner.position.set(0, 7.6, -HALF_D - 0.5);
    this.stageGroup.add(banner);

    for (const bx of [-18, 18]) {
      const booth = new THREE.Group();
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 4.0, 3.8),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.4 })
      );
      frame.position.y = 2.0;
      booth.add(frame);
      const top = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 1.0),
        new THREE.MeshBasicMaterial({ map: makeSignTex('圈票處(隱身)', '#0f172a', '#60a5fa', '#bae6fd', 256, 64) })
      );
      top.position.set(0, 4.4, 0);
      booth.add(top);
      booth.position.set(bx, 0, -2.5);
      this.stageGroup.add(booth);
    }

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.6, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 })
    );
    box.position.set(0, 1.3, 0);
    this.stageGroup.add(box);
  }

  _buildRally() {
    const stageWall = new THREE.Mesh(
      new THREE.BoxGeometry(22, 9.5, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 })
    );
    stageWall.position.set(0, 4.75, -HALF_D - 1.5);
    this.stageGroup.add(stageWall);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 3.8),
      new THREE.MeshBasicMaterial({ map: makeSignTex('🔥 夜市造勢大會・凍蒜！🔥', '#7f1d1d', '#fde047', '#fef08a', 512, 110) })
    );
    sign.position.set(0, 6.8, -HALF_D - 0.8);
    this.stageGroup.add(sign);

    const bulbColors = [0xfacc15, 0xfb7185, 0x38bdf8, 0x4ade80];
    const bulbs = [];
    for (let x = -34; x <= 34; x += 5) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 8, 8),
        new THREE.MeshBasicMaterial({ color: bulbColors[Math.abs(x) % bulbColors.length] })
      );
      m.position.set(x, 8.2 + Math.sin(x * 0.25) * 0.4, -HALF_D + 1.2);
      this.stageGroup.add(m);
      bulbs.push(m);
    }
    this.stageDynamic.bulbs = bulbs;

    for (const cx of [-14, 14]) {
      const cart = new THREE.Group();
      const cartBody = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 2.2, 2.4),
        new THREE.MeshStandardMaterial({ color: 0xea580c })
      );
      cartBody.position.y = 1.1;
      cart.add(cartBody);
      const cartSign = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 1.0),
        new THREE.MeshBasicMaterial({ map: makeSignTex('大腸包小腸・冬瓜茶', '#431407', '#fdba74', '#fef08a', 256, 64) })
      );
      cartSign.position.set(0, 3.2, 0.2);
      cart.add(cartSign);
      cart.position.set(cx, 0, -HALF_D + 2.2);
      this.stageGroup.add(cart);
    }

    for (const sx of [-24, -8, 8, 24]) {
      const stool = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.78, 0.9, 10),
        new THREE.MeshStandardMaterial({ color: 0xef4444 })
      );
      stool.position.set(sx, 0.45, -HALF_D + 2.8);
      this.stageGroup.add(stool);
    }
  }

  _buildKetagalan() {
    const office = new THREE.Mesh(
      new THREE.BoxGeometry(26, 9, 2),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.7 })
    );
    office.position.set(0, 4.5, -HALF_D - 2.6);
    this.stageGroup.add(office);

    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 16, 2.4),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 })
    );
    tower.position.set(0, 8, -HALF_D - 2.4);
    this.stageGroup.add(tower);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 2.8),
      new THREE.MeshBasicMaterial({ map: makeSignTex('凱達格蘭大道・決戰戰車', '#0f172a', '#38bdf8', '#fef08a', 512, 100) })
    );
    sign.position.set(0, 12.2, -HALF_D - 1.0);
    this.stageGroup.add(sign);

    const floatGroup = new THREE.Group();
    const fBase = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 1.8, 3.0),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
    );
    fBase.position.y = 0.9;
    floatGroup.add(fBase);
    const fSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.3),
      new THREE.MeshBasicMaterial({ map: makeSignTex('搶救選票宣傳車', '#1e293b', '#fde047', '#fff', 256, 72) })
    );
    fSign.position.set(0, 2.6, 0);
    floatGroup.add(fSign);
    this.stageGroup.add(floatGroup);
    this.stageDynamic.campaignFloat = floatGroup;

    const droneRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.4, 28),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false })
    );
    droneRing.rotation.x = -Math.PI / 2;
    droneRing.position.set(0, 0.08, 0);
    this.stageGroup.add(droneRing);
    this.stageDynamic.droneRing = droneRing;

    const bars = [];
    for (const bx of [-14, 14]) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 2.0, 7.0),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5 })
      );
      bar.position.set(bx, 1.0, 0);
      this.stageGroup.add(bar);
      bars.push(bar);
    }
    this.stageDynamic.barricades = bars;
  }

  _makeStandeeMesh(tex, scaleW = 4.4, scaleH = 4.4) {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(scaleW, scaleH), mat);
    mesh.position.y = scaleH * 0.48;
    return mesh;
  }

  _acquireProjMesh(shape) {
    const kind = shape === 'beam' ? 'beam' : 'sphere';
    const pool = this.projPool[kind];
    if (pool.length > 0) {
      const m = pool.pop();
      m.visible = true;
      return m;
    }
    const mat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const mesh = new THREE.Mesh(this.sharedProjGeo[kind], mat);
    mesh.userData.sharedGeo = true;
    mesh.userData.kind = kind;
    this.fxGroup.add(mesh);
    return mesh;
  }

  _releaseProjMesh(m) {
    m.visible = false;
    const kind = m.userData.kind || 'sphere';
    if (this.projPool[kind].length < 40) {
      this.projPool[kind].push(m);
    } else {
      this.fxGroup.remove(m);
      m.material.dispose();
    }
  }

  syncWorld(state, assets, nowSec, dt = 0.016) {
    if (this.failed || this.contextLost) return;

    // 1. Framerate-independent camera follow
    let targetCamX = 0;
    if (state.mode === 'vs_2p' && state.leaders.blue && state.leaders.red) {
      targetCamX = (state.leaders.blue.x + state.leaders.red.x) * 0.5;
    } else {
      const localTeam = state.localTeam || 'blue';
      const l = state.leaders[localTeam];
      if (l) targetCamX = l.x;
    }
    targetCamX = Math.max(-22, Math.min(22, targetCamX));
    const lerpAlpha = 1 - Math.exp(-Math.max(0.001, dt) * 7.5);
    this.camX += (targetCamX - this.camX) * lerpAlpha;

    const camDist = this.camera.aspect < 1.0 ? 34 : 26;
    const camY = this.camera.aspect < 1.0 ? 19.5 : 14.5;
    this.camera.position.set(this.camX, camY, camDist);
    this.camera.lookAt(this.camX, 1.4, 0);

    // 2. Stage dynamic animations
    if (this.stageDynamic.blueBeacon) {
      this.stageDynamic.blueBeacon.scale.setScalar(1 + Math.sin(nowSec * 6) * 0.15);
    }
    if (this.stageDynamic.redBeacon) {
      this.stageDynamic.redBeacon.scale.setScalar(1 + Math.cos(nowSec * 6) * 0.15);
    }
    if (this.stageDynamic.bulbs) {
      this.stageDynamic.bulbs.forEach((b, i) => {
        b.scale.setScalar(state.rallyFever ? 1.45 + Math.sin(nowSec * 14 + i) * 0.35 : 1.0);
      });
    }
    if (this.stageDynamic.campaignFloat && state.ketagalan) {
      this.stageDynamic.campaignFloat.position.set(state.ketagalan.floatX, 0, -3.5);
    }
    if (this.stageDynamic.droneRing && state.ketagalan) {
      this.stageDynamic.droneRing.position.set(state.ketagalan.droneX, 0.08, state.ketagalan.droneZ);
    }
    if (this.stageDynamic.barricades && state.ketagalan) {
      const yPos = state.ketagalan.barricadeUp ? 1.0 : -1.8;
      this.stageDynamic.barricades.forEach((b) => { b.position.y = yPos; });
    }

    // 3. Sync Leaders (PaperDoll or Boss Sprite)
    for (const team of ['blue', 'red']) {
      const l = state.leaders[team];
      if (!l) continue;
      let entry = this.leaderMeshes[team];
      if (!entry) {
        if (l.isBoss) {
          const bossImg = assets.boss[l.bossId];
          if (bossImg && bossImg.complete && bossImg.naturalWidth > 0) {
            const tex = new THREE.Texture(bossImg);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.generateMipmaps = false;
            tex.minFilter = THREE.LinearFilter;
            tex.repeat.set(1 / 3, 1 / 4);
            tex.needsUpdate = true;
            const mesh = this._makeStandeeMesh(tex, 5.0, 4.6);
            const shieldRing = new THREE.Mesh(
              new THREE.RingGeometry(1.8, 2.2, 24),
              new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide })
            );
            shieldRing.visible = false;
            mesh.add(shieldRing);
            this.unitGroup.add(mesh);
            entry = { mesh, tex, shieldRing, isBoss: true, isFallback: false, bossId: l.bossId };
            this.leaderMeshes[team] = entry;
          } else if (bossImg?.dataset?.failed === '1') {
            const tex = makeFallbackStandeeTex('BOSS', '#ef4444');
            const mesh = this._makeStandeeMesh(tex, 4.6, 4.6);
            const shieldRing = new THREE.Mesh(
              new THREE.RingGeometry(1.8, 2.2, 24),
              new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide })
            );
            shieldRing.visible = false;
            mesh.add(shieldRing);
            this.unitGroup.add(mesh);
            entry = { mesh, tex, shieldRing, isBoss: true, isFallback: true, bossId: l.bossId };
            this.leaderMeshes[team] = entry;
          }
        } else {
          const doll = new PaperDollRenderer();
          const tex = new THREE.CanvasTexture(doll.canvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.generateMipmaps = false;
          tex.minFilter = THREE.LinearFilter;
          const mesh = this._makeStandeeMesh(tex, 4.8, 4.8);
          this.unitGroup.add(mesh);
          entry = { mesh, tex, doll, isBoss: false };
          this.leaderMeshes[team] = entry;
        }
      }
      if (!entry) continue;

      if (l.deadTimer > 0) {
        entry.mesh.visible = false;
      } else {
        entry.mesh.visible = true;
        entry.mesh.position.set(l.x, 2.2, l.z);

        if (entry.isBoss) {
          if (!entry.isFallback) {
            const bossImg = assets.boss[l.bossId];
            if (bossImg && bossImg.complete && bossImg.naturalWidth > 0 && entry.tex.image !== bossImg) {
              entry.tex.image = bossImg;
              entry.tex.needsUpdate = true;
            }
            const row = l.stunTimer > 0 ? 3 : l.anim === 'skill2' ? 2 : l.anim === 'attack' || l.anim === 'skill1' ? 1 : 0;
            const col = Math.floor(nowSec * 6) % 3;
            entry.tex.offset.set(col / 3, 1 - (row + 1) / 4);
          }
          const scaleMul = l.giantTimer > 0 ? 1.15 : 1.0;
          entry.mesh.scale.set((l.facing < 0 ? -1 : 1) * scaleMul, scaleMul, 1);
          entry.mesh.material.opacity = l.stealth ? 0.42 : 1.0;
          entry.mesh.material.color.setHex(l.hitFlash > 0 ? 0xffcccc : 0xffffff);
          if (entry.shieldRing) entry.shieldRing.visible = l.shieldTimer > 0;
        } else {
          const anim = l.stunTimer > 0 ? 'stun' : l.anim || 'idle';
          const changed = entry.doll.render(assets, l.profile, anim, nowSec, {
            team: l.team,
            hitFlash: l.hitFlash > 0,
            stealth: l.stealth,
            giant: l.giantTimer > 0,
            shield: l.shieldTimer > 0
          });
          if (changed) entry.tex.needsUpdate = true;
          entry.mesh.scale.x = l.facing < 0 ? -1 : 1;
        }
      }
    }

    // 4. Sync Voters (12 Civilian Sheets + Fallback on image failure)
    const activeVoterIds = new Set();
    for (const v of state.voters) {
      activeVoterIds.add(v.uid);
      let entry = this.voterMeshes.get(v.uid);
      const img = assets.civilians[v.civId];
      const imgReady = Boolean(img && img.complete && img.naturalWidth > 0);
      const imgFailed = Boolean(img?.dataset?.failed === '1');
      if (!entry && (imgReady || imgFailed)) {
        const tex = imgReady ? new THREE.Texture(img) : makeFallbackStandeeTex('選民', v.team === 'blue' ? '#38bdf8' : '#fb7185');
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        if (imgReady) tex.repeat.set(1 / 4, 1);
        tex.needsUpdate = true;
        const mesh = this._makeStandeeMesh(tex, 3.6, 3.6);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.85, 1.15, 18),
          new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = -1.68;
        mesh.add(ring);

        this.unitGroup.add(mesh);
        entry = { mesh, tex, ring, isFallback: !imgReady };
        this.voterMeshes.set(v.uid, entry);
      }
      if (entry) {
        entry.mesh.position.set(v.x, 1.75, v.z);
        if (!entry.isFallback) {
          const col = v.stunTimer > 0 ? 3 : v.animFrame || 0;
          entry.tex.offset.set(col / 4, 0);
        }
        const flip = v.facing < 0 ? -1 : 1;
        entry.mesh.scale.set(flip, 1, 1);
        const ringCol = v.team === 'blue' ? 0x38bdf8 : v.team === 'red' ? 0xfb7185 : 0x94a3b8;
        entry.ring.material.color.setHex(ringCol);
        const alpha = v.stealth ? 0.42 : 1.0;
        entry.mesh.material.opacity = alpha;
        entry.ring.material.opacity = v.stealth ? 0.32 : 0.9;
      }
    }
    for (const [uid, entry] of this.voterMeshes.entries()) {
      if (!activeVoterIds.has(uid)) {
        this.unitGroup.remove(entry.mesh);
        disposeObject(entry.mesh);
        this.voterMeshes.delete(uid);
      }
    }

    // 5. Sync Airdrops
    const activeDropIds = new Set();
    for (const d of state.airdrops) {
      activeDropIds.add(d.uid);
      let m = this.airdropMeshes.get(d.uid);
      if (!m) {
        const g = new THREE.Group();
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 1.4, 1.4),
          new THREE.MeshStandardMaterial({ color: d.isSupply ? 0x22c55e : 0xf59e0b, roughness: 0.35 })
        );
        box.position.y = 0.7;
        g.add(box);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.0, 1.35, 20),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        g.add(ring);
        this.fxGroup.add(g);
        m = g;
        this.airdropMeshes.set(d.uid, m);
      }
      m.position.set(d.x, Math.max(0, d.fallY || 0), d.z);
      m.children[0].rotation.y = nowSec * 1.8;
    }
    for (const [uid, m] of this.airdropMeshes.entries()) {
      if (!activeDropIds.has(uid)) {
        this.fxGroup.remove(m);
        disposeObject(m);
        this.airdropMeshes.delete(uid);
      }
    }

    // 6. Sync Projectiles (pooled + dynamic scale & color)
    const activeProjIds = new Set();
    for (const p of state.projectiles) {
      activeProjIds.add(p.uid);
      let m = this.projMeshes.get(p.uid);
      if (!m) {
        m = this._acquireProjMesh(p.shape);
        this.projMeshes.set(p.uid, m);
      }
      m.position.set(p.x, p.y || 1.3, p.z);
      m.scale.setScalar(p.radius || 0.45);
      m.material.color.setHex(p.colorHex || 0xfde047);
      m.rotation.y = nowSec * 6.0;
    }
    for (const [uid, m] of this.projMeshes.entries()) {
      if (!activeProjIds.has(uid)) {
        this._releaseProjMesh(m);
        this.projMeshes.delete(uid);
      }
    }

    // 7. Sync Ground Zones / Ultimate Props (dynamic scale & color)
    const activeZoneIds = new Set();
    for (const z of state.zones) {
      activeZoneIds.add(z.uid);
      let m = this.zoneMeshes.get(z.uid);
      if (!m) {
        const g = new THREE.Group();
        const ring = new THREE.Mesh(
          new THREE.CircleGeometry(1, 28),
          new THREE.MeshBasicMaterial({ color: z.colorHex || 0xfacc15, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.06;
        g.add(ring);

        const border = new THREE.Mesh(
          new THREE.RingGeometry(0.92, 1.0, 28),
          new THREE.MeshBasicMaterial({ color: z.colorHex || 0xfde047, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })
        );
        border.rotation.x = -Math.PI / 2;
        border.position.y = 0.08;
        g.add(border);

        if (z.visual === 'ferris') {
          const wheel = new THREE.Mesh(
            new THREE.TorusGeometry(0.45, 0.04, 8, 24),
            new THREE.MeshBasicMaterial({ color: 0xf472b6 })
          );
          wheel.position.set(0, 0.65, -0.15);
          g.add(wheel);
        } else if (z.visual === 'tetrapod') {
          for (const ox of [-0.32, 0, 0.32]) {
            const tp = new THREE.Mesh(
              new THREE.ConeGeometry(0.18, 0.38, 4),
              new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 })
            );
            tp.position.set(ox, 0.19, 0);
            g.add(tp);
          }
        } else if (z.visual === 'dome') {
          const dome = new THREE.Mesh(
            new THREE.SphereGeometry(0.75, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
            new THREE.MeshBasicMaterial({ color: 0x34d399, wireframe: true, transparent: true, opacity: 0.45, depthWrite: false })
          );
          g.add(dome);
        }

        this.fxGroup.add(g);
        m = g;
        this.zoneMeshes.set(z.uid, m);
      }
      m.position.set(z.x, 0, z.z);
      m.scale.setScalar(z.radius || 1);
      m.children[0].material.color.setHex(z.colorHex || 0xfacc15);
      m.children[1].material.color.setHex(z.colorHex || 0xfde047);
      if (z.visual === 'ferris' && m.children[2]) {
        m.children[2].rotation.z = nowSec * 1.4;
      }
    }
    for (const [uid, m] of this.zoneMeshes.entries()) {
      if (!activeZoneIds.has(uid)) {
        this.fxGroup.remove(m);
        disposeObject(m);
        this.zoneMeshes.delete(uid);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  clearUnits() {
    for (const team of ['blue', 'red']) {
      if (this.leaderMeshes[team]) {
        this.unitGroup.remove(this.leaderMeshes[team].mesh);
        disposeObject(this.leaderMeshes[team].mesh);
        delete this.leaderMeshes[team];
      }
    }
    for (const [, entry] of this.voterMeshes) {
      this.unitGroup.remove(entry.mesh);
      disposeObject(entry.mesh);
    }
    this.voterMeshes.clear();
    for (const [, m] of this.airdropMeshes) { this.fxGroup.remove(m); disposeObject(m); }
    this.airdropMeshes.clear();
    for (const [, m] of this.projMeshes) { this._releaseProjMesh(m); }
    this.projMeshes.clear();
    for (const [, m] of this.zoneMeshes) { this.fxGroup.remove(m); disposeObject(m); }
    this.zoneMeshes.clear();
  }
}
