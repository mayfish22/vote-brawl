// ============================================================================
// PaperDollRenderer: 2D Chibi Leader Compositor (Face + 4-Slot Equipment)
// Supports Prep Room preview, 3D Standee CanvasTexture, Victory & 90° Bow!
// ============================================================================

import { SKIN_TONES } from './config.js';
import { EQUIP_SETS } from './equipment.js';

export const DOLL_W = 220;
export const DOLL_H = 220;

function drawRoundRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
  }
}

export class PaperDollRenderer {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = DOLL_W;
    this.canvas.height = DOLL_H;
    this.ctx = this.canvas.getContext('2d');
    this._lastKey = '';
    this._lastTarget = null;
  }

  /**
   * Renders customizable leader onto this.canvas (or a provided external canvas).
   * Returns true if pixels changed (so Three.js CanvasTexture only uploads when dirty).
   */
  render(assets, profile, anim = 'idle', t = 0, options = {}, targetCanvas = null) {
    const prof = profile || {};
    const face = prof.face || {};
    const loadout = prof.loadout || { head: 'veg', top: 'veg', bottom: 'veg', shoes: 'veg' };
    const team = options.team || 'blue';
    const hitFlash = Boolean(options.hitFlash);
    const stealth = Boolean(options.stealth);
    const giant = Boolean(options.giant);
    const shield = Boolean(options.shield);
    const noGround = Boolean(options.noGround);

    const atlasReady = (
      (assets?.themesAtlas?.naturalWidth > 0 ? 1 : 0) +
      (assets?.face?.hair?.naturalWidth > 0 ? 2 : 0) +
      (assets?.face?.eyes?.naturalWidth > 0 ? 4 : 0) +
      (assets?.face?.nose?.naturalWidth > 0 ? 8 : 0) +
      (assets?.face?.mouth?.naturalWidth > 0 ? 16 : 0)
    );

    const c = targetCanvas || this.canvas;
    const W = c.width;
    const H = c.height;

    // Quantize time to 12fps so CanvasTexture / previews don't redraw 60x/s unnecessarily
    const frame = Math.floor(t * 12);
    const key = [
      prof.skinIdx || 0,
      face.hair?.row || 0, face.hair?.col || 0,
      face.eyes?.row || 0, face.eyes?.col || 0,
      face.nose?.row || 0, face.nose?.col || 0,
      face.mouth?.row || 0, face.mouth?.col || 0,
      loadout.head || 'veg', loadout.top || 'veg', loadout.bottom || 'veg', loadout.shoes || 'veg',
      anim, frame, team, hitFlash ? 1 : 0, stealth ? 1 : 0, giant ? 1 : 0, shield ? 1 : 0,
      noGround ? 1 : 0, atlasReady, W, H
    ].join('|');

    if (key === this._lastKey && this._lastTarget === targetCanvas) {
      return false;
    }
    this._lastKey = key;
    this._lastTarget = targetCanvas;

    const ctx = targetCanvas ? c.getContext('2d') : this.ctx;
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    if (W !== DOLL_W || H !== DOLL_H) {
      ctx.scale(W / DOLL_W, H / DOLL_H);
    }

    if (stealth) ctx.globalAlpha = 0.42;

    const phase = t * 6.5;
    const bob = anim === 'walk' ? Math.abs(Math.sin(phase)) * -6
      : anim === 'victory' ? Math.abs(Math.sin(t * 5.0)) * -9
      : anim === 'attack' || anim === 'cast' ? -3
      : Math.sin(t * 3.0) * 1.8;

    const teamColor = team === 'blue' ? '#38bdf8' : '#fb7185';
    const rawSkin = Number.isFinite(Number(prof.skinIdx)) ? Math.floor(Number(prof.skinIdx)) : 0;
    const safeSkinIdx = ((rawSkin % SKIN_TONES.length) + SKIN_TONES.length) % SKIN_TONES.length;
    const skin = SKIN_TONES[safeSkinIdx] || SKIN_TONES[0];

    if (!noGround) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(110, 204, 38, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = teamColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(110, 203, 40, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (shield) {
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(110, 128, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    if (anim === 'bow') {
      ctx.translate(110, 152);
      ctx.rotate(1.18);
      ctx.translate(-110, -152);
    } else if (anim === 'stun') {
      ctx.translate(110, 180);
      ctx.rotate(-0.42);
      ctx.translate(-110, -180);
    } else if (anim === 'attack') {
      ctx.translate(6, 0);
    }

    if (giant) {
      ctx.translate(110, 202);
      ctx.scale(1.14, 1.14);
      ctx.translate(-110, -202);
    }

    const legSwing = anim === 'walk' ? Math.sin(phase) * 8 : 0;
    const armSwing = anim === 'walk' ? Math.sin(phase) * 9 : anim === 'attack' ? -22 : anim === 'victory' ? -36 : 0;

    // Legs base
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.fillRect(91, 150 + legSwing * 0.4, 15, 36);
    ctx.fillRect(114, 150 - legSwing * 0.4, 15, 36);

    // Shoes & Bottoms
    this._drawEquipSlot(ctx, assets, loadout.shoes, 'shoes', 110, 186 + bob * 0.2, 76, 42, legSwing);
    this._drawEquipSlot(ctx, assets, loadout.bottom, 'bottom', 110, 160 + bob * 0.4, 72, 56, 0);

    // Arms
    ctx.save();
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;

    ctx.save();
    ctx.translate(78, 122 + bob * 0.6);
    ctx.rotate((armSwing * Math.PI) / 180);
    ctx.beginPath();
    drawRoundRect(ctx, -9, 0, 15, 30, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(142, 122 + bob * 0.6);
    ctx.rotate(((anim === 'victory' ? -135 : -armSwing) * Math.PI) / 180);
    ctx.beginPath();
    drawRoundRect(ctx, -6, 0, 15, 30, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // Top Slot
    this._drawEquipSlot(ctx, assets, loadout.top, 'top', 110, 126 + bob * 0.7, 94, 68, 0);

    // Team Sash
    ctx.save();
    ctx.strokeStyle = teamColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(88, 107 + bob * 0.7);
    ctx.lineTo(132, 145 + bob * 0.7);
    ctx.stroke();
    ctx.restore();

    // Head Base + Facial Features
    const headY = 74 + bob;
    ctx.save();
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(72, headY + 4, 8, 0, Math.PI * 2);
    ctx.arc(148, headY + 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(110, headY, 39, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
    ctx.beginPath();
    ctx.ellipse(86, headY + 12, 7, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(134, headY + 12, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const themesReady = Boolean(assets?.themesAtlas && assets.themesAtlas.complete && assets.themesAtlas.naturalWidth > 0);
    this._drawFacePart(ctx, assets?.face?.eyes, face.eyes, 110, headY - 2, 62, 34, 'eyes');
    this._drawFacePart(ctx, assets?.face?.nose, face.nose, 110, headY + 10, 26, 22, 'nose');
    this._drawFacePart(ctx, assets?.face?.mouth, face.mouth, 110, headY + 23, 38, 22, 'mouth');

    // Draw base hair when using general head OR if themesAtlas failed to load
    const headSet = EQUIP_SETS[loadout.head];
    if (!headSet || !headSet.isTheme || !themesReady) {
      this._drawFacePart(ctx, assets?.face?.hair, face.hair, 110, headY - 12, 92, 78, 'hair');
    }

    // Head Gear Slot
    this._drawEquipSlot(ctx, assets, loadout.head, 'head', 110, headY - 13, 94, 78, 0);

    ctx.restore();
    ctx.restore();

    if (hitFlash) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    ctx.restore();
    return true;
  }

  _drawFacePart(ctx, atlasImg, sel, cx, cy, dw, dh, partKind) {
    if (!atlasImg || !atlasImg.complete || atlasImg.naturalWidth <= 0) {
      // Minimal placeholder fallback if face atlas failed to load
      ctx.save();
      ctx.fillStyle = '#0f172a';
      if (partKind === 'eyes') {
        ctx.beginPath();
        ctx.arc(cx - 12, cy, 3.5, 0, Math.PI * 2);
        ctx.arc(cx + 12, cy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (partKind === 'mouth') {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 8, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    const row = Math.max(0, Math.min(3, sel?.row ?? 0));
    const col = Math.max(0, Math.min(9, sel?.col ?? 0));
    ctx.drawImage(atlasImg, col * 128, row * 128, 128, 128, cx - dw / 2, cy - dh / 2, dw, dh);
  }

  _drawEquipSlot(ctx, assets, setId, slot, cx, cy, dw, dh, legSwing = 0) {
    const set = EQUIP_SETS[setId] || EQUIP_SETS.veg;
    if (set.isTheme && assets?.themesAtlas && assets.themesAtlas.complete && assets.themesAtlas.naturalWidth > 0) {
      const colMap = { head: 0, top: 1, bottom: 2, shoes: 3 };
      const colIdx = colMap[slot] ?? 0;
      const rowIdx = Math.max(0, Math.min(8, Number(set.atlasRow) || 0));
      ctx.save();
      if (slot === 'shoes' && legSwing !== 0) {
        ctx.translate(0, Math.abs(legSwing) * -0.25);
      }
      ctx.drawImage(assets.themesAtlas, colIdx * 128, rowIdx * 128, 128, 128, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();
      return;
    }

    // Procedural Pixel-Style Fallback (for General Sets or if themesAtlas fails)
    const pal = set.palette || {
      top: set.color || '#334155',
      accent: '#facc15',
      bottom: '#1e293b',
      shoes: '#111827',
      badge: '⭐'
    };
    ctx.save();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    if (slot === 'shoes') {
      ctx.fillStyle = pal.shoes;
      ctx.beginPath();
      drawRoundRect(ctx, cx - 26, cy - 12 + legSwing * 0.3, 21, 16, 6);
      drawRoundRect(ctx, cx + 5, cy - 12 - legSwing * 0.3, 21, 16, 6);
      ctx.fill();
      ctx.stroke();
    } else if (slot === 'bottom') {
      ctx.fillStyle = pal.bottom;
      ctx.beginPath();
      drawRoundRect(ctx, cx - 23, cy - 22, 46, 16, 4);
      drawRoundRect(ctx, cx - 22, cy - 10, 19, 28, 5);
      drawRoundRect(ctx, cx + 3, cy - 10, 19, 28, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.fillRect(cx - 22, cy - 22, 44, 5);
    } else if (slot === 'top') {
      ctx.fillStyle = pal.top;
      ctx.beginPath();
      drawRoundRect(ctx, cx - 29, cy - 24, 58, 48, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      drawRoundRect(ctx, cx - 12, cy - 24, 24, 12, 4);
      ctx.fill();
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pal.badge || '★', cx, cy + 4);
    } else if (slot === 'head') {
      if (setId === 'sunflower') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        drawRoundRect(ctx, cx - 38, cy - 8, 76, 12, 5);
        ctx.fill();
        ctx.stroke();
        ctx.font = '20px sans-serif';
        ctx.fillText('🌻', cx + 18, cy - 14);
      } else if (setId === 'tetrapod') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx - 24, cy + 8, 20, 11);
        ctx.fillRect(cx + 4, cy + 8, 20, 11);
        ctx.fillRect(cx - 4, cy + 11, 8, 3);
      } else if (setId === 'egg') {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 36, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cx - 24, cy - 14, 48, 12);
        ctx.strokeRect(cx - 24, cy - 14, 48, 12);
      } else if (setId === 'veggie') {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        drawRoundRect(ctx, cx - 38, cy - 10, 76, 11, 4);
        ctx.fill();
        ctx.stroke();
      } else if (setId === 'cyberarmy') {
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.moveTo(cx - 34, cy - 12);
        ctx.lineTo(cx - 24, cy - 38);
        ctx.lineTo(cx - 10, cy - 22);
        ctx.closePath();
        ctx.moveTo(cx + 34, cy - 12);
        ctx.lineTo(cx + 24, cy - 38);
        ctx.lineTo(cx + 10, cy - 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (setId === 'parade') {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        drawRoundRect(ctx, cx - 38, cy - 10, 76, 13, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cx - 20, cy - 7, 40, 4);
      }
    }
    ctx.restore();
  }
}
