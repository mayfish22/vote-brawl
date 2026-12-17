// ============================================================================
// PaperDollRenderer: 2D Chibi Leader Compositor (Face + 4-Slot Equipment)
// Supports Prep Room preview, 3D Standee CanvasTexture, Victory & 90° Bow!
// ============================================================================

import { SKIN_TONES } from './config.js';
import { EQUIP_SETS } from './equipment.js';

export const DOLL_W = 220;
export const DOLL_H = 220;

export class PaperDollRenderer {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = DOLL_W;
    this.canvas.height = DOLL_H;
    this.ctx = this.canvas.getContext('2d');
    this._lastKey = '';
  }

  /**
   * Renders customizable leader onto this.canvas (or a provided external canvas).
   * Returns true if pixels changed (so Three.js CanvasTexture only uploads when dirty).
   */
  render(assets, profile, anim = 'idle', t = 0, options = {}, targetCanvas = null) {
    const team = options.team || 'blue';
    const hitFlash = Boolean(options.hitFlash);
    const stealth = Boolean(options.stealth);
    const giant = Boolean(options.giant);
    const shield = Boolean(options.shield);

    // Quantize time to ~15fps for idle/walk/bow so CanvasTexture isn't re-uploaded unnecessarily
    const frame = Math.floor(t * 12);
    const key = [
      profile.skinIdx,
      profile.face.hair.row, profile.face.hair.col,
      profile.face.eyes.row, profile.face.eyes.col,
      profile.face.nose.row, profile.face.nose.col,
      profile.face.mouth.row, profile.face.mouth.col,
      profile.loadout.head, profile.loadout.top, profile.loadout.bottom, profile.loadout.shoes,
      anim, frame, team, hitFlash ? 1 : 0, stealth ? 1 : 0, giant ? 1 : 0, shield ? 1 : 0
    ].join('|');

    if (!targetCanvas && key === this._lastKey) {
      return false;
    }
    if (!targetCanvas) this._lastKey = key;

    const c = targetCanvas || this.canvas;
    const ctx = c.getContext('2d');
    const W = c.width;
    const H = c.height;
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
    const skin = SKIN_TONES[profile.skinIdx % SKIN_TONES.length] || SKIN_TONES[0];

    // Ground contact shadow + team ring (skip shadow in UI preview if requested)
    if (!options.noGround) {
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

    // Shield or Ult aura behind body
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
    // Pivot around hips/waist for 90-degree deep apology bow!
    if (anim === 'bow') {
      ctx.translate(110, 152);
      ctx.rotate(1.18); // ~68-75 deg comic deep bow (clearly reads as 90-deg apology bow)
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

    // ---- 1. Base Chibi Limbs & Neck ----
    const legSwing = anim === 'walk' ? Math.sin(phase) * 8 : 0;
    const armSwing = anim === 'walk' ? Math.sin(phase) * 9 : anim === 'attack' ? -22 : anim === 'victory' ? -36 : 0;

    // Legs (skin base behind pants)
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.fillRect(91, 150 + legSwing * 0.4, 15, 36);
    ctx.fillRect(114, 150 - legSwing * 0.4, 15, 36);

    // ---- 2. Shoes Slot ----
    this._drawEquipSlot(ctx, assets, profile.loadout.shoes, 'shoes', 110, 186 + bob * 0.2, 76, 42, legSwing);

    // ---- 3. Bottoms Slot ----
    this._drawEquipSlot(ctx, assets, profile.loadout.bottom, 'bottom', 110, 160 + bob * 0.4, 72, 56, 0);

    // ---- 4. Arms ----
    ctx.save();
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    // Left arm
    ctx.save();
    ctx.translate(78, 122 + bob * 0.6);
    ctx.rotate((armSwing * Math.PI) / 180);
    ctx.beginPath();
    ctx.roundRect(-9, 0, 15, 30, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Right arm
    ctx.save();
    ctx.translate(142, 122 + bob * 0.6);
    ctx.rotate(((anim === 'victory' ? -135 : -armSwing) * Math.PI) / 180);
    ctx.beginPath();
    ctx.roundRect(-6, 0, 15, 30, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // ---- 5. Top Slot (Torso/Outfit) ----
    this._drawEquipSlot(ctx, assets, profile.loadout.top, 'top', 110, 126 + bob * 0.7, 94, 68, 0);

    // Campaign Sash / Team Scarf
    ctx.save();
    ctx.strokeStyle = teamColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(88, 107 + bob * 0.7);
    ctx.lineTo(132, 145 + bob * 0.7);
    ctx.stroke();
    ctx.restore();

    // ---- 6. Head Base + Facial Customization ----
    const headY = 74 + bob;
    ctx.save();
    // Ears
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(72, headY + 4, 8, 0, Math.PI * 2);
    ctx.arc(148, headY + 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Round Chibi Head
    ctx.beginPath();
    ctx.ellipse(110, headY, 39, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cheek blush
    ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
    ctx.beginPath();
    ctx.ellipse(86, headY + 12, 7, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(134, headY + 12, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes, Nose, Mouth from Face Atlases
    this._drawFacePart(ctx, assets.face.eyes, profile.face.eyes, 110, headY - 2, 62, 34);
    this._drawFacePart(ctx, assets.face.nose, profile.face.nose, 110, headY + 10, 26, 22);
    this._drawFacePart(ctx, assets.face.mouth, profile.face.mouth, 110, headY + 23, 38, 22);

    // Base Hair (unless Theme Head replaces hair cleanly, or layered behind headgear)
    const headSet = EQUIP_SETS[profile.loadout.head];
    if (!headSet || !headSet.isTheme) {
      this._drawFacePart(ctx, assets.face.hair, profile.face.hair, 110, headY - 12, 92, 78);
    }

    // ---- 7. Head Gear Slot ----
    this._drawEquipSlot(ctx, assets, profile.loadout.head, 'head', 110, headY - 13, 94, 78, 0, profile.face.hair, assets.face.hair);

    ctx.restore(); // head/body
    ctx.restore(); // bow/stun/giant

    // Hit flash overlay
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

  _drawFacePart(ctx, atlasImg, sel, cx, cy, dw, dh) {
    if (!atlasImg || !atlasImg.complete || atlasImg.naturalWidth <= 0) return;
    const row = Math.max(0, Math.min(3, sel?.row ?? 0));
    const col = Math.max(0, Math.min(9, sel?.col ?? 0));
    ctx.drawImage(atlasImg, col * 128, row * 128, 128, 128, cx - dw / 2, cy - dh / 2, dw, dh);
  }

  _drawEquipSlot(ctx, assets, setId, slot, cx, cy, dw, dh, legSwing = 0, hairSel = null, hairImg = null) {
    const set = EQUIP_SETS[setId] || EQUIP_SETS.veg;
    if (set.isTheme && assets.themesAtlas && assets.themesAtlas.complete && assets.themesAtlas.naturalWidth > 0) {
      const colMap = { head: 0, top: 1, bottom: 2, shoes: 3 };
      const sx = colMap[slot] * 128;
      const sy = set.atlasRow * 128;
      ctx.save();
      if (slot === 'shoes' && legSwing !== 0) {
        ctx.translate(0, Math.abs(legSwing) * -0.25);
      }
      ctx.drawImage(assets.themesAtlas, sx, sy, 128, 128, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();
      return;
    }

    // Procedural Pixel-Style General Equipment (for the 6 General Sets)
    const pal = set.palette || { top: '#334155', accent: '#facc15', bottom: '#1e293b', shoes: '#111827', badge: '⭐' };
    ctx.save();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    if (slot === 'shoes') {
      ctx.fillStyle = pal.shoes;
      ctx.beginPath();
      ctx.roundRect(cx - 26, cy - 12 + legSwing * 0.3, 21, 16, 6);
      ctx.roundRect(cx + 5, cy - 12 - legSwing * 0.3, 21, 16, 6);
      ctx.fill();
      ctx.stroke();
    } else if (slot === 'bottom') {
      ctx.fillStyle = pal.bottom;
      ctx.beginPath();
      ctx.roundRect(cx - 23, cy - 22, 46, 16, 4);
      ctx.roundRect(cx - 22, cy - 10, 19, 28, 5);
      ctx.roundRect(cx + 3, cy - 10, 19, 28, 5);
      ctx.fill();
      ctx.stroke();
      // Belt
      ctx.fillStyle = pal.accent;
      ctx.fillRect(cx - 22, cy - 22, 44, 5);
    } else if (slot === 'top') {
      ctx.fillStyle = pal.top;
      ctx.beginPath();
      ctx.roundRect(cx - 29, cy - 24, 58, 48, 10);
      ctx.fill();
      ctx.stroke();
      // Accent trim / collar
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.roundRect(cx - 12, cy - 24, 24, 12, 4);
      ctx.fill();
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pal.badge || '★', cx, cy + 4);
    } else if (slot === 'head') {
      // Draw custom headgear accents on top of base hair
      if (setId === 'sunflower') {
        // Yellow protest headband + sunflower pin
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.roundRect(cx - 38, cy - 8, 76, 12, 5);
        ctx.fill();
        ctx.stroke();
        ctx.font = '20px sans-serif';
        ctx.fillText('🌻', cx + 18, cy - 14);
      } else if (setId === 'tetrapod') {
        // Gold chain + cool sunglasses
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx - 24, cy + 8, 20, 11);
        ctx.fillRect(cx + 4, cy + 8, 20, 11);
        ctx.fillRect(cx - 4, cy + 11, 8, 3);
      } else if (setId === 'egg') {
        // Duck-bill cap + protective goggles
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 36, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cx - 24, cy - 14, 48, 12);
        ctx.strokeRect(cx - 24, cy - 14, 48, 12);
      } else if (setId === 'veggie') {
        // Market headband + towel
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.roundRect(cx - 38, cy - 10, 76, 11, 4);
        ctx.fill();
        ctx.stroke();
      } else if (setId === 'cyberarmy') {
        // Glowing cat-ear gaming headphones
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
        // Folk headband + sunglasses
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(cx - 38, cy - 10, 76, 13, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cx - 20, cy - 7, 40, 4);
      }
    }
    ctx.restore();
  }
}
