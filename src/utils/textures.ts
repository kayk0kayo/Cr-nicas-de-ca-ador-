import * as THREE from 'three';
import {
  ANIME_FACE_STYLES,
  AnimeBrowStyleId,
  AnimeEyeStyleId,
  AnimeFaceId,
  AnimeMouthStyleId,
  AnimeNoseStyleId,
  AnimeSpecialMarkId,
  EquippedWeaponId,
  getKatanaProceduralSpec,
  KatanaProceduralSpec,
  VILLAGER_CLOTHING_STYLES,
  VillagerClothingId,
} from '../types/game';

let globalLowTextureQuality = false;

export function setLowTextureQualityMode(enabled: boolean) {
  globalLowTextureQuality = Boolean(enabled);
}

export function getLowTextureQualityMode(): boolean {
  return globalLowTextureQuality;
}

/**
 * Enforces strict Point/Nearest pixel-art crispness on 2D Canvas contexts
 * and Three.js textures where traditional Japanese fabric/tile patterns are rendered.
 */
export function disableCanvasSmoothing(ctx: CanvasRenderingContext2D) {
  ctx.imageSmoothingEnabled = false;
  const anyCtx = ctx as unknown as Record<string, boolean>;
  anyCtx.mozImageSmoothingEnabled = false;
  anyCtx.webkitImageSmoothingEnabled = false;
  anyCtx.msImageSmoothingEnabled = false;
}

export interface CustomFaceParts {
  eyeStyle?: AnimeEyeStyleId;
  browStyle?: AnimeBrowStyleId;
  noseStyle?: AnimeNoseStyleId;
  mouthStyle?: AnimeMouthStyleId;
  specialMark?: AnimeSpecialMarkId;
}

/**
 * Generates an authentic Demon Slayer (Ufotable style) Anime Face Texture
 * supporting modular customization of 12 Eyes, 10 Eyebrows, 8 Noses, 10 Mouths, and 8 Marks.
 */
const animeFaceTexCache = new Map<string, THREE.CanvasTexture>();

export function createAnimeFaceTexture(
  eyeColorHex: string,
  hairColorHex: string,
  isBlinking = false,
  faceStyleId: AnimeFaceId = 'face_01_determined',
  customParts?: CustomFaceParts,
  compactSize = false
): THREE.CanvasTexture {
  const faceCfg =
    ANIME_FACE_STYLES.find((f) => f.id === faceStyleId) || ANIME_FACE_STYLES[0];

  const activeEye: AnimeEyeStyleId = customParts?.eyeStyle || faceCfg.eyeShape || 'round_kind';
  const activeBrow: AnimeBrowStyleId = customParts?.browStyle || faceCfg.browStyle || 'determined';
  const activeNose: AnimeNoseStyleId =
    customParts?.noseStyle || faceCfg.noseStyle || 'classic_ufotable';
  const activeMouth: AnimeMouthStyleId =
    customParts?.mouthStyle || faceCfg.mouthStyle || 'confident';
  const activeMark: AnimeSpecialMarkId =
    customParts?.specialMark || faceCfg.specialMark || 'none';

  // Cache NPC (compactSize) face textures so ~70+ villagers/guards share ~15 GPU textures instead of allocating 140+
  const cacheKey = compactSize
    ? `${eyeColorHex}|${hairColorHex}|${isBlinking ? 1 : 0}|${activeEye}|${activeBrow}|${activeNose}|${activeMouth}|${activeMark}|${globalLowTextureQuality ? 1 : 0}`
    : '';
  if (compactSize) {
    const cached = animeFaceTexCache.get(cacheKey);
    if (cached) return cached;
  }

  const texDim = compactSize ? 128 : globalLowTextureQuality ? 256 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = texDim;
  canvas.height = texDim;
  const ctx = canvas.getContext('2d')!;
  if (texDim !== 512) {
    const sc = texDim / 512;
    ctx.scale(sc, sc);
  }

  // Base warm anime skin tone
  ctx.fillStyle = '#fce0c8';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle forehead cel-shading gradient (blends naturally under anime bangs)
  const topShade = ctx.createLinearGradient(0, 0, 0, 152);
  topShade.addColorStop(0, 'rgba(212, 156, 126, 0.36)');
  topShade.addColorStop(1, 'rgba(252, 224, 200, 0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, 512, 152);

  // Subtle lower-jaw & chin anime contour shadow + soft warm anime cheek tint
  const chinShade = ctx.createLinearGradient(0, 385, 0, 512);
  chinShade.addColorStop(0, 'rgba(252, 224, 200, 0)');
  chinShade.addColorStop(1, 'rgba(210, 152, 128, 0.24)');
  ctx.fillStyle = chinShade;
  ctx.fillRect(0, 385, 512, 127);

  const leftEyeX = 207;
  const rightEyeX = 305;
  const eyeY = 256;

  // Soft anime cheek warmth beneath eyes (enhances sculpted cheekbone read)
  [leftEyeX - 8, rightEyeX + 8].forEach((cx) => {
    const blush = ctx.createRadialGradient(cx, eyeY + 30, 4, cx, eyeY + 30, 28);
    blush.addColorStop(0, 'rgba(244, 154, 146, 0.22)');
    blush.addColorStop(1, 'rgba(244, 154, 146, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx, eyeY + 30, 28, 0, Math.PI * 2);
    ctx.fill();
  });

  // 1. Special Facial Marks (Scars, Birthmarks, Freckles, Nose Bandage, Under-Eye Lines)
  ctx.save();
  if (activeMark === 'forehead_scar') {
    ctx.fillStyle = 'rgba(153, 27, 27, 0.68)';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(175, 148);
    ctx.bezierCurveTo(192, 140, 210, 154, 216, 172);
    ctx.bezierCurveTo(205, 178, 198, 194, 188, 202);
    ctx.bezierCurveTo(182, 188, 168, 176, 175, 148);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (activeMark === 'flame_mark') {
    ctx.fillStyle = 'rgba(185, 28, 28, 0.78)';
    ctx.beginPath();
    ctx.moveTo(172, 145);
    ctx.lineTo(198, 160);
    ctx.lineTo(185, 171);
    ctx.lineTo(214, 187);
    ctx.lineTo(194, 194);
    ctx.lineTo(206, 208);
    ctx.lineTo(176, 196);
    ctx.closePath();
    ctx.fill();
  } else if (activeMark === 'cheek_scar') {
    ctx.strokeStyle = 'rgba(165, 75, 65, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(168, 294);
    ctx.lineTo(214, 308);
    ctx.stroke();
    // Stitch marks
    for (let s = 0; s < 3; s++) {
      const sx = 178 + s * 13;
      const sy = 297 + s * 4;
      ctx.beginPath();
      ctx.moveTo(sx - 2, sy + 6);
      ctx.lineTo(sx + 2, sy - 6);
      ctx.stroke();
    }
  } else if (activeMark === 'brow_scar') {
    ctx.strokeStyle = 'rgba(160, 70, 60, 0.9)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(308, 192);
    ctx.lineTo(300, 228);
    ctx.moveTo(296, 276);
    ctx.lineTo(292, 302);
    ctx.stroke();
  } else if (activeMark === 'nose_bandage') {
    ctx.save();
    ctx.translate(256, 282);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.fillRect(-28, -9, 56, 18);
    ctx.strokeRect(-28, -9, 56, 18);
    ctx.restore();
  } else if (activeMark === 'freckles') {
    ctx.fillStyle = 'rgba(168, 102, 76, 0.65)';
    const dots = [
      [182, 292],
      [194, 298],
      [204, 290],
      [189, 306],
      [308, 290],
      [320, 298],
      [330, 292],
      [318, 306],
    ];
    dots.forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.arc(dx, dy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (activeMark === 'under_eye_lines') {
    ctx.strokeStyle = 'rgba(135, 85, 70, 0.7)';
    ctx.lineWidth = 2.2;
    [-1, 1].forEach((dir) => {
      const cx = dir < 0 ? leftEyeX : rightEyeX;
      ctx.beginPath();
      ctx.moveTo(cx - 18, eyeY + 26);
      ctx.quadraticCurveTo(cx, eyeY + 31, cx + 18, eyeY + 25);
      ctx.stroke();
    });
  }
  ctx.restore();

  // 2. Calligraphic Demon Slayer Eyebrows (10 distinct styles)
  const drawEyebrow = (cx: number, dir: number) => {
    ctx.save();
    ctx.fillStyle = hairColorHex || '#1e1b24';
    ctx.strokeStyle = '#141218';
    ctx.lineWidth = 1.4;
    ctx.beginPath();

    if (activeBrow === 'fierce') {
      ctx.moveTo(cx - dir * 24, eyeY - 28);
      ctx.quadraticCurveTo(cx + dir * 4, eyeY - 47, cx + dir * 35, eyeY - 47);
      ctx.quadraticCurveTo(cx + dir * 6, eyeY - 36, cx - dir * 21, eyeY - 21);
      ctx.closePath();
      ctx.fill();
    } else if (activeBrow === 'gentle') {
      ctx.moveTo(cx - dir * 22, eyeY - 42);
      ctx.quadraticCurveTo(cx + dir * 4, eyeY - 45, cx + dir * 31, eyeY - 31);
      ctx.quadraticCurveTo(cx + dir * 4, eyeY - 37, cx - dir * 20, eyeY - 34);
      ctx.closePath();
      ctx.fill();
    } else if (activeBrow === 'thick_flame') {
      // Kyojuro Rengoku bold forked flame eyebrow
      ctx.moveTo(cx - dir * 26, eyeY - 28);
      ctx.quadraticCurveTo(cx - dir * 2, eyeY - 52, cx + dir * 37, eyeY - 49);
      ctx.lineTo(cx + dir * 26, eyeY - 39);
      ctx.lineTo(cx + dir * 38, eyeY - 35);
      ctx.quadraticCurveTo(cx + dir * 6, eyeY - 33, cx - dir * 22, eyeY - 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (activeBrow === 'calm') {
      ctx.moveTo(cx - dir * 24, eyeY - 38);
      ctx.quadraticCurveTo(cx, eyeY - 42, cx + dir * 31, eyeY - 37);
      ctx.quadraticCurveTo(cx, eyeY - 35, cx - dir * 22, eyeY - 32);
      ctx.closePath();
      ctx.fill();
    } else if (activeBrow === 'mitsuri_oval') {
      // Mitsuri Kanroji oval Heian / Hikimayu eyebrows
      ctx.ellipse(cx - dir * 6, eyeY - 42, 13, 6.5, dir * -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (activeBrow === 'zenitsu_bolt') {
      // Zenitsu lightning-angled thick outer eyebrow
      ctx.moveTo(cx - dir * 24, eyeY - 36);
      ctx.lineTo(cx - dir * 4, eyeY - 42);
      ctx.lineTo(cx + dir * 10, eyeY - 37);
      ctx.lineTo(cx + dir * 34, eyeY - 46);
      ctx.lineTo(cx + dir * 29, eyeY - 32);
      ctx.lineTo(cx + dir * 6, eyeY - 30);
      ctx.lineTo(cx - dir * 21, eyeY - 29);
      ctx.closePath();
      ctx.fill();
    } else if (activeBrow === 'shinobu_thin') {
      // Shinobu Kocho fine, graceful calligraphic arch
      ctx.moveTo(cx - dir * 25, eyeY - 37);
      ctx.quadraticCurveTo(cx + dir * 2, eyeY - 49, cx + dir * 33, eyeY - 36);
      ctx.quadraticCurveTo(cx + dir * 2, eyeY - 44, cx - dir * 24, eyeY - 33);
      ctx.closePath();
      ctx.fill();
    } else if (activeBrow === 'tengen_notched') {
      // Tengen Uzui thick shinobi eyebrow with battle notch
      ctx.moveTo(cx - dir * 25, eyeY - 31);
      ctx.quadraticCurveTo(cx - dir * 2, eyeY - 47, cx + dir * 16, eyeY - 44);
      ctx.lineTo(cx + dir * 14, eyeY - 34);
      ctx.lineTo(cx - dir * 22, eyeY - 23);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + dir * 20, eyeY - 44);
      ctx.lineTo(cx + dir * 35, eyeY - 42);
      ctx.lineTo(cx + dir * 31, eyeY - 33);
      ctx.lineTo(cx + dir * 18, eyeY - 34);
      ctx.closePath();
      ctx.fill();
    } else if (activeBrow === 'yoriichi_noble') {
      // Yoriichi solemn long classical eyebrow
      ctx.moveTo(cx - dir * 26, eyeY - 36);
      ctx.quadraticCurveTo(cx + dir * 4, eyeY - 46, cx + dir * 37, eyeY - 38);
      ctx.quadraticCurveTo(cx + dir * 6, eyeY - 40, cx - dir * 24, eyeY - 30);
      ctx.closePath();
      ctx.fill();
    } else {
      // 'determined' default (Tanjiro)
      ctx.moveTo(cx - dir * 24, eyeY - 35);
      ctx.quadraticCurveTo(cx + dir * 2, eyeY - 48, cx + dir * 32, eyeY - 38);
      ctx.quadraticCurveTo(cx + dir * 4, eyeY - 39, cx - dir * 22, eyeY - 27);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  };
  drawEyebrow(leftEyeX, -1);
  drawEyebrow(rightEyeX, 1);

  // 3. Expressive Demon Slayer Anime Eyes (12 distinct eye shapes)
  const drawAnimeEye = (cx: number, cy: number, dir: number) => {
    ctx.save();

    // Tengen Uzui flashy crimson eye makeup (drawn on left eye or subtly on both)
    if (activeEye === 'tengen_flashy' && dir < 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(190, 18, 60, 0.85)';
      // Three festive rays around left eye
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 22);
      ctx.lineTo(cx - 24, cy - 46);
      ctx.lineTo(cx - 2, cy - 28);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 6);
      ctx.lineTo(cx - 48, cy - 14);
      ctx.lineTo(cx - 26, cy + 4);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - 12, cy + 16);
      ctx.lineTo(cx - 26, cy + 42);
      ctx.lineTo(cx - 2, cy + 20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (isBlinking) {
      ctx.strokeStyle = '#141218';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy + 4);
      ctx.quadraticCurveTo(cx, cy + 14, cx + 26, cy + 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const shape = activeEye;
    const hScale =
      shape === 'narrow_focused'
        ? 0.72
        : shape === 'serene_half' || shape === 'yoriichi_solemn'
        ? 0.84
        : shape === 'blaze_wide' || shape === 'mitsuri_lashes' || shape === 'shinobu_compound'
        ? 1.08
        : 1.0;

    // Eyelid crease line
    ctx.strokeStyle = 'rgba(140, 90, 70, 0.75)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy - 22 * hScale);
    ctx.quadraticCurveTo(cx, cy - 30 * hScale, cx + 25, cy - 20 * hScale);
    ctx.stroke();

    // White Sclera (Angular Ufotable almond-polygon shape)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    if (shape === 'sharp_angled' || shape === 'tengen_flashy') {
      ctx.moveTo(cx - 28 * dir, cy + 5);
      ctx.lineTo(cx - 10 * dir, cy - 18 * hScale);
      ctx.lineTo(cx + 27 * dir, cy - 16 * hScale);
      ctx.lineTo(cx + 20 * dir, cy + 16 * hScale);
      ctx.quadraticCurveTo(cx - 5 * dir, cy + 20 * hScale, cx - 28 * dir, cy + 5);
    } else if (shape === 'zenitsu_droopy') {
      ctx.moveTo(cx - 26 * dir, cy - 2);
      ctx.quadraticCurveTo(cx, cy - 22 * hScale, cx + 27 * dir, cy + 4 * hScale);
      ctx.quadraticCurveTo(cx + 18 * dir, cy + 20 * hScale, cx - 10 * dir, cy + 18 * hScale);
      ctx.closePath();
    } else {
      ctx.moveTo(cx - 27, cy + 2);
      ctx.quadraticCurveTo(cx - 12, cy - 22 * hScale, cx + 24, cy - 15 * hScale);
      ctx.quadraticCurveTo(cx + 29, cy + 4 * hScale, cx + 18, cy + 18 * hScale);
      ctx.quadraticCurveTo(cx - 8, cy + 22 * hScale, cx - 27, cy + 2);
    }
    ctx.closePath();
    ctx.fill();

    // Clip inside sclera for iris & highlights
    ctx.save();
    ctx.clip();

    // Subtle upper sclera shadow
    ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
    ctx.fillRect(cx - 32, cy - 26, 64, 14);

    if (shape === 'gyomei_blind') {
      // Gyomei Himejima spiritual white eyes with subtle milky gradient & tear line
      const blindGrad = ctx.createLinearGradient(cx, cy - 18, cx, cy + 20);
      blindGrad.addColorStop(0, '#cbd5e1');
      blindGrad.addColorStop(0.5, '#f1f5f9');
      blindGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = blindGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, 18.5, 19.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      // Expressive Iris
      const irisRadiusX =
        shape === 'blaze_wide' || shape === 'shinobu_compound' || shape === 'mitsuri_lashes'
          ? 19.8
          : 18;
      const irisRadiusY =
        (shape === 'narrow_focused' ? 16.5 : 20) * Math.max(0.88, hScale);

      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, irisRadiusX, irisRadiusY, 0, 0, Math.PI * 2);
      ctx.fill();

      const irisGrad = ctx.createLinearGradient(cx, cy - 18, cx, cy + 20);
      if (shape === 'blaze_wide') {
        // Rengoku fiery ring gradient
        irisGrad.addColorStop(0, '#7f1d1d');
        irisGrad.addColorStop(0.35, eyeColorHex);
        irisGrad.addColorStop(0.78, '#f97316');
        irisGrad.addColorStop(0.95, '#fde047');
        irisGrad.addColorStop(1, '#ffffff');
      } else if (shape === 'shinobu_compound') {
        // Shinobu Kocho compound butterfly gradient
        irisGrad.addColorStop(0, '#1e1b4b');
        irisGrad.addColorStop(0.45, eyeColorHex);
        irisGrad.addColorStop(0.88, '#e9d5ff');
        irisGrad.addColorStop(1, '#ffffff');
      } else if (shape === 'kanao_floral') {
        irisGrad.addColorStop(0, '#2e1065');
        irisGrad.addColorStop(0.4, eyeColorHex);
        irisGrad.addColorStop(0.85, '#fbcfe8');
        irisGrad.addColorStop(1, '#ffffff');
      } else {
        irisGrad.addColorStop(0, '#18181b');
        irisGrad.addColorStop(0.38, eyeColorHex);
        irisGrad.addColorStop(0.85, eyeColorHex);
        irisGrad.addColorStop(1, '#ffffff');
      }
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, irisRadiusX - 2.2, irisRadiusY - 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      if (shape === 'shinobu_compound') {
        // Compound crosshatch pattern instead of pupil
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.2;
        for (let i = -14; i <= 14; i += 6) {
          ctx.beginPath();
          ctx.moveTo(cx + i, cy - 16);
          ctx.lineTo(cx + i + 8, cy + 16);
          ctx.moveTo(cx + i, cy + 16);
          ctx.lineTo(cx + i + 8, cy - 16);
          ctx.stroke();
        }
        // Subtle lower butterfly glow
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 9, 9, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Rengoku extra concentric ring
        if (shape === 'blaze_wide') {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.ellipse(cx, cy + 1, 11.5, 12.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Center pupil
        ctx.fillStyle = shape === 'blaze_wide' ? '#450a0a' : '#09090b';
        ctx.beginPath();
        if (shape === 'sharp_angled' || shape === 'narrow_focused') {
          // Vertical slit/diamond pupil (Sanemi / Obanai)
          ctx.moveTo(cx, cy - 9.5);
          ctx.lineTo(cx + 5.2, cy);
          ctx.lineTo(cx, cy + 9.5);
          ctx.lineTo(cx - 5.2, cy);
          ctx.closePath();
        } else {
          ctx.ellipse(cx, cy, 7.2, 8.8, 0, 0, Math.PI * 2);
        }
        ctx.fill();

        if (shape === 'blaze_wide') {
          // White pinpoint ring around Rengoku pupil
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Lower Ufotable bright crescent highlight inside iris
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy + 3, 12, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.stroke();

        // Crisp White Anime Catchlights
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 7, cy - 7 * hScale, shape === 'mitsuri_lashes' ? 5.8 : 5.0, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx + 7, cy + 7 * hScale, shape === 'kanao_floral' ? 4.0 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore(); // Remove sclera clip

    // Thick Sumi-e Black Upper Eyelash Arch
    ctx.fillStyle = '#0f0e13';
    ctx.beginPath();
    ctx.moveTo(cx - 30, cy + 4);
    ctx.quadraticCurveTo(cx - 12, cy - 26 * hScale, cx + 27, cy - 17 * hScale);
    ctx.lineTo(cx + 31, cy - 22 * hScale);
    ctx.quadraticCurveTo(cx - 10, cy - 33 * hScale, cx - 31, cy - 1);
    ctx.closePath();
    ctx.fill();

    // Outer Winged Lash Spike
    ctx.beginPath();
    ctx.moveTo(cx + dir * 24, cy - 16 * hScale);
    ctx.lineTo(cx + dir * 34, cy - 22 * hScale);
    ctx.lineTo(cx + dir * 26, cy - 9 * hScale);
    ctx.closePath();
    ctx.fill();

    // Extra lower eyelashes + beauty mole for Mitsuri / Nezuko style
    if (shape === 'mitsuri_lashes') {
      ctx.fillStyle = '#0f0e13';
      [-10, 0, 10].forEach((offset) => {
        ctx.beginPath();
        ctx.moveTo(cx + offset - 2, cy + 17 * hScale);
        ctx.lineTo(cx + offset, cy + 24 * hScale);
        ctx.lineTo(cx + offset + 2, cy + 17 * hScale);
        ctx.closePath();
        ctx.fill();
      });
      // Iconic beauty mark under each eye
      ctx.beginPath();
      ctx.arc(cx + dir * 4, cy + 28 * hScale, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lower Eyelash Line
    ctx.strokeStyle = '#1e1b24';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 18 * hScale);
    ctx.quadraticCurveTo(cx + 2, cy + 21 * hScale, cx + 18, cy + 16 * hScale);
    ctx.stroke();

    ctx.restore();
  };

  drawAnimeEye(leftEyeX, eyeY, -1);
  drawAnimeEye(rightEyeX, eyeY, 1);

  // 4. Demon Slayer Anime Nose Styles (8 distinct styles)
  ctx.save();
  if (activeNose === 'sharp_aquiline') {
    // Rengoku / Giyu sharp angular nose bridge & deeper triangular shadow
    ctx.fillStyle = 'rgba(195, 132, 105, 0.85)';
    ctx.beginPath();
    ctx.moveTo(256, 266);
    ctx.lineTo(244, 305);
    ctx.lineTo(256, 310);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#5c3224';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(256, 268);
    ctx.lineTo(248, 304);
    ctx.lineTo(258, 309);
    ctx.stroke();
  } else if (activeNose === 'delicate_button') {
    // Nezuko / Shinobu / Kanao delicate small nose
    ctx.fillStyle = 'rgba(205, 148, 122, 0.68)';
    ctx.beginPath();
    ctx.moveTo(256, 286);
    ctx.lineTo(250, 303);
    ctx.lineTo(256, 306);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#6b3e2e';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(255, 290);
    ctx.lineTo(252, 303);
    ctx.lineTo(257, 305);
    ctx.stroke();
  } else if (activeNose === 'broad_warrior') {
    // Gyomei / Tengen structured wider bridge with nostril accents
    ctx.fillStyle = 'rgba(195, 134, 108, 0.82)';
    ctx.beginPath();
    ctx.moveTo(256, 270);
    ctx.lineTo(242, 305);
    ctx.lineTo(256, 309);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#5c3224';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(255, 274);
    ctx.lineTo(245, 304);
    ctx.lineTo(256, 308);
    ctx.stroke();

    // Subtle nostril ticks
    ctx.fillStyle = '#5c3224';
    ctx.beginPath();
    ctx.arc(248, 308, 2.0, 0, Math.PI * 2);
    ctx.arc(262, 308, 2.0, 0, Math.PI * 2);
    ctx.fill();
  } else if (activeNose === 'upturned_youth') {
    // Zenitsu / Muichiro upturned nose with bright tip highlight
    ctx.fillStyle = 'rgba(205, 145, 118, 0.75)';
    ctx.beginPath();
    ctx.moveTo(256, 279);
    ctx.lineTo(247, 301);
    ctx.lineTo(256, 304);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(258, 298, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6b3e2e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(254, 284);
    ctx.lineTo(250, 301);
    ctx.lineTo(258, 303);
    ctx.stroke();
  } else if (activeNose === 'scarred_bridge') {
    // Sanemi / Genya nose with battle scar across bridge
    ctx.fillStyle = 'rgba(198, 138, 112, 0.8)';
    ctx.beginPath();
    ctx.moveTo(256, 272);
    ctx.lineTo(246, 305);
    ctx.lineTo(256, 308);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#5c3224';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(255, 276);
    ctx.lineTo(249, 304);
    ctx.lineTo(257, 307);
    ctx.stroke();

    // Cross bridge scar
    ctx.strokeStyle = 'rgba(165, 62, 54, 0.9)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(234, 286);
    ctx.lineTo(278, 293);
    ctx.stroke();
  } else if (activeNose === 'bandaged_taisho') {
    // Classic nose + bandage over nasal bridge
    ctx.fillStyle = 'rgba(205, 145, 118, 0.75)';
    ctx.beginPath();
    ctx.moveTo(256, 275);
    ctx.lineTo(247, 304);
    ctx.lineTo(256, 307);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(256, 285);
    ctx.rotate(-0.06);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.8;
    ctx.fillRect(-24, -8, 48, 16);
    ctx.strokeRect(-24, -8, 48, 16);
    ctx.restore();
  } else if (activeNose === 'noble_straight') {
    // Yoriichi / Kagaya long straight aristocratic nose
    ctx.fillStyle = 'rgba(202, 142, 115, 0.72)';
    ctx.beginPath();
    ctx.moveTo(256, 262);
    ctx.lineTo(249, 306);
    ctx.lineTo(256, 308);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#6b3e2e';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(256, 264);
    ctx.lineTo(252, 305);
    ctx.lineTo(257, 308);
    ctx.stroke();
  } else {
    // 'classic_ufotable' default (Tanjiro)
    ctx.fillStyle = 'rgba(205, 145, 118, 0.75)';
    ctx.beginPath();
    ctx.moveTo(256, 275);
    ctx.lineTo(247, 304);
    ctx.lineTo(256, 307);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#6b3e2e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(255, 282);
    ctx.lineTo(251, 304);
    ctx.lineTo(257, 307);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Demon Slayer Mouth Styles (10 distinct expressions)
  ctx.save();
  ctx.strokeStyle = '#5c2d24';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';

  if (activeMouth === 'gentle_smile') {
    ctx.beginPath();
    ctx.moveTo(232, 338);
    ctx.quadraticCurveTo(256, 352, 280, 338);
    ctx.stroke();
  } else if (activeMouth === 'serious') {
    ctx.beginPath();
    ctx.moveTo(236, 344);
    ctx.quadraticCurveTo(256, 341, 276, 344);
    ctx.stroke();
  } else if (activeMouth === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(234, 345);
    ctx.quadraticCurveTo(258, 345, 282, 334);
    ctx.stroke();
  } else if (activeMouth === 'grit_fang') {
    ctx.beginPath();
    ctx.moveTo(232, 342);
    ctx.quadraticCurveTo(256, 348, 282, 337);
    ctx.stroke();
    // Little anime canine fang
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(268, 341);
    ctx.lineTo(273, 351);
    ctx.lineTo(277, 339);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (activeMouth === 'rengoku_grin') {
    // Kyojuro Rengoku wide beaming grin with bright teeth
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#4a1d17';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(224, 335);
    ctx.quadraticCurveTo(256, 340, 288, 335);
    ctx.quadraticCurveTo(278, 358, 256, 358);
    ctx.quadraticCurveTo(234, 358, 224, 335);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle tooth line
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(231, 346);
    ctx.quadraticCurveTo(256, 349, 281, 346);
    ctx.stroke();
  } else if (activeMouth === 'nezuko_bamboo') {
    // Nezuko Kamado iconic green bamboo muzzle with red cloth tie
    ctx.save();
    // Red cloth tie straps going toward cheeks
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(192, 332);
    ctx.lineTo(320, 332);
    ctx.stroke();

    // Bamboo cylinder body
    const bambooGrad = ctx.createLinearGradient(212, 326, 212, 356);
    bambooGrad.addColorStop(0, '#4d7c0f');
    bambooGrad.addColorStop(0.45, '#65a30d');
    bambooGrad.addColorStop(1, '#365314');
    ctx.fillStyle = bambooGrad;
    ctx.strokeStyle = '#1a2e05';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(212, 326, 88, 28, 10);
    ctx.fill();
    ctx.stroke();

    // Bamboo node rings
    ctx.strokeStyle = '#365314';
    ctx.lineWidth = 2.4;
    [-22, 0, 22].forEach((offset) => {
      ctx.beginPath();
      ctx.moveTo(256 + offset, 327);
      ctx.lineTo(256 + offset, 353);
      ctx.stroke();
    });
    ctx.restore();
  } else if (activeMouth === 'battle_shout') {
    // Total Concentration battle shout mouth
    ctx.fillStyle = '#7f1d1d';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(232, 336);
    ctx.quadraticCurveTo(256, 331, 280, 336);
    ctx.quadraticCurveTo(284, 357, 256, 359);
    ctx.quadraticCurveTo(228, 357, 232, 336);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Upper teeth row
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(235, 336);
    ctx.lineTo(277, 336);
    ctx.lineTo(275, 342);
    ctx.lineTo(237, 342);
    ctx.closePath();
    ctx.fill();

    // Lower tongue highlight
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(256, 352, 11, Math.PI, 0);
    ctx.fill();
  } else if (activeMouth === 'zenitsu_wavy') {
    // Zenitsu expressive wavy nervous mouth
    ctx.beginPath();
    ctx.moveTo(230, 343);
    ctx.quadraticCurveTo(240, 336, 248, 343);
    ctx.quadraticCurveTo(256, 350, 264, 343);
    ctx.quadraticCurveTo(272, 336, 282, 343);
    ctx.stroke();
  } else if (activeMouth === 'cat_smile') {
    // Mitsuri / Chibi sweet double-arch smile
    ctx.beginPath();
    ctx.moveTo(232, 340);
    ctx.quadraticCurveTo(244, 350, 256, 341);
    ctx.quadraticCurveTo(268, 350, 280, 340);
    ctx.stroke();
  } else {
    // 'confident' default (Tanjiro)
    ctx.beginPath();
    ctx.moveTo(234, 342);
    ctx.quadraticCurveTo(246, 346, 256, 344);
    ctx.quadraticCurveTo(268, 346, 280, 339);
    ctx.stroke();
  }

  // Subtle chin/lower-lip cel-shade line
  ctx.strokeStyle = 'rgba(195, 135, 110, 0.7)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(248, 362);
  ctx.quadraticCurveTo(256, 365, 264, 362);
  ctx.stroke();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  if (compactSize) {
    animeFaceTexCache.set(cacheKey, texture);
  }
  return texture;
}

const villagerClothingTexCache = new Map<string, THREE.CanvasTexture>();
const hakamaTrousersTexCache = new Map<string, THREE.CanvasTexture>();
const innerTunicTexCache = new Map<string, THREE.CanvasTexture>();
const kakuObiTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates authentic Taishō Roman / Wayō-Setchū Haori fabric textures
 * (ribbed Tsumugi wool, fine herringbone, silk slub, subtle Meisen pinstripe, and Kofu linen)
 * inspired directly by the reference photograph.
 */
export function createVillagerClothingTexture(
  styleId: VillagerClothingId,
  maxAnisotropy = 1
): THREE.CanvasTexture {
  const cacheKey = `${styleId}:${globalLowTextureQuality ? 1 : 0}`;
  const cached = villagerClothingTexCache.get(cacheKey);
  if (cached) return cached;

  const style =
    VILLAGER_CLOTHING_STYLES.find((s) => s.id === styleId) || VILLAGER_CLOTHING_STYLES[0];
  const size = globalLowTextureQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  if (size !== 512) {
    ctx.scale(size / 512, size / 512);
  }
  const S = 512;

  // Base kimono cloth gradient with soft Demon Slayer anime fabric depth
  const baseGrad = ctx.createLinearGradient(0, 0, 0, S);
  baseGrad.addColorStop(0, style.primaryHex);
  baseGrad.addColorStop(0.55, style.primaryHex);
  baseGrad.addColorStop(1, style.primaryHex);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, S, S);

  // Subtle woven silk/hemp twill weft & warp fibers (fine non-pixelated textile realism)
  const threadStep = globalLowTextureQuality ? 8 : 4;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
  for (let y = 0; y < S; y += threadStep) {
    ctx.fillRect(0, y, S, 1);
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
  for (let x = 0; x < S; x += threadStep) {
    ctx.fillRect(x, 0, 1, S);
  }

  if (style.pattern === 'ribbed_tsumugi') {
    // Authentic horizontal Tsumugi raw-silk / wool slub weave
    for (let y = 0; y < S; y += 6) {
      ctx.fillStyle = (y / 6) % 2 === 0 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(0, 0, 0, 0.09)';
      ctx.fillRect(0, y, S, 2.5);
    }
    for (let i = 0; i < 85; i++) {
      const sy = (i * 41) % S;
      const sx = (i * 97) % S;
      const slen = 28 + (i % 5) * 18;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(0, 0, 0, 0.065)';
      ctx.fillRect(sx, sy, slen, 1.5);
    }
  } else if (style.pattern === 'fine_herringbone') {
    // Diagonal herringbone twill weave
    ctx.lineWidth = 1.6;
    const colW = 24;
    for (let x = 0; x < S; x += colW) {
      const dir = (Math.floor(x / colW) % 2) === 0 ? 1 : -1;
      for (let y = -16; y < S + 16; y += 10) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + colW * 0.5, y + dir * 7);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.09)';
        ctx.beginPath();
        ctx.moveTo(x + colW * 0.5, y + dir * 7);
        ctx.lineTo(x + colW, y + dir * 14);
        ctx.stroke();
      }
    }
  } else if (style.pattern === 'meisen_pinstripe') {
    // Crisp Meisen silk vertical hairline stripes + subtle kasuri weave sheen
    for (let x = 0; x < S; x += 24) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.fillRect(x, 0, 2, S);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.fillRect(x + 4, 0, 2, S);
    }
  } else if (style.pattern === 'silk_slub') {
    // Smooth Taisho Habutae silk with organic slub gleams
    for (let i = 0; i < 110; i++) {
      const sy = (i * 23) % S;
      const sx = (i * 113) % S;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.055)' : 'rgba(0, 0, 0, 0.07)';
      ctx.fillRect(sx, sy, 36 + (i % 4) * 16, 1.8);
    }
  } else if (style.pattern === 'tweed_taisho') {
    // Soft woven wool flecks (non-blocky rounded fibers)
    for (let i = 0; i < 420; i++) {
      const fx = ((Math.sin(i * 17.3) * 43758.5453) % 1 + 1) % 1 * S;
      const fy = ((Math.cos(i * 31.7) * 28461.1357) % 1 + 1) % 1 * S;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.055)' : 'rgba(0, 0, 0, 0.085)';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 4.2, 1.6, (i % 6) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // 'linen_kofu': crisp natural cross-woven hemp/linen fibers
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    for (let x = 0; x < S; x += 8) ctx.fillRect(x, 0, 1.5, S);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.055)';
    for (let y = 0; y < S; y += 8) ctx.fillRect(0, y, S, 1.5);
  }

  // Soft anime-style drapery fold shadows & highlights across fabric width
  for (let x = 0; x < S; x += 85) {
    const foldGrad = ctx.createLinearGradient(x, 0, x + 54, 0);
    foldGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    foldGrad.addColorStop(0.35, 'rgba(0, 0, 0, 0.09)');
    foldGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.045)');
    foldGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = foldGrad;
    ctx.fillRect(x, 0, 54, S);
  }

  // Soft hem shadow gradient
  const hemGrad = ctx.createLinearGradient(0, S - 36, 0, S);
  hemGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  hemGrad.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
  ctx.fillStyle = hemGrad;
  ctx.fillRect(0, S - 36, S, 36);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = globalLowTextureQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = Math.min(4, maxAnisotropy);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  villagerClothingTexCache.set(cacheKey, texture);
  return texture;
}

/**
 * Generates authentic Japanese Shima (fine vertical pinstripe) Kimono fabric texture
 * with smooth textile weave and zero pixelation.
 */
export function createInnerTunicTexture(
  innerHex: string,
  trimHex: string,
  maxAnisotropy = 1
): THREE.CanvasTexture {
  const cacheKey = `${innerHex}|${trimHex}:${globalLowTextureQuality ? 1 : 0}`;
  const cached = innerTunicTexCache.get(cacheKey);
  if (cached) return cached;

  const size = globalLowTextureQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  if (size !== 512) {
    ctx.scale(size / 512, size / 512);
  }
  const S = 512;

  ctx.fillStyle = innerHex;
  ctx.fillRect(0, 0, S, S);

  // Fine woven vertical Shima silk threads
  for (let x = 0; x < S; x += 22) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.11)';
    ctx.fillRect(x, 0, 1.8, S);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.fillRect(x + 4, 0, 1.8, S);
  }

  // Delicate diagonal twill & weft micro-texture
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let y = 0; y < S; y += 4) {
    ctx.fillRect(0, y, S, 1);
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
  for (let x = 0; x < S; x += 6) {
    ctx.fillRect(x, 0, 1, S);
  }

  // Soft collar/torso crease shading
  const topShade = ctx.createLinearGradient(0, 0, 0, 64);
  topShade.addColorStop(0, 'rgba(0, 0, 0, 0.18)');
  topShade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, S, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = globalLowTextureQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = Math.min(4, maxAnisotropy);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  innerTunicTexCache.set(cacheKey, texture);
  return texture;
}

/**
 * Generates Demon Slayer pleated Hakama / Tattsuke-Bakama / Nagagi trouser fabric texture
 * with smooth woven cotton/gabardine threads and subtle crisp pleat shadow gradients.
 */
export function createHakamaTrousersTexture(
  baseHex: string,
  accentHex: string,
  maxAnisotropy = 1
): THREE.CanvasTexture {
  const cacheKey = `${baseHex}|${accentHex}:${globalLowTextureQuality ? 1 : 0}`;
  const cached = hakamaTrousersTexCache.get(cacheKey);
  if (cached) return cached;

  const size = globalLowTextureQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  if (size !== 512) {
    ctx.scale(size / 512, size / 512);
  }
  const S = 512;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);

  // Subtle woven gabardine & fine vertical threads
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let y = 0; y < S; y += 4) {
    ctx.fillRect(0, y, S, 1);
  }
  for (let x = 0; x < S; x += 24) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.07)';
    ctx.fillRect(x, 0, 1.5, S);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.fillRect(x + 3, 0, 1.5, S);
  }

  // Authentic anime Hakama vertical knife-pleat (Hida) shading gradients
  const pleatW = 64;
  for (let x = 0; x < S; x += pleatW) {
    const pGrad = ctx.createLinearGradient(x, 0, x + pleatW, 0);
    pGrad.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
    pGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.045)');
    pGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.03)');
    pGrad.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(x, 0, pleatW, S);
  }

  // Smooth tailored hem gradient
  const hemGrad = ctx.createLinearGradient(0, S - 42, 0, S);
  hemGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  hemGrad.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = hemGrad;
  ctx.fillRect(0, S - 42, S, 42);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = globalLowTextureQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = Math.min(4, maxAnisotropy);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  hakamaTrousersTexCache.set(cacheKey, texture);
  return texture;
}

/**
 * Generates refined ribbed-silk Taishō Kaku-Obi waist sash texture.
 */
export function createKakuObiTexture(
  obiHex: string,
  darkAccentHex: string,
  maxAnisotropy = 1
): THREE.CanvasTexture {
  const cacheKey = `${obiHex}|${darkAccentHex}:${globalLowTextureQuality ? 1 : 0}`;
  const cached = kakuObiTexCache.get(cacheKey);
  if (cached) return cached;

  const size = globalLowTextureQuality ? 64 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  if (size !== 256) {
    ctx.scale(size / 256, size / 256);
  }
  const S = 256;

  ctx.fillStyle = obiHex;
  ctx.fillRect(0, 0, S, S);

  const band = (yFrac: number, hFrac: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(0, yFrac * S, S, Math.max(2, hFrac * S));
  };

  band(0.0, 0.08, darkAccentHex);
  band(0.18, 0.12, '#f5eff3');
  band(0.38, 0.09, 'rgba(48, 38, 50, 0.58)');
  band(0.55, 0.14, '#f5eff3');
  band(0.76, 0.09, 'rgba(48, 38, 50, 0.58)');
  band(0.92, 0.08, darkAccentHex);

  // Fine ribbed Hakata-ori silk weave
  ctx.fillStyle = 'rgba(0, 0, 0, 0.075)';
  for (let x = 0; x < S; x += 4) {
    ctx.fillRect(x, 0, 1.5, S);
  }
  const sheen = ctx.createLinearGradient(0, 0, 0, S);
  sheen.addColorStop(0, 'rgba(0,0,0,0.16)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, S, S);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = globalLowTextureQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = Math.min(4, maxAnisotropy);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  kakuObiTexCache.set(cacheKey, texture);
  return texture;
}

// Alias for compatibility
export const createHaoriTexture = createVillagerClothingTexture;

/**
 * Generates traditional Tatami straw mat flooring texture for the inside of the village house.
 */
export function createTatamiTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  disableCanvasSmoothing(ctx);

  // Warm woven rush grass base
  ctx.fillStyle = '#b5a66b';
  ctx.fillRect(0, 0, 128, 128);

  // Horizontal straw weave lines
  ctx.fillStyle = '#a39357';
  for (let y = 0; y < 128; y += 4) {
    ctx.fillRect(0, y, 128, 2);
  }

  // Dark cloth borders (Tatami-beri)
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 128, 6);
  ctx.fillRect(0, 62, 128, 6);
  ctx.fillRect(0, 0, 6, 64);
  ctx.fillRect(62, 64, 6, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.anisotropy = maxAnisotropy;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

export function createGroundTexture(
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const size = lowQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  // Seamless periodic multi-octave organic meadow & moss pixel noise base (eliminates smooth plastic turf)
  const img = ctx.createImageData(size, size);
  const pxData = img.data;
  const TAU = Math.PI * 2;
  const tileFreqA = 4;
  const tileFreqB = 11;
  const tileFreqC = 27;
  for (let py = 0; py < size; py++) {
    const ty = (py / size) * TAU;
    const syA = Math.sin(ty * tileFreqA);
    const cyA = Math.cos(ty * tileFreqA);
    const syB = Math.sin(ty * tileFreqB + 1.3);
    const cyB = Math.cos(ty * tileFreqB + 0.7);
    const syC = Math.sin(ty * tileFreqC);
    for (let px = 0; px < size; px++) {
      const tx = (px / size) * TAU;
      const sxA = Math.sin(tx * tileFreqA + 0.4);
      const cxA = Math.cos(tx * tileFreqA - 0.5);
      const sxB = Math.sin(tx * tileFreqB);
      const cxB = Math.cos(tx * tileFreqB + 1.9);
      const sxC = Math.cos(tx * tileFreqC + py * 0.13);

      const nMacro = (sxA * cyA + cxA * syA) * 0.5;
      const nMid = (sxB * syB + cxB * cyB) * 0.5;
      const hMicro = Math.sin(px * 12.9898 + py * 78.233) * 43758.5453;
      const micro = hMicro - Math.floor(hMicro) - 0.5;
      const fineBlade = sxC * syC * 0.5 + micro * 0.45;

      // Balanced Taishō mountain-valley moss, soil humus, and sunlit sage turf
      const idx = (py * size + px) * 4;
      const r = 63 + nMacro * 14 + nMid * 10 + fineBlade * 12;
      const g = 86 + nMacro * 16 + nMid * 13 + fineBlade * 15;
      const b = 50 + nMacro * 8 + nMid * 7 + fineBlade * 8;
      pxData[idx] = Math.max(32, Math.min(130, Math.round(r)));
      pxData[idx + 1] = Math.max(46, Math.min(158, Math.round(g)));
      pxData[idx + 2] = Math.max(26, Math.min(104, Math.round(b)));
      pxData[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (size !== 512) {
    ctx.scale(size / 512, size / 512);
  }
  const S = 512;

  const hash = (i: number, salt: number) => {
    const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };

  // Smooth tileable mottled patches of meadow moss, warm cedar humus soil & sunlit sage clover
  const mottleCount = lowQuality ? 48 : 190;
  for (let i = 0; i < mottleCount; i++) {
    const cx = hash(i, 1) * S;
    const cy = hash(i, 2) * S;
    const rx = 20 + hash(i, 3) * 54;
    const ry = 16 + hash(i, 4) * 46;
    const rot = hash(i, 5) * Math.PI;
    const toneKind = i % 5;
    const colorRgba =
      toneKind === 0
        ? 'rgba(84, 65, 44, 0.24)'
        : toneKind === 1
        ? 'rgba(82, 108, 54, 0.24)'
        : toneKind === 2
        ? 'rgba(46, 70, 38, 0.26)'
        : toneKind === 3
        ? 'rgba(104, 83, 54, 0.16)'
        : 'rgba(66, 98, 50, 0.22)';

    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        const px = cx + ox;
        const py = cy + oy;
        if (px + rx < 0 || px - rx > S || py + ry < 0 || py - ry > S) continue;
        const g = ctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
        g.addColorStop(0, colorRgba);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.scale(1, ry / rx);
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Dense multi-blade grass tuft clusters (root AO shadow + crisp sunlit blades wrapped across seams)
  const clusterCount = lowQuality ? 75 : 340;
  ctx.lineCap = 'round';
  for (let i = 0; i < clusterCount; i++) {
    const cx = hash(i, 11) * S;
    const cy = hash(i, 12) * S;
    const blades = lowQuality ? 2 : 3 + (i % 2);
    const isDryCluster = i % 8 === 0;

    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -24 || px > S + 24 || py < -24 || py > S + 24) continue;

        // Soft root ambient occlusion pocket beneath each grass clump
        ctx.fillStyle = 'rgba(30, 44, 24, 0.28)';
        ctx.beginPath();
        ctx.ellipse(px, py + 1.5, 5.5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let b = 0; b < blades; b++) {
          const fan = (b / Math.max(1, blades - 1) - 0.5) * 1.15 + (hash(i * 7 + b, 15) - 0.5) * 0.4;
          const len = 7 + hash(i * 5 + b, 13) * 11;
          const tipX = px + Math.sin(fan) * len * 0.72;
          const tipY = py - Math.cos(fan) * len * 0.85;
          const ctrlX = px + Math.sin(fan) * len * 0.35;
          const ctrlY = py - len * 0.45;

          const bladeGrad = ctx.createLinearGradient(px, py, tipX, tipY);
          if (isDryCluster) {
            bladeGrad.addColorStop(0, 'rgba(66, 54, 34, 0.5)');
            bladeGrad.addColorStop(0.55, 'rgba(132, 108, 62, 0.52)');
            bladeGrad.addColorStop(1, 'rgba(168, 146, 86, 0.56)');
          } else if (i % 3 === 0) {
            bladeGrad.addColorStop(0, 'rgba(38, 60, 32, 0.48)');
            bladeGrad.addColorStop(0.55, 'rgba(84, 118, 56, 0.52)');
            bladeGrad.addColorStop(1, 'rgba(128, 162, 82, 0.56)');
          } else {
            bladeGrad.addColorStop(0, 'rgba(34, 54, 28, 0.46)');
            bladeGrad.addColorStop(0.55, 'rgba(68, 98, 48, 0.48)');
            bladeGrad.addColorStop(1, 'rgba(104, 138, 72, 0.52)');
          }

          ctx.strokeStyle = bladeGrad;
          ctx.lineWidth = isDryCluster ? 1.2 : 1.55;
          ctx.beginPath();
          ctx.moveTo(px + (b - 1) * 1.4, py);
          ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
          ctx.stroke();
        }
      }
    }
  }

  // Subtle wild clover rosettes, moss stipples & natural pebbles/leaves (seamlessly wrapped)
  if (!lowQuality) {
    for (let i = 0; i < 52; i++) {
      const cx = hash(i, 31) * S;
      const cy = hash(i, 32) * S;
      const rot = hash(i, 33) * Math.PI * 2;
      for (let ox = -S; ox <= S; ox += S) {
        for (let oy = -S; oy <= S; oy += S) {
          const px = cx + ox;
          const py = cy + oy;
          if (px < -12 || px > S + 12 || py < -12 || py > S + 12) continue;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(82, 118, 58, 0.34)' : 'rgba(98, 134, 68, 0.30)';
          for (let l = 0; l < 3; l++) {
            const la = rot + (l * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.arc(px + Math.cos(la) * 2.5, py + Math.sin(la) * 2.5, 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    for (let i = 0; i < 84; i++) {
      const cx = hash(i, 21) * S;
      const cy = hash(i, 22) * S;
      const rad = 1.4 + hash(i, 23) * 2.4;
      const rot = hash(i, 24) * Math.PI;
      ctx.fillStyle =
        i % 9 === 0
          ? 'rgba(166, 92, 52, 0.42)'
          : i % 5 === 0
          ? 'rgba(132, 126, 118, 0.40)'
          : 'rgba(82, 72, 58, 0.36)';
      for (let ox = -S; ox <= S; ox += S) {
        for (let oy = -S; oy <= S; oy += S) {
          const px = cx + ox;
          const py = cy + oy;
          if (px < -8 || px > S + 8 || py < -8 || py > S + 8) continue;
          ctx.beginPath();
          ctx.ellipse(px, py, rad * 1.25, rad * 0.85, rot, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1);
  return texture;
}

export function createStonePathTexture(
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const size = lowQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  if (size !== 512) {
    ctx.scale(size / 512, size / 512);
  }
  const S = 512;

  // Soft packed mossy earthen mortar matching Taishō village courtyards
  ctx.fillStyle = '#47433a';
  ctx.fillRect(0, 0, S, S);

  // Soft earthy/moss mortar variation across joints (periodically wrapped for seamless world-space tiling)
  for (let i = 0; i < (lowQuality ? 32 : 120); i++) {
    const mx = ((Math.sin(i * 41.3) * 43758.5453) % 1 + 1) % 1 * S;
    const my = ((Math.cos(i * 73.1) * 28461.1357) % 1 + 1) % 1 * S;
    const r = 14 + (i % 6) * 5;
    for (let ox = -S; ox <= S; ox += S) {
      if (mx + ox + r < 0 || mx + ox - r > S) continue;
      for (let oy = -S; oy <= S; oy += S) {
        if (my + oy + r < 0 || my + oy - r > S) continue;
        const gx = mx + ox;
        const gy = my + oy;
        const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
        g.addColorStop(0, i % 3 === 0 ? 'rgba(65, 86, 52, 0.34)' : 'rgba(92, 78, 60, 0.30)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Natural cut basalt & warm-grey granite flagstones with softly rounded edges
  const stones = [
    [12, 10, 224, 106],
    [252, 10, 246, 106],
    [12, 132, 152, 114],
    [180, 132, 194, 114],
    [390, 132, 108, 114],
    [12, 262, 248, 110],
    [276, 262, 222, 110],
    [12, 388, 172, 110],
    [200, 388, 182, 110],
    [398, 388, 100, 110],
  ];

  const baseTones = [
    ['#868b8d', '#6d7376', '#565c60'],
    ['#7d8388', '#676d73', '#4f555b'],
    ['#8b887f', '#727067', '#585750'],
    ['#7a8086', '#636a70', '#4c5258'],
    ['#848a8c', '#6a7074', '#52585c'],
  ];

  const drawRoundedStone = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  stones.forEach(([x, y, w, h], i) => {
    const [hi, mid, lo] = baseTones[i % baseTones.length];
    const radius = 14;

    // Soft ambient shadow inside seam
    drawRoundedStone(x - 2, y - 1, w + 4, h + 5, radius + 2);
    ctx.fillStyle = 'rgba(26, 24, 20, 0.55)';
    ctx.fill();

    // Smooth granite gradient fill
    drawRoundedStone(x, y, w, h, radius);
    const sGrad = ctx.createLinearGradient(x, y, x + w * 0.25, y + h);
    sGrad.addColorStop(0, hi);
    sGrad.addColorStop(0.55, mid);
    sGrad.addColorStop(1, lo);
    ctx.fillStyle = sGrad;
    ctx.fill();

    // Subtle chiseled top rim highlight
    ctx.strokeStyle = 'rgba(232, 234, 236, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Fine natural mineral speckles & hairline weathering inside stone face
    if (!lowQuality) {
      ctx.save();
      drawRoundedStone(x + 4, y + 4, w - 8, h - 8, radius - 3);
      ctx.clip();
      for (let k = 0; k < 28; k++) {
        const sx = x + (((Math.sin((i * 31 + k) * 19.7) * 43758.5) % 1 + 1) % 1) * w;
        const sy = y + (((Math.cos((i * 17 + k) * 43.3) * 19384.2) % 1 + 1) % 1) * h;
        const sr = 2 + (k % 5) * 1.4;
        ctx.fillStyle =
          k % 3 === 0 ? 'rgba(255, 255, 255, 0.08)' : 'rgba(30, 34, 38, 0.10)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, sr * 1.4, sr * 0.85, k * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1);
  return texture;
}

export function createMountainTrailTexture(
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const size = lowQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  if (size !== 512) {
    ctx.scale(size / 512, size / 512);
  }
  const S = 512;

  // Soft smooth packed-earth gradient blending into mossy verges along edges (harmonious with ground & village paths)
  const bgGrad = ctx.createLinearGradient(0, 0, S, 0);
  bgGrad.addColorStop(0.0, '#445036');
  bgGrad.addColorStop(0.12, '#5a4a36');
  bgGrad.addColorStop(0.28, '#735b43');
  bgGrad.addColorStop(0.5, '#6a533c');
  bgGrad.addColorStop(0.72, '#735b43');
  bgGrad.addColorStop(0.88, '#5a4a36');
  bgGrad.addColorStop(1.0, '#445036');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, S, S);

  // Gentle soft-worn wheel/foot track ruts
  const drawSoftRut = (cx: number) => {
    const rGrad = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0);
    rGrad.addColorStop(0, 'rgba(0,0,0,0)');
    rGrad.addColorStop(0.5, 'rgba(54, 39, 27, 0.24)');
    rGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rGrad;
    ctx.fillRect(cx - 28, 0, 56, S);
  };
  drawSoftRut(156);
  drawSoftRut(356);

  // Smooth organic dappled earth variation (seamless vertically)
  for (let i = 0; i < (lowQuality ? 70 : 280); i++) {
    const rxSeed = ((Math.sin(i * 19.31) * 43758.5453) % 1 + 1) % 1;
    const rySeed = ((Math.sin(i * 73.17) * 28461.1357) % 1 + 1) % 1;
    const cx = 44 + rxSeed * (S - 88);
    const cy = rySeed * S;
    const r = 10 + (i % 7) * 5;
    const edgeMask = Math.max(0.15, 1 - Math.abs(cx - 256) / 240);
    const tone =
      i % 3 === 0
        ? `rgba(146, 120, 88, ${0.14 * edgeMask})`
        : i % 3 === 1
        ? `rgba(74, 55, 38, ${0.16 * edgeMask})`
        : `rgba(88, 96, 62, ${0.14 * (1 - edgeMask * 0.6)})`;
    for (const oy of [0, -S, S]) {
      if (cy + oy + r < 0 || cy + oy - r > S) continue;
      const g = ctx.createRadialGradient(cx, cy + oy, 1, cx, cy + oy, r);
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Natural smooth river-worn stepping stones & scattered fine gravel along trail center
  const flatStones = [
    [248, 52, 44, 24, 0.14],
    [264, 178, 38, 22, -0.18],
    [244, 306, 46, 25, 0.08],
    [262, 434, 40, 22, -0.12],
  ];
  flatStones.forEach(([cx, cy, rx, ry, rot], idx) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(42, 33, 24, 0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 3, rx + 2, ry + 2, 0, 0, Math.PI * 2);
    ctx.fill();

    const stG = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 3, 0, 0, rx);
    stG.addColorStop(0, idx % 2 === 0 ? '#91979c' : '#858a8c');
    stG.addColorStop(1, '#5e6469');
    ctx.fillStyle = stG;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  if (!lowQuality) {
    for (let i = 0; i < 160; i++) {
      const gx = 68 + (((Math.sin(i * 61.7) * 43758.5) % 1 + 1) % 1) * (S - 136);
      const gy = (((Math.cos(i * 29.3) * 19384.2) % 1 + 1) % 1) * S;
      const rad = 1.4 + (i % 4) * 0.9;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(138, 132, 120, 0.42)'
          : i % 3 === 1
          ? 'rgba(72, 58, 44, 0.38)'
          : 'rgba(112, 98, 76, 0.34)';
      ctx.beginPath();
      ctx.ellipse(gx, gy, rad * 1.2, rad * 0.85, i * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 3.5);
  return texture;
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export type OniFaceVariant =
  | 'menor'
  | 'rastreador'
  | 'brawler'
  | 'lua_inferior'
  | 'spider'
  | 'brute'
  | 'shadow';
export type OniOutfitStyle =
  | 'feral_loincloth'
  | 'brawler_vest'
  | 'ronin_kimono'
  | 'noble_haori'
  | 'spider_silk'
  | 'brute_armor'
  | 'shadow_shroud';

const oniFaceTexCache = new Map<string, THREE.CanvasTexture>();
const oniBodyTexCache = new Map<string, THREE.CanvasTexture>();
const oniOutfitTexCache = new Map<string, THREE.CanvasTexture>();
let waistLanternTexCache: THREE.CanvasTexture | null = null;
const chochinLanternTexCache = new Map<string, THREE.CanvasTexture>();
let stoneToroWindowTexCache: THREE.CanvasTexture | null = null;
let lanternHaloTexCache: THREE.CanvasTexture | null = null;

/**
 * Generates a high-detail Taishō Chōchin waist lantern texture (256x256)
 * with glowing oiled washi paper, bamboo structural ribs with shadows,
 * dark lacquer end rims, paper fiber grain, and a crisp crimson Demon Slayer seal.
 */
export function createWaistLanternTexture(): THREE.CanvasTexture {
  if (waistLanternTexCache) return waistLanternTexCache;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Warm illuminated oiled washi paper gradient with hot central flame core
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#5a2b0c');
  grad.addColorStop(0.11, '#b8621c');
  grad.addColorStop(0.28, '#f5b841');
  grad.addColorStop(0.5, '#fff6cc');
  grad.addColorStop(0.72, '#f5b841');
  grad.addColorStop(0.89, '#a85216');
  grad.addColorStop(1.0, '#4a2008');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Radial inner flame glow blooms on front & back faces
  [64, 192].forEach((cx) => {
    const rGrad = ctx.createRadialGradient(cx, 128, 6, cx, 128, 84);
    rGrad.addColorStop(0, 'rgba(255, 252, 224, 0.72)');
    rGrad.addColorStop(0.45, 'rgba(255, 212, 112, 0.32)');
    rGrad.addColorStop(1, 'rgba(180, 83, 9, 0)');
    ctx.fillStyle = rGrad;
    ctx.fillRect(0, 0, 256, 256);
  });

  // Subtle vertical washi paper fiber texture
  ctx.fillStyle = 'rgba(120, 53, 15, 0.08)';
  for (let x = 0; x < 256; x += 4) {
    const hShift = ((x * 37) % 19) - 9;
    ctx.fillRect(x, 16 + hShift, 1.5, 220);
  }

  // Sculpted bamboo horizontal hoop ribs (dark cord + warm under-glow)
  for (let y = 24; y <= 232; y += 26) {
    ctx.fillStyle = 'rgba(34, 18, 8, 0.78)';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(255, 244, 196, 0.34)';
    ctx.fillRect(0, y + 4, 256, 2);
    ctx.fillStyle = 'rgba(110, 48, 12, 0.25)';
    ctx.fillRect(0, y - 2, 256, 2);
  }

  // Dark Urushi lacquer top & bottom binding bands with thin gold trim
  ctx.fillStyle = '#1b1410';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 242, 256, 14);
  ctx.fillStyle = '#d4a64a';
  ctx.fillRect(0, 14, 256, 2.5);
  ctx.fillRect(0, 239.5, 256, 2.5);

  // Twin Vermilion & Sumi-ink Taishō Hunter Crests on front & back
  [64, 192].forEach((cx) => {
    ctx.save();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, 128, 34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(127, 29, 29, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, 128, 28, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#240b0b';
    ctx.font = '900 34px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('滅', cx, 130);
    ctx.restore();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  waistLanternTexCache = texture;
  return texture;
}

/**
 * Generates an authentic ribbed Taishō Chōchin hanging lantern texture for villages,
 * residences, shrines, gates, and shops (warm amber, vermilion crimson, wisteria violet, or cool azure).
 */
export function createChochinLanternTexture(
  variant: 'warm' | 'crimson' | 'wisteria' | 'azure' = 'warm'
): THREE.CanvasTexture {
  const cached = chochinLanternTexCache.get(variant);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const palette =
    variant === 'crimson'
      ? {
          edge: '#5c0c0c',
          mid: '#dc2626',
          core: '#fecaca',
          rib: 'rgba(42, 8, 8, 0.78)',
          crest: '#1c0909',
          ring: '#fde047',
          kanji: '酒',
        }
      : variant === 'wisteria'
      ? {
          edge: '#3b0764',
          mid: '#a855f7',
          core: '#f5f3ff',
          rib: 'rgba(30, 11, 56, 0.72)',
          crest: '#2e1065',
          ring: '#e9d5ff',
          kanji: '藤',
        }
      : variant === 'azure'
      ? {
          edge: '#0c4a6e',
          mid: '#38bdf8',
          core: '#f0f9ff',
          rib: 'rgba(10, 32, 54, 0.72)',
          crest: '#082f49',
          ring: '#bae6fd',
          kanji: '水',
        }
      : {
          edge: '#854d0e',
          mid: '#f59e0b',
          core: '#fef9c3',
          rib: 'rgba(46, 22, 8, 0.72)',
          crest: '#451a03',
          ring: '#991b1b',
          kanji: '灯',
        };

  // Vertical oiled-paper candle gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, palette.edge);
  grad.addColorStop(0.18, palette.mid);
  grad.addColorStop(0.5, palette.core);
  grad.addColorStop(0.82, palette.mid);
  grad.addColorStop(1.0, palette.edge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle handmade washi fibers
  ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
  for (let x = 0; x < 256; x += 5) {
    ctx.fillRect(x, 14, 1.5, 228);
  }

  // Horizontal bamboo structural hoop ribs
  for (let y = 26; y <= 230; y += 22) {
    ctx.fillStyle = palette.rib;
    ctx.fillRect(0, y, 256, 3.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(0, y + 3.5, 256, 1.8);
  }

  // Lacquer top & bottom caps + trim lines
  ctx.fillStyle = '#171210';
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 242, 256, 14);
  ctx.fillStyle = '#d4a64a';
  ctx.fillRect(0, 14, 256, 2.5);
  ctx.fillRect(0, 239.5, 256, 2.5);

  // Traditional calligraphic motif on front & back faces
  [64, 192].forEach((cx) => {
    ctx.save();
    ctx.strokeStyle = palette.ring;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, 128, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = palette.crest;
    ctx.font = '900 32px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(palette.kanji, cx, 130);
    ctx.restore();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  chochinLanternTexCache.set(variant, texture);
  return texture;
}

/**
 * Generates a detailed carved stone Tōrō firebox (Hibukuro) window texture
 * with wooden/stone lattice mullions and warm glowing inner candle light.
 */
export function createStoneToroWindowTexture(): THREE.CanvasTexture {
  if (stoneToroWindowTexCache) return stoneToroWindowTexCache;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Warm glowing inner firebox gradient
  const rGrad = ctx.createRadialGradient(64, 68, 6, 64, 64, 62);
  rGrad.addColorStop(0.0, '#fffbeb');
  rGrad.addColorStop(0.35, '#fde047');
  rGrad.addColorStop(0.72, '#f59e0b');
  rGrad.addColorStop(1.0, '#92400e');
  ctx.fillStyle = rGrad;
  ctx.fillRect(0, 0, 128, 128);

  // Carved stone outer frame border
  ctx.strokeStyle = '#332e2a';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 114, 114);

  // Traditional Kumiko wooden lattice mullions inside the firebox window
  ctx.fillStyle = '#29221d';
  ctx.fillRect(61, 12, 6, 104);
  ctx.fillRect(36, 12, 4, 104);
  ctx.fillRect(88, 12, 4, 104);
  ctx.fillRect(12, 44, 104, 4);
  ctx.fillRect(12, 80, 104, 4);

  // Soft warm flame silhouette glowing behind the center lattice
  const flameGrad = ctx.createRadialGradient(64, 72, 2, 64, 68, 24);
  flameGrad.addColorStop(0, 'rgba(255, 255, 240, 0.92)');
  flameGrad.addColorStop(0.55, 'rgba(253, 224, 71, 0.45)');
  flameGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = flameGrad;
  ctx.fillRect(14, 14, 100, 100);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  stoneToroWindowTexCache = texture;
  return texture;
}

/**
 * Generates a soft radial additive volumetric halo texture for zero-light-cost
 * night lantern atmospheres across all villages and residences.
 */
export function createLanternHaloTexture(): THREE.CanvasTexture {
  if (lanternHaloTexCache) return lanternHaloTexCache;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(255, 250, 220, 0.92)');
  grad.addColorStop(0.22, 'rgba(255, 212, 120, 0.56)');
  grad.addColorStop(0.52, 'rgba(245, 158, 11, 0.22)');
  grad.addColorStop(0.82, 'rgba(217, 119, 6, 0.05)');
  grad.addColorStop(1.0, 'rgba(217, 119, 6, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  lanternHaloTexCache = texture;
  return texture;
}

/**
 * Generates a terrifying stylized Demon Slayer Anime Oni Face Texture.
 * Features sunken dark eye hollows, blood-veined sclera, glowing slit irises,
 * jagged curse markings, scars, and bloodstained snarling fangs.
 */
export function createOniAnimeFaceTexture(
  variantOrElite: boolean | OniFaceVariant = false
): THREE.CanvasTexture {
  const variant: OniFaceVariant =
    typeof variantOrElite === 'boolean'
      ? variantOrElite
        ? 'rastreador'
        : 'menor'
      : variantOrElite;

  const cached = oniFaceTexCache.get(variant);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const paletteMap: Record<
    OniFaceVariant,
    {
      skin: string;
      shadow: string;
      mark: string;
      scleraBg: string;
      iris: string;
      brow: string;
      vein: string;
    }
  > = {
    menor: {
      skin: '#6e1d23',
      shadow: '#31090d',
      mark: '#f87171',
      scleraBg: '#120204',
      iris: '#ff9d00',
      brow: '#070408',
      vein: '#2b060a',
    },
    rastreador: {
      skin: '#514266',
      shadow: '#1e132e',
      mark: '#c084fc',
      scleraBg: '#0c0317',
      iris: '#fb2d52',
      brow: '#06040a',
      vein: '#190b29',
    },
    brawler: {
      skin: '#a4b2c4',
      shadow: '#475569',
      mark: '#1d4ed8',
      scleraBg: '#060c1a',
      iris: '#facc15',
      brow: '#090d16',
      vein: '#1e3a8a',
    },
    lua_inferior: {
      skin: '#3d1c59',
      shadow: '#140626',
      mark: '#fbbf24',
      scleraBg: '#080112',
      iris: '#ffbe0b',
      brow: '#040208',
      vein: '#7e22ce',
    },
    spider: {
      skin: '#cbd5e1',
      shadow: '#475569',
      mark: '#991b1b',
      scleraBg: '#070205',
      iris: '#ef4444',
      brow: '#09090b',
      vein: '#7f1d1d',
    },
    brute: {
      skin: '#3c4352',
      shadow: '#131720',
      mark: '#dc2626',
      scleraBg: '#0a0406',
      iris: '#ff4500',
      brow: '#050608',
      vein: '#991b1b',
    },
    shadow: {
      skin: '#161624',
      shadow: '#05050a',
      mark: '#e11d48',
      scleraBg: '#030108',
      iris: '#d946ef',
      brow: '#020205',
      vein: '#881337',
    },
  };

  const pal = paletteMap[variant];

  // Base demonic skin tone
  ctx.fillStyle = pal.skin;
  ctx.fillRect(0, 0, 512, 512);

  // Heavy menacing forehead & brow shadow + dark lower jaw shadow
  const shade = ctx.createLinearGradient(0, 0, 0, 245);
  shade.addColorStop(0, 'rgba(6, 3, 12, 0.90)');
  shade.addColorStop(0.65, 'rgba(6, 3, 12, 0.34)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 512, 245);

  // Gaunt sunken cheekbone & under-eye hollows (makes face gaunt & frightening)
  ctx.fillStyle = pal.shadow;
  ctx.globalAlpha = 0.58;
  ctx.beginPath();
  ctx.ellipse(154, 326, 46, 76, 0.28, 0, Math.PI * 2);
  ctx.ellipse(358, 326, 46, 76, -0.28, 0, Math.PI * 2);
  ctx.fill();

  // Deep dark eye socket hollows
  ctx.fillStyle = '#07030a';
  ctx.globalAlpha = 0.62;
  ctx.beginPath();
  ctx.ellipse(202, 254, 42, 30, -0.14, 0, Math.PI * 2);
  ctx.ellipse(310, 254, 42, 30, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Pulsing demonic veins radiating from temples and eyes
  ctx.strokeStyle = pal.vein;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  [
    [138, 224, 162, 242, 150, 268],
    [374, 224, 350, 242, 362, 268],
    [176, 286, 166, 310, 182, 326],
    [336, 286, 346, 310, 330, 326],
    [232, 198, 246, 224, 240, 244],
    [280, 198, 266, 224, 272, 244],
  ].forEach(([x1, y1, x2, y2, x3, y3]) => {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
  });
  ctx.stroke();

  // Variant-specific terrifying curse markings / scars / skull warpaint
  ctx.strokeStyle = pal.mark;
  ctx.lineWidth = variant === 'brawler' || variant === 'brute' ? 6 : 4.2;
  ctx.beginPath();
  if (variant === 'brawler') {
    ctx.moveTo(256, 112);
    ctx.lineTo(256, 192);
    ctx.moveTo(182, 158);
    ctx.lineTo(222, 188);
    ctx.moveTo(330, 158);
    ctx.lineTo(290, 188);
    ctx.moveTo(150, 280);
    ctx.lineTo(192, 318);
    ctx.lineTo(172, 352);
    ctx.moveTo(362, 280);
    ctx.lineTo(320, 318);
    ctx.lineTo(340, 352);
  } else if (variant === 'lua_inferior') {
    ctx.moveTo(256, 108);
    ctx.lineTo(238, 142);
    ctx.lineTo(256, 178);
    ctx.lineTo(274, 142);
    ctx.closePath();
    ctx.moveTo(170, 164);
    ctx.lineTo(212, 194);
    ctx.moveTo(342, 164);
    ctx.lineTo(300, 194);
    ctx.moveTo(154, 288);
    ctx.lineTo(188, 328);
    ctx.moveTo(358, 288);
    ctx.lineTo(324, 328);
  } else if (variant === 'spider') {
    // Crimson arachnid web lines + temple spots
    ctx.moveTo(256, 118);
    ctx.lineTo(256, 196);
    ctx.moveTo(210, 148);
    ctx.quadraticCurveTo(256, 174, 302, 148);
    ctx.moveTo(168, 294);
    ctx.lineTo(202, 318);
    ctx.moveTo(344, 294);
    ctx.lineTo(310, 318);
  } else if (variant === 'brute') {
    // Jagged diagonal battle scar across right eye + crimson war markings
    ctx.moveTo(286, 172);
    ctx.lineTo(324, 292);
    ctx.moveTo(294, 212);
    ctx.lineTo(316, 206);
    ctx.moveTo(302, 244);
    ctx.lineTo(326, 238);
    ctx.moveTo(164, 154);
    ctx.lineTo(208, 188);
  } else if (variant === 'shadow') {
    // Glowing blood-runes & cracked skull striations
    ctx.moveTo(256, 114);
    ctx.lineTo(256, 186);
    ctx.moveTo(232, 142);
    ctx.lineTo(280, 142);
    ctx.moveTo(186, 298);
    ctx.lineTo(212, 336);
    ctx.moveTo(326, 298);
    ctx.lineTo(300, 336);
  } else {
    ctx.moveTo(256, 116);
    ctx.lineTo(256, 182);
    ctx.moveTo(256, 146);
    ctx.lineTo(214, 120);
    ctx.moveTo(256, 146);
    ctx.lineTo(298, 120);
    ctx.moveTo(180, 162);
    ctx.lineTo(215, 184);
    ctx.moveTo(332, 162);
    ctx.lineTo(297, 184);
    ctx.moveTo(162, 290);
    ctx.lineTo(194, 318);
    ctx.moveTo(350, 290);
    ctx.lineTo(318, 318);
  }
  ctx.stroke();

  const eyeY = 250;
  const leftEyeX = 202;
  const rightEyeX = 310;

  // Demonic Anime Eyes (sharper predatory angles & piercing glow)
  const drawOniAnimeEye = (cx: number, cy: number, dir: number, scale = 1.0) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Pitch-dark demonic sclera frame
    ctx.fillStyle = pal.scleraBg;
    ctx.beginPath();
    ctx.moveTo(-36 * dir, 7);
    ctx.lineTo(-10 * dir, -25);
    ctx.lineTo(33 * dir, -17);
    ctx.lineTo(26 * dir, 19);
    ctx.quadraticCurveTo(-4 * dir, 24, -36 * dir, 7);
    ctx.closePath();
    ctx.fill();

    // Outer bloody rim glow
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Glowing Demon Iris
    ctx.fillStyle = pal.iris;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner burning halo ring
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Razor vertical slit pupil
    ctx.fillStyle = '#030106';
    ctx.beginPath();
    ctx.moveTo(0, -14.5);
    ctx.lineTo(4.2, 0);
    ctx.lineTo(0, 14.5);
    ctx.lineTo(-4.2, 0);
    ctx.closePath();
    ctx.fill();

    // Sharp anime glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5.5, -5.5, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Heavy furrowed brow ridge
    ctx.fillStyle = pal.brow;
    ctx.beginPath();
    ctx.moveTo(-38 * dir, 5);
    ctx.quadraticCurveTo(-8 * dir, -35, 36 * dir, -17);
    ctx.lineTo(39 * dir, -26);
    ctx.quadraticCurveTo(-6 * dir, -44, -39 * dir, -6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  };

  drawOniAnimeEye(leftEyeX, eyeY, -1, 1.0);
  drawOniAnimeEye(rightEyeX, eyeY, 1, 1.0);

  // Spider Oni has 4 extra arachnid upper & outer eyes!
  if (variant === 'spider') {
    drawOniAnimeEye(178, 202, -1, 0.56);
    drawOniAnimeEye(334, 202, 1, 0.56);
    drawOniAnimeEye(226, 194, -1, 0.44);
    drawOniAnimeEye(286, 194, 1, 0.44);
  }

  // Sharp nose ridge shadow + flaring nostrils
  ctx.strokeStyle = '#08040a';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(256, 266);
  ctx.lineTo(251, 304);
  ctx.lineTo(261, 308);
  ctx.stroke();
  ctx.fillStyle = '#08040a';
  ctx.beginPath();
  ctx.arc(246, 310, 3.5, 0, Math.PI * 2);
  ctx.arc(266, 310, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Wide Sinister Snarling Demon Mouth with Jagged Blood-Tipped Fangs
  ctx.save();
  ctx.fillStyle = variant === 'shadow' ? '#e5e7eb' : '#070208';
  ctx.beginPath();
  ctx.moveTo(202, 344);
  ctx.quadraticCurveTo(256, 322, 310, 344);
  ctx.quadraticCurveTo(290, 390, 256, 388);
  ctx.quadraticCurveTo(222, 390, 202, 344);
  ctx.closePath();
  ctx.fill();

  if (variant === 'shadow') {
    // Skull teeth grid
    ctx.strokeStyle = '#05050a';
    ctx.lineWidth = 4;
    ctx.stroke();
    for (let tx = 214; tx <= 298; tx += 14) {
      ctx.beginPath();
      ctx.moveTo(tx, 336);
      ctx.lineTo(tx, 384);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(204, 360);
    ctx.lineTo(308, 360);
    ctx.stroke();
  } else {
    // Crimson inner gum & bloodstain corners
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(256, 358, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Jagged row of menacing upper & lower fangs
    ctx.fillStyle = '#fef3c7';
    const fangCoords = [
      [212, 342, 219, 366, 226, 343],
      [228, 341, 233, 358, 238, 340],
      [242, 339, 246, 355, 251, 339],
      [261, 339, 266, 355, 270, 339],
      [274, 340, 279, 358, 284, 341],
      [286, 343, 293, 366, 300, 342],
      // Lower fangs thrusting up
      [224, 376, 230, 356, 236, 378],
      [244, 381, 249, 362, 254, 382],
      [258, 382, 263, 362, 268, 381],
      [276, 378, 282, 356, 288, 376],
    ];
    fangCoords.forEach(([x1, y1, x2, y2, x3, y3]) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
    });

    // Subtle blood-crimson tips on corner fangs & mouth corners
    ctx.fillStyle = 'rgba(185, 28, 28, 0.72)';
    ctx.beginPath();
    ctx.arc(204, 348, 5, 0, Math.PI * 2);
    ctx.arc(308, 348, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  oniFaceTexCache.set(variant, texture);
  return texture;
}

/**
 * Generates cel-shaded muscular Oni skin with painted demonic curse tattoos, scars, and dark veins.
 */
export function createOniBodyTexture(
  skinHex: string,
  shadowHex: string,
  tattooHex: string
): THREE.CanvasTexture {
  const key = `${skinHex}_${shadowHex}_${tattooHex}`;
  const cached = oniBodyTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  // Deepened torso muscle shadow contours & sharp rib crevices
  ctx.fillStyle = shadowHex;
  ctx.globalAlpha = 0.42;
  ctx.fillRect(123, 44, 10, 138); // Linea alba
  for (let y = 98; y <= 164; y += 21) {
    ctx.fillRect(86, y, 84, 6);
  }
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(24, 88 + i * 18, 42, 5);
    ctx.fillRect(190, 88 + i * 18, 42, 5);
  }
  ctx.globalAlpha = 1;

  // Demonic curse tattoo bands, ritual scars & dark branching veins
  ctx.strokeStyle = tattooHex;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(14, 70);
  ctx.quadraticCurveTo(64, 90, 102, 132);
  ctx.moveTo(242, 70);
  ctx.quadraticCurveTo(192, 90, 154, 132);
  ctx.moveTo(22, 188);
  ctx.quadraticCurveTo(84, 170, 116, 200);
  ctx.moveTo(234, 188);
  ctx.quadraticCurveTo(172, 170, 140, 200);
  ctx.moveTo(128, 20);
  ctx.lineTo(128, 76);
  ctx.moveTo(104, 38);
  ctx.lineTo(128, 58);
  ctx.lineTo(152, 38);
  ctx.stroke();

  // Sharp dark vein branches
  ctx.lineWidth = 2.2;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.moveTo(64, 92);
  ctx.lineTo(52, 116);
  ctx.moveTo(192, 92);
  ctx.lineTo(204, 116);
  ctx.moveTo(128, 42);
  ctx.lineTo(110, 62);
  ctx.moveTo(128, 42);
  ctx.lineTo(146, 62);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  oniBodyTexCache.set(key, texture);
  return texture;
}

/**
 * Generates distinct Taisho-era Demon Slayer Oni clothing textures across all 7 archetypes.
 */
export function createOniOutfitTexture(
  style: OniOutfitStyle,
  primaryHex: string,
  secondaryHex: string,
  trimHex: string
): THREE.CanvasTexture {
  const key = `${style}_${primaryHex}_${secondaryHex}_${trimHex}`;
  const cached = oniOutfitTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 256);

  if (style === 'feral_loincloth') {
    ctx.fillStyle = secondaryHex;
    for (let y = 0; y < 256; y += 16) {
      ctx.fillRect(0, y, 256, 3);
    }
    ctx.fillStyle = trimHex;
    ctx.globalAlpha = 0.55;
    for (let x = 0; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.lineTo(x + 14, 214);
      ctx.lineTo(x + 28, 256);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (style === 'brawler_vest') {
    ctx.fillStyle = secondaryHex;
    ctx.fillRect(0, 0, 256, 26);
    ctx.fillRect(0, 216, 256, 40);
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 236, 236);
    for (let x = 24; x < 256; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 110);
      ctx.lineTo(x + 16, 128);
      ctx.lineTo(x, 146);
      ctx.lineTo(x - 16, 128);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (style === 'ronin_kimono') {
    ctx.strokeStyle = secondaryHex;
    ctx.lineWidth = 4;
    for (let i = -256; i < 256; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 224, 256, 14);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 238, 256, 18);
  } else if (style === 'spider_silk') {
    // Crimson/silver arachnid web weave over pitch-black silk
    ctx.strokeStyle = secondaryHex;
    ctx.lineWidth = 2.5;
    for (let cy = 64; cy <= 192; cy += 128) {
      for (let cx = 64; cx <= 192; cx += 128) {
        for (let r = 18; r <= 56; r += 19) {
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * 60, cy + Math.sin(ang) * 60);
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 224, 256, 10);
  } else if (style === 'brute_armor') {
    // Heavy riveted dark iron plate slats with crimson war trim
    ctx.fillStyle = secondaryHex;
    for (let y = 0; y < 256; y += 36) {
      ctx.fillRect(0, y, 256, 6);
      ctx.fillStyle = trimHex;
      for (let x = 16; x < 256; x += 32) {
        ctx.fillRect(x, y + 14, 6, 6);
      }
      ctx.fillStyle = secondaryHex;
    }
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 220, 256, 14);
  } else if (style === 'shadow_shroud') {
    // Tattered obsidian reaper shroud with glowing blood runes
    ctx.fillStyle = secondaryHex;
    for (let x = 0; x < 256; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.lineTo(x + 12, 198);
      ctx.lineTo(x + 24, 256);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 3;
    for (let x = 32; x < 256; x += 64) {
      ctx.strokeRect(x - 10, 120, 20, 44);
    }
  } else {
    // 'noble_haori': Lower Moon ornate silk pattern with gold & crimson/wisteria motifs
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 3;
    for (let y = 32; y < 220; y += 52) {
      for (let x = 32; x < 256; x += 52) {
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = secondaryHex;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 222, 256, 14);
    ctx.fillStyle = secondaryHex;
    ctx.fillRect(0, 236, 256, 20);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  oniOutfitTexCache.set(key, texture);
  return texture;
}

/**
 * Generates a crisp wooden directional signpost texture for Taisho-era village guidance.
 */
export function createSignpostTexture(
  topText: string,
  bottomText: string,
  arrowDir: 'left' | 'right' | 'both' = 'both'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Weathered wooden cedar plank
  ctx.fillStyle = '#451a03';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#78350f';
  ctx.fillRect(8, 8, 496, 240);

  // Wood grain slats
  ctx.fillStyle = 'rgba(69, 26, 3, 0.45)';
  for (let y = 14; y < 240; y += 18) {
    ctx.fillRect(8, y, 496, 3);
  }

  // Border & iron corner nails
  ctx.strokeStyle = '#291104';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#cbd5e1';
  [[18, 18], [494, 18], [18, 238], [494, 238]].forEach(([nx, ny]) => {
    ctx.beginPath();
    ctx.arc(nx, ny, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Calligraphic Taisho Japanese sign text
  ctx.fillStyle = '#fef3c7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(topText, 256, 78);

  ctx.font = 'bold 28px sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText(bottomText, 256, 165);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates traditional Japanese Noren shop banner texture for Village Onigiri Stalls.
 */
export function createShopNorenTexture(title: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, 0, 512, 256);

  // Split noren curtains
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(166, 0, 8, 256);
  ctx.fillRect(338, 0, 8, 256);

  // White crest / Kanji text
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(title, 256, 128);

  // Onigiri symbol / decorative border
  ctx.font = '32px sans-serif';
  ctx.fillText('🍙', 100, 128);
  ctx.fillText('🍙', 412, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates authentic Japanese Kawara (瓦) ceramic roof tile texture for Taisho-era houses & gates.
 * Uses crisp Point/Nearest filtering to preserve detailed ridges and tile edges.
 */
export function createKawaraRoofTileTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  disableCanvasSmoothing(ctx);

  // Deep slate-charcoal clay base
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 256);

  const cols = 8;
  const rows = 8;
  const colW = 256 / cols;
  const rowH = 256 / rows;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    // Horizontal overlapping tile shadow lip
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, y + rowH - 6, 256, 6);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, y, 256, 3);

    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      // Concave pan tile (Hiragawara)
      ctx.fillStyle = (r + c) % 2 === 0 ? '#1e293b' : '#233044';
      ctx.fillRect(x + 4, y + 3, colW - 8, rowH - 9);

      // Subtle highlight along concave curve
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 8, y + 4, colW - 16, 4);

      // Cylindrical ridge cap tile (Marugawara) between columns
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 3, y, 7, rowH);
      ctx.fillStyle = '#475569';
      ctx.fillRect(x - 1, y + 2, 3, rowH - 5);

      // Circular eave end-cap crest (Tomoe-mon hint) at bottom of each ridge
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x - 2, y + rowH - 6, 5, 4);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 3);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.anisotropy = maxAnisotropy;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates traditional Taisho-era Machiya exterior wall texture:
 * Upper half: White Shikkui lime plaster with exposed Hinoki timber pillars.
 * Lower wainscot: Namako-kabe (海鼠壁) dark slate tiles with raised white diagonal plaster joints.
 */
export function createTaishoWallTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  disableCanvasSmoothing(ctx);

  // Upper Shikkui warm white lime plaster (y: 0..148)
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(0, 0, 256, 148);

  // Subtle plaster trowel grain
  ctx.fillStyle = '#ebe4d5';
  for (let i = 0; i < 90; i++) {
    const px = (i * 37) % 256;
    const py = (i * 23) % 144;
    ctx.fillRect(px, py, 8, 2);
  }

  // Lower Namako-kabe (diagonal charcoal tile & raised white plaster joint lattice, y: 148..256)
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 148, 256, 108);

  // Diagonal white plaster joints (Namako)
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  const step = 32;
  for (let x = -128; x < 384; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 148);
    ctx.lineTo(x + 108, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 108, 148);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Horizontal cedar divider beam (Nageshi) between plaster and Namako-kabe
  ctx.fillStyle = '#3e2415';
  ctx.fillRect(0, 142, 256, 10);
  ctx.fillStyle = '#5c3620';
  ctx.fillRect(0, 144, 256, 3);

  // Top & bottom timber beams
  ctx.fillStyle = '#3e2415';
  ctx.fillRect(0, 0, 256, 10);
  ctx.fillRect(0, 246, 256, 10);

  // Vertical structural timber posts (Hashira)
  [0, 124, 248].forEach((px) => {
    ctx.fillStyle = '#3e2415';
    ctx.fillRect(px, 0, 8, 256);
    ctx.fillStyle = '#52301c';
    ctx.fillRect(px + 2, 0, 3, 256);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(2, 1);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.anisotropy = maxAnisotropy;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates traditional Shoji (障子) translucent washi paper sliding door texture
 * with Kumiko cedar lattice grid and lower Koshiita wooden kickboard.
 */
export function createShojiScreenTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  disableCanvasSmoothing(ctx);

  // Warm backlit Washi rice paper
  ctx.fillStyle = '#fef9eb';
  ctx.fillRect(0, 0, 256, 196);

  // Subtle warm lantern glow gradient in center of shoji
  const grad = ctx.createRadialGradient(128, 100, 12, 128, 100, 120);
  grad.addColorStop(0, '#fffbeb');
  grad.addColorStop(1, '#f3e8d2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 196);

  // Lower cedar kick-panel (Koshiita)
  ctx.fillStyle = '#5c3620';
  ctx.fillRect(0, 196, 256, 60);
  ctx.fillStyle = '#472816';
  for (let x = 0; x < 256; x += 16) {
    ctx.fillRect(x, 196, 2, 60);
  }

  // Kumiko wooden lattice grid
  ctx.fillStyle = '#4a2a18';
  const vCols = 8;
  const hRows = 6;
  for (let c = 0; c <= vCols; c++) {
    const x = Math.min(252, Math.round((c * 256) / vCols));
    ctx.fillRect(x, 0, c === 0 || c === vCols || c === 4 ? 6 : 3, 256);
  }
  for (let r = 0; r <= hRows; r++) {
    const y = Math.round((r * 196) / hRows);
    ctx.fillRect(0, y, 256, r === 0 || r === hRows ? 6 : 3);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.anisotropy = maxAnisotropy;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates aged Japanese Hinoki / Cedar timber plank & pillar texture for Engawa verandas,
 * posts, beams, and Taisho defensive gates.
 */
export function createWoodTimberTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  disableCanvasSmoothing(ctx);

  ctx.fillStyle = '#54321d';
  ctx.fillRect(0, 0, 256, 256);

  // Plank seams and wood grain fibers
  const plankH = 32;
  for (let y = 0; y < 256; y += plankH) {
    ctx.fillStyle = (y / plankH) % 2 === 0 ? '#5c3720' : '#4d2d19';
    ctx.fillRect(0, y, 256, plankH);

    // Dark plank seam
    ctx.fillStyle = '#2b170b';
    ctx.fillRect(0, y, 256, 2);

    // Grain streaks
    ctx.fillStyle = '#6b4228';
    ctx.fillRect(16, y + 8, 96, 3);
    ctx.fillRect(140, y + 18, 88, 3);
    ctx.fillStyle = '#3d2212';
    ctx.fillRect(48, y + 22, 72, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.anisotropy = maxAnisotropy;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates Japanese Ishigaki (石垣) dry-laid polygonal stone foundation texture
 * for house foundations and village protective perimeter walls.
 */
export function createIshigakiStoneWallTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const lowQ = globalLowTextureQuality;
  const size = lowQ ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  if (size !== 512) ctx.scale(size / 512, size / 512);

  // Deep recessed earthy mortar & moss crevices
  ctx.fillStyle = '#262420';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle moss pockets along mortar joints
  for (let i = 0; i < (lowQ ? 20 : 72); i++) {
    const mx = (((Math.sin(i * 47.3) * 43758.5) % 1 + 1) % 1) * 512;
    const my = (((Math.cos(i * 83.7) * 19384.2) % 1 + 1) % 1) * 512;
    const mr = 10 + (i % 5) * 4;
    const mg = ctx.createRadialGradient(mx, my, 1, mx, my, mr);
    mg.addColorStop(0, 'rgba(64, 88, 48, 0.55)');
    mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  const shades = [
    ['#868e96', '#676f78', '#4a5159'],
    ['#929496', '#727579', '#53565b'],
    ['#7f7e77', '#61605b', '#464541'],
    ['#8b9094', '#6d7378', '#50555a'],
    ['#767d85', '#586069', '#3f464e'],
  ];
  const rows = 6;
  const rowH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    let x = (r % 2) * -36;
    let cIdx = 0;
    while (x < 512) {
      const w = 74 + ((r * 37 + cIdx * 53) % 52);
      const [hi, mid, lo] = shades[(r * 3 + cIdx) % shades.length];
      const pad = 3.5;
      const sx = x + pad;
      const sy = y + pad;
      const sw = w - pad * 2;
      const sh = rowH - pad * 2;

      // Natural chiseled irregular polygonal stone outline
      const jitter = (salt: number) =>
        Math.sin((r * 23 + cIdx * 41 + salt) * 19.7) * 3.2;
      ctx.beginPath();
      ctx.moveTo(sx + 6, sy + jitter(1));
      ctx.lineTo(sx + sw * 0.5, sy + jitter(2) * 0.7);
      ctx.lineTo(sx + sw - 6, sy + jitter(3));
      ctx.lineTo(sx + sw + jitter(4) * 0.6, sy + sh * 0.5);
      ctx.lineTo(sx + sw - 5, sy + sh + jitter(5));
      ctx.lineTo(sx + sw * 0.45, sy + sh + jitter(6) * 0.7);
      ctx.lineTo(sx + 6, sy + sh + jitter(7));
      ctx.lineTo(sx + jitter(8) * 0.6, sy + sh * 0.52);
      ctx.closePath();

      // Contact crevice ambient shadow
      ctx.save();
      ctx.shadowColor = 'rgba(12, 12, 10, 0.7)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1.5;
      ctx.shadowOffsetY = 2.5;
      const grad = ctx.createLinearGradient(sx, sy, sx + sw * 0.3, sy + sh);
      grad.addColorStop(0, hi);
      grad.addColorStop(0.55, mid);
      grad.addColorStop(1, lo);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      // Top-edge chiseled sunlight catch & inner stone weathering
      ctx.strokeStyle = 'rgba(232, 236, 240, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      if (!lowQ) {
        ctx.save();
        ctx.clip();
        for (let k = 0; k < 24; k++) {
          const gx = sx + (((Math.sin((r * 17 + cIdx * 31 + k) * 29.3) * 43758.5) % 1 + 1) % 1) * sw;
          const gy = sy + (((Math.cos((r * 13 + cIdx * 19 + k) * 41.7) * 28461.1) % 1 + 1) % 1) * sh;
          const gr = 1.6 + (k % 5) * 1.1;
          ctx.fillStyle =
            k % 4 === 0
              ? 'rgba(248, 250, 252, 0.14)'
              : k % 7 === 0
              ? 'rgba(72, 98, 52, 0.18)'
              : 'rgba(24, 26, 30, 0.14)';
          ctx.beginPath();
          ctx.ellipse(gx, gy, gr * 1.4, gr * 0.85, k * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle hairline stone crack
        if ((r + cIdx) % 3 === 0) {
          ctx.strokeStyle = 'rgba(24, 24, 26, 0.34)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(sx + sw * 0.25, sy + 4);
          ctx.lineTo(sx + sw * 0.42, sy + sh * 0.48);
          ctx.lineTo(sx + sw * 0.34, sy + sh - 5);
          ctx.stroke();
        }
        ctx.restore();
      }

      x += w;
      cIdx++;
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQ ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQ ? 1 : maxAnisotropy;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export type BreathingTrailPatternStyle =
  | 'pure_white'
  | 'water_waves'
  | 'flame_tongues'
  | 'sun_halo'
  | 'thunder_bolts'
  | 'wind_gale'
  | 'mist_clouds'
  | 'stone_shards'
  | 'serpent_coils'
  | 'petal_flurry'
  | 'crescent_moons';

/**
 * Generates an anime Ufotable / Demon Slayer-inspired Katana Slash Trail texture
 * tailored to the user's Breathing Style (or dense pure white with crisp sumi-e outline when unawakened).
 * UV orientation on the blade ribbon (CanvasTexture flipY = true):
 *   x = 0 (tail taper) -> 512 (leading active katana edge)
 *   y = 0 (UV v = 1.0, kissaki outer cutting edge) -> 256 (UV v = 0.0, habaki inner edge)
 */
export function createBreathingSlashTrailTexture(
  style: BreathingTrailPatternStyle = 'pure_white'
): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, W, H);

  // Full-bodied tapered crescent blade wake path (keeps leading right edge x = 512 flush with the katana!)
  const traceDenseSlashSilhouette = (inset = 0) => {
    ctx.beginPath();
    // Outer kissaki cutting edge (starts sharp near tail x=14, sweeps to outer margin y=14+inset)
    ctx.moveTo(14 + inset * 0.8, 56);
    ctx.bezierCurveTo(135, 22 + inset, 320, 12 + inset, W + 4, 14 + inset);
    // Flush right edge behind physical blade
    ctx.lineTo(W + 4, 232 - inset);
    // Bold sculpted Demon Slayer inner trail edge with dynamic ink-notches toward the tapering tail
    ctx.bezierCurveTo(420, 230 - inset, 345, 206 - inset, 285, 186 - inset);
    ctx.lineTo(298, 168 - inset);
    ctx.bezierCurveTo(235, 166 - inset, 178, 134 - inset, 142, 114 - inset);
    ctx.lineTo(154, 100 - inset);
    ctx.bezierCurveTo(100, 92 - inset * 0.5, 48, 72 - inset * 0.3, 14 + inset * 0.8, 56);
    ctx.closePath();
  };

  // Draws bold Ufotable sumi-e ink outline along outer cutting border, tail tip, and inner serrated border
  // (Leaving x >= W open so the pure white wake emerges cleanly off the steel katana without a black seam on the blade)
  const strokeDemonSlayerOutline = (inkColor: string, lineWidth = 10) => {
    ctx.save();
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Outer cutting contour + tail tip + inner serrated contour as a continuous open U-stroke
    ctx.beginPath();
    ctx.moveTo(W + 2, 14);
    ctx.bezierCurveTo(320, 12, 135, 22, 14, 56);
    ctx.bezierCurveTo(48, 72, 100, 92, 154, 100);
    ctx.lineTo(142, 114);
    ctx.bezierCurveTo(178, 134, 235, 166, 298, 168);
    ctx.lineTo(285, 186);
    ctx.bezierCurveTo(345, 206, 420, 230, W + 2, 232);
    ctx.stroke();
    ctx.restore();
  };

  if (style === 'pure_white') {
    // 1. Crisp dark sumi-e ink outline framing the outer edge, pointed tail, and inner calligraphy serrations
    strokeDemonSlayerOutline('#0a0d14', 12);

    // 2. Dense, solid, full-bodied pure white (#FFFFFF) cel fill
    traceDenseSlashSilhouette(3);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // 3. Internal Demon Slayer sumi-e kinetic brush splits & crisp tapered white speed shards
    ctx.save();
    traceDenseSlashSilhouette(4);
    ctx.clip();

    // Clean crisp upper highlight zone (100% pure white)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Sculpted calligraphic ink speed-cuts curving inside the dense white wake
    ctx.strokeStyle = 'rgba(12, 16, 28, 0.88)';
    ctx.lineCap = 'round';
    const drawBrushSplit = (
      x0: number,
      y0: number,
      cx: number,
      cy: number,
      x1: number,
      y1: number,
      w: number
    ) => {
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    };

    drawBrushSplit(110, 62, 260, 56, 462, 48, 3.8);
    drawBrushSplit(178, 96, 320, 94, 492, 92, 3.2);
    drawBrushSplit(255, 144, 370, 146, 502, 148, 3.0);
    drawBrushSplit(336, 192, 425, 194, 504, 196, 2.4);

    // Subtle crisp cel-shadow rim along the very lower edge inside the outline
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(288, 182);
    ctx.bezierCurveTo(350, 200, 422, 220, W, 222);
    ctx.stroke();

    ctx.restore();

    // 4. Trailing outlined pure-white kinetic anime flecks behind the main arc tail
    const flecks = [
      { x: 58, y: 112, len: 42, h: 6 },
      { x: 108, y: 156, len: 52, h: 7 },
      { x: 184, y: 196, len: 56, h: 7 },
    ];
    flecks.forEach((f) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(f.x - f.len, f.y);
      ctx.quadraticCurveTo(f.x - f.len * 0.35, f.y - f.h, f.x, f.y + 1);
      ctx.quadraticCurveTo(f.x - f.len * 0.35, f.y + f.h * 0.65, f.x - f.len, f.y);
      ctx.closePath();
      ctx.strokeStyle = '#0a0d14';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    });
  } else if (style === 'water_waves') {
    // Bold jet-black Kimetsu no Yaiba sumi-e ink silhouette outline
    strokeDemonSlayerOutline('#050911', 15);
    traceDenseSlashSilhouette(3);
    const arcGrad = ctx.createLinearGradient(0, 0, W, 0);
    arcGrad.addColorStop(0.0, '#082f49');
    arcGrad.addColorStop(0.35, '#0284c7');
    arcGrad.addColorStop(0.75, '#06b6d4');
    arcGrad.addColorStop(1.0, '#e0f2fe');
    ctx.fillStyle = arcGrad;
    ctx.fill();

    ctx.save();
    traceDenseSlashSilhouette(4);
    ctx.clip();

    // High-contrast layered Ukiyo-e water stripes (cyan / pure white / Prussian blue) with black ink dividers
    const drawRibbonStripe = (yTop: number, yBot: number, col: string) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(16, yTop + 26);
      ctx.bezierCurveTo(180, yTop - 6, 350, yTop + 10, W + 4, yTop);
      ctx.lineTo(W + 4, yBot);
      ctx.bezierCurveTo(350, yBot + 10, 180, yBot - 6, 16, yBot + 22);
      ctx.closePath();
      ctx.fill();
    };
    drawRibbonStripe(22, 62, '#22d3ee');
    drawRibbonStripe(58, 90, '#ffffff');
    drawRibbonStripe(90, 130, '#075985');
    drawRibbonStripe(128, 168, '#06b6d4');
    drawRibbonStripe(166, 196, '#f0f9ff');

    // Crisp jet-black sumi-e divider curves between bands
    ctx.strokeStyle = '#050911';
    ctx.lineCap = 'round';
    const inkBands = [60, 92, 130, 168];
    for (let i = 0; i < inkBands.length; i++) {
      const y = inkBands[i];
      ctx.lineWidth = i % 2 === 0 ? 5.2 : 4.2;
      ctx.beginPath();
      ctx.moveTo(42 + i * 24, y + 18);
      ctx.bezierCurveTo(190, y - 8, 355, y + 10, W + 2, y);
      ctx.stroke();
    }

    // Curling white Hokusai seafoam crests with crisp black outlines along outer edge
    for (let w = 0; w < 4; w++) {
      const cx = 132 + w * 104;
      const cy = 34 + (w % 2) * 8;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.arc(cx + 16, cy + 4, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 4.2;
      ctx.strokeStyle = '#050911';
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === 'flame_tongues' || style === 'sun_halo') {
    const isSun = style === 'sun_halo';
    // Bold charred jet-black sumi-e ink outline for unmistakable anime contrast
    strokeDemonSlayerOutline('#0a0404', 15);
    traceDenseSlashSilhouette(3);
    const arcGrad = ctx.createLinearGradient(0, 0, W, 0);
    arcGrad.addColorStop(0.0, isSun ? '#9f1239' : '#991b1b');
    arcGrad.addColorStop(0.38, isSun ? '#e11d48' : '#dc2626');
    arcGrad.addColorStop(0.76, '#f97316');
    arcGrad.addColorStop(1.0, '#fef08a');
    ctx.fillStyle = arcGrad;
    ctx.fill();

    ctx.save();
    traceDenseSlashSilhouette(4);
    ctx.clip();

    // Layered Ukiyo-e blazing fire ribbons separated by crisp charred sumi-e strokes
    const drawFireStripe = (yTop: number, yBot: number, col: string) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(16, yTop + 24);
      ctx.bezierCurveTo(175, yTop - 10, 345, yTop + 12, W + 4, yTop);
      ctx.lineTo(W + 4, yBot);
      ctx.bezierCurveTo(345, yBot + 12, 175, yBot - 10, 16, yBot + 20);
      ctx.closePath();
      ctx.fill();
    };
    drawFireStripe(24, 72, '#f97316');
    drawFireStripe(68, 118, '#facc15');
    drawFireStripe(94, 132, '#fffbeb');
    drawFireStripe(132, 176, '#ea580c');
    drawFireStripe(174, 214, '#991b1b');

    for (let f = 0; f < 5; f++) {
      const fx = 90 + f * 88;
      ctx.fillStyle = isSun ? '#fef9c3' : '#fde047';
      ctx.beginPath();
      ctx.moveTo(fx - 46, 168);
      ctx.quadraticCurveTo(fx - 8, 86, fx + 38, 32);
      ctx.quadraticCurveTo(fx + 10, 106, fx - 20, 186);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0a0404';
      ctx.lineWidth = 4.6;
      ctx.stroke();
    }
    if (isSun) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.8;
      [150, 290, 420].forEach((cx) => {
        ctx.beginPath();
        ctx.arc(cx, 78, 28, 0.3, Math.PI * 1.45);
        ctx.stroke();
      });
    }
    // Crisp dark ink flame dividers
    ctx.strokeStyle = '#0a0404';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(64, 86);
    ctx.bezierCurveTo(210, 62, 360, 80, W, 68);
    ctx.stroke();
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(112, 152);
    ctx.bezierCurveTo(240, 132, 375, 146, W, 138);
    ctx.stroke();
    ctx.restore();
  } else if (style === 'thunder_bolts') {
    // Bold Ufotable / Demon Slayer ink-black outer silhouette outline
    strokeDemonSlayerOutline('#07090f', 15);
    traceDenseSlashSilhouette(3);
    // Layered yellow-to-white core blended with electric sky-blue outer sweep
    const arcGrad = ctx.createLinearGradient(0, 0, W, H);
    arcGrad.addColorStop(0.0, '#0284c7');
    arcGrad.addColorStop(0.24, '#38bdf8');
    arcGrad.addColorStop(0.46, '#eab308');
    arcGrad.addColorStop(0.76, '#fde047');
    arcGrad.addColorStop(0.95, '#fef9c3');
    arcGrad.addColorStop(1.0, '#ffffff');
    ctx.fillStyle = arcGrad;
    ctx.fill();

    ctx.save();
    traceDenseSlashSilhouette(4);
    ctx.clip();

    // Secondary electric-blue outer wave ribbon along the lower trailing edge
    const blueBand = ctx.createLinearGradient(0, H * 0.45, 0, H);
    blueBand.addColorStop(0.0, 'rgba(56, 189, 248, 0.0)');
    blueBand.addColorStop(0.42, 'rgba(14, 165, 233, 0.72)');
    blueBand.addColorStop(0.82, 'rgba(56, 189, 248, 0.92)');
    blueBand.addColorStop(1.0, 'rgba(7, 9, 15, 0.92)');
    ctx.fillStyle = blueBand;
    ctx.fillRect(0, H * 0.44, W, H * 0.56);

    // Upper golden-yellow lightning crest with crisp black comic linework
    const drawBolt = (startY: number, amp: number, width: number, col: string, stepX = 32) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      ctx.moveTo(22, startY);
      for (let x = 54; x <= W; x += stepX) {
        const dir = ((x / stepX) | 0) % 2 === 0 ? -1 : 1;
        ctx.lineTo(x, startY + dir * amp);
      }
      ctx.stroke();
    };

    // Main jagged lightning bolt: thick ink-black outline -> electric blue halo -> white-gold core
    drawBolt(92, 32, 13.5, '#07090f', 30);
    drawBolt(92, 32, 8.6, '#38bdf8', 30);
    drawBolt(92, 32, 4.4, '#fffbeb', 30);

    // Secondary crackling lower bolt in electric blue & yellow with ink contour
    drawBolt(166, 22, 9.2, '#07090f', 26);
    drawBolt(166, 22, 5.2, '#fde047', 26);
    drawBolt(166, 22, 2.4, '#e0f2fe', 26);

    // Angular anime spark shards inside the trail
    for (let s = 0; s < 16; s++) {
      const sx = 58 + s * 29;
      const sy = 36 + ((s * 53) % 150);
      ctx.fillStyle = '#07090f';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 9);
      ctx.lineTo(sx + 5, sy);
      ctx.lineTo(sx, sy + 9);
      ctx.lineTo(sx - 5, sy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = s % 2 === 0 ? '#fef08a' : '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6);
      ctx.lineTo(sx + 3, sy);
      ctx.lineTo(sx, sy + 6);
      ctx.lineTo(sx - 3, sy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (style === 'wind_gale') {
    strokeDemonSlayerOutline('#052e16', 12);
    traceDenseSlashSilhouette(3);
    const arcGrad = ctx.createLinearGradient(0, 0, W, 0);
    arcGrad.addColorStop(0.0, '#15803d');
    arcGrad.addColorStop(0.5, '#22c55e');
    arcGrad.addColorStop(0.84, '#86efac');
    arcGrad.addColorStop(1.0, '#f0fdf4');
    ctx.fillStyle = arcGrad;
    ctx.fill();

    ctx.save();
    traceDenseSlashSilhouette(4);
    ctx.clip();
    for (let g = 0; g < 5; g++) {
      const gx = 84 + g * 88;
      ctx.strokeStyle = 'rgba(20, 83, 45, 0.78)';
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(gx - 56, 196);
      ctx.quadraticCurveTo(gx + 14, 102, gx + 66, 26);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(gx - 52, 188);
      ctx.quadraticCurveTo(gx + 18, 94, gx + 70, 20);
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === 'mist_clouds') {
    strokeDemonSlayerOutline('#1e3a5f', 11);
    traceDenseSlashSilhouette(3);
    const arcGrad = ctx.createLinearGradient(0, 0, W, 0);
    arcGrad.addColorStop(0.0, '#93c5fd');
    arcGrad.addColorStop(0.55, '#dbeafe');
    arcGrad.addColorStop(1.0, '#ffffff');
    ctx.fillStyle = arcGrad;
    ctx.fill();

    ctx.save();
    traceDenseSlashSilhouette(4);
    ctx.clip();
    for (let m = 0; m < 10; m++) {
      const mx = 68 + m * 46;
      const my = 66 + (m % 3) * 44;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(mx, my, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === 'stone_shards') {
    strokeDemonSlayerOutline('#1c1917', 12);
    traceDenseSlashSilhouette(3);
    const arcGrad = ctx.createLinearGradient(0, 0, W, 0);
    arcGrad.addColorStop(0.0, '#57534e');
    arcGrad.addColorStop(0.5, '#a8a29e');
    arcGrad.addColorStop(0.85, '#fde68a');
    arcGrad.addColorStop(1.0, '#fef3c7');
    ctx.fillStyle = arcGrad;
    ctx.fill();

    ctx.save();
    traceDenseSlashSilhouette(4);
    ctx.clip();
    for (let r = 0; r < 9; r++) {
      const rx = 80 + r * 52;
      const ry = 48 + ((r * 41) % 126);
      ctx.fillStyle = r % 2 === 0 ? '#fbbf24' : '#e7e5e4';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(rx, ry - 16);
      ctx.lineTo(rx + 20, ry);
      ctx.lineTo(rx - 4, ry + 14);
      ctx.lineTo(rx - 18, ry + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === 'serpent_coils') {
    strokeDemonSlayerOutline('#2e1065', 12);
    traceDenseSlashSilhouette(3);
    const arcGrad = ctx.createLinearGradient(0, 0, W, 0);
    arcGrad.addColorStop(0.0, '#6b21a8');
    arcGrad.addColorStop(0.5, '#a855f7');
    arcGrad.addColorStop(0.85, '#e9d5ff');
    arcGrad.addColorStop(1.0, '#ffffff');
    ctx.fillStyle = arcGrad;
    ctx.fill();

    ctx.save();
    traceDenseSlashSilhouette(4);
    ctx.clip();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    for (let x = 32; x <= W; x += 10) {
      const y = 104 + Math.sin(x * 0.045) * 44;
      if (x === 32) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(59, 7, 100, 0.72)';
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    for (let x = 32; x <= W; x += 10) {
      const y = 122 - Math.sin(x * 0.045) * 40;
      if (x === 32) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  } else if (style === 'petal_flurry') {
    strokeDemonSlayerOutline('#4a1230', 11);
    traceDenseSlashSilhouette(3);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.save();
    traceDenseSlashSilhouette(4);
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    for (let p = 0; p < 14; p++) {
      const px = 64 + p * 34;
      const py = 46 + ((p * 53) % 134);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((p % 5) * 0.45);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(80, 20, 50, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else {
    // 'crescent_moons'
    strokeDemonSlayerOutline('#1e1b4b', 12);
    traceDenseSlashSilhouette(3);
    const arcGrad = ctx.createLinearGradient(0, 0, W, 0);
    arcGrad.addColorStop(0.0, '#4338ca');
    arcGrad.addColorStop(0.5, '#818cf8');
    arcGrad.addColorStop(0.86, '#e0e7ff');
    arcGrad.addColorStop(1.0, '#ffffff');
    ctx.fillStyle = arcGrad;
    ctx.fill();

    ctx.save();
    traceDenseSlashSilhouette(4);
    ctx.clip();
    for (let c = 0; c < 6; c++) {
      const cx = 82 + c * 74;
      const cy = 64 + (c % 2) * 68;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.arc(cx - 8, cy, 17, Math.PI * 0.55, -Math.PI * 0.55, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createKatanaSlashTrailTexture(): THREE.CanvasTexture {
  return createBreathingSlashTrailTexture('pure_white');
}

/**
 * Generates a crisp Ufotable / Demon Slayer cel-cut slash mote sprite (pure white core with dark sumi-e ink outline).
 * Tinting via InstancedMesh instanceColor turns the white core into pure white (no breathing) or breathing hue while keeping the outline crisp dark ink!
 */
export function createDemonSlayerSlashMoteTexture(): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  // Sculpted asymmetric wind-shard / ink-fleck silhouette pointing along +X
  ctx.beginPath();
  ctx.moveTo(116, 64);
  ctx.bezierCurveTo(86, 36, 46, 26, 14, 52);
  ctx.bezierCurveTo(32, 62, 34, 68, 12, 82);
  ctx.bezierCurveTo(48, 98, 86, 88, 116, 64);
  ctx.closePath();

  // Crisp dark sumi-e contour (staying near black even under instanceColor multiplication)
  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = 11;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Pure opaque white interior core
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Secondary tiny satellite fleck behind tail
  ctx.beginPath();
  ctx.ellipse(24, 34, 9, 4.5, -0.35, 0, Math.PI * 2);
  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a vibrant, hand-drawn anime fire silhouette particle sprite with bold pitch-black ink outlines
 * and inner ink tongue contours (used along the katana cutting edge during Flame Breathing swings).
 */
export function createBlackOutlinedFlameShapeTexture(): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  // Outer multi-tongue licking flame silhouette (broad rounded base, tall sinuous center & curling side licks)
  const traceOuterFlame = () => {
    ctx.beginPath();
    ctx.moveTo(64, 114);
    ctx.bezierCurveTo(36, 114, 18, 94, 22, 68);
    ctx.bezierCurveTo(24, 58, 28, 52, 20, 44);
    ctx.bezierCurveTo(34, 48, 39, 58, 38, 68);
    ctx.bezierCurveTo(35, 50, 38, 32, 48, 22);
    ctx.bezierCurveTo(47, 36, 52, 46, 56, 52);
    ctx.bezierCurveTo(54, 34, 62, 16, 68, 8);
    ctx.bezierCurveTo(72, 24, 78, 38, 76, 56);
    ctx.bezierCurveTo(84, 42, 92, 34, 96, 28);
    ctx.bezierCurveTo(96, 44, 92, 56, 88, 66);
    ctx.bezierCurveTo(96, 56, 105, 50, 108, 46);
    ctx.bezierCurveTo(106, 66, 106, 88, 92, 102);
    ctx.bezierCurveTo(84, 110, 74, 114, 64, 114);
    ctx.closePath();
  };

  // 1. Thick pitch-black ink outer border
  traceOuterFlame();
  ctx.fillStyle = '#080404';
  ctx.fill();
  ctx.strokeStyle = '#080404';
  ctx.lineWidth = 10.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // 2. Vibrant vermilion-red to fiery orange outer flame gradient
  traceOuterFlame();
  const outerFireGrad = ctx.createLinearGradient(64, 114, 64, 10);
  outerFireGrad.addColorStop(0.0, '#ea580c');
  outerFireGrad.addColorStop(0.32, '#f97316');
  outerFireGrad.addColorStop(0.72, '#ef4444');
  outerFireGrad.addColorStop(1.0, '#dc2626');
  ctx.fillStyle = outerFireGrad;
  ctx.fill();

  // 3. Vibrant amber-orange mid flame tongue layer
  ctx.beginPath();
  ctx.moveTo(64, 110);
  ctx.bezierCurveTo(44, 110, 32, 95, 36, 74);
  ctx.bezierCurveTo(42, 80, 48, 84, 50, 72);
  ctx.bezierCurveTo(48, 54, 58, 34, 66, 22);
  ctx.bezierCurveTo(72, 38, 74, 54, 72, 68);
  ctx.bezierCurveTo(78, 56, 86, 48, 90, 44);
  ctx.bezierCurveTo(92, 64, 94, 86, 84, 100);
  ctx.bezierCurveTo(78, 107, 71, 110, 64, 110);
  ctx.closePath();
  const midFireGrad = ctx.createLinearGradient(64, 110, 64, 24);
  midFireGrad.addColorStop(0.0, '#f59e0b');
  midFireGrad.addColorStop(0.55, '#fb923c');
  midFireGrad.addColorStop(1.0, '#f97316');
  ctx.fillStyle = midFireGrad;
  ctx.fill();

  // 4. Inner solar-yellow blazing core flame tongue
  ctx.beginPath();
  ctx.moveTo(64, 106);
  ctx.bezierCurveTo(50, 106, 44, 94, 48, 78);
  ctx.bezierCurveTo(52, 82, 56, 84, 58, 72);
  ctx.bezierCurveTo(58, 58, 63, 44, 67, 36);
  ctx.bezierCurveTo(71, 48, 72, 62, 70, 76);
  ctx.bezierCurveTo(75, 68, 80, 64, 82, 60);
  ctx.bezierCurveTo(84, 78, 82, 96, 74, 103);
  ctx.bezierCurveTo(70, 106, 67, 106, 64, 106);
  ctx.closePath();
  const coreFireGrad = ctx.createLinearGradient(64, 106, 64, 38);
  coreFireGrad.addColorStop(0.0, '#fef9c3');
  coreFireGrad.addColorStop(0.38, '#fde047');
  coreFireGrad.addColorStop(1.0, '#facc15');
  ctx.fillStyle = coreFireGrad;
  ctx.fill();

  // 5. Crisp hand-drawn inner black ink flame contour lines (matching reference line-art!)
  ctx.strokeStyle = '#090505';
  ctx.lineWidth = 3.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // Left curling ink line
  ctx.moveTo(46, 100);
  ctx.quadraticCurveTo(36, 84, 41, 64);
  // Central wavy ink tongue stroke
  ctx.moveTo(58, 92);
  ctx.bezierCurveTo(53, 76, 61, 60, 66, 44);
  // Right curling ink tongue stroke
  ctx.moveTo(76, 98);
  ctx.bezierCurveTo(83, 84, 82, 68, 88, 56);
  ctx.stroke();

  // 6. Tiny detached black-outlined floating flame droplets rising above tips
  const miniWisps: Array<[number, number, number, string]> = [
    [35, 24, -0.35, '#fb923c'],
    [88, 16, 0.3, '#facc15'],
    [108, 34, 0.45, '#f97316'],
  ];
  for (const [wx, wy, rot, col] of miniWisps) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.bezierCurveTo(4.5, -2, 4.5, 5, 0, 7);
    ctx.bezierCurveTo(-4.5, 5, -4.5, -2, 0, -8);
    ctx.closePath();
    ctx.strokeStyle = '#080404';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a vibrant cartoon/anime teardrop water droplet sprite with bold asymmetric black ink outline
 * and crisp white specular highlight (used along the katana cutting edge during Water Breathing swings).
 */
export function createBlackOutlinedWaterDropTexture(): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  const traceTeardrop = (cx: number, topY: number, botY: number, halfW: number) => {
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.bezierCurveTo(
      cx + halfW * 0.42,
      topY + (botY - topY) * 0.28,
      cx + halfW,
      topY + (botY - topY) * 0.56,
      cx + halfW,
      topY + (botY - topY) * 0.74
    );
    ctx.bezierCurveTo(
      cx + halfW,
      botY + 2,
      cx + halfW * 0.46,
      botY,
      cx,
      botY
    );
    ctx.bezierCurveTo(
      cx - halfW * 0.46,
      botY,
      cx - halfW,
      botY + 2,
      cx - halfW,
      topY + (botY - topY) * 0.74
    );
    ctx.bezierCurveTo(
      cx - halfW,
      topY + (botY - topY) * 0.56,
      cx - halfW * 0.42,
      topY + (botY - topY) * 0.28,
      cx,
      topY
    );
    ctx.closePath();
  };

  // 1. Bold black ink outer shadow rim (slightly shifted right-down for thick cartoon shadow outline)
  traceTeardrop(67, 11, 117, 36);
  ctx.fillStyle = '#050a14';
  ctx.fill();
  ctx.strokeStyle = '#050a14';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 2. Crisp left/top black contour framing
  traceTeardrop(61, 11, 114, 34);
  ctx.strokeStyle = '#050a14';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 3. Vibrant glowing sky-blue / cyan droplet body fill
  traceTeardrop(61, 13, 112, 31.5);
  const dropGrad = ctx.createLinearGradient(34, 24, 88, 112);
  dropGrad.addColorStop(0.0, '#7dd3fc');
  dropGrad.addColorStop(0.36, '#38bdf8');
  dropGrad.addColorStop(0.82, '#0ea5e9');
  dropGrad.addColorStop(1.0, '#0284c7');
  ctx.fillStyle = dropGrad;
  ctx.fill();

  // 4. Soft luminous cyan crescent glow inside lower-left belly
  ctx.save();
  traceTeardrop(61, 13, 112, 31.5);
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(54, 86, 20, 18, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(186, 230, 253, 0.36)';
  ctx.fill();
  ctx.restore();

  // 5. Crisp tilted bright-white specular highlight pill on upper-left curve (exact match to reference!)
  ctx.save();
  ctx.translate(45, 58);
  ctx.rotate(0.34);
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.4, 12.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a delicate, low-density hollow air-pressure ring texture for unarmed martial arts fist strikes.
 */
export function createFistShockwaveTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 128;

  // Hollow, airy outer pressure ring without a blinding opaque center blob
  const radGrad = ctx.createRadialGradient(cx, cy, 42, cx, cy, 122);
  radGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  radGrad.addColorStop(0.56, 'rgba(224, 242, 254, 0.08)');
  radGrad.addColorStop(0.76, 'rgba(186, 230, 253, 0.36)');
  radGrad.addColorStop(0.88, 'rgba(255, 255, 255, 0.48)');
  radGrad.addColorStop(1.0, 'rgba(186, 230, 253, 0.0)');

  ctx.fillStyle = radGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  // Whisper-thin wispy wind lines around outer rim
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const rIn = i % 2 === 0 ? 78 : 88;
    const rOut = i % 2 === 0 ? 118 : 110;
    const grad = ctx.createLinearGradient(
      cx + Math.cos(ang) * rIn,
      cy + Math.sin(ang) * rIn,
      cx + Math.cos(ang) * rOut,
      cy + Math.sin(ang) * rOut
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
    ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates an airy, translucent wind-streak crescent arc for woodcutter axe & unarmed swings
 * (natural air trail without heavy opaque white bands).
 */
export function createSubtleWindArcTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);

  // Softly tapered wind-sheen along outer V (bottom->top across width) and faded along U tips
  for (let s = 0; s < 5; s++) {
    const y = 30 + s * 16;
    const grad = ctx.createLinearGradient(10, y, 246, y);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.28, `rgba(226, 244, 255, ${s === 2 ? 0.42 : 0.24})`);
    grad.addColorStop(0.65, `rgba(255, 255, 255, ${s === 2 ? 0.52 : 0.28})`);
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = s === 2 ? 3.2 : 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(14 + s * 6, y);
    ctx.lineTo(242 - s * 4, y + (s - 2) * 1.5);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

export type TreeBarkVariant = 'oak' | 'pine' | 'sakura' | 'birch';

/**
 * Generates realistic, seamless procedural bark textures for 4 distinct Japanese woodland tree species
 * (Furrowed Umber Oak, Scaly Russet Sugi Pine, Lenticel-Banded Cherry Sakura, Silvery Mountain Birch).
 */
export function createTreeBarkTexture(
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality,
  variant: TreeBarkVariant = 'oak'
): THREE.CanvasTexture {
  const size = lowQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  if (size !== 512) {
    ctx.scale(size / 512, size / 512);
  }
  const S = 512;

  if (variant === 'birch') {
    // Silvery-ivory papery mountain birch bark with horizontal charcoal lenticel scars & dark knots
    ctx.fillStyle = '#ddd7ce';
    ctx.fillRect(0, 0, S, S);
    const cols = 12;
    const colW = S / cols;
    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      const g = ctx.createLinearGradient(x, 0, x + colW, 0);
      g.addColorStop(0, '#c2bbb0');
      g.addColorStop(0.35, c % 2 === 0 ? '#eae5dc' : '#ded8ce');
      g.addColorStop(0.75, '#e4dfd6');
      g.addColorStop(1, '#bdb6ab');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, colW + 0.5, S);
    }

    // Horizontal dark lenticels (seamless horizontally & vertically)
    const lenticelCount = lowQuality ? 55 : 190;
    ctx.lineCap = 'round';
    for (let i = 0; i < lenticelCount; i++) {
      const h1 = ((Math.sin(i * 61.7 + 19.3) * 43758.5453) % 1 + 1) % 1;
      const h2 = ((Math.sin(i * 29.1 + 43.7) * 28461.1357) % 1 + 1) % 1;
      const h3 = ((Math.sin(i * 83.9 + 7.1) * 19384.4123) % 1 + 1) % 1;
      const x0 = h1 * S;
      const y0 = h2 * S;
      const len = 18 + h3 * 68;
      ctx.strokeStyle =
        i % 4 === 0 ? 'rgba(38, 36, 34, 0.72)' : 'rgba(82, 76, 70, 0.45)';
      ctx.lineWidth = i % 5 === 0 ? 3.2 : 1.6 + (i % 2);
      for (const ox of [0, -S, S]) {
        if (x0 + ox + len < 0 || x0 + ox > S) continue;
        ctx.beginPath();
        ctx.moveTo(x0 + ox, y0);
        ctx.quadraticCurveTo(x0 + ox + len * 0.5, y0 + (h3 - 0.5) * 6, x0 + ox + len, y0 + (h1 - 0.5) * 4);
        ctx.stroke();
      }
    }

    // Dark fissured diamond branch scars
    const knotCount = lowQuality ? 6 : 16;
    for (let k = 0; k < knotCount; k++) {
      const kx = (((Math.sin(k * 97.3 + 5.1) * 43758.5) % 1 + 1) % 1) * S;
      const ky = (((Math.cos(k * 43.9 + 11.7) * 19384.2) % 1 + 1) % 1) * S;
      const rw = 16 + (k % 4) * 8;
      const rh = 10 + (k % 3) * 5;
      ctx.fillStyle = 'rgba(34, 31, 29, 0.82)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, rw, rh, (k % 3 - 1) * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(116, 108, 98, 0.5)';
      ctx.beginPath();
      ctx.ellipse(kx + 2, ky + 3, rw * 0.65, rh * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'pine') {
    // Warm reddish-russet & dark sepia scaly Japanese Sugi / Akamatsu bark plates
    ctx.fillStyle = '#4e2f24';
    ctx.fillRect(0, 0, S, S);
    const cols = 14;
    const colW = S / cols;
    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      const g = ctx.createLinearGradient(x, 0, x + colW, 0);
      g.addColorStop(0, '#29150f');
      g.addColorStop(0.28, c % 2 === 0 ? '#6e3f2c' : '#5e3525');
      g.addColorStop(0.68, c % 3 === 0 ? '#854e37' : '#6b3e2b');
      g.addColorStop(1, '#26140e');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, colW + 0.5, S);
    }

    // Overlapping elongated bark scales (seamless vertically)
    const scaleCount = lowQuality ? 44 : 160;
    for (let i = 0; i < scaleCount; i++) {
      const h1 = ((Math.sin(i * 67.3 + 9.1) * 43758.5453) % 1 + 1) % 1;
      const h2 = ((Math.sin(i * 31.7 + 53.3) * 28461.1357) % 1 + 1) % 1;
      const h3 = ((Math.sin(i * 47.9 + 17.5) * 19384.4123) % 1 + 1) % 1;
      const sx = h1 * S;
      const sy = h2 * S;
      const sw = 12 + h3 * 16;
      const sh = 42 + h3 * 64;
      for (const oy of [0, -S, S]) {
        if (sy + oy + sh < 0 || sy + oy - sh > S) continue;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(34, 17, 12, 0.55)' : i % 2 === 0 ? 'rgba(138, 86, 62, 0.36)' : 'rgba(104, 60, 42, 0.45)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + oy, sw * 0.5, sh * 0.5, (h3 - 0.5) * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (variant === 'sakura') {
    // Dark mahogany-bronze cherry bark with glossy satin grain & horizontal raised lenticel bands
    ctx.fillStyle = '#3b2428';
    ctx.fillRect(0, 0, S, S);
    const cols = 12;
    const colW = S / cols;
    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      const g = ctx.createLinearGradient(x, 0, x + colW, 0);
      g.addColorStop(0, '#241417');
      g.addColorStop(0.4, c % 2 === 0 ? '#4d2f34' : '#44282d');
      g.addColorStop(0.75, '#59373d');
      g.addColorStop(1, '#221316');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, colW + 0.5, S);
    }

    // Signature cherry tree horizontal lenticel ridges
    const bandCount = lowQuality ? 42 : 145;
    ctx.lineCap = 'round';
    for (let i = 0; i < bandCount; i++) {
      const h1 = ((Math.sin(i * 53.7 + 13.1) * 43758.5453) % 1 + 1) % 1;
      const h2 = ((Math.sin(i * 23.9 + 61.3) * 28461.1357) % 1 + 1) % 1;
      const h3 = ((Math.sin(i * 71.1 + 29.7) * 19384.4123) % 1 + 1) % 1;
      const x0 = h1 * S;
      const y0 = h2 * S;
      const len = 26 + h3 * 76;
      for (const ox of [0, -S, S]) {
        if (x0 + ox + len < 0 || x0 + ox > S) continue;
        ctx.strokeStyle = 'rgba(22, 11, 14, 0.55)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(x0 + ox, y0 + 2);
        ctx.lineTo(x0 + ox + len, y0 + 2 + (h3 - 0.5) * 3);
        ctx.stroke();

        ctx.strokeStyle = i % 2 === 0 ? 'rgba(158, 110, 102, 0.5)' : 'rgba(132, 88, 84, 0.44)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(x0 + ox, y0);
        ctx.lineTo(x0 + ox + len, y0 + (h3 - 0.5) * 3);
        ctx.stroke();
      }
    }
  } else {
    // Deep furrowed umber oak / keyaki bark
    ctx.fillStyle = '#473026';
    ctx.fillRect(0, 0, S, S);

    const cols = 16;
    const colW = S / cols;
    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      const g = ctx.createLinearGradient(x, 0, x + colW, 0);
      g.addColorStop(0, '#2a1a14');
      g.addColorStop(0.25, c % 2 === 0 ? '#553a2d' : '#4a3227');
      g.addColorStop(0.65, c % 3 === 0 ? '#634536' : '#53392c');
      g.addColorStop(1, '#2d1c15');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, colW + 0.5, S);
    }

    const ridgeCount = lowQuality ? 48 : 185;
    ctx.lineCap = 'round';
    for (let i = 0; i < ridgeCount; i++) {
      const h1 = ((Math.sin(i * 73.1 + 11.7) * 43758.5453) % 1 + 1) % 1;
      const h2 = ((Math.sin(i * 19.3 + 47.9) * 28461.1357) % 1 + 1) % 1;
      const h3 = ((Math.sin(i * 41.7 + 23.1) * 19384.4123) % 1 + 1) % 1;
      const x0 = h1 * S;
      const y0 = h2 * S;
      const len = 64 + h3 * 130;
      const sway = (h3 - 0.5) * 14;
      const isCrevice = i % 3 === 0;
      ctx.strokeStyle = isCrevice
        ? 'rgba(26, 15, 11, 0.58)'
        : i % 2 === 0
        ? 'rgba(116, 86, 68, 0.34)'
        : 'rgba(92, 65, 50, 0.42)';
      ctx.lineWidth = isCrevice ? 2.2 + (i % 3) : 1.6 + (i % 2);

      for (const oy of [0, -S, S]) {
        if (y0 + oy + len < 0 || y0 + oy > S) continue;
        ctx.beginPath();
        ctx.moveTo(x0, y0 + oy);
        ctx.bezierCurveTo(
          x0 + sway,
          y0 + oy + len * 0.35,
          x0 - sway * 0.7,
          y0 + oy + len * 0.7,
          x0 + sway * 0.25,
          y0 + oy + len
        );
        ctx.stroke();
      }
    }

    if (!lowQuality) {
      for (let i = 0; i < 65; i++) {
        const lx = (((Math.sin(i * 89.3) * 43758.5) % 1 + 1) % 1) * S;
        const ly = (((Math.cos(i * 53.7) * 19384.2) % 1 + 1) % 1) * S;
        const r = 4 + (i % 5) * 2.2;
        ctx.fillStyle =
          i % 3 === 0 ? 'rgba(84, 104, 66, 0.24)' : 'rgba(154, 148, 134, 0.16)';
        ctx.beginPath();
        ctx.ellipse(lx, ly, r * 0.65, r * 1.4, (i % 5) * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 3);
  return texture;
}

/**
 * Generates realistic alpha-cutout 3D leaf-cluster / pine-needle-fan / sakura-sprig textures
 * with ~35-40% negative space gaps so sky, branches, and dappled sunlight pass through canopies.
 * Uses dilated RGB bleed around transparent margins so mipmapping never produces dark fringes.
 */
export function createTreeLeafClusterTexture(
  variant: 'oak' | 'pine' | 'wisteria' | 'sakura' | 'leaf_neutral',
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const size = lowQuality ? 128 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  if (size !== 256) {
    ctx.scale(size / 256, size / 256);
  }
  const S = 256;

  const palettes: Record<typeof variant, string[]> = {
    oak: ['#13351d', '#1d4d29', '#2b6b35', '#3d8642', '#5aa24e', '#84c268'],
    pine: ['#0c251d', '#143c2f', '#1c533e', '#266b4e', '#368762', '#56a87d'],
    wisteria: ['#44126e', '#652096', '#862ed0', '#a955f7', '#c489fc', '#efe7ff'],
    sakura: ['#8f1d4a', '#c92366', '#ec4084', '#f472b6', '#fbcfe8', '#fff5f8'],
    leaf_neutral: ['#6d747e', '#89929c', '#a8b1bc', '#c8d0da', '#e5ebf2', '#fbfcfd'],
  };
  const pal = palettes[variant];

  // Delicate woody twiglet branching up from u=0.5, v=0 (bottom) into the leaf cluster
  ctx.strokeStyle = variant === 'sakura' ? '#4b2c32' : '#4a3525';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(S * 0.5, S * 0.98);
  ctx.quadraticCurveTo(S * 0.48, S * 0.65, S * 0.51, S * 0.32);
  ctx.stroke();

  ctx.lineWidth = 2.6;
  const twigTips: Array<[number, number]> = [
    [0.5, 0.3],
    [0.28, 0.46],
    [0.72, 0.44],
    [0.24, 0.7],
    [0.76, 0.68],
  ];
  for (let t = 1; t < twigTips.length; t++) {
    ctx.beginPath();
    ctx.moveTo(S * 0.5, S * (0.48 + t * 0.08));
    ctx.lineTo(S * twigTips[t][0], S * twigTips[t][1]);
    ctx.stroke();
  }

  if (variant === 'pine') {
    // Airy radiating pine-needle fans clustered around twigs, leaving crisp sky gaps between fans
    const fanCount = lowQuality ? 26 : 44;
    for (let i = 0; i < fanCount; i++) {
      const h1 = ((Math.sin(i * 91.7 + 13.3) * 43758.5453) % 1 + 1) % 1;
      const h2 = ((Math.sin(i * 47.3 + 29.1) * 28461.1357) % 1 + 1) % 1;
      const h3 = ((Math.sin(i * 73.9 + 5.7) * 19384.4123) % 1 + 1) % 1;
      // Concentrated within circular/ovate cluster silhouette so edges have open tips
      const radDist = Math.sqrt(h1) * 0.36;
      const angPos = h2 * Math.PI * 2;
      const cx = S * (0.5 + Math.cos(angPos) * radDist * 1.15);
      const cy = S * (0.52 + Math.sin(angPos) * radDist * 0.96);
      const baseAngle = Math.atan2(cy - S * 0.72, cx - S * 0.5) + (h3 - 0.5) * 0.6;
      const needleLen = 22 + h3 * 18;
      const tier = i < fanCount * 0.28 ? 1 : i < fanCount * 0.68 ? 3 : 4;

      ctx.lineCap = 'round';
      for (let n = -4; n <= 4; n++) {
        const na = baseAngle + n * 0.21;
        const lenMod = needleLen * (1 - Math.abs(n) * 0.08);
        ctx.strokeStyle =
          Math.abs(n) <= 1 && tier >= 4 ? pal[5] : pal[Math.max(1, tier - (Math.abs(n) > 2 ? 1 : 0))];
        ctx.lineWidth = 2.9;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(na) * lenMod, cy + Math.sin(na) * lenMod);
        ctx.stroke();
      }
    }
  } else {
    // Organic broadleaf / sakura blossom sprigs arranged in an open botanical spray (~35% negative space)
    const leafCount = lowQuality ? 32 : 58;
    const isBlossom = variant === 'sakura' || variant === 'wisteria';
    for (let i = 0; i < leafCount; i++) {
      const h1 = ((Math.sin(i * 117.1 + 19.7) * 43758.5453) % 1 + 1) % 1;
      const h2 = ((Math.sin(i * 63.5 + 41.3) * 28461.1357) % 1 + 1) % 1;
      const h3 = ((Math.sin(i * 89.9 + 7.1) * 19384.4123) % 1 + 1) % 1;

      const rad = Math.sqrt(h1) * 0.37;
      const aPos = h2 * Math.PI * 2;
      const lx = S * (0.5 + Math.cos(aPos) * rad * 1.15);
      const ly = S * (0.5 + Math.sin(aPos) * rad * 0.98);
      const leafLen = 14 + h3 * 13;
      const leafWid = leafLen * 0.56;
      const angle = aPos + (h3 - 0.5) * 0.85;
      const tier = i < leafCount * 0.26 ? 1 : i < leafCount * 0.65 ? 3 : 4;

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(angle);

      if (isBlossom && i % 3 !== 0) {
        // 5-petal blossom cluster
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2;
          ctx.fillStyle = tier >= 4 ? pal[5] : pal[tier];
          ctx.beginPath();
          ctx.ellipse(
            Math.cos(pa) * leafLen * 0.42,
            Math.sin(pa) * leafLen * 0.42,
            leafLen * 0.38,
            leafLen * 0.26,
            pa,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.fillStyle = pal[1];
        ctx.beginPath();
        ctx.arc(0, 0, leafLen * 0.16, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Pointed botanical leaf with underside shadow & sunlit mid-vein
        ctx.fillStyle = pal[Math.max(0, tier - 1)];
        ctx.beginPath();
        ctx.moveTo(-leafLen * 0.55, 1.5);
        ctx.quadraticCurveTo(0, -leafWid, leafLen * 0.65, 1.5);
        ctx.quadraticCurveTo(0, leafWid, -leafLen * 0.55, 1.5);
        ctx.fill();

        ctx.fillStyle = pal[tier];
        ctx.beginPath();
        ctx.moveTo(-leafLen * 0.55, 0);
        ctx.quadraticCurveTo(0, -leafWid * 0.92, leafLen * 0.65, 0);
        ctx.quadraticCurveTo(0, leafWid * 0.92, -leafLen * 0.55, 0);
        ctx.fill();

        if (tier >= 3) {
          ctx.fillStyle = pal[Math.min(pal.length - 1, tier + 1)];
          ctx.beginPath();
          ctx.ellipse(0, -leafWid * 0.14, leafLen * 0.34, leafWid * 0.24, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
  ctx.restore();

  // Dilate RGB colors into transparent margins & snap alpha cleanly so alphaTest cutout has zero dark border
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  const origAlpha = new Uint8Array(size * size);
  for (let p = 0; p < size * size; p++) {
    origAlpha[p] = d[p * 4 + 3];
  }
  const bleedCopy = new Uint8ClampedArray(d);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = y * size + x;
      if (origAlpha[p] < 84) {
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let cnt = 0;
        for (let dy = -2; dy <= 2; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= size) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= size) continue;
            const np = ny * size + nx;
            if (origAlpha[np] >= 84) {
              rSum += bleedCopy[np * 4];
              gSum += bleedCopy[np * 4 + 1];
              bSum += bleedCopy[np * 4 + 2];
              cnt++;
            }
          }
        }
        if (cnt > 0) {
          d[p * 4] = Math.round(rSum / cnt);
          d[p * 4 + 1] = Math.round(gSum / cnt);
          d[p * 4 + 2] = Math.round(bSum / cnt);
        }
      }
      d[p * 4 + 3] = origAlpha[p] >= 84 ? 255 : 0;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates lush, painterly non-pixelated leaf cluster & pine-needle textures
 * for Oak, Pine, Wisteria, Sakura, and Shrub/Accent canopies.
 */
export function createTreeFoliageTexture(
  variant: 'oak' | 'pine' | 'wisteria' | 'sakura' | 'leaf_neutral',
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const size = lowQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  if (size !== 512) {
    ctx.scale(size / 512, size / 512);
  }
  const S = 512;

  // Ordered from deep canopy crevice shadow -> rich foliage mid -> sunlit leaf highlights
  const palettes: Record<typeof variant, string[]> = {
    oak: ['#13341d', '#1c4a28', '#266131', '#347a3a', '#489648', '#74b65c'],
    pine: ['#0c241d', '#12362b', '#194a39', '#226148', '#2f7a59', '#4f9c74'],
    wisteria: ['#3b0764', '#581c87', '#7e22ce', '#a855f7', '#c084fc', '#ede9fe'],
    sakura: ['#831843', '#be185d', '#e11d74', '#f472b6', '#fbcfe8', '#fff1f5'],
    leaf_neutral: ['#6d747d', '#878f98', '#a3acb7', '#c3cbd4', '#e0e6ec', '#fafafa'],
  };

  const pal = palettes[variant];
  ctx.fillStyle = pal[1];
  ctx.fillRect(0, 0, S, S);

  // Soft dappled depth gradient clusters across canopy tile (seamless)
  for (let i = 0; i < 65; i++) {
    const cx = (((Math.sin(i * 41.3) * 43758.5) % 1 + 1) % 1) * S;
    const cy = (((Math.cos(i * 73.7) * 28461.1) % 1 + 1) % 1) * S;
    const rad = 42 + (i % 5) * 16;
    const col = i % 2 === 0 ? pal[0] : pal[2];
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        const px = cx + ox;
        const py = cy + oy;
        if (px + rad < 0 || px - rad > S || py + rad < 0 || py - rad > S) continue;
        const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  // Painted overlapping organic leaf rosettes & pine needle sprays (tiled seamlessly across edges)
  const clusterCount = lowQuality ? 95 : 290;
  const isPine = variant === 'pine';
  for (let i = 0; i < clusterCount; i++) {
    const h1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
    const h2 = Math.sin(i * 269.5 + 17.3) * 43758.5453;
    const h3 = Math.sin(i * 419.2 + 53.1) * 43758.5453;
    const cx = (h1 - Math.floor(h1)) * S;
    const cy = (h2 - Math.floor(h2)) * S;
    const f3 = h3 - Math.floor(h3);
    const radius = (isPine ? 18 : 16) + f3 * 22;
    const tier = f3 < 0.24 ? 1 : f3 < 0.58 ? 2 : f3 < 0.84 ? 3 : 4;
    const angle = f3 * Math.PI * 2;

    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        const px = cx + ox;
        const py = cy + oy;
        if (px + radius * 1.5 < 0 || px - radius * 1.5 > S || py + radius * 1.5 < 0 || py - radius * 1.5 > S) {
          continue;
        }

        if (isPine) {
          // Delicate radiating cedar needle fan
          ctx.lineCap = 'round';
          for (let s = -3; s <= 3; s++) {
            const needleA = angle + s * 0.28;
            ctx.strokeStyle = s === 0 && tier >= 3 ? pal[5] : pal[tier];
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + Math.cos(needleA) * radius, py + Math.sin(needleA) * radius);
            ctx.stroke();
          }
        } else {
          // Layered oval leaf silhouette + soft underside shadow + sunlit highlight vein
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(angle);

          ctx.fillStyle = pal[Math.max(0, tier - 1)];
          ctx.beginPath();
          ctx.ellipse(2, 3, radius * 0.78, radius * 0.44, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = pal[tier];
          ctx.beginPath();
          ctx.ellipse(0, 0, radius * 0.76, radius * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();

          if (tier >= 3) {
            ctx.fillStyle = pal[Math.min(pal.length - 1, tier + 1)];
            ctx.beginPath();
            ctx.ellipse(-radius * 0.14, -radius * 0.08, radius * 0.42, radius * 0.18, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

/**
 * Generates procedural weapon textures for Katanas (Bamboo Shinai, Carved Red Oak Bokken,
 * Forged Iron, and Tamahagane Steel with wavy Hamon temper line & blood groove).
 */
export function createKatanaBladeTexture(
  weaponOrSpec: Exclude<EquippedWeaponId, 'none' | 'axe_woodcutter'> | KatanaProceduralSpec,
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const spec: KatanaProceduralSpec =
    typeof weaponOrSpec === 'string'
      ? getKatanaProceduralSpec(weaponOrSpec) || getKatanaProceduralSpec('katana_steel')!
      : weaponOrSpec;

  const w = lowQuality ? 128 : 512;
  const h = lowQuality ? 256 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  if (spec.hamonPattern === 'none_bamboo') {
    // Mastercrafted 4-Stave Smoked Take-Shinai Bamboo with fine vascular fibers, bevel grooves & toasted node rings
    const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
    baseGrad.addColorStop(0, '#6e471b');
    baseGrad.addColorStop(0.14, spec.spineColorHex);
    baseGrad.addColorStop(0.36, spec.midBodyColorHex);
    baseGrad.addColorStop(0.58, spec.edgeColorHex);
    baseGrad.addColorStop(0.84, spec.midBodyColorHex);
    baseGrad.addColorStop(1, '#5c3a14');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    const fiberStep = Math.max(2, Math.floor(w / 96));
    for (let x = 0; x < w; x += fiberStep) {
      const n = Math.sin(x * 0.65) * 0.5 + 0.5;
      ctx.fillStyle =
        x % (fiberStep * 3) === 0
          ? 'rgba(92, 52, 14, 0.26)'
          : `rgba(255, 248, 220, ${0.08 + n * 0.14})`;
      ctx.fillRect(x, 0, Math.max(1, Math.floor(w / 160)), h);
    }

    // Stave separation seam grooves
    [0.24, 0.5, 0.76].forEach((sx) => {
      const gx = Math.floor(w * sx);
      ctx.fillStyle = 'rgba(46, 24, 6, 0.68)';
      ctx.fillRect(gx - 2, 0, 4, h);
      ctx.fillStyle = 'rgba(255, 247, 214, 0.35)';
      ctx.fillRect(gx + 2, 0, 2, h);
    });

    // Authentic Bamboo Culm Nodes (Fushi) with double ridge & toasted shading
    [0.15, 0.37, 0.61, 0.83].forEach((n) => {
      const ny = Math.floor(h * n);
      const nodeH = Math.max(6, Math.floor(h * 0.022));
      const ng = ctx.createLinearGradient(0, ny - nodeH, 0, ny + nodeH);
      ng.addColorStop(0, 'rgba(92, 48, 12, 0)');
      ng.addColorStop(0.35, 'rgba(68, 34, 8, 0.72)');
      ng.addColorStop(0.5, 'rgba(255, 243, 199, 0.65)');
      ng.addColorStop(0.7, 'rgba(58, 28, 7, 0.78)');
      ng.addColorStop(1, 'rgba(92, 48, 12, 0)');
      ctx.fillStyle = ng;
      ctx.fillRect(0, ny - nodeH, w, nodeH * 2);
    });
  } else if (spec.hamonPattern === 'wood_grain') {
    // Master-Carved Japanese Red Oak (Akagashi) Bokken with Shinogi bevel, heartwood cathedrals & oiled satin sheen
    const shinogiX = Math.floor(w * 0.34);
    const spineGrad = ctx.createLinearGradient(0, 0, shinogiX, 0);
    spineGrad.addColorStop(0, '#2a0b04');
    spineGrad.addColorStop(0.3, spec.spineColorHex);
    spineGrad.addColorStop(1, '#4c1608');
    ctx.fillStyle = spineGrad;
    ctx.fillRect(0, 0, shinogiX, h);

    const bevelGrad = ctx.createLinearGradient(shinogiX, 0, w, 0);
    bevelGrad.addColorStop(0, spec.midBodyColorHex);
    bevelGrad.addColorStop(0.65, spec.edgeColorHex);
    bevelGrad.addColorStop(1, '#e89954');
    ctx.fillStyle = bevelGrad;
    ctx.fillRect(shinogiX, 0, w - shinogiX, h);

    // Rich cathedral hardwood grain & medullary rays
    const step = lowQuality ? 4 : 2;
    const freqScale = Math.max(0.5, spec.hamonFrequency / 0.06);
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const grain = Math.sin(
          x * 0.14 + Math.sin(y * 0.022 * freqScale) * 4.2 + Math.cos(y * 0.009) * 2.1
        );
        const pore = Math.sin(x * 0.85 + y * 0.32);
        if (grain > 0.36) {
          ctx.fillStyle = 'rgba(38, 9, 3, 0.36)';
          ctx.fillRect(x, y, step, step);
        } else if (grain < -0.45) {
          ctx.fillStyle = 'rgba(252, 198, 132, 0.25)';
          ctx.fillRect(x, y, step, step);
        } else if (pore > 0.86) {
          ctx.fillStyle = 'rgba(28, 6, 2, 0.28)';
          ctx.fillRect(x, y, 1, step * 2);
        }
      }
    }

    // Crisp carved Shinogi ridge highlight + Kissaki Yokote bevel line
    ctx.fillStyle = 'rgba(32, 8, 3, 0.65)';
    ctx.fillRect(shinogiX - 3, 0, 3, h);
    ctx.fillStyle = spec.hamonHighlightHex;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(shinogiX, 0, Math.max(2, Math.floor(w * 0.018)), h);
    const yokoteY = Math.floor(h * (1 - spec.tipLengthFraction));
    ctx.fillRect(shinogiX, yokoteY, w - shinogiX, Math.max(2, Math.floor(h * 0.004)));
    ctx.globalAlpha = 1;
  } else {
    // Authentic Japanese Nihonto / Nichirin Swordsmith Polish:
    // Zone 1 (0 .. 0.34w): Burnished dark-mirror Shinogi-ji spine flat & Mune back
    // Zone 2 (0.34w .. 0.64w): Folded Tamahagane Jihada (Mokume/Itame wood-burl Damascus steel grain) Ji flat
    // Zone 3 (0.64w .. 1.0w): Differential clay-tempered Hamon with Nioi mist, Ashi tendrils, Nie crystals & razor Ha edge
    const shinogiX = Math.floor(w * 0.34);
    const yokoteY = Math.floor(h * Math.max(0.82, Math.min(0.94, 1 - spec.tipLengthFraction)));

    // 1. Shinogi-ji (Upper flat between Mune spine and Shinogi ridge — traditionally burnished darker migaki)
    const shinogiJiGrad = ctx.createLinearGradient(0, 0, shinogiX, 0);
    shinogiJiGrad.addColorStop(0, '#070a10');
    shinogiJiGrad.addColorStop(0.14, spec.spineColorHex);
    shinogiJiGrad.addColorStop(0.75, spec.spineColorHex);
    shinogiJiGrad.addColorStop(1, '#0b0f17');
    ctx.fillStyle = shinogiJiGrad;
    ctx.fillRect(0, 0, shinogiX, h);

    // 2. Ji (Main blade bevel from Shinogi ridge to Hamon)
    const jiGrad = ctx.createLinearGradient(shinogiX, 0, w, 0);
    jiGrad.addColorStop(0, spec.midBodyColorHex);
    jiGrad.addColorStop(0.45, spec.spineColorHex);
    jiGrad.addColorStop(0.76, spec.midBodyColorHex);
    jiGrad.addColorStop(1, spec.edgeColorHex);
    ctx.fillStyle = jiGrad;
    ctx.fillRect(shinogiX, 0, w - shinogiX, h);

    // 3. Authentic Folded Tamahagane Jihada (32,000-layer micro-grain & elemental forging veins)
    if (!lowQuality) {
      ctx.save();
      for (let y = 0; y < h; y += 3) {
        const foldWave =
          Math.sin(y * 0.055) * 0.5 +
          Math.cos(y * 0.14 + Math.sin(y * 0.02) * 3.0) * 0.5;
        ctx.fillStyle =
          foldWave > 0
            ? 'rgba(255, 255, 255, 0.055)'
            : 'rgba(6, 10, 18, 0.09)';
        ctx.fillRect(shinogiX, y, Math.floor(w * 0.34), 2);
      }
      // Subtle diagonal forging sheen bands across the blade length
      ctx.globalCompositeOperation = 'screen';
      for (let y = -w; y < h + w; y += Math.floor(h / 10)) {
        const sheen = ctx.createLinearGradient(0, y, w, y + w * 0.55);
        sheen.addColorStop(0, 'rgba(255,255,255,0)');
        sheen.addColorStop(0.5, 'rgba(248,250,252,0.16)');
        sheen.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(0, y, w, Math.floor(h * 0.06));
      }
      ctx.restore();
    }

    // 4. Elemental / Breathing Forging Marks in the Ji & Shinogi-ji
    if (spec.hamonPattern === 'lightning_zag') {
      // Raijin golden-cyan high-voltage fuller veins & branching Lichtenberg arcs
      ctx.save();
      for (let i = 0; i < 8; i++) {
        const sy = h * (0.06 + i * 0.115);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.65)' : 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = Math.max(1.8, w * 0.011);
        ctx.beginPath();
        ctx.moveTo(w * 0.09, sy);
        ctx.lineTo(w * 0.26, sy + h * 0.024);
        ctx.lineTo(w * 0.16, sy + h * 0.046);
        ctx.lineTo(w * 0.48, sy + h * 0.075);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.9, w * 0.004);
        ctx.stroke();
      }
      ctx.restore();
    } else if (spec.hamonPattern === 'flame_lick') {
      // Enbashira Crimson-Gold Rising Flame Whorls along the Ji core
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 9; i++) {
        const y0 = h * (0.04 + i * 0.105);
        const fg = ctx.createLinearGradient(shinogiX * 0.5, y0, w * 0.74, y0 + h * 0.07);
        fg.addColorStop(0, 'rgba(220, 38, 38, 0.52)');
        fg.addColorStop(0.55, 'rgba(249, 115, 22, 0.44)');
        fg.addColorStop(1, 'rgba(254, 240, 138, 0.08)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(shinogiX * 0.4, y0);
        ctx.quadraticCurveTo(w * 0.44, y0 - h * 0.028, w * 0.64, y0 + h * 0.036);
        ctx.lineTo(shinogiX * 0.4, y0 + h * 0.068);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (spec.hamonPattern === 'water_flow') {
      // Mizu no Kokyu Ukiyo-e Flowing Stream Lines & Vortex Eddies
      ctx.save();
      for (let i = 0; i < 10; i++) {
        ctx.strokeStyle =
          i % 3 === 0
            ? 'rgba(224, 242, 254, 0.48)'
            : i % 2 === 0
            ? 'rgba(56, 189, 248, 0.42)'
            : 'rgba(2, 132, 199, 0.38)';
        ctx.lineWidth = Math.max(1.4, w * 0.009);
        ctx.beginPath();
        const xOff = w * (0.12 + (i % 5) * 0.082);
        for (let y = 0; y <= h; y += 6) {
          const xx =
            xOff +
            Math.sin(y * 0.038 + i * 0.85) * (w * 0.038) +
            Math.cos(y * 0.09 - i) * (w * 0.012);
          if (y === 0) ctx.moveTo(xx, y);
          else ctx.lineTo(xx, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (spec.hamonPattern === 'suguha' || spec.hamonPattern === 'gunome_midare') {
      // KURO-TO / Forged Iron Tsuchime & Damascus Micro-Grain
      const step = lowQuality ? 4 : 3;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < Math.floor(w * 0.56); x += step) {
          const n = Math.sin(x * 0.38 + y * 0.19) * Math.cos(y * 0.31 - x * 0.16);
          if (n > 0.38) {
            ctx.fillStyle = 'rgba(5, 7, 12, 0.24)';
            ctx.fillRect(x, y, step, step);
          } else if (n < -0.46) {
            ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
            ctx.fillRect(x, y, step, step);
          }
        }
      }
    }

    // 5. Sculpted Bo-Hi (Blood/Lightening Fuller Groove) inside the Shinogi-ji with 3D bevel shading & needle termination
    if (spec.boHiColorHex) {
      const hiX = Math.floor(w * 0.12);
      const hiW = Math.max(6, Math.floor(w * 0.135));
      const hiY = Math.floor(h * 0.025);
      const hiEnd = Math.floor(yokoteY - h * 0.025);
      const hiH = Math.max(20, hiEnd - hiY);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(hiX, hiY);
      ctx.lineTo(hiX + hiW, hiY);
      ctx.lineTo(hiX + hiW, hiEnd - hiW * 1.4);
      ctx.lineTo(hiX + hiW * 0.5, hiEnd);
      ctx.lineTo(hiX, hiEnd - hiW * 1.4);
      ctx.closePath();
      ctx.clip();

      const hiGrad = ctx.createLinearGradient(hiX, 0, hiX + hiW, 0);
      hiGrad.addColorStop(0, '#04060a');
      hiGrad.addColorStop(0.22, spec.boHiColorHex);
      hiGrad.addColorStop(0.52, '#ffffff');
      hiGrad.addColorStop(0.78, spec.boHiColorHex);
      hiGrad.addColorStop(1, '#090d16');
      ctx.fillStyle = hiGrad;
      ctx.fillRect(hiX, hiY, hiW, hiH);
      ctx.restore();

      // Bright fuller rim highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = Math.max(1, w * 0.004);
      ctx.beginPath();
      ctx.moveTo(hiX + hiW, hiY);
      ctx.lineTo(hiX + hiW, hiEnd - hiW * 1.4);
      ctx.lineTo(hiX + hiW * 0.5, hiEnd);
      ctx.stroke();
    }

    // 6. Multi-Layered Differential Clay-Tempered Hamon (Nioi-guchi mist + Ashi legs + Nie crystal boundary + Mirror Ha)
    const stepY = lowQuality ? 3 : 1;
    const amp = Math.max(0.2, spec.hamonAmplitude);
    const freq = Math.max(0.03, spec.hamonFrequency);
    const baseHamonCenter = w * 0.62;

    for (let y = 0; y < h; y += stepY) {
      let wave = 0;
      if (spec.hamonPattern === 'lightning_zag') {
        const tri1 = Math.abs(((y * freq * 0.36) % 2) - 1) * 2 - 1;
        const tri2 = Math.abs(((y * freq * 0.92 + 0.35) % 2) - 1) * 2 - 1;
        wave = (tri1 * 0.095 + tri2 * 0.038) * w * amp;
      } else if (spec.hamonPattern === 'flame_lick') {
        const lick1 = Math.pow(Math.abs(Math.sin(y * freq * 0.64)), 0.58);
        const lick2 = Math.sin(y * freq * 1.85) * 0.28;
        wave = ((lick1 + lick2) * 0.115 - 0.045) * w * amp;
      } else if (spec.hamonPattern === 'water_flow') {
        wave =
          (Math.sin(y * freq * 0.58) * 0.085 +
            Math.cos(y * freq * 1.35) * 0.034 +
            Math.sin(y * freq * 2.7) * 0.014) *
          w *
          amp;
      } else if (spec.hamonPattern === 'gunome_midare') {
        wave =
          (Math.abs(Math.sin(y * freq * 0.85)) * 0.092 -
            0.044 +
            Math.sin(y * freq * 0.32) * 0.022) *
          w *
          amp;
      } else if (spec.hamonPattern === 'choji_midare') {
        // Classic clove-blossom Choji Midare undulating peaks & valleys
        wave =
          (Math.sin(y * freq * 0.78) * 0.078 +
            Math.abs(Math.cos(y * freq * 1.95)) * 0.044 -
            0.022 +
            Math.cos(y * freq * 0.38) * 0.018) *
          w *
          amp;
      } else if (spec.hamonPattern === 'notare') {
        wave = (Math.sin(y * freq * 0.55) * 0.072 + Math.cos(y * freq * 1.15) * 0.022) * w * amp;
      } else {
        // Suguha (straight aristocratic temper line with micro-crystal shimmer)
        wave = Math.sin(y * 0.018) * (w * 0.01);
      }

      // Curve the Boshi temper line cleanly toward the spine inside the Kissaki tip above Yokote
      let boshiShift = 0;
      if (y > yokoteY) {
        const tipT = (y - yokoteY) / Math.max(1, h - yokoteY);
        boshiShift = -Math.pow(tipT, 1.35) * (w * 0.16);
      }

      const hamonX = Math.max(
        Math.floor(shinogiX + w * 0.08),
        Math.min(Math.floor(w * 0.83), Math.floor(baseHamonCenter + wave + boshiShift))
      );

      // Sumi-e dark contrast contour behind elemental/black Nichirin hamon
      const kontrastW = Math.max(4, Math.floor(w * 0.055));
      ctx.fillStyle = 'rgba(7, 10, 18, 0.55)';
      ctx.fillRect(Math.max(shinogiX, hamonX - kontrastW), y, kontrastW, stepY);

      // Soft Nioi-guchi cloud glow
      const nioiW = Math.max(4, Math.floor(w * 0.048));
      ctx.fillStyle = spec.hamonHighlightHex;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(Math.max(shinogiX, hamonX - Math.floor(nioiW * 0.75)), y, nioiW, stepY);
      ctx.globalAlpha = 1.0;

      const isAbyssBlack = spec.bladeAura === 'abyss_black';

      // Mirror-polished Yakiba / Ha cutting zone with Ashi temper tendrils
      const haGrad = ctx.createLinearGradient(hamonX, y, w, y);
      if (isAbyssBlack) {
        haGrad.addColorStop(0, '#111116');
        haGrad.addColorStop(0.45, '#1f1f28');
        haGrad.addColorStop(0.84, '#3f3f4a');
        haGrad.addColorStop(1, '#71717a');
      } else {
        haGrad.addColorStop(0, spec.edgeColorHex);
        haGrad.addColorStop(0.52, '#f1f5f9');
        haGrad.addColorStop(0.86, '#f8fafc');
        haGrad.addColorStop(1, '#ffffff');
      }
      ctx.fillStyle = haGrad;
      ctx.fillRect(hamonX, y, w - hamonX, stepY);

      // Subtle Ashi vertical temper wisps bridging the Hamon into the Ha
      if (!lowQuality && y % 14 === 0) {
        const ashiLen = Math.floor((w - hamonX) * (0.28 + ((y * 13) % 10) * 0.04));
        ctx.fillStyle = isAbyssBlack ? 'rgba(113, 113, 122, 0.24)' : 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(hamonX, y, ashiLen, 2);
      }

      // Bright Nie martensite crystal boundary line
      const nieW = Math.max(2, Math.floor(w * 0.022));
      ctx.fillStyle = isAbyssBlack ? '#52525b' : '#ffffff';
      ctx.fillRect(hamonX - Math.floor(nieW * 0.5), y, nieW, stepY);
    }

    const isAbyssBlackBlade = spec.bladeAura === 'abyss_black';

    // 7. Razor-Sharp Shinogi Ridge Line & Yokote Kissaki Boundary Line
    ctx.fillStyle = 'rgba(4, 7, 14, 0.78)';
    ctx.fillRect(shinogiX - Math.max(2, Math.floor(w * 0.01)), 0, Math.max(2, Math.floor(w * 0.01)), h);

    const shinogiLineW = Math.max(2, Math.floor(w * 0.018));
    const ridgeGrad = ctx.createLinearGradient(shinogiX, 0, shinogiX + shinogiLineW, 0);
    ridgeGrad.addColorStop(0, isAbyssBlackBlade ? '#71717a' : '#ffffff');
    ridgeGrad.addColorStop(0.5, spec.hamonHighlightHex);
    ridgeGrad.addColorStop(1, 'rgba(255,255,255,0.12)');
    ctx.fillStyle = ridgeGrad;
    ctx.fillRect(shinogiX, 0, shinogiLineW, h);

    // Yokote horizontal chisel line separating the Kissaki point from the main Ji
    const yokoteH = Math.max(2, Math.floor(h * 0.0035));
    ctx.fillStyle = 'rgba(8, 12, 22, 0.72)';
    ctx.fillRect(shinogiX, yokoteY - yokoteH, w - shinogiX, yokoteH);
    ctx.fillStyle = isAbyssBlackBlade ? '#71717a' : '#ffffff';
    ctx.fillRect(shinogiX, yokoteY, w - shinogiX, yokoteH);

    // 8A. Authentic Chiseled Swordsmith / Relic Mei (銘) & Kao Forge Seal near Habaki Base on Rare Katanas
    const hasMei = Boolean(spec.bladeMeiKanji && spec.bladeMeiKanji.length > 0);
    if (hasMei && !lowQuality) {
      ctx.save();
      const meiX = shinogiX + Math.floor(w * 0.125);
      const meiChars = Array.from(spec.bladeMeiKanji!);
      const meiFontSize = Math.floor(w * 0.092);
      const meiTopY = h * 0.068;
      const meiStepY = h * 0.056;
      const meiBotY = meiTopY + meiChars.length * meiStepY + h * 0.038;

      // Subtle recessed chiseled Mei cartouche groove with fine metallic border
      const cartW = Math.floor(w * 0.145);
      const cartX = meiX - Math.floor(cartW * 0.5);
      const cartY = meiTopY - h * 0.036;
      const cartH = meiBotY - cartY + h * 0.02;
      ctx.fillStyle = 'rgba(4, 6, 12, 0.36)';
      ctx.fillRect(cartX, cartY, cartW, cartH);
      ctx.strokeStyle = spec.bladeMeiInlayHex || spec.menukiGoldHex || '#fbbf24';
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = Math.max(1.2, w * 0.005);
      ctx.strokeRect(cartX + 1, cartY + 1, cartW - 2, cartH - 2);
      ctx.globalAlpha = 1.0;

      ctx.font = `900 ${meiFontSize}px "Hiragino Mincho ProN", "Yu Mincho", "MS PMincho", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      meiChars.forEach((ch, idx) => {
        const cy = meiTopY + idx * meiStepY;
        // Deep tagane cold-chisel shadow recess
        ctx.strokeStyle = 'rgba(2, 4, 10, 0.96)';
        ctx.lineWidth = Math.max(3.2, w * 0.015);
        ctx.strokeText(ch, meiX + 0.8, cy + 0.8);

        // Raised tagane-makura chisel burr metallic catchlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillText(ch, meiX - 1.1, cy - 1.1);

        // Kinzogan / Ginzogan precious metal inlay fill
        ctx.fillStyle = spec.bladeMeiInlayHex || spec.menukiGoldHex || '#fde68a';
        ctx.fillText(ch, meiX, cy);
      });

      // Traditional square Kao / Swordsmith Seal Stamp below the Mei
      if (spec.bladeMeiSealKanji) {
        const sealY = meiTopY + meiChars.length * meiStepY + h * 0.008;
        const sealBox = Math.floor(w * 0.095);
        ctx.fillStyle = isAbyssBlackBlade ? 'rgba(127, 29, 29, 0.82)' : 'rgba(153, 27, 27, 0.88)';
        ctx.fillRect(meiX - sealBox * 0.5, sealY - sealBox * 0.5, sealBox, sealBox);
        ctx.strokeStyle = spec.bladeMeiInlayHex || '#fde68a';
        ctx.lineWidth = Math.max(1.5, w * 0.006);
        ctx.strokeRect(meiX - sealBox * 0.5, sealY - sealBox * 0.5, sealBox, sealBox);

        ctx.font = `900 ${Math.floor(w * 0.064)}px "Hiragino Mincho ProN", "Yu Mincho", serif`;
        ctx.fillStyle = '#fffbeb';
        ctx.fillText(spec.bladeMeiSealKanji, meiX, sealY + 0.5);
      }
      ctx.restore();
    }

    // 8B. Chiseled Gold-Inlaid Demon Slayer Corps Kanji 「惡鬼滅殺」 (Akki Messatsu — Destroy All Evil Demons)
    if (spec.hasKanjiEngraving && !lowQuality) {
      ctx.save();
      const kanjiX = shinogiX + Math.floor(w * 0.12);
      const fontSize = Math.floor(w * 0.098);
      ctx.font = `900 ${fontSize}px "Hiragino Mincho ProN", "Yu Mincho", "MS PMincho", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const baseStart = hasMei ? 0.365 : 0.105;
      const chars = ['惡', '鬼', '滅', '殺'];
      chars.forEach((ch, idx) => {
        const cy = h * (baseStart + idx * 0.065);
        // Deep chiseled shadow
        ctx.strokeStyle = 'rgba(5, 6, 12, 0.92)';
        ctx.lineWidth = Math.max(3, w * 0.014);
        ctx.strokeText(ch, kanjiX, cy);

        // Metallic gold/silver inlay
        ctx.fillStyle = isAbyssBlackBlade ? '#a1a1aa' : spec.menukiGoldHex || '#fbbf24';
        ctx.fillText(ch, kanjiX, cy);

        // Specular top-edge highlight
        ctx.fillStyle = isAbyssBlackBlade ? 'rgba(228, 228, 231, 0.65)' : 'rgba(255, 251, 235, 0.65)';
        ctx.fillText(ch, kanjiX - 0.8, cy - 0.8);
      });
      ctx.restore();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  return texture;
}

/**
 * Generates high-detail Japanese Tsukamaki hilt textures for silk_diamond, shinai_leather, ribbed_cord, and crossed_spiral.
 */
export function createKatanaHiltTexture(
  wrapColorHex = '#1e293b',
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality,
  samegawaHex = '#f1ece0',
  accentGoldHex = '#f5b841',
  style: 'silk_diamond' | 'shinai_leather' | 'ribbed_cord' | 'crossed_spiral' = 'silk_diamond'
): THREE.CanvasTexture {
  const size = lowQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  // Helper to draw authentic nodded Samegawa (Stingray skin pearl nodules + Emperor nodes)
  const drawSamegawaBase = () => {
    ctx.fillStyle = samegawaHex;
    ctx.fillRect(0, 0, size, size);

    const dotStep = Math.max(4, Math.floor(size / 34));
    for (let y = 0; y < size; y += dotStep) {
      for (let x = 0; x < size; x += dotStep) {
        const row = Math.floor(y / dotStep);
        const offsetX = (row % 2) * (dotStep * 0.5);
        const px = x + offsetX;
        const isEmperorNode = Math.abs(px - size * 0.5) < dotStep * 1.1 && row % 6 === 3;
        const rad = isEmperorNode ? dotStep * 0.54 : dotStep * 0.36;

        // Nodule crevice shadow
        ctx.fillStyle = 'rgba(10, 14, 24, 0.36)';
        ctx.beginPath();
        ctx.arc(px, y + dotStep * 0.08, rad * 1.12, 0, Math.PI * 2);
        ctx.fill();

        // Nodule body
        ctx.fillStyle = samegawaHex;
        ctx.beginPath();
        ctx.arc(px, y, rad, 0, Math.PI * 2);
        ctx.fill();

        // Polished calcium pearl highlight
        ctx.fillStyle = isEmperorNode ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(px - rad * 0.25, y - rad * 0.25, rad * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  if (style === 'shinai_leather') {
    // Authentic Deerskin Kendo Tsukagawa grip with cross-stitched crimson tsuru seam & indigo dyed patterns
    const lg = ctx.createLinearGradient(0, 0, size, 0);
    lg.addColorStop(0, '#d8c8ad');
    lg.addColorStop(0.28, '#f5eee0');
    lg.addColorStop(0.5, '#faf5eb');
    lg.addColorStop(0.75, '#efe4ce');
    lg.addColorStop(1, '#cfbda0');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, size, size);

    // Fine deerskin suede pores
    for (let i = 0; i < (lowQuality ? 80 : 360); i++) {
      const gx = (((i * 67) % 151) / 151) * size;
      const gy = (((i * 113) % 251) / 251) * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(110, 82, 46, 0.14)' : 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Center stitched leather welt
    ctx.fillStyle = 'rgba(72, 34, 10, 0.28)';
    ctx.fillRect(size * 0.47, 0, size * 0.06, size);
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = Math.max(2, size * 0.022);
    ctx.beginPath();
    ctx.moveTo(size * 0.5, 0);
    ctx.lineTo(size * 0.5, size);
    ctx.stroke();

    // Crossed crimson lace stitches
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = Math.max(2, size * 0.015);
    const stitchStep = Math.max(12, Math.floor(size / 18));
    for (let y = stitchStep * 0.5; y < size; y += stitchStep) {
      ctx.beginPath();
      ctx.moveTo(size * 0.42, y - stitchStep * 0.22);
      ctx.lineTo(size * 0.58, y + stitchStep * 0.22);
      ctx.moveTo(size * 0.58, y - stitchStep * 0.22);
      ctx.lineTo(size * 0.42, y + stitchStep * 0.22);
      ctx.stroke();
    }

    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, size, Math.floor(size * 0.075));
    ctx.fillRect(0, Math.floor(size * 0.925), size, Math.floor(size * 0.075));
  } else if (style === 'ribbed_cord') {
    // Katate-Maki / Ribbed Battle Wrap over Pearl Samegawa & Golden Menuki Spine
    drawSamegawaBase();

    ctx.fillStyle = accentGoldHex;
    ctx.fillRect(size * 0.43, 0, size * 0.14, size);

    const bands = 12;
    const bandH = size / bands;
    for (let i = 0; i < bands; i++) {
      const y = i * bandH;
      // Drop shadow between cords
      ctx.fillStyle = 'rgba(5, 8, 16, 0.65)';
      ctx.fillRect(0, y, size, bandH * 0.16);
      ctx.fillRect(0, y + bandH * 0.82, size, bandH * 0.18);

      // Rounded cord gradient
      const cg = ctx.createLinearGradient(0, y + bandH * 0.14, 0, y + bandH * 0.86);
      cg.addColorStop(0, 'rgba(255,255,255,0.28)');
      cg.addColorStop(0.25, wrapColorHex);
      cg.addColorStop(0.75, wrapColorHex);
      cg.addColorStop(1, 'rgba(0,0,0,0.48)');
      ctx.fillStyle = cg;
      ctx.fillRect(0, y + bandH * 0.14, size, bandH * 0.72);

      // Fine braided silk micro-diagonal threads
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = Math.max(1, size * 0.005);
      for (let x = -bandH; x < size + bandH; x += Math.max(6, Math.floor(size / 36))) {
        ctx.beginPath();
        ctx.moveTo(x, y + bandH * 0.16);
        ctx.lineTo(x + bandH * 0.45, y + bandH * 0.84);
        ctx.stroke();
      }
    }
  } else if (style === 'crossed_spiral') {
    // Inazuma / Battle Spiral Tsukamaki over Samegawa with Gilded Lightning/Ember Trim
    drawSamegawaBase();

    const strips = 6;
    const step = size / strips;
    for (let i = -2; i <= strips + 2; i++) {
      const y0 = i * step;
      ctx.strokeStyle = 'rgba(3, 6, 15, 0.72)';
      ctx.lineWidth = Math.max(8, size * 0.155);
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(size, y0 + step * 1.4);
      ctx.stroke();

      ctx.strokeStyle = wrapColorHex;
      ctx.lineWidth = Math.max(6, size * 0.115);
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(size, y0 + step * 1.4);
      ctx.stroke();

      // Central silk ridge crease
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = Math.max(2, size * 0.022);
      ctx.beginPath();
      ctx.moveTo(0, y0 - step * 0.04);
      ctx.lineTo(size, y0 + step * 1.36);
      ctx.stroke();

      // Gilded accent border cord
      ctx.strokeStyle = accentGoldHex;
      ctx.lineWidth = Math.max(2, size * 0.026);
      ctx.beginPath();
      ctx.moveTo(0, y0 + step * 0.44);
      ctx.lineTo(size, y0 + step * 1.84);
      ctx.stroke();
    }
  } else {
    // Traditional Hineri-Maki (Twisted Diamond Silk Tsukamaki) over Nodded Samegawa & Sculpted Golden Menuki
    drawSamegawaBase();

    const repeats = 4;
    const cellH = size / repeats;

    // 1. Sculpted Golden Menuki Relief Ornaments inside the diamond windows
    for (let i = 0; i < repeats; i++) {
      const cy = (i + 0.5) * cellH;
      ctx.fillStyle = 'rgba(8, 10, 18, 0.65)';
      ctx.beginPath();
      ctx.ellipse(size * 0.5, cy + cellH * 0.02, size * 0.115, cellH * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = accentGoldHex;
      ctx.beginPath();
      ctx.ellipse(size * 0.5, cy, size * 0.1, cellH * 0.175, 0, 0, Math.PI * 2);
      ctx.fill();

      // Chiseled Menuki inner detail & specular crown
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = Math.max(1.5, size * 0.008);
      ctx.beginPath();
      ctx.arc(size * 0.5, cy, size * 0.055, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 252, 235, 0.85)';
      ctx.beginPath();
      ctx.ellipse(size * 0.48, cy - cellH * 0.035, size * 0.042, cellH * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Interlaced Diagonal Silk Ito Strands with 3D Fold Shadows, Kumihimo Micro-Weave & Hineri Twist Crease
    const drawSilkStrandPass = (dir: 1 | -1) => {
      for (let i = -1; i <= repeats; i++) {
        const y0 = i * cellH;
        const xStart = dir === 1 ? 0 : size;
        const xEnd = dir === 1 ? size : 0;

        // Deep under-ribbon shadow onto the Samegawa window
        ctx.lineWidth = Math.max(8, Math.floor(size * 0.22));
        ctx.strokeStyle = 'rgba(3, 6, 14, 0.72)';
        ctx.beginPath();
        ctx.moveTo(xStart, y0);
        ctx.lineTo(xEnd, y0 + cellH);
        ctx.stroke();

        // Main braided silk ribbon body
        ctx.lineWidth = Math.max(6, Math.floor(size * 0.168));
        ctx.strokeStyle = wrapColorHex;
        ctx.beginPath();
        ctx.moveTo(xStart, y0);
        ctx.lineTo(xEnd, y0 + cellH);
        ctx.stroke();

        // Kumihimo diagonal silk weave micro-hatch along the cord
        if (!lowQuality) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.lineWidth = Math.max(1, size * 0.006);
          const ticks = 18;
          for (let k = 0; k < ticks; k++) {
            const ft = k / ticks;
            const px = xStart + (xEnd - xStart) * ft;
            const py = y0 + cellH * ft;
            ctx.beginPath();
            ctx.moveTo(px - dir * size * 0.032, py + cellH * 0.06);
            ctx.lineTo(px + dir * size * 0.032, py - cellH * 0.06);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Twin silk selvage ribs & central hineri fold crease
        ctx.lineWidth = Math.max(2, Math.floor(size * 0.044));
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.beginPath();
        ctx.moveTo(xStart, y0);
        ctx.lineTo(xEnd, y0 + cellH);
        ctx.stroke();

        ctx.lineWidth = Math.max(1.5, Math.floor(size * 0.022));
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.beginPath();
        ctx.moveTo(xStart, y0 - cellH * 0.056);
        ctx.lineTo(xEnd, y0 + cellH * 0.944);
        ctx.moveTo(xStart, y0 + cellH * 0.056);
        ctx.lineTo(xEnd, y0 + cellH * 1.056);
        ctx.stroke();
      }
    };

    drawSilkStrandPass(1);
    drawSilkStrandPass(-1);

    // 3. Crisp Hishigami folded-silk diamond crossover knots at every intersection
    if (!lowQuality) {
      for (let i = 0; i <= repeats; i++) {
        const ky = i * cellH;
        [0.0, 0.5, 1.0].forEach((kxFrac) => {
          const kx = size * kxFrac;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
          ctx.beginPath();
          ctx.ellipse(kx, ky + cellH * 0.015, size * 0.048, cellH * 0.072, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = wrapColorHex;
          ctx.beginPath();
          ctx.ellipse(kx, ky, size * 0.042, cellH * 0.062, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * Generates 7 distinct high-detail Saya (Katana scabbard) lacquer & woodwork textures.
 */
export function createKatanaScabbardTexture(
  weaponOrSpec: Exclude<EquippedWeaponId, 'none' | 'axe_woodcutter'> | KatanaProceduralSpec,
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const spec: KatanaProceduralSpec =
    typeof weaponOrSpec === 'string'
      ? getKatanaProceduralSpec(weaponOrSpec) || getKatanaProceduralSpec('katana_steel')!
      : weaponOrSpec;
  const w = lowQuality ? 128 : 512;
  const h = lowQuality ? 256 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  if (spec.scabbardPattern === 'rattan_bands') {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#855821');
    g.addColorStop(0.35, '#cfa052');
    g.addColorStop(0.55, '#e2b86b');
    g.addColorStop(1, '#784e1c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    for (let x = 0; x < w; x += Math.max(2, Math.floor(w / 64))) {
      ctx.fillStyle = x % 4 === 0 ? 'rgba(92, 52, 16, 0.22)' : 'rgba(255, 248, 220, 0.15)';
      ctx.fillRect(x, 0, 2, h);
    }

    const ringStep = Math.floor(h / 11);
    for (let y = Math.floor(ringStep * 0.4); y < h; y += ringStep) {
      ctx.fillStyle = '#4a2c0f';
      ctx.fillRect(0, y, w, Math.max(8, Math.floor(h * 0.02)));
      ctx.fillStyle = '#f6da92';
      ctx.fillRect(0, y + Math.floor(h * 0.006), w, Math.max(3, Math.floor(h * 0.007)));
    }
  } else if (spec.scabbardPattern === 'carved_oak_emerald') {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#471207');
    g.addColorStop(0.45, spec.scabbardPrimaryHex);
    g.addColorStop(0.7, '#a8381b');
    g.addColorStop(1, '#3d0e05');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    for (let x = 0; x < w; x += Math.max(3, Math.floor(w / 48))) {
      ctx.fillStyle = x % 2 === 0 ? 'rgba(38, 8, 3, 0.28)' : 'rgba(248, 184, 112, 0.16)';
      ctx.fillRect(x, 0, 2, h);
    }

    [0.16, 0.5, 0.84].forEach((pos) => {
      const y = Math.floor(h * pos);
      const bandH = Math.floor(h * 0.044);
      ctx.fillStyle = spec.scabbardAccentHex;
      ctx.fillRect(0, y, w, bandH);
      ctx.fillStyle = spec.fittingsColorHex;
      ctx.fillRect(0, y, w, Math.max(3, Math.floor(h * 0.006)));
      ctx.fillRect(0, y + bandH - Math.max(3, Math.floor(h * 0.006)), w, Math.max(3, Math.floor(h * 0.006)));
    });
  } else if (spec.scabbardPattern === 'obsidian_crimson_rings') {
    // Kuro-Urushi Obsidian Mirror Lacquer Saya with Gold-Rimmed Crimson Obi Rings & Subtle Cloud Lattice
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#090a0f');
    g.addColorStop(0.38, '#1e2029');
    g.addColorStop(0.54, '#2d313e');
    g.addColorStop(0.72, '#15171e');
    g.addColorStop(1, '#07080c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric Asanoha/Chevron crimson-gold lacquer inlay
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.34)';
    ctx.lineWidth = Math.max(1.5, w * 0.01);
    const step = h / 16;
    for (let i = 0; i < 16; i++) {
      const y = i * step;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w * 0.5, y + step * 0.48);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    [0.12, 0.21, 0.5, 0.79, 0.88].forEach((p) => {
      const y = Math.floor(h * p);
      const bh = Math.max(6, Math.floor(h * 0.024));
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, y, w, bh);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(0, y, w, Math.max(2, Math.floor(h * 0.004)));
      ctx.fillRect(0, y + bh - Math.max(2, Math.floor(h * 0.004)), w, Math.max(2, Math.floor(h * 0.004)));
    });
  } else if (spec.scabbardPattern === 'thunder_cloud_indigo') {
    // Deep Midnight Storm Indigo Urushi Lacquer + Gold/Cyan Raijin Lightning Bolts & Taiko Cloud Rings
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#060a14');
    g.addColorStop(0.45, '#1e293b');
    g.addColorStop(0.58, '#334155');
    g.addColorStop(1, '#060a14');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    for (let b = 0; b < 6; b++) {
      const y0 = h * (0.06 + b * 0.155);
      ctx.strokeStyle = b % 2 === 0 ? '#facc15' : '#38bdf8';
      ctx.lineWidth = Math.max(2.5, w * 0.018);
      ctx.beginPath();
      ctx.moveTo(w * 0.14, y0);
      ctx.lineTo(w * 0.58, y0 + h * 0.036);
      ctx.lineTo(w * 0.26, y0 + h * 0.072);
      ctx.lineTo(w * 0.84, y0 + h * 0.118);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, w * 0.006);
      ctx.stroke();
    }
    [0.12, 0.5, 0.88].forEach((p) => {
      const y = Math.floor(h * p);
      const bh = Math.max(6, Math.floor(h * 0.026));
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(0, y, w, bh);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, y + Math.floor(bh * 0.35), w, Math.max(2, Math.floor(bh * 0.3)));
    });
  } else if (spec.scabbardPattern === 'flame_lacquer_crimson') {
    const isAbyssSaya = spec.bladeAura === 'abyss_black' || spec.scabbardPrimaryHex === '#040406';
    if (isAbyssSaya) {
      // Mythical Abyssal Kuro-Urushi Obsidian Saya with Smoked Charcoal Flame Veins & Fine Silver Maki-e Trim
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#020204');
      g.addColorStop(0.35, '#0b0b10');
      g.addColorStop(0.52, '#181820');
      g.addColorStop(0.75, '#09090d');
      g.addColorStop(1, '#020204');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Subtle silver-ash Nashiji dust across obsidian lacquer
      for (let i = 0; i < (lowQuality ? 50 : 260); i++) {
        const fx = (((i * 73 + 11) % 139) / 139) * w;
        const fy = (((i * 157 + 29) % 293) / 293) * h;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(161, 161, 170, 0.35)' : 'rgba(82, 82, 91, 0.42)';
        ctx.fillRect(fx, fy, 2, 2);
      }

      // Smoked obsidian eclipse flame motifs outlined in etched dark silver
      for (let i = 0; i < 7; i++) {
        const cy = h * (0.1 + i * 0.125);
        const fg = ctx.createLinearGradient(0, cy - h * 0.05, 0, cy + h * 0.08);
        fg.addColorStop(0, '#3f3f46');
        fg.addColorStop(0.45, '#18181b');
        fg.addColorStop(1, '#050508');
        ctx.fillStyle = fg;
        ctx.strokeStyle = 'rgba(161, 161, 170, 0.52)';
        ctx.lineWidth = Math.max(1.6, w * 0.01);
        ctx.beginPath();
        ctx.moveTo(w * 0.14, cy + h * 0.055);
        ctx.quadraticCurveTo(w * 0.35, cy - h * 0.042, w * 0.5, cy - h * 0.055);
        ctx.quadraticCurveTo(w * 0.65, cy - h * 0.042, w * 0.86, cy + h * 0.055);
        ctx.lineTo(w * 0.5, cy + h * 0.082);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      [0.14, 0.5, 0.86].forEach((p) => {
        const y = Math.floor(h * p);
        const bh = Math.max(6, Math.floor(h * 0.022));
        ctx.fillStyle = '#27272a';
        ctx.fillRect(0, y, w, bh);
        ctx.fillStyle = '#a1a1aa';
        ctx.fillRect(0, y, w, Math.max(2, Math.floor(h * 0.004)));
        ctx.fillRect(0, y + bh - Math.max(2, Math.floor(h * 0.004)), w, Math.max(2, Math.floor(h * 0.004)));
      });
    } else {
      // Blazing Enbashira Vermilion-Obsidian Urushi Saya with Gold-Outlined Rising Flame Tongues
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#110406');
      g.addColorStop(0.42, '#450a0a');
      g.addColorStop(0.78, '#7f1d1d');
      g.addColorStop(1, '#991b1b');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 7; i++) {
        const cy = h * (0.1 + i * 0.125);
        const fg = ctx.createLinearGradient(0, cy - h * 0.05, 0, cy + h * 0.08);
        fg.addColorStop(0, '#fef08a');
        fg.addColorStop(0.45, '#f97316');
        fg.addColorStop(1, '#dc2626');
        ctx.fillStyle = fg;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = Math.max(2, w * 0.012);
        ctx.beginPath();
        ctx.moveTo(w * 0.12, cy + h * 0.055);
        ctx.quadraticCurveTo(w * 0.35, cy - h * 0.045, w * 0.5, cy - h * 0.055);
        ctx.quadraticCurveTo(w * 0.65, cy - h * 0.045, w * 0.88, cy + h * 0.055);
        ctx.lineTo(w * 0.5, cy + h * 0.085);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      [0.14, 0.5, 0.86].forEach((p) => {
        const y = Math.floor(h * p);
        const bh = Math.max(6, Math.floor(h * 0.025));
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(0, y, w, bh);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(0, y + Math.floor(bh * 0.35), w, Math.max(2, Math.floor(bh * 0.25)));
      });
    }
  } else if (spec.scabbardPattern === 'water_seigaiha_blue') {
    // Deep Abyssal Indigo Saya with Silver-Leaf Seigaiha Ocean Wave Crest Inlay
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#031525');
    g.addColorStop(0.5, '#0c4a6e');
    g.addColorStop(1, '#031525');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const rows = lowQuality ? 10 : 18;
    const cols = lowQuality ? 3 : 5;
    const rad = w / (cols - 1);
    const dy = h / rows;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const cx = (c + (r % 2) * 0.5) * rad;
        const cy = r * dy;
        [0.92, 0.64, 0.36].forEach((frac, idx) => {
          ctx.strokeStyle = idx === 0 ? '#e0f2fe' : '#38bdf8';
          ctx.lineWidth = Math.max(1.4, w * 0.0085);
          ctx.beginPath();
          ctx.arc(cx, cy, rad * 0.52 * frac, Math.PI, Math.PI * 2);
          ctx.stroke();
        });
      }
    }
    [0.14, 0.5, 0.86].forEach((p) => {
      const y = Math.floor(h * p);
      const bh = Math.max(5, Math.floor(h * 0.022));
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, y, w, bh);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, y + Math.floor(bh * 0.36), w, Math.max(2, Math.floor(bh * 0.28)));
    });
  } else {
    // Masterpiece Tamahagane Urushi Lacquer: Royal Burgundy-Crimson + Nashiji Gold-Leaf Dust & Maki-e Waves
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#4c0519');
    g.addColorStop(0.32, '#881337');
    g.addColorStop(0.65, '#3b0714');
    g.addColorStop(1, '#14060b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < (lowQuality ? 60 : 320); i++) {
      const fx = (((i * 59 + 17) % 131) / 131) * w;
      const fy = (((i * 149 + 31) % 293) / 293) * h;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.78)' : 'rgba(245, 158, 11, 0.68)';
      ctx.fillRect(fx, fy, 2.5, 2.5);
    }

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(2.2, w * 0.016);
    for (let i = 0; i < 9; i++) {
      const cy = h * (0.09 + i * 0.105);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 6) {
        const y = cy + Math.sin((x / w) * Math.PI * 4 + i * 0.8) * (h * 0.019);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  // Authentic Lacquered Samegawa-nuri (pebbled rayskin reinforcement zone near Koiguchi mouth) + Urushi specular highlight
  if (!lowQuality && spec.scabbardPattern !== 'rattan_bands' && spec.scabbardPattern !== 'carved_oak_emerald') {
    const collarH = Math.floor(h * 0.095);
    const sameY = h - collarH;
    ctx.fillStyle = 'rgba(4, 6, 12, 0.42)';
    ctx.fillRect(0, sameY, w, collarH);
    const dotStep = Math.max(6, Math.floor(w / 44));
    for (let y = sameY + 4; y < h - 4; y += dotStep) {
      for (let x = 2; x < w; x += dotStep) {
        const off = ((Math.floor(y / dotStep) % 2) * dotStep) / 2;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.beginPath();
        ctx.arc(x + off, y, dotStep * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = spec.fittingsColorHex || '#d4af37';
    ctx.fillRect(0, sameY - 3, w, 4);

    // Subtle mirror Urushi vertical clearcoat sheen highlight
    const sheenGrad = ctx.createLinearGradient(w * 0.34, 0, w * 0.56, 0);
    sheenGrad.addColorStop(0, 'rgba(255,255,255,0)');
    sheenGrad.addColorStop(0.5, 'rgba(255,255,255,0.14)');
    sheenGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(w * 0.34, 0, w * 0.22, h);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  return texture;
}

/**
 * Generates 7 distinct high-detail Tsuba (handguard) face textures with central Seppa-Dai washer plate & chiseled relief!
 */
export function createKatanaTsubaTexture(
  weaponOrSpec: Exclude<EquippedWeaponId, 'none' | 'axe_woodcutter'> | KatanaProceduralSpec,
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const spec: KatanaProceduralSpec =
    typeof weaponOrSpec === 'string'
      ? getKatanaProceduralSpec(weaponOrSpec) || getKatanaProceduralSpec('katana_steel')!
      : weaponOrSpec;
  const size = lowQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.48;

  if (spec.tsubaStyle === 'round_leather') {
    const bg = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    bg.addColorStop(0, '#d2a667');
    bg.addColorStop(0.68, spec.tsubaPrimaryHex);
    bg.addColorStop(0.9, '#6e471f');
    bg.addColorStop(1, '#3f260f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#3b230d';
    ctx.lineWidth = Math.max(2.5, size * 0.028);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([size * 0.036, size * 0.026]);
    ctx.strokeStyle = spec.tsubaAccentHex;
    ctx.lineWidth = Math.max(2, size * 0.018);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.73, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (spec.tsubaStyle === 'mokko_clover') {
    const bg = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    bg.addColorStop(0, '#b5441c');
    bg.addColorStop(0.66, spec.tsubaPrimaryHex);
    bg.addColorStop(0.88, spec.fittingsColorHex);
    bg.addColorStop(1, '#3b1502');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // 4 Lobe Inome Gold Relief Rims
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r * 0.56, cy + Math.sin(a) * r * 0.56, r * 0.145, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(2.5, size * 0.022);
      ctx.stroke();

      const aDiag = a + Math.PI / 4;
      ctx.fillStyle = spec.tsubaAccentHex;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(aDiag) * r * 0.54, cy + Math.sin(aDiag) * r * 0.54, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (spec.tsubaStyle === 'hexagon_forged') {
    const bg = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    bg.addColorStop(0, '#3f3f46');
    bg.addColorStop(0.68, '#18181b');
    bg.addColorStop(0.88, '#b45309');
    bg.addColorStop(1, '#fbbf24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(3, size * 0.032);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.22, cy + Math.sin(a) * r * 0.22);
      ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
      ctx.stroke();

      const aMid = a + Math.PI / 6;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(aMid) * r * 0.56, cy + Math.sin(aMid) * r * 0.56, r * 0.095, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = Math.max(1.5, size * 0.012);
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(3, size * 0.032);
    }
  } else if (spec.tsubaStyle === 'lightning_wheel') {
    const bg = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.64, '#1e293b');
    bg.addColorStop(0.86, '#facc15');
    bg.addColorStop(1, '#38bdf8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? '#fde047' : '#38bdf8';
      ctx.lineWidth = Math.max(3, size * 0.036);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2);
      ctx.lineTo(cx + Math.cos(a + 0.18) * r * 0.55, cy + Math.sin(a + 0.18) * r * 0.55);
      ctx.lineTo(cx + Math.cos(a - 0.12) * r * 0.88, cy + Math.sin(a - 0.12) * r * 0.88);
      ctx.stroke();
    }
  } else if (spec.tsubaStyle === 'flame_ring') {
    const bg = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    bg.addColorStop(0, '#450a0a');
    bg.addColorStop(0.55, '#991b1b');
    bg.addColorStop(0.8, '#ea580c');
    bg.addColorStop(1, '#fef08a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#f97316';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = Math.max(1.5, size * 0.012);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - 0.17) * r * 0.32, cy + Math.sin(a - 0.17) * r * 0.32);
      ctx.quadraticCurveTo(
        cx + Math.cos(a - 0.08) * r * 0.66,
        cy + Math.sin(a - 0.08) * r * 0.66,
        cx + Math.cos(a + 0.06) * r * 0.92,
        cy + Math.sin(a + 0.06) * r * 0.92
      );
      ctx.lineTo(cx + Math.cos(a + 0.19) * r * 0.32, cy + Math.sin(a + 0.19) * r * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (spec.tsubaStyle === 'water_crest') {
    const bg = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    bg.addColorStop(0, '#082f49');
    bg.addColorStop(0.65, '#0284c7');
    bg.addColorStop(0.88, '#bae6fd');
    bg.addColorStop(1, '#ffffff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.strokeStyle = '#f0f9ff';
      ctx.lineWidth = Math.max(2.5, size * 0.032);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r * 0.46, cy + Math.sin(a) * r * 0.46, r * 0.27, a, a + Math.PI * 1.2);
      ctx.stroke();
    }
  } else {
    // 'sakura_imperial' 8-Petal Kiku/Sakura Imperial Gold & Obsidian-Crimson Tsuba
    const bg = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    bg.addColorStop(0, '#7f1d1d');
    bg.addColorStop(0.62, '#1c0910');
    bg.addColorStop(0.86, '#d97706');
    bg.addColorStop(1, '#fef08a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(2.8, size * 0.034);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.22, cy + Math.sin(a) * r * 0.22);
      ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
      ctx.stroke();

      const aMid = a + Math.PI / 8;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(aMid) * r * 0.56, cy + Math.sin(aMid) * r * 0.56, r * 0.095, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(1.5, size * 0.015);
      ctx.stroke();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(2.8, size * 0.034);
    }

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = Math.max(2.5, size * 0.044);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Central Seppa-Dai (Oval Washer Seat & Nakago-Ana Tang Slot) engraved on all Tsuba guards
  ctx.save();
  ctx.fillStyle = spec.fittingsColorHex || '#d97706';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = Math.max(2, size * 0.016);
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.26, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Nakago-ana blade tang slot
  ctx.fillStyle = '#090a0f';
  ctx.fillRect(cx - r * 0.055, cy - r * 0.18, r * 0.11, r * 0.36);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  return texture;
}

/**
 * Generates forged bearded iron/steel texture for the Woodcutter Axe (Ono) head.
 */
export function createAxeBladeTexture(
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const size = lowQuality ? 32 : 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  disableCanvasSmoothing(ctx);

  // Dark forged iron body
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);

  const step = lowQuality ? 4 : 2;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const h = Math.sin(x * 29.1 + y * 13.7) * 43758.5453;
      const frac = h - Math.floor(h);
      if (frac > 0.5) {
        ctx.fillStyle = frac > 0.8 ? '#1e293b' : '#475569';
        ctx.fillRect(x, y, step, step);
      }
    }
  }

  // Polished silver cutting bit bevel on the right edge
  const edgeX = Math.floor(size * 0.68);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(edgeX, 0, size - edgeX, size);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(Math.floor(size * 0.84), 0, size - Math.floor(size * 0.84), size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  return texture;
}

/**
 * Generates weathered ash/oak wood grain with leather grip bands for the Woodcutter Axe handle.
 */
export function createAxeWoodHaftTexture(
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const w = lowQuality ? 32 : 64;
  const h = lowQuality ? 64 : 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  disableCanvasSmoothing(ctx);

  ctx.fillStyle = '#78350f';
  ctx.fillRect(0, 0, w, h);

  const step = 2;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const grain = Math.sin(x * 0.6 + y * 0.08);
      if (grain > 0.3) {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(x, y, step, step);
      } else if (grain < -0.35) {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(x, y, step, step);
      }
    }
  }

  // Lower leather grip wrapping
  const gripStart = Math.floor(h * 0.58);
  const gripEnd = Math.floor(h * 0.9);
  ctx.fillStyle = '#292524';
  ctx.fillRect(0, gripStart, w, gripEnd - gripStart);
  ctx.fillStyle = '#44403c';
  for (let y = gripStart; y < gripEnd; y += Math.max(2, Math.floor(h * 0.05))) {
    ctx.fillRect(0, y, w, Math.max(1, Math.floor(h * 0.02)));
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  return texture;
}

export type GrassBladeVariant = 'grass' | 'susuki' | 'fern';

/**
 * Generates crisp alpha-cutout botanical blade/plume/frond textures for 3D instanced grass tufts,
 * Japanese Susuki pampas reeds, and pinnate woodland ferns with root AO & RGB-dilated borders.
 * Colors stay bright-neutral at the upper blade so per-instance vertex/palette tinting multiplies richly.
 */
export function createGrassBladeTexture(
  variant: GrassBladeVariant,
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const w = lowQuality ? 64 : 128;
  const h = lowQuality ? 128 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (lowQuality) {
    ctx.scale(0.5, 0.5);
  }
  const H = 256;

  if (variant === 'grass') {
    // Organic pointed grass blade silhouette with slight edge irregularity & longitudinal veins
    const bodyGrad = ctx.createLinearGradient(0, H, 0, 0);
    bodyGrad.addColorStop(0.0, '#626f5b'); // grounded root AO
    bodyGrad.addColorStop(0.24, '#acc2a3');
    bodyGrad.addColorStop(0.68, '#eaf5e3');
    bodyGrad.addColorStop(1.0, '#ffffff'); // bright sunlit tip for instance tinting

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(10, H);
    ctx.bezierCurveTo(10, H * 0.65, 22, H * 0.34, 64, 4);
    ctx.bezierCurveTo(106, H * 0.34, 118, H * 0.65, 118, H);
    ctx.closePath();
    ctx.fill();

    // Fine longitudinal vascular striations & crisp central midrib highlight
    ctx.save();
    ctx.clip();
    for (let sx = 18; sx <= 110; sx += 8) {
      ctx.strokeStyle = sx % 16 === 2 ? 'rgba(65, 84, 58, 0.24)' : 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, H);
      ctx.quadraticCurveTo(64 + (sx - 64) * 0.45, H * 0.45, 64, 8);
      ctx.stroke();
    }
    // Central leaf midrib ridge
    const ribGrad = ctx.createLinearGradient(0, H, 0, 12);
    ribGrad.addColorStop(0, 'rgba(130, 152, 118, 0.55)');
    ribGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.78)');
    ribGrad.addColorStop(1, 'rgba(255, 255, 255, 0.4)');
    ctx.strokeStyle = ribGrad;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(64, H);
    ctx.lineTo(64, 10);
    ctx.stroke();
    ctx.restore();
  } else if (variant === 'susuki') {
    // Lower reed stalk & ribbed sheath (v: 0..0.55 => y: H..H*0.45)
    const stalkGrad = ctx.createLinearGradient(0, H, 0, H * 0.42);
    stalkGrad.addColorStop(0.0, '#6c6652');
    stalkGrad.addColorStop(0.4, '#c4bc9e');
    stalkGrad.addColorStop(1.0, '#efe9d4');
    ctx.fillStyle = stalkGrad;
    ctx.beginPath();
    ctx.moveTo(22, H);
    ctx.quadraticCurveTo(36, H * 0.72, 46, H * 0.44);
    ctx.lineTo(82, H * 0.44);
    ctx.quadraticCurveTo(92, H * 0.72, 106, H);
    ctx.closePath();
    ctx.fill();

    // Central stalk highlight
    ctx.strokeStyle = 'rgba(255, 252, 240, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, H);
    ctx.lineTo(64, 18);
    ctx.stroke();

    // Feathery upper pampas plume bristles (y: 6..H*0.48)
    ctx.lineCap = 'round';
    for (let i = 0; i < 42; i++) {
      const t = i / 41;
      const rootY = H * 0.48 - t * (H * 0.41);
      const side = i % 2 === 0 ? -1 : 1;
      const span = (1 - Math.abs(t - 0.35) * 0.8) * 54 + 10;
      const rise = 24 + (1 - t) * 20;
      const grad = ctx.createLinearGradient(64, rootY, 64 + side * span, rootY - rise);
      grad.addColorStop(0, '#dbd2b6');
      grad.addColorStop(0.55, '#f6f2e4');
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.6 + (1 - t) * 1.2;
      ctx.beginPath();
      ctx.moveTo(64, rootY);
      ctx.quadraticCurveTo(
        64 + side * span * 0.55,
        rootY - rise * 0.45,
        64 + side * span,
        rootY - rise
      );
      ctx.stroke();
    }
  } else {
    // Pinnate Woodland Fern Frond (rachis stem + 11 pairs of serrated leaflets)
    const stemGrad = ctx.createLinearGradient(0, H, 0, 8);
    stemGrad.addColorStop(0, '#50604a');
    stemGrad.addColorStop(0.5, '#92ab86');
    stemGrad.addColorStop(1, '#d8ecd0');
    ctx.strokeStyle = stemGrad;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, H);
    ctx.lineTo(64, 10);
    ctx.stroke();

    const pairs = 11;
    for (let p = 0; p < pairs; p++) {
      const t = p / (pairs - 1);
      const yBase = H * 0.88 - t * (H * 0.78);
      // Natural fern envelope: widest near lower-middle, tapering to base & tip
      const env = Math.sin(Math.pow(1 - t, 0.78) * Math.PI * 0.92);
      const leafletLen = 14 + env * 44;
      const leafletW = 5.4 + env * 3.8;

      for (const side of [-1, 1]) {
        const yOff = side > 0 ? -3.5 : 0;
        const tipX = 64 + side * leafletLen;
        const tipY = yBase + yOff - leafletLen * 0.28;
        const pinnaGrad = ctx.createLinearGradient(64, yBase + yOff, tipX, tipY);
        const rootDark = t < 0.2 ? '#788e6e' : '#a8c29d';
        pinnaGrad.addColorStop(0, rootDark);
        pinnaGrad.addColorStop(0.55, '#dcecd4');
        pinnaGrad.addColorStop(1, '#ffffff');
        ctx.fillStyle = pinnaGrad;

        ctx.beginPath();
        ctx.moveTo(64, yBase + yOff - leafletW * 0.35);
        ctx.quadraticCurveTo(
          64 + side * leafletLen * 0.55,
          yBase + yOff - leafletW * 0.92,
          tipX,
          tipY
        );
        ctx.quadraticCurveTo(
          64 + side * leafletLen * 0.55,
          yBase + yOff + leafletW * 0.62,
          64,
          yBase + yOff + leafletW * 0.42
        );
        ctx.closePath();
        ctx.fill();

        // Delicate pinna mid-vein
        ctx.strokeStyle = 'rgba(72, 92, 64, 0.32)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(64, yBase + yOff);
        ctx.lineTo(tipX * 0.85 + 64 * 0.15, tipY * 0.85 + (yBase + yOff) * 0.15);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // Dilate RGB colors into adjacent transparent margins & snap alpha for crisp mipmapped alphaTest
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const origAlpha = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) {
    origAlpha[p] = d[p * 4 + 3];
  }
  const bleedCopy = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (origAlpha[p] < 84) {
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let cnt = 0;
        for (let dy = -2; dy <= 2; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            const np = ny * w + nx;
            if (origAlpha[np] >= 84) {
              rSum += bleedCopy[np * 4];
              gSum += bleedCopy[np * 4 + 1];
              bSum += bleedCopy[np * 4 + 2];
              cnt++;
            }
          }
        }
        if (cnt > 0) {
          d[p * 4] = Math.round(rSum / cnt);
          d[p * 4 + 1] = Math.round(gSum / cnt);
          d[p * 4 + 2] = Math.round(bSum / cnt);
        }
      }
      d[p * 4 + 3] = origAlpha[p] >= 84 ? 255 : 0;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

export type FoliageLodVariant =
  | 'grass'
  | 'susuki'
  | 'fern'
  | 'shrub'
  | 'pine_crown'
  | 'oak_crown'
  | 'accent_crown';

/**
 * Generates crisp alpha-tested (opaque cutout, zero alpha fringe) Demon Slayer cel/pixel-styled
 * Generates smooth, crisp non-pixelated foliage silhouette textures
 * for far LOD1 cross-card instances (grass tufts, susuki reeds, woodland ferns,
 * shrubs, and pine/oak/accent forest crowns) with alpha RGB color bleed so mipmapping never leaves dark fringes.
 */
export function createFoliageLodCardTexture(
  variant: FoliageLodVariant,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const isTree = variant === 'pine_crown' || variant === 'oak_crown' || variant === 'accent_crown';
  const size = isTree ? (lowQuality ? 96 : 256) : lowQuality ? 64 : 192;
  const logical = isTree ? 96 : 64;
  const scale = size / logical;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.scale(scale, scale);

  if (variant === 'grass') {
    const blades = [
      { bx: 31, tx: 29, topY: 6, w: 3.8, c1: '#566852', c2: '#d9ead4' },
      { bx: 24, tx: 13, topY: 14, w: 3.5, c1: '#52644e', c2: '#cbe0c5' },
      { bx: 38, tx: 50, topY: 13, w: 3.5, c1: '#52644e', c2: '#d0e5cb' },
      { bx: 18, tx: 5, topY: 23, w: 3.0, c1: '#4d5f49', c2: '#c2d8bd' },
      { bx: 45, tx: 58, topY: 22, w: 3.0, c1: '#4d5f49', c2: '#c6dcc0' },
      { bx: 28, tx: 20, topY: 10, w: 3.1, c1: '#5a6d56', c2: '#e4f0e0' },
      { bx: 35, tx: 43, topY: 11, w: 3.1, c1: '#5a6d56', c2: '#e2efe0' },
    ];
    for (const b of blades) {
      const grad = ctx.createLinearGradient(b.bx, 64, b.tx, b.topY);
      grad.addColorStop(0, b.c1);
      grad.addColorStop(0.58, b.c2);
      grad.addColorStop(1, '#ffffff');
      ctx.fillStyle = grad;
      const midX = (b.bx + b.tx) * 0.5 + (b.bx - b.tx) * 0.16;
      const midY = (64 + b.topY) * 0.52;
      ctx.beginPath();
      ctx.moveTo(b.bx - b.w * 0.5, 64);
      ctx.quadraticCurveTo(midX - b.w * 0.25, midY, b.tx, b.topY);
      ctx.quadraticCurveTo(midX + b.w * 0.35, midY, b.bx + b.w * 0.5, 64);
      ctx.closePath();
      ctx.fill();

      // Subtle bright central leaf midrib
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(b.bx, 64);
      ctx.quadraticCurveTo(midX, midY, b.tx, b.topY + 2);
      ctx.stroke();
    }
  } else if (variant === 'susuki') {
    const reeds = [
      { bx: 30, tx: 24, topY: 7 },
      { bx: 33, tx: 44, topY: 9 },
      { bx: 26, tx: 12, topY: 14 },
      { bx: 37, tx: 53, topY: 15 },
      { bx: 31, tx: 33, topY: 5 },
    ];
    for (const r of reeds) {
      ctx.strokeStyle = '#9b967c';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r.bx, 64);
      ctx.quadraticCurveTo(r.bx + (r.tx - r.bx) * 0.25, 36, r.tx, r.topY + 12);
      ctx.stroke();

      // Feathered susuki plume bristles
      const plumeAngle = Math.atan2(r.topY + 12 - 36, r.tx - (r.bx + (r.tx - r.bx) * 0.25));
      ctx.save();
      ctx.translate(r.tx, r.topY + 5);
      ctx.rotate(plumeAngle + Math.PI * 0.5);
      const pGrad = ctx.createLinearGradient(0, 8, 0, -9);
      pGrad.addColorStop(0, '#cfc7ab');
      pGrad.addColorStop(1, '#fffdf5');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.6, 8.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fffdf7';
      ctx.lineWidth = 0.8;
      for (let f = -3; f <= 3; f++) {
        ctx.beginPath();
        ctx.moveTo(0, 5 - Math.abs(f));
        ctx.lineTo(f * 1.4, -7 + Math.abs(f) * 1.2);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (variant === 'fern') {
    const fronds = [
      { tx: 4, ty: 29 },
      { tx: 60, ty: 29 },
      { tx: 12, ty: 17 },
      { tx: 52, ty: 17 },
      { tx: 32, ty: 11 },
    ];
    for (const f of fronds) {
      // Rachis stem
      ctx.strokeStyle = '#5f745a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(32, 62);
      ctx.quadraticCurveTo((32 + f.tx) * 0.5, (62 + f.ty) * 0.5 - 10, f.tx, f.ty);
      ctx.stroke();

      for (let s = 2; s <= 17; s++) {
        const t = s / 18;
        const cx = 32 + (f.tx - 32) * t;
        const arch = Math.sin(t * Math.PI) * 10;
        const cy = 62 - (62 - f.ty) * t - arch;
        const leafSpan = (1 - Math.abs(t - 0.45)) * 5.2 + 0.9;
        ctx.fillStyle = t < 0.28 ? '#6d8269' : t < 0.72 ? '#bfd1b8' : '#edf6e9';
        ctx.beginPath();
        ctx.ellipse(cx - 1.2, cy, leafSpan * 0.65, 1.5, (f.tx - 32) * 0.018 - 0.3, 0, Math.PI * 2);
        ctx.ellipse(cx + 1.2, cy, leafSpan * 0.65, 1.5, (f.tx - 32) * 0.018 + 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (variant === 'shrub') {
    ctx.fillStyle = '#6f5c4a';
    ctx.beginPath();
    ctx.roundRect?.(28, 46, 8, 18, 2);
    if (!ctx.roundRect) ctx.fillRect(28, 46, 8, 18);
    ctx.fill();

    const lobes = [
      { cx: 32, cy: 36, rx: 19, ry: 16, shade: '#879683', hi: '#eef6ea' },
      { cx: 16, cy: 42, rx: 12, ry: 11, shade: '#7c8b78', hi: '#e3ede0' },
      { cx: 48, cy: 41, rx: 12, ry: 11, shade: '#7c8b78', hi: '#e3ede0' },
      { cx: 31, cy: 21, rx: 13, ry: 11, shade: '#92a18d', hi: '#ffffff' },
    ];
    for (const l of lobes) {
      const g = ctx.createRadialGradient(l.cx - l.rx * 0.2, l.cy - l.ry * 0.35, 2, l.cx, l.cy, Math.max(l.rx, l.ry));
      g.addColorStop(0, l.hi);
      g.addColorStop(1, l.shade);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(l.cx, l.cy, l.rx, l.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Scalloped leaf edge puffs around lobes
    for (let k = 0; k < 28; k++) {
      const l = lobes[k % lobes.length];
      const a = k * 2.399;
      const lx = l.cx + Math.cos(a) * (l.rx * 0.85);
      const ly = l.cy + Math.sin(a) * (l.ry * 0.82);
      ctx.fillStyle = ly < 28 ? '#eef6ea' : '#adc0a8';
      ctx.beginPath();
      ctx.arc(lx, ly, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'pine_crown') {
    // Airy layered pine boughs radiating from subtle central branch hints (open gaps between tiers)
    ctx.strokeStyle = '#382319';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(48, 92);
    ctx.lineTo(48, 12);
    ctx.stroke();

    const tiers = [
      { y: 78, halfW: 41, count: 14 },
      { y: 61, halfW: 36, count: 12 },
      { y: 45, halfW: 29, count: 10 },
      { y: 29, halfW: 22, count: 8 },
      { y: 15, halfW: 13, count: 6 },
    ];
    for (let ti = 0; ti < tiers.length; ti++) {
      const tier = tiers[ti];
      // Subtle connecting twig arms
      ctx.strokeStyle = '#3f281d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(48, tier.y - 3);
      ctx.lineTo(48 - tier.halfW * 0.65, tier.y + 4);
      ctx.moveTo(48, tier.y - 3);
      ctx.lineTo(48 + tier.halfW * 0.65, tier.y + 4);
      ctx.stroke();

      for (let i = 0; i < tier.count; i++) {
        const f = tier.count > 1 ? i / (tier.count - 1) - 0.5 : 0;
        const bx = 48 + f * 2 * tier.halfW;
        const droop = Math.abs(f) * 7.5 + (i % 2) * 2.5;
        const by = tier.y + droop;
        const sprayAng = Math.PI * 0.5 + f * 1.45;
        const needleLen = 9.5 + (1 - Math.abs(f)) * 4.5;
        for (let s = -3; s <= 3; s++) {
          const na = sprayAng + s * 0.25;
          ctx.strokeStyle =
            ti >= 3 || Math.abs(s) <= 1 ? '#3e9669' : s < 0 ? '#19543d' : '#0b2d22';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(bx, by - 4);
          ctx.lineTo(bx + Math.cos(na) * needleLen, by - 4 + Math.sin(na) * needleLen);
          ctx.stroke();
        }
      }
    }
  } else {
    const isOak = variant === 'oak_crown';
    const pal = isOak
      ? ['#143820', '#235e30', '#388542', '#6eb45a']
      : ['#707882', '#9aa3ae', '#c8d0d8', '#f5f8fa'];

    // Visible organic forked interior limbs beneath airy leaf-cluster tufts
    ctx.strokeStyle = isOak ? '#3b261c' : '#4a4340';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(48, 92);
    ctx.lineTo(48, 60);
    ctx.lineTo(25, 42);
    ctx.moveTo(48, 62);
    ctx.lineTo(70, 44);
    ctx.moveTo(48, 60);
    ctx.lineTo(49, 32);
    ctx.stroke();

    const tufts = [
      { cx: 22, cy: 50, r: 14 },
      { cx: 73, cy: 49, r: 14 },
      { cx: 34, cy: 33, r: 15 },
      { cx: 62, cy: 34, r: 15 },
      { cx: 48, cy: 20, r: 14 },
      { cx: 48, cy: 46, r: 14 },
      { cx: 14, cy: 40, r: 10 },
      { cx: 81, cy: 41, r: 10 },
    ];
    for (let ti = 0; ti < tufts.length; ti++) {
      const l = tufts[ti];
      const leafCnt = 18;
      for (let k = 0; k < leafCnt; k++) {
        const a = k * 2.399 + ti;
        const d = Math.sqrt((k + 0.5) / leafCnt) * l.r;
        const lx = l.cx + Math.cos(a) * d;
        const ly = l.cy + Math.sin(a) * d * 0.85;
        ctx.fillStyle = ly < 30 ? pal[3] : ly > 48 ? pal[0] : k % 2 === 0 ? pal[2] : pal[1];
        ctx.beginPath();
        ctx.ellipse(lx, ly, 4.4, 2.7, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // Dilate RGB colors into adjacent transparent pixels so linear filtering & mipmapping never bleed dark outlines,
  // while snapping borderline semi-transparent alpha cleanly for crisp alphaTest cutout.
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  const origAlpha = new Uint8Array(size * size);
  for (let p = 0; p < size * size; p++) {
    origAlpha[p] = d[p * 4 + 3];
  }
  const bleedCopy = new Uint8ClampedArray(d);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = y * size + x;
      if (origAlpha[p] < 96) {
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let cnt = 0;
        for (let dy = -2; dy <= 2; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= size) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= size) continue;
            const np = ny * size + nx;
            if (origAlpha[np] >= 96) {
              rSum += bleedCopy[np * 4];
              gSum += bleedCopy[np * 4 + 1];
              bSum += bleedCopy[np * 4 + 2];
              cnt++;
            }
          }
        }
        if (cnt > 0) {
          d[p * 4] = Math.round(rSum / cnt);
          d[p * 4 + 1] = Math.round(gSum / cnt);
          d[p * 4 + 2] = Math.round(bSum / cnt);
        }
      }
      d[p * 4 + 3] = origAlpha[p] >= 96 ? 255 : 0;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = lowQuality ? 1 : 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a realistic neutral-tinted natural granite & sedimentary rock texture
 * designed to pair cleanly with vertex colors (moss patina on upper faces, cool slate sides).
 */
export function createNaturalRockTexture(
  maxAnisotropy = 4,
  lowQuality = globalLowTextureQuality
): THREE.CanvasTexture {
  const size = lowQuality ? 128 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  // Seamless periodic multi-octave crystalline granite + sedimentary rock strata base
  const img = ctx.createImageData(size, size);
  const pxData = img.data;
  const TAU = Math.PI * 2;
  for (let py = 0; py < size; py++) {
    const ty = (py / size) * TAU;
    const strataWave = Math.sin(ty * 3.0 + Math.cos(ty * 7.0) * 0.5) * 9.0;
    const cyA = Math.cos(ty * 4.0);
    const syB = Math.sin(ty * 11.0 + 0.7);
    for (let px = 0; px < size; px++) {
      const tx = (px / size) * TAU;
      const strata = Math.sin(ty * 5.0 + Math.sin(tx * 2.0) * 1.15) * 11.0;
      const block = Math.sin(tx * 4.0 + cyA * 1.3) * Math.cos(ty * 4.0 - Math.sin(tx * 3.0) * 1.1) * 14.0;
      const gritSeed = Math.sin(px * 12.9898 + py * 78.233) * 43758.5453;
      const grit = (gritSeed - Math.floor(gritSeed) - 0.5) * 26.0;
      const rough = Math.sin(tx * 13.0 + syB * 2.1) * Math.cos(ty * 13.0 + Math.sin(tx * 7.0)) * 9.0;

      const val = 196 + strata + strataWave * 0.4 + block + rough + grit;
      const idx = (py * size + px) * 4;
      pxData[idx] = Math.max(92, Math.min(246, Math.round(val)));
      pxData[idx + 1] = Math.max(94, Math.min(248, Math.round(val + 1)));
      pxData[idx + 2] = Math.max(98, Math.min(250, Math.round(val + 3)));
      pxData[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (size !== 512) {
    ctx.scale(size / 512, size / 512);
  }
  const S = 512;

  const hash = (i: number, salt: number) => {
    const v = Math.sin(i * 91.7 + salt * 213.3) * 43758.5453;
    return v - Math.floor(v);
  };

  // Angular chiseled rock planes / cleaved mineral facets (with sunlit upper bevel & shaded undercut)
  const facetCount = lowQuality ? 26 : 110;
  for (let i = 0; i < facetCount; i++) {
    const cx = hash(i, 1) * S;
    const cy = hash(i, 2) * S;
    const rad = 18 + hash(i, 3) * 34;
    const sides = 5 + (i % 3);
    const rot = hash(i, 4) * Math.PI * 2;
    const isLightFacet = i % 2 === 0;

    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        const px = cx + ox;
        const py = cy + oy;
        if (px + rad < 0 || px - rad > S || py + rad < 0 || py - rad > S) continue;

        ctx.beginPath();
        for (let k = 0; k < sides; k++) {
          const a = rot + (k / sides) * Math.PI * 2;
          const r = rad * (0.68 + hash(i * 11 + k, 5) * 0.42);
          const vx = px + Math.cos(a) * r;
          const vy = py + Math.sin(a) * r * 0.78;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();

        const fGrad = ctx.createLinearGradient(px - rad, py - rad * 0.7, px + rad, py + rad * 0.7);
        if (isLightFacet) {
          fGrad.addColorStop(0, 'rgba(248, 250, 252, 0.16)');
          fGrad.addColorStop(1, 'rgba(84, 88, 96, 0.14)');
        } else {
          fGrad.addColorStop(0, 'rgba(130, 136, 144, 0.18)');
          fGrad.addColorStop(1, 'rgba(56, 60, 68, 0.18)');
        }
        ctx.fillStyle = fGrad;
        ctx.fill();
      }
    }
  }

  // Deep fractured rock fissures with faux-normal sunlit bevel edge alongside dark shadow crack (seamlessly wrapped)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const crackCount = lowQuality ? 12 : 44;
  for (let i = 0; i < crackCount; i++) {
    const x0 = hash(i, 10) * S;
    const y0 = hash(i, 11) * S;
    const ang = hash(i, 12) * Math.PI * 2;
    const len = 34 + hash(i, 13) * 68;
    const x1 = x0 + Math.cos(ang + 0.25) * len * 0.48;
    const y1 = y0 + Math.sin(ang + 0.25) * len * 0.48;
    const x2 = x0 + Math.cos(ang - 0.14) * len;
    const y2 = y0 + Math.sin(ang - 0.14) * len;

    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        const ax = x0 + ox;
        const ay = y0 + oy;
        const maxR = len + 12;
        if (ax + maxR < 0 || ax - maxR > S || ay + maxR < 0 || ay - maxR > S) continue;
        const bx = x1 + ox;
        const by = y1 + oy;
        const cx = x2 + ox;
        const cy = y2 + oy;

        // Sunlit top-left micro-bevel ridge
        ctx.strokeStyle = 'rgba(244, 246, 248, 0.26)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ax - 1.2, ay - 1.2);
        ctx.lineTo(bx - 1.2, by - 1.2);
        ctx.lineTo(cx - 1.2, cy - 1.2);
        ctx.stroke();

        // Deep crack core
        ctx.strokeStyle = 'rgba(46, 50, 56, 0.46)';
        ctx.lineWidth = 1.6 + (i % 2) * 0.9;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.lineTo(cx, cy);
        ctx.stroke();
      }
    }
  }

  // Crisp natural quartz, feldspar, biotite flecks & subtle organic lichen crust patches
  if (!lowQuality) {
    for (let i = 0; i < 420; i++) {
      const gx = hash(i, 21) * S;
      const gy = hash(i, 22) * S;
      const r = 0.9 + (i % 4) * 0.55;
      ctx.fillStyle =
        i % 13 === 0
          ? 'rgba(154, 174, 146, 0.26)' // pale lichen speck
          : i % 2 === 0
          ? 'rgba(250, 252, 255, 0.28)' // quartz glint
          : 'rgba(58, 62, 68, 0.28)'; // dark mica crystal
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = lowQuality ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  texture.anisotropy = lowQuality ? 1 : maxAnisotropy;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}



