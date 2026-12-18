// ============================================================================
// Three.js r170 3D Taiwanese Stage Engine for 《投票冰的啦》(Vote Brawl)
// HD-2D + 2.5D Parallax Backdrop (PC Soft Shadows / Mobile Contact Shadows)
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
    if (child.geometry && !child.userData?.sharedGeo) {
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m || m.userData?.shared) continue;
        if (m.map && !m.map.userData?.shared) m.map.dispose();
        if (m.roughnessMap && !m.roughnessMap.userData?.shared) m.roughnessMap.dispose();
        if (m.bumpMap && !m.bumpMap.userData?.shared) m.bumpMap.dispose();
        if (m.emissiveMap && !m.emissiveMap.userData?.shared) m.emissiveMap.dispose();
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

function makeContactShadowTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  g.addColorStop(0, 'rgba(2, 6, 23, 0.62)');
  g.addColorStop(0.55, 'rgba(2, 6, 23, 0.32)');
  g.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  return tex;
}

function makeGlowHaloTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.3, 'rgba(255, 255, 255, 0.45)');
  g.addColorStop(0.7, 'rgba(255, 255, 255, 0.12)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  return tex;
}

function makeBeamConeTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.48)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.22)');
  g.addColorStop(0.85, 'rgba(255, 255, 255, 0.05)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  return tex;
}

function makeSmokePuffTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const puffs = [
    [64, 68, 36, 0.42],
    [46, 62, 26, 0.34],
    [82, 60, 28, 0.34],
    [64, 48, 28, 0.30]
  ];
  for (const [px, py, pr, a] of puffs) {
    const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, `rgba(248, 250, 252, ${a})`);
    g.addColorStop(1, 'rgba(248, 250, 252, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  return tex;
}

function makeAwningStripeTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const cols = 8;
  const w = 128 / cols;
  for (let i = 0; i < cols; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fef2f2';
    ctx.fillRect(i * w, 0, w, 128);
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fillRect(0, 108, 128, 20);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.userData.shared = true;
  return tex;
}

function makeSkylineFallbackTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#0b0820');
  sky.addColorStop(0.55, '#2b1347');
  sky.addColorStop(0.85, '#6b1d45');
  sky.addColorStop(1, '#b45309');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle stars
  ctx.fillStyle = 'rgba(255, 248, 220, 0.65)';
  for (let i = 0; i < 60; i++) {
    const sx = (i * 137) % 1024;
    const sy = (i * 53) % 120;
    ctx.fillRect(sx, sy, (i % 2) + 1, (i % 2) + 1);
  }

  // City silhouette
  ctx.fillStyle = '#120b24';
  for (let x = 0; x < 1024; x += 28) {
    const h = 42 + ((x * 37) % 90);
    ctx.fillRect(x, 256 - h, 24, h);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
    for (let wy = 256 - h + 8; wy < 245; wy += 12) {
      if ((x + wy) % 3 === 0) ctx.fillRect(x + 5, wy, 5, 5);
      if ((x + wy) % 2 === 0) ctx.fillRect(x + 14, wy, 5, 5);
    }
    ctx.fillStyle = '#120b24';
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeJumbotronFallbackTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 230, 12, 256, 160, 290);
  g.addColorStop(0, '#fde047');
  g.addColorStop(0.35, '#ea580c');
  g.addColorStop(0.7, '#7e22ce');
  g.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  ctx.save();
  ctx.translate(256, 240);
  for (let i = 0; i < 16; i++) {
    ctx.rotate(Math.PI / 16);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.22)' : 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-18, -320);
    ctx.lineTo(18, -320);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRallyCrowdTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 192);

  // Crowd density silhouettes with flags and glowing sticks
  for (let i = 0; i < 110; i++) {
    const x = (i / 110) * 1024 + ((i * 19) % 11) - 5;
    const h = 68 + ((i * 29) % 24);
    const y = 192 - h;
    const shade = i % 3 === 0 ? '#111827' : i % 3 === 1 ? '#1e1b4b' : '#172554';

    // Head & torso
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(x, y + 14, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x - 14, y + 23, 28, h - 20, 8) : ctx.fillRect(x - 14, y + 23, 28, h - 20);
    ctx.fill();

    // Raised cheering arm
    const armSide = i % 2 === 0 ? 1 : -1;
    ctx.strokeStyle = shade;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + armSide * 8, y + 32);
    ctx.lineTo(x + armSide * 16, y - 4);
    ctx.stroke();

    // Flags & glow sticks
    if (i % 4 === 0) {
      const stickCol = i % 8 === 0 ? '#38bdf8' : '#fb7185';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + armSide * 16, y - 4);
      ctx.lineTo(x + armSide * 18, y - 34);
      ctx.stroke();

      ctx.fillStyle = stickCol;
      ctx.beginPath();
      ctx.moveTo(x + armSide * 18, y - 34);
      ctx.lineTo(x + armSide * 18 + 20, y - 27);
      ctx.lineTo(x + armSide * 18, y - 20);
      ctx.closePath();
      ctx.fill();
    } else if (i % 3 === 1) {
      const glow = i % 2 === 0 ? '#fde047' : '#fb7185';
      ctx.strokeStyle = glow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + armSide * 16, y - 4);
      ctx.lineTo(x + armSide * 18, y - 20);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function makeRallyRoughnessTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Base rough asphalt (light gray ~215 -> roughness ~0.84)
  ctx.fillStyle = '#d4d4d4';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle tile grid seams
  ctx.strokeStyle = '#e5e5e5';
  ctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }

  // Glossy wet asphalt / night-market rain puddles (dark -> lower roughness ~0.25)
  const puddles = [
    [130, 74, 52, 20],
    [265, 195, 68, 24],
    [388, 66, 56, 22],
    [88, 186, 44, 18]
  ];
  for (const [px, py, rx, ry] of puddles) {
    const g = ctx.createRadialGradient(px, py, 4, px, py, rx);
    g.addColorStop(0, '#404040');
    g.addColorStop(0.7, '#737373');
    g.addColorStop(1, 'rgba(212, 212, 212, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center carpet satin sheen
  ctx.fillStyle = '#a3a3a3';
  ctx.fillRect(0, 256 * 0.34, 512, 256 * 0.32);

  return new THREE.CanvasTexture(c);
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
    // Rich night-market plaza asphalt base
    const baseGrad = ctx.createLinearGradient(0, 0, 0, ch);
    baseGrad.addColorStop(0, '#131624');
    baseGrad.addColorStop(0.5, '#1e2438');
    baseGrad.addColorStop(1, '#101420');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, cw, ch);

    // Plaza tile joints
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 2;
    for (let x = 0; x < cw; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke();
    }
    for (let y = 0; y < ch; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke();
    }

    // Subtle asphalt speckle grain
    for (let i = 0; i < 950; i++) {
      const gx = (i * 193) % cw;
      const gy = (i * 97) % ch;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(gx, gy, 3, 2);
    }

    // Warm light pools under main stage & two food carts
    const addGlowPool = (px, py, rx, ry, col) => {
      const g = ctx.createRadialGradient(px, py, 10, px, py, rx);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    addGlowPool(cw * 0.5, 42, 340, 120, 'rgba(251, 146, 60, 0.28)');
    addGlowPool(toPxX(-14), 60, 170, 90, 'rgba(250, 204, 21, 0.26)');
    addGlowPool(toPxX(14), 60, 170, 90, 'rgba(250, 204, 21, 0.26)');

    // Crimson red rally carpet aisle with woven sheen & double gold trim
    const topY = ch * 0.34;
    const bandH = ch * 0.32;
    const carpetGrad = ctx.createLinearGradient(0, topY, 0, topY + bandH);
    carpetGrad.addColorStop(0, '#7f1d1d');
    carpetGrad.addColorStop(0.5, '#b91c1c');
    carpetGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = carpetGrad;
    ctx.fillRect(0, topY, cw, bandH);

    // Subtle woven diamond motifs on carpet
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.14)';
    ctx.lineWidth = 2;
    for (let x = 24; x < cw; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, topY + bandH * 0.5);
      ctx.lineTo(x + 22, topY + 18);
      ctx.lineTo(x + 44, topY + bandH * 0.5);
      ctx.lineTo(x + 22, topY + bandH - 18);
      ctx.closePath();
      ctx.stroke();
    }

    // Double gold border lines
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 5;
    ctx.strokeRect(0, topY + 3, cw, bandH - 6);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, topY + 11, cw, bandH - 22);

    // Center star emblem on stage walkway
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cw * 0.5, ch * 0.5, 92, 62, 0, 0, Math.PI * 2);
    ctx.stroke();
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
    g.addColorStop(0, col + '88');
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

    this.isMobile = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent || '')
      || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);

    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (err) {
      this.failed = true;
      throw err;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = !this.isMobile;
    if (!this.isMobile) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    this.maxAniso = this.renderer.capabilities?.getMaxAnisotropy?.() || 4;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.5, 240);

    // 3-point HD-2D light rig (low fill + sky/ground hemisphere + key + warm rim)
    this.ambient = new THREE.AmbientLight(0xffffff, 0.30);
    this.scene.add(this.ambient);

    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x3b1d1a, 0.72);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
    this.dirLight.position.set(12, 34, 22);
    if (!this.isMobile) {
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.set(1024, 1024);
      this.dirLight.shadow.camera.left = -44;
      this.dirLight.shadow.camera.right = 44;
      this.dirLight.shadow.camera.top = 22;
      this.dirLight.shadow.camera.bottom = -22;
      this.dirLight.shadow.camera.near = 5;
      this.dirLight.shadow.camera.far = 90;
      this.dirLight.shadow.bias = -0.0006;
      this.dirLight.shadow.normalBias = 0.04;
    }
    this.scene.add(this.dirLight);

    this.rimLight = new THREE.DirectionalLight(0xfde68a, 0.45);
    this.rimLight.position.set(-14, 18, -24);
    this.scene.add(this.rimLight);

    this.stageGroup = new THREE.Group();
    this.unitGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.stageGroup, this.unitGroup, this.fxGroup);

    this._initSharedTextures();
    this._initParticles();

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
    this.shakeTime = 0;
    this.shakeDur = 0.22;
    this.shakePower = 0;
    this._ambientParticleCd = 0;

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

  _initSharedTextures() {
    this.sharedTex = {
      contactShadow: makeContactShadowTex(),
      glowHalo: makeGlowHaloTex(),
      beamCone: makeBeamConeTex(),
      smokePuff: makeSmokePuffTex(),
      awningStripe: makeAwningStripeTex()
    };
    this.sharedGeo = {
      shadowPlane: new THREE.PlaneGeometry(1, 1),
      haloPlane: new THREE.PlaneGeometry(1, 1)
    };
  }

  _initParticles() {
    const count = 140;
    const geo = new THREE.PlaneGeometry(0.32, 0.22);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;

    const dummy = new THREE.Object3D();
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, white);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    this.fxGroup.add(mesh);
    this.particlesMesh = mesh;
    this.particleCount = count;
    this.particles = Array.from({ length: count }, () => ({
      active: false,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      life: 0, maxLife: 1,
      gravity: 12,
      scale: 1,
      color: 0xfde047
    }));
    this._particleCursor = 0;
    this._particleDummy = new THREE.Object3D();
    this._particleColorTmp = new THREE.Color();
  }

  triggerShake(power = 0.45, duration = 0.22) {
    if (this.failed || this.contextLost) return;
    if (power >= this.shakePower || this.shakeTime <= 0) {
      this.shakePower = Math.min(1.1, power);
      this.shakeDur = Math.max(0.08, duration);
      this.shakeTime = this.shakeDur;
    }
  }

  spawnBurst(x, y, z, colorHex = 0xfde047, count = 14) {
    if (this.failed || this.contextLost || !this.particles) return;
    const palette = [colorHex, 0xfde047, 0xffffff];
    for (let i = 0; i < count; i++) {
      const p = this.particles[this._particleCursor];
      this._particleCursor = (this._particleCursor + 1) % this.particleCount;
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 6.5;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.6;
      p.y = Math.max(0.3, y + (Math.random() - 0.5) * 0.5);
      p.z = z + (Math.random() - 0.5) * 0.6;
      p.vx = Math.cos(ang) * spd;
      p.vy = 3.2 + Math.random() * 6.0;
      p.vz = Math.sin(ang) * spd * 0.6;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.rz = Math.random() * Math.PI;
      p.life = 0.45 + Math.random() * 0.45;
      p.maxLife = p.life;
      p.gravity = 13.5;
      p.scale = 0.8 + Math.random() * 0.85;
      p.color = palette[i % palette.length];
    }
  }

  _spawnAmbientConfetti(fever = false) {
    if (!this.particles) return;
    const p = this.particles[this._particleCursor];
    this._particleCursor = (this._particleCursor + 1) % this.particleCount;
    const cols = [0xfde047, 0xfb7185, 0x38bdf8, 0x4ade80, 0xf97316];
    p.active = true;
    p.x = this.camX + (Math.random() - 0.5) * 44;
    p.y = 9.5 + Math.random() * 4;
    p.z = -10 + Math.random() * 18;
    p.vx = (Math.random() - 0.5) * (fever ? 3.5 : 1.4);
    p.vy = -(1.8 + Math.random() * (fever ? 2.2 : 1.1));
    p.vz = (Math.random() - 0.5) * 0.8;
    p.rx = Math.random() * Math.PI;
    p.ry = Math.random() * Math.PI;
    p.rz = Math.random() * Math.PI;
    p.life = 2.6 + Math.random() * 1.4;
    p.maxLife = p.life;
    p.gravity = 0.4;
    p.scale = fever ? 1.15 : 0.78;
    p.color = cols[Math.floor(Math.random() * cols.length)];
  }

  _updateParticles(dt) {
    if (!this.particlesMesh) return;
    const d = this._particleDummy;
    const c = this._particleColorTmp;
    let dirty = false;
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0 || p.y < 0.05) {
        p.active = false;
        d.scale.setScalar(0);
        d.updateMatrix();
        this.particlesMesh.setMatrixAt(i, d.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += dt * 7.5;
      p.ry += dt * 5.2;
      p.rz += dt * 6.0;
      const ratio = Math.max(0, p.life / p.maxLife);
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(p.rx, p.ry, p.rz);
      d.scale.setScalar(p.scale * (0.4 + ratio * 0.7));
      d.updateMatrix();
      this.particlesMesh.setMatrixAt(i, d.matrix);
      c.setHex(p.color);
      this.particlesMesh.setColorAt(i, c);
    }
    if (dirty) {
      this.particlesMesh.instanceMatrix.needsUpdate = true;
      if (this.particlesMesh.instanceColor) this.particlesMesh.instanceColor.needsUpdate = true;
    }
  }

  _makeShadowQuad(w = 2.4, d = 1.1, opacity = 0.75) {
    const mat = new THREE.MeshBasicMaterial({
      map: this.sharedTex.contactShadow,
      transparent: true,
      opacity,
      depthWrite: false
    });
    const m = new THREE.Mesh(this.sharedGeo.shadowPlane, mat);
    m.userData.sharedGeo = true;
    m.rotation.x = -Math.PI / 2;
    m.scale.set(w, d, 1);
    return m;
  }

  _makeHaloSprite(colorHex, size = 1.6, opacity = 0.75) {
    const mat = new THREE.MeshBasicMaterial({
      map: this.sharedTex.glowHalo,
      color: colorHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(this.sharedGeo.haloPlane, mat);
    m.userData.sharedGeo = true;
    m.scale.set(size, size, 1);
    return m;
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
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

    const isRally = st.id === 'rally';
    const skyColor = isRally ? 0x160b24 : st.skyHex;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.Fog(isRally ? 0x1b0e2d : st.skyHex, isRally ? 46 : 48, isRally ? 122 : 125);
    this.ambient.color.setHex(st.ambient);
    this.ambient.intensity = isRally ? 0.34 : 0.62;
    this.hemiLight.color.setHex(isRally ? 0xc084fc : 0x93c5fd);
    this.hemiLight.groundColor.setHex(isRally ? 0x451a03 : 0x3b1d1a);

    const floorTex = makeFloorTexture(st.id, this.maxAniso);
    const floorMatOpts = {
      map: floorTex,
      roughness: isRally ? 0.78 : 0.88,
      metalness: isRally ? 0.14 : 0.08
    };
    if (isRally) {
      floorMatOpts.roughnessMap = makeRallyRoughnessTex();
    }
    const floorMat = new THREE.MeshStandardMaterial(floorMatOpts);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W + 10, WORLD_D + 6), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = !this.isMobile;
    this.stageGroup.add(floor);

    if (!isRally) {
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(WORLD_W + 12, 1.4, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 })
      );
      backWall.position.set(0, 0.7, -HALF_D - 1.2);
      backWall.receiveShadow = !this.isMobile;
      this.stageGroup.add(backWall);
    }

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
    const accentHex = isBlue ? 0x38bdf8 : 0xfb7185;
    const dir = isBlue ? 1 : -1;
    const castSh = !this.isMobile;

    // Lower chassis & bumper
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.45, 3.3),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.4 })
    );
    chassis.position.set(0, 0.55, 0);
    chassis.castShadow = castSh;
    chassis.receiveShadow = castSh;
    g.add(chassis);

    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.42, 3.45),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.75 })
    );
    bumper.position.set(dir * 3.55, 0.58, 0);
    g.add(bumper);

    // Cab & tinted windshield
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 2.0, 3.15),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.18 })
    );
    cab.position.set(dir * 1.9, 1.7, 0);
    cab.castShadow = castSh;
    g.add(cab);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.95, 2.65),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 })
    );
    windshield.position.set(dir * 3.12, 2.05, 0);
    g.add(windshield);

    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.55, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 })
    );
    grille.position.set(dir * 3.18, 1.15, 0);
    g.add(grille);

    // Headlights + additive glow halo
    for (const hz of [-1.15, 1.15]) {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.3, 0.46),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      lamp.position.set(dir * 3.18, 1.15, hz);
      g.add(lamp);

      const halo = this._makeHaloSprite(0xfde047, 1.5, 0.65);
      halo.position.set(dir * 3.4, 1.15, hz);
      halo.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      g.add(halo);
    }

    // Rear campaign LED billboard box
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 3.05, 3.45),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
    );
    body.position.set(-dir * 1.35, 2.2, 0);
    body.castShadow = castSh;
    body.receiveShadow = castSh;
    g.add(body);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(4.15, 1.72, 3.55),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 })
    );
    frame.position.set(-dir * 1.35, 2.45, 0);
    g.add(frame);

    const ledTex = makeSignTex(isBlue ? '藍方戰車' : '紅方戰車', '#0f172a', isBlue ? '#38bdf8' : '#fb7185', '#fef08a', 256, 80);
    const ledSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.85, 1.45),
      new THREE.MeshBasicMaterial({ map: ledTex })
    );
    ledSign.position.set(-dir * 1.35, 2.45, 1.80);
    g.add(ledSign);

    // 4 rubber wheels with silver hubcaps
    const tireGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.42, 14);
    const hubGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.44, 10);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.25 });
    for (const wx of [-2.2, 2.1]) {
      for (const wz of [-1.62, 1.62]) {
        const tire = new THREE.Mesh(tireGeo, tireMat);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(wx, 0.58, wz);
        tire.castShadow = castSh;
        g.add(tire);
        const hub = new THREE.Mesh(hubGeo, hubMat);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(wx, 0.58, wz);
        g.add(hub);
      }
    }

    // Roof megaphones + beacon
    const hornGeo = new THREE.ConeGeometry(0.32, 0.62, 12, 1, true);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.55, roughness: 0.3, side: THREE.DoubleSide });
    for (const hz of [-0.75, 0.75]) {
      const horn = new THREE.Mesh(hornGeo, hornMat);
      horn.rotation.z = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      horn.position.set(dir * 0.2, 4.0, hz);
      g.add(horn);
    }

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 10, 10),
      new THREE.MeshBasicMaterial({ color: accentHex })
    );
    beacon.position.set(-dir * 1.2, 4.05, 0);
    const beaconHalo = this._makeHaloSprite(accentHex, 2.2, 0.7);
    beacon.add(beaconHalo);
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
    const castSh = !this.isMobile;

    // 1. 2.5D Parallax Twilight Night-Market Skyline Backdrop
    const skyMat = new THREE.MeshBasicMaterial({
      map: makeSkylineFallbackTex(),
      fog: false
    });
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(156, 42), skyMat);
    backdrop.position.set(0, 15.5, -31);
    this.stageGroup.add(backdrop);
    this.stageDynamic.rallyBackdrop = backdrop;

    // 2. 2.5D Animated Cheering Crowd Silhouette Rows (2 parallax layers)
    const crowdTex = makeRallyCrowdTex();
    const crowdMatFront = new THREE.MeshBasicMaterial({ map: crowdTex, transparent: true, depthWrite: false, alphaTest: 0.1 });
    const crowdMatBack = new THREE.MeshBasicMaterial({ map: crowdTex, transparent: true, depthWrite: false, alphaTest: 0.1, color: 0xa5b4fc });
    const crowdRows = [];
    for (let r = 0; r < 2; r++) {
      const mat = r === 0 ? crowdMatFront : crowdMatBack;
      const rowGroup = new THREE.Group();
      for (const cx of [-26, 0, 26]) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(26, 4.8), mat);
        panel.position.set(cx, 2.2 + r * 0.65, 0);
        rowGroup.add(panel);
      }
      rowGroup.position.set(0, 0, -HALF_D - (r === 0 ? 0.45 : 2.3));
      this.stageGroup.add(rowGroup);
      crowdRows.push(rowGroup);
    }
    this.stageDynamic.crowdRows = crowdRows;

    // 3. Detailed 3D Main Night-Market Rally Stage
    const stageBase = new THREE.Group();
    const stageZ = -HALF_D - 2.3;

    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(26, 1.5, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.25 })
    );
    platform.position.set(0, 0.75, 0);
    platform.castShadow = castSh;
    platform.receiveShadow = castSh;
    stageBase.add(platform);

    const trimStrip = new THREE.Mesh(
      new THREE.BoxGeometry(26.1, 0.22, 0.15),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    trimStrip.position.set(0, 1.4, 2.6);
    stageBase.add(trimStrip);

    // Central stairs
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 0.42, 0.7),
        new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 })
      );
      step.position.set(0, 0.21 + s * 0.42, 3.6 - s * 0.65);
      step.receiveShadow = castSh;
      stageBase.add(step);
    }

    // Truss towers & overhead gantry
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.25 });
    for (const tx of [-11.4, 11.4]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10.6, 0.9), trussMat);
      pillar.position.set(tx, 6.2, 0.5);
      pillar.castShadow = castSh;
      stageBase.add(pillar);

      // Stacked PA Speaker Arrays
      for (let sp = 0; sp < 3; sp++) {
        const spk = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, 1.1, 1.2),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.35 })
        );
        spk.position.set(tx * 0.88, 3.8 + sp * 1.25, 1.35);
        stageBase.add(spk);
        if (!this.stageDynamic.speakers) this.stageDynamic.speakers = [];
        this.stageDynamic.speakers.push(spk);
      }
    }

    const gantry = new THREE.Mesh(new THREE.BoxGeometry(24.6, 0.85, 1.0), trussMat);
    gantry.position.set(0, 11.3, 0.6);
    stageBase.add(gantry);

    // Center Jumbotron LED Screen (uses assets.stages.rallyStageArt once loaded)
    const screenFrame = new THREE.Mesh(
      new THREE.BoxGeometry(20.6, 8.6, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.3 })
    );
    screenFrame.position.set(0, 6.1, -0.3);
    stageBase.add(screenFrame);

    const ledArtMat = new THREE.MeshBasicMaterial({ map: makeJumbotronFallbackTex() });
    const ledScreen = new THREE.Mesh(new THREE.PlaneGeometry(19.6, 7.8), ledArtMat);
    ledScreen.position.set(0, 6.1, 0.02);
    stageBase.add(ledScreen);
    this.stageDynamic.rallyJumbotron = ledScreen;

    // Glowing vertical neon pillars beside LED screen
    for (const px of [-10.1, 10.1]) {
      const neon = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 8.2, 0.28),
        new THREE.MeshBasicMaterial({ color: 0xfb7185 })
      );
      neon.position.set(px, 6.1, 0.08);
      stageBase.add(neon);
    }

    // Main Top Marquee Banner
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(17.5, 3.1),
      new THREE.MeshBasicMaterial({ map: makeSignTex('🔥 夜市造勢大會・凍蒜！🔥', '#7f1d1d', '#fde047', '#fef08a', 512, 110) })
    );
    sign.position.set(0, 11.5, 1.2);
    stageBase.add(sign);

    // 4 Volumetric Sweeping Spotlight Cones
    const beamGeo = new THREE.ConeGeometry(3.4, 17, 20, 1, true);
    beamGeo.translate(0, -8.5, 0);
    const beamColors = [0xfde047, 0x38bdf8, 0xfb7185, 0xfde047];
    this.stageDynamic.spotCones = [];
    for (let i = 0; i < 4; i++) {
      const bx = -7.5 + i * 5.0;
      const pivot = new THREE.Group();
      pivot.position.set(bx, 11.0, 1.1);
      const cone = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({
          map: this.sharedTex.beamCone,
          color: beamColors[i],
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
      cone.userData.sharedGeo = true;
      pivot.add(cone);
      pivot.rotation.x = 0.48;
      stageBase.add(pivot);
      this.stageDynamic.spotCones.push(pivot);
    }

    // 3 Warm Stage PointLights (zero shadows for mobile speed)
    const pLeft = new THREE.PointLight(0xf59e0b, 26, 36, 1.5);
    pLeft.position.set(-12, 7.5, 2.5);
    const pRight = new THREE.PointLight(0xf43f5e, 26, 36, 1.5);
    pRight.position.set(12, 7.5, 2.5);
    const pCenter = new THREE.PointLight(0xfde047, 22, 34, 1.5);
    pCenter.position.set(0, 8.5, 3.5);
    stageBase.add(pLeft, pRight, pCenter);
    this.stageDynamic.rallyCenterLight = pCenter;

    stageBase.position.set(0, 0, stageZ);
    this.stageGroup.add(stageBase);

    // 4. Catenary Lantern & Bulb Garlands across full arena
    const bulbColors = [0xfacc15, 0xfb7185, 0x38bdf8, 0x4ade80];
    const bulbs = [];
    const wirePts = [];
    for (let x = -38; x <= 38; x += 4.75) {
      const sagY = 8.4 - Math.cos(x * 0.06) * 0.9;
      wirePts.push(new THREE.Vector3(x, sagY + 0.35, -HALF_D + 1.0));
      const idx = Math.round((x + 38) / 4.75);
      if (idx % 2 === 0) {
        // 3D Red-Gold Taiwanese Paper Lantern + additive glow halo
        const lGrp = new THREE.Group();
        const globe = new THREE.Mesh(
          new THREE.SphereGeometry(0.46, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        globe.scale.set(1, 1.25, 1);
        lGrp.add(globe);
        for (const cy of [-0.52, 0.52]) {
          const cap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6 })
          );
          cap.position.y = cy;
          lGrp.add(cap);
        }
        const halo = this._makeHaloSprite(0xfb923c, 2.1, 0.55);
        lGrp.add(halo);
        lGrp.position.set(x, sagY - 0.15, -HALF_D + 1.0);
        this.stageGroup.add(lGrp);
        bulbs.push(lGrp);
      } else {
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 8, 8),
          new THREE.MeshBasicMaterial({ color: bulbColors[idx % bulbColors.length] })
        );
        const halo = this._makeHaloSprite(bulbColors[idx % bulbColors.length], 1.4, 0.5);
        b.add(halo);
        b.position.set(x, sagY + 0.15, -HALF_D + 1.0);
        this.stageGroup.add(b);
        bulbs.push(b);
      }
    }
    const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePts);
    const wire = new THREE.Line(wireGeo, new THREE.LineBasicMaterial({ color: 0x1e293b }));
    this.stageGroup.add(wire);
    this.stageDynamic.bulbs = bulbs;

    // 5. Detailed Taiwanese Night-Market Food Carts (x = ±14) + Rising BBQ Smoke
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.72, roughness: 0.28 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 });
    const awningMat = new THREE.MeshStandardMaterial({
      map: this.sharedTex.awningStripe,
      roughness: 0.75,
      side: THREE.DoubleSide
    });
    const cartSignTex = makeSignTex('大腸包小腸・冬瓜茶', '#431407', '#fdba74', '#fef08a', 256, 64);
    this.stageDynamic.smokePuffs = [];

    for (const cx of [-14, 14]) {
      const cart = new THREE.Group();
      const baseBox = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 1.55, 2.3),
        new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 })
      );
      baseBox.position.y = 0.85;
      baseBox.castShadow = castSh;
      baseBox.receiveShadow = castSh;
      cart.add(baseBox);

      const counter = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.16, 2.55), steelMat);
      counter.position.y = 1.66;
      cart.add(counter);

      const glassGuard = new THREE.Mesh(
        new THREE.BoxGeometry(4.3, 0.65, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.35, depthWrite: false })
      );
      glassGuard.position.set(0, 2.02, 1.1);
      cart.add(glassGuard);

      for (const px of [-2.05, 2.05]) {
        for (const pz of [-1.05, 1.05]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.35, 8), poleMat);
          pole.position.set(px, 2.8, pz);
          cart.add(pole);
        }
      }

      const awning = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.14, 3.2), awningMat);
      awning.position.set(0, 3.95, 0.1);
      awning.rotation.x = 0.18;
      awning.castShadow = castSh;
      cart.add(awning);

      // Hanging Edison bulb
      const edison = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      edison.position.set(0, 3.45, 0.8);
      edison.add(this._makeHaloSprite(0xfbbf24, 1.9, 0.72));
      cart.add(edison);

      const cartSign = new THREE.Mesh(
        new THREE.PlaneGeometry(3.9, 0.96),
        new THREE.MeshBasicMaterial({ map: cartSignTex })
      );
      cartSign.position.set(0, 3.4, 1.25);
      cart.add(cartSign);

      // Grill charcoal tray + rising animated smoke puffs
      const grill = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.14, 0.85),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
      );
      grill.position.set(-1.1, 1.78, 0.1);
      cart.add(grill);

      for (let s = 0; s < 4; s++) {
        const puff = new THREE.Mesh(
          this.sharedGeo.haloPlane,
          new THREE.MeshBasicMaterial({
            map: this.sharedTex.smokePuff,
            transparent: true,
            opacity: 0.5,
            depthWrite: false,
            side: THREE.DoubleSide
          })
        );
        puff.userData.sharedGeo = true;
        puff.userData.phase = s * 0.25;
        puff.userData.baseX = cx - 1.1;
        puff.userData.baseZ = -HALF_D + 2.3;
        puff.position.set(cx - 1.1, 2.2, -HALF_D + 2.3);
        this.stageGroup.add(puff);
        this.stageDynamic.smokePuffs.push(puff);
      }

      cart.position.set(cx, 0, -HALF_D + 2.2);
      this.stageGroup.add(cart);
    }

    // 6. Taiwanese Red Plastic Stools (multi-part) + Crowd Guardrails
    const stoolMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 });
    for (const sx of [-24, -8, 8, 24]) {
      const stool = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.92), stoolMat);
      seat.position.y = 0.88;
      seat.castShadow = castSh;
      stool.add(seat);
      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10),
        new THREE.MeshBasicMaterial({ color: 0x450a0a })
      );
      hole.position.y = 0.88;
      stool.add(hole);
      for (const lx of [-0.34, 0.34]) {
        for (const lz of [-0.34, 0.34]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.88, 6), stoolMat);
          leg.position.set(lx, 0.44, lz);
          stool.add(leg);
        }
      }
      stool.position.set(sx, 0, -HALF_D + 2.9);
      this.stageGroup.add(stool);
    }

    // Crowd Guardrails along rear edge
    for (let rx = -34; rx <= 34; rx += 8.5) {
      if (Math.abs(rx) < 5) continue;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.12, 0.12), railMat);
      bar.position.set(rx, 0.95, -HALF_D + 0.55);
      this.stageGroup.add(bar);
      for (const px of [-3.0, 3.0]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 6), railMat);
        post.position.set(rx + px, 0.5, -HALF_D + 0.55);
        this.stageGroup.add(post);
      }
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

    // 1. Framerate-independent camera follow + damped camera shake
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

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime / Math.max(0.01, this.shakeDur);
      const amp = this.shakePower * decay;
      shakeX = (Math.random() - 0.5) * 2 * amp;
      shakeY = (Math.random() - 0.5) * 1.4 * amp;
    }

    const camDist = this.camera.aspect < 1.0 ? 34 : 26;
    const camY = this.camera.aspect < 1.0 ? 19.5 : 14.5;
    this.camera.position.set(this.camX + shakeX, camY + shakeY, camDist);
    this.camera.lookAt(this.camX + shakeX * 0.4, 1.4, 0);

    // 2. Stage dynamic animations & 2.5D stage artwork hot-swap
    if (this.stageDynamic.blueBeacon) {
      this.stageDynamic.blueBeacon.scale.setScalar(1 + Math.sin(nowSec * 6) * 0.15);
    }
    if (this.stageDynamic.redBeacon) {
      this.stageDynamic.redBeacon.scale.setScalar(1 + Math.cos(nowSec * 6) * 0.15);
    }

    if (this.currentStageId === 'rally') {
      // Hot-swap 2.5D WebP artwork once preloaded
      const skyImg = assets?.stages?.rallySkyline;
      if (skyImg && skyImg.complete && skyImg.naturalWidth > 0 && !this.stageDynamic._skyBound) {
        const tex = new THREE.Texture(skyImg);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        this.stageDynamic.rallyBackdrop.material.map.dispose();
        this.stageDynamic.rallyBackdrop.material.map = tex;
        this.stageDynamic.rallyBackdrop.material.needsUpdate = true;
        this.stageDynamic._skyBound = true;
      }
      const artImg = assets?.stages?.rallyStageArt;
      if (artImg && artImg.complete && artImg.naturalWidth > 0 && !this.stageDynamic._artBound) {
        const tex = new THREE.Texture(artImg);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        this.stageDynamic.rallyJumbotron.material.map.dispose();
        this.stageDynamic.rallyJumbotron.material.map = tex;
        this.stageDynamic.rallyJumbotron.material.needsUpdate = true;
        this.stageDynamic._artBound = true;
      }

      // 2.5D Parallax skyline + cheering crowd bob
      if (this.stageDynamic.rallyBackdrop) {
        this.stageDynamic.rallyBackdrop.position.x = this.camX * 0.28;
      }
      if (this.stageDynamic.crowdRows) {
        const freq = state.rallyFever ? 12 : 4.2;
        const amp = state.rallyFever ? 0.28 : 0.10;
        this.stageDynamic.crowdRows.forEach((row, idx) => {
          row.position.y = Math.abs(Math.sin(nowSec * freq + idx * 1.4)) * amp;
          row.position.x = this.camX * (idx === 0 ? 0.05 : 0.12);
        });
      }

      // Sweeping volumetric spotlights + speaker bass pulse + center light pulse
      if (this.stageDynamic.spotCones) {
        const sweepSpd = state.rallyFever ? 3.2 : 1.1;
        this.stageDynamic.spotCones.forEach((pivot, i) => {
          pivot.rotation.z = Math.sin(nowSec * sweepSpd + i * 1.6) * 0.42;
          pivot.children[0].material.opacity = state.rallyFever ? 0.56 : 0.38;
        });
      }
      if (this.stageDynamic.speakers) {
        const thump = 1 + Math.abs(Math.sin(nowSec * (state.rallyFever ? 14 : 6))) * 0.06;
        this.stageDynamic.speakers.forEach((s) => s.scale.set(thump, 1, thump));
      }
      if (this.stageDynamic.rallyCenterLight) {
        this.stageDynamic.rallyCenterLight.intensity = state.rallyFever
          ? 36 + Math.sin(nowSec * 16) * 14
          : 22 + Math.sin(nowSec * 4) * 5;
      }

      // Rising BBQ smoke above night-market food carts
      if (this.stageDynamic.smokePuffs) {
        this.stageDynamic.smokePuffs.forEach((puff, idx) => {
          const t = (nowSec * 0.42 + puff.userData.phase) % 1;
          puff.position.y = 2.0 + t * 3.0;
          puff.position.x = puff.userData.baseX + Math.sin(nowSec * 2.2 + idx) * 0.45;
          const sc = 0.75 + t * 1.5;
          puff.scale.set(sc, sc, 1);
          puff.material.opacity = Math.sin(t * Math.PI) * 0.46;
        });
      }

      // Festive drifting confetti
      this._ambientParticleCd -= dt;
      if (this._ambientParticleCd <= 0) {
        this._ambientParticleCd = state.rallyFever ? 0.045 : 0.14;
        this._spawnAmbientConfetti(Boolean(state.rallyFever));
      }
    }

    if (this.stageDynamic.bulbs) {
      this.stageDynamic.bulbs.forEach((b, i) => {
        b.scale.setScalar(state.rallyFever ? 1.32 + Math.sin(nowSec * 14 + i) * 0.25 : 1.0 + Math.sin(nowSec * 4 + i) * 0.06);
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

    // 3. Sync Leaders (PaperDoll or Boss Sprite) with grounded contact shadow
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
            const shadow = this._makeShadowQuad(3.4, 1.5, 0.8);
            shadow.position.y = -2.16;
            mesh.add(shadow);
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
            const shadow = this._makeShadowQuad(3.2, 1.4, 0.8);
            shadow.position.y = -2.16;
            mesh.add(shadow);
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
          const shadow = this._makeShadowQuad(3.0, 1.3, 0.78);
          shadow.position.y = -2.16;
          mesh.add(shadow);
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

    // 4. Sync Voters (12 Civilian Sheets + Fallback + Ground Contact Shadow)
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

        const shadow = this._makeShadowQuad(2.2, 1.0, 0.7);
        shadow.position.y = -1.71;
        mesh.add(shadow);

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

    // 5. Sync Airdrops (with grounded drop shadow)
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
        box.castShadow = !this.isMobile;
        g.add(box);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.0, 1.35, 20),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        g.add(ring);
        const shadow = this._makeShadowQuad(2.2, 2.2, 0.65);
        shadow.position.y = 0.03;
        g.add(shadow);
        this.fxGroup.add(g);
        m = g;
        this.airdropMeshes.set(d.uid, m);
      }
      const fy = Math.max(0, d.fallY || 0);
      m.position.set(d.x, fy, d.z);
      m.children[0].rotation.y = nowSec * 1.8;
      if (m.children[2]) {
        m.children[2].position.y = -fy + 0.03;
        const sc = 2.2 / (1 + fy * 0.14);
        m.children[2].scale.set(sc, sc, 1);
      }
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

    // 8. Update InstancedMesh confetti & hit-burst particles
    this._updateParticles(dt);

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
