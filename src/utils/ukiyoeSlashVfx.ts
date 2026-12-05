import * as THREE from 'three';

export type UkiyoeBreathingStyle = 'water' | 'flame' | 'thunder';
export type UkiyoeSlashQuality = 'desativado' | 'baixa' | 'media' | 'alta';

export interface ComboSlashPose {
  /** Primary slash tilt around forward axis (radians). */
  roll: number;
  /** Primary slash pitch around local right axis (radians). */
  pitch: number;
  /** Yaw offset around vertical axis (radians). */
  yawOffset: number;
  /** +1 sweeps right-to-left, -1 sweeps left-to-right. */
  sweepDir: 1 | -1;
  /** Vertical origin height above character feet. */
  yOffset: number;
  /** Forward anchor offset in front of character center. */
  forwardOffset: number;
  /** Radial scale multiplier. */
  scale: number;
  /** Lifetime in seconds (long enough to read clearly through hitstop). */
  duration: number;
  /** Optional crossed finisher arc for Combo 4 / Heavy strikes. */
  secondaryCrossArc: boolean;
  /** Secondary trailing/accent ribbon relative offsets. */
  accentRollDelta: number;
  accentPitchDelta: number;
  accentScaleMult: number;
}

/**
 * Choreographs distinct 3D slash planes for the 4-hit basic combo + heavy attacks
 * synchronized 1:1 with the Nichirin katana IK & footwork in models3d.ts:
 *  - Hit 1 (Kesa-giri): Wide descending diagonal High-Right (+X,+Y) -> Low-Left (-X,-Y)
 *  - Hit 2 (Gyaku-Kesa): Ascending cross-diagonal Low-Left (-X,-Y) -> High-Right (+X,+Y) with body rotation
 *  - Hit 3 (Suihei-giri): Fast wide horizontal waist-level hip-pivot sweep Right (+X) -> Left (-X)
 *  - Hit 4 / Heavy (Tenchi-Kesa): Dramatic steep overhead High-Left (-X,+Y) -> Low-Right (+X,-Y) cleave + crossed shock arc
 */
export function computeComboSlashPose(comboStep: number, isHeavy: boolean): ComboSlashPose {
  const step = Math.max(1, Math.min(4, Math.round(comboStep || 1)));
  if (isHeavy || step === 4) {
    return {
      roll: isHeavy ? -1.16 : -1.22,
      pitch: isHeavy ? 0.24 : 0.26,
      yawOffset: isHeavy ? 0.04 : -0.05,
      sweepDir: 1,
      yOffset: 1.32,
      forwardOffset: 0.36,
      scale: isHeavy ? 1.34 : 1.28,
      duration: isHeavy ? 0.46 : 0.44,
      secondaryCrossArc: true,
      accentRollDelta: 0.16,
      accentPitchDelta: -0.08,
      accentScaleMult: 0.94,
    };
  }
  if (step === 1) {
    return {
      roll: 0.58,
      pitch: 0.16,
      yawOffset: -0.08,
      sweepDir: -1,
      yOffset: 1.22,
      forwardOffset: 0.28,
      scale: 1.08,
      duration: 0.38,
      secondaryCrossArc: false,
      accentRollDelta: -0.16,
      accentPitchDelta: 0.07,
      accentScaleMult: 0.92,
    };
  }
  if (step === 2) {
    return {
      roll: 0.66,
      pitch: -0.28,
      yawOffset: 0.1,
      sweepDir: 1,
      yOffset: 1.08,
      forwardOffset: 0.32,
      scale: 1.12,
      duration: 0.38,
      secondaryCrossArc: false,
      accentRollDelta: -0.22,
      accentPitchDelta: -0.08,
      accentScaleMult: 0.93,
    };
  }
  // Step 3: Blazing wide horizontal waist-level hip-pivot sweep (Right -> Left)
  return {
    roll: 0.06,
    pitch: 0.04,
    yawOffset: 0.0,
    sweepDir: -1,
    yOffset: 1.08,
    forwardOffset: 0.36,
    scale: 1.24,
    duration: 0.4,
    secondaryCrossArc: false,
    accentRollDelta: 0.14,
    accentPitchDelta: 0.05,
    accentScaleMult: 0.95,
  };
}

/**
 * Builds a sculptural 3D swept blade-arc ribbon shell (NOT a flat square plane)
 * that curves cleanly around the swordsman in XZ with tapered harai brush ends
 * and subtle 3D conical cupping so it reads richly from every camera angle.
 *
 * UV convention:
 *   uv.x: 0 (tail start of swing) -> 1 (leading cutting tip)
 *   uv.y: 0 (inner edge closer to body) -> 1 (outer cutting crest & foam/flames/sparks)
 */
function createUkiyoeBrushRibbonGeometry(
  arcSpanRad: number,
  innerRadius: number,
  outerRadius: number,
  cupHeight: number,
  segments = 42
): THREE.BufferGeometry {
  const vertCount = (segments + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  const halfSpan = arcSpanRad * 0.5;
  const baseWidth = outerRadius - innerRadius;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    // Sweep around local +Z (forward): angle = -halfSpan (right/back) -> 0 (+Z front) -> +halfSpan (left/back)
    const angle = -halfSpan + u * arcSpanRad;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);

    // Calligraphic brush width taper (harai): sharp tail start, bold thick belly, crisp sweeping tip
    const tailTaper = Math.pow(THREE.MathUtils.clamp(u / 0.24, 0, 1), 0.65);
    const tipTaper = Math.pow(THREE.MathUtils.clamp((1 - u) / 0.15, 0, 1), 0.52);
    const widthFactor = 0.2 + 0.8 * Math.min(tailTaper, tipTaper);
    const midSwirl = Math.sin(u * Math.PI);

    // Slight spiral radius expansion toward the leading edge for dynamic anime momentum
    const spiralBoost = (u - 0.35) * 0.24 + midSwirl * 0.14;
    const rOuter = outerRadius + spiralBoost;
    const rInner = Math.max(0.42, rOuter - baseWidth * widthFactor);

    // Subtle 3D ribbon cupping & calligraphic wave lift so the arc is volumetric from behind & side
    const yInner = -cupHeight * 0.45 * midSwirl + Math.sin(u * Math.PI * 2.0) * 0.04;
    const yOuter = cupHeight * 0.72 * midSwirl + Math.cos(u * Math.PI * 1.5) * 0.05;

    const vi = i * 2;
    positions[vi * 3] = sinA * rInner;
    positions[vi * 3 + 1] = yInner;
    positions[vi * 3 + 2] = cosA * rInner;
    uvs[vi * 2] = u;
    uvs[vi * 2 + 1] = 0;

    positions[(vi + 1) * 3] = sinA * rOuter;
    positions[(vi + 1) * 3 + 1] = yOuter;
    positions[(vi + 1) * 3 + 2] = cosA * rOuter;
    uvs[(vi + 1) * 2] = u;
    uvs[(vi + 1) * 2 + 1] = 1;

    if (i < segments) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to draw a curling Hokusai / Kimetsu no Yaiba white foam claw cluster
 * with bold pitch-black sumi-e outlines.
 */
function drawUkiyoeFoamCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  flipY = false
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (flipY) ctx.scale(1, -1);
  ctx.scale(scale, scale);

  // Cloud-like seafoam body with curled fingers
  const traceFoam = () => {
    ctx.beginPath();
    ctx.moveTo(-48, 20);
    ctx.bezierCurveTo(-44, -8, -18, -28, 6, -18);
    ctx.bezierCurveTo(18, -32, 42, -26, 46, -8);
    ctx.bezierCurveTo(58, -10, 62, 6, 48, 16);
    ctx.bezierCurveTo(32, 24, 14, 18, 4, 24);
    ctx.bezierCurveTo(-14, 30, -34, 28, -48, 20);
    ctx.closePath();
  };

  traceFoam();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 6.2;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#05080f';
  ctx.stroke();

  // Internal Ukiyo-e curl lines inside the foam
  ctx.beginPath();
  ctx.arc(-10, -2, 11, Math.PI * 0.25, Math.PI * 1.45);
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 3.6;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(24, -4, 9, Math.PI * 0.1, Math.PI * 1.35);
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Subtle pale cyan shadow under the foam belly
  ctx.beginPath();
  ctx.moveTo(-34, 16);
  ctx.quadraticCurveTo(6, 12, 38, 12);
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 4.2;
  ctx.stroke();

  // Two small curling foam droplets breaking off the crest
  const drops = [
    { x: -58, y: -12, r: 6.5 },
    { x: 58, y: -16, r: 5.5 },
  ];
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = '#05080f';
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Helper to draw a curling Ukiyo-e flame scroll tongue with charred sumi-e ink outline.
 */
function drawUkiyoeFlameCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  flipY = false
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (flipY) ctx.scale(1, -1);
  ctx.scale(scale, scale);

  ctx.beginPath();
  ctx.moveTo(-54, 24);
  ctx.bezierCurveTo(-36, -6, -12, -34, 16, -34);
  ctx.bezierCurveTo(6, -16, 20, -14, 38, -24);
  ctx.bezierCurveTo(46, -12, 36, 4, 54, -4);
  ctx.bezierCurveTo(44, 14, 24, 22, -6, 24);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, -34, 0, 26);
  grad.addColorStop(0.0, '#fef08a');
  grad.addColorStop(0.38, '#f97316');
  grad.addColorStop(0.78, '#dc2626');
  grad.addColorStop(1.0, '#7f1d1d');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 6.0;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#090404';
  ctx.stroke();

  // Inner golden lick highlight
  ctx.beginPath();
  ctx.moveTo(-26, 14);
  ctx.quadraticCurveTo(-4, -12, 16, -18);
  ctx.quadraticCurveTo(6, 4, -8, 14);
  ctx.closePath();
  ctx.fillStyle = '#fffbeb';
  ctx.fill();

  ctx.restore();
}

/**
 * Generates a crisp 1024x256 procedural Demon Slayer Ukiyo-e brushstroke ribbon CanvasTexture.
 * UV.x = 0 (tail) -> 1 (leading tip), UV.y = 0 (bottom/inner) -> 1 (top/outer cutting rim).
 * Note: Canvas y = 0 corresponds to UV.y = 1 (outer cutting rim) because Three.js flips Y by default.
 */
function createUkiyoeRibbonTexture(style: UkiyoeBreathingStyle): THREE.CanvasTexture {
  const W = 1024;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, W, H);

  // Outer silhouette curve along x (0 -> W):
  // Top edge (y near 28..64) = outer cutting edge; Bottom edge (y near 192..224) = inner blade edge.
  const topY = (x: number) => {
    const u = x / W;
    const bell = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const wave = Math.sin(u * Math.PI * 5.0) * 6.5;
    return 122 - (74 * bell + 14) + wave;
  };
  const botY = (x: number) => {
    const u = x / W;
    const bell = Math.sin(Math.pow(u, 0.78) * Math.PI);
    const wave = Math.cos(u * Math.PI * 4.0) * 5.5;
    return 134 + (74 * bell + 12) + wave;
  };

  const traceMainRibbon = (insetTop = 0, insetBot = 0) => {
    ctx.beginPath();
    ctx.moveTo(14, 126);
    for (let x = 28; x <= W - 18; x += 16) {
      ctx.lineTo(x, topY(x) + insetTop);
    }
    ctx.lineTo(W - 8, 118);
    for (let x = W - 18; x >= 28; x -= 16) {
      ctx.lineTo(x, botY(x) - insetBot);
    }
    ctx.closePath();
  };

  const drawFlowBand = (
    fracStart: number,
    fracEnd: number,
    fill: string,
    waveFreq = 5.0,
    waveAmp = 5.0,
    phase = 0
  ) => {
    ctx.beginPath();
    for (let x = 20; x <= W - 16; x += 14) {
      const t = topY(x);
      const b = botY(x);
      const w = Math.sin((x / W) * Math.PI * waveFreq + phase) * waveAmp;
      const y = t + (b - t) * fracStart + w;
      if (x === 20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = W - 16; x >= 20; x -= 14) {
      const t = topY(x);
      const b = botY(x);
      const w = Math.sin((x / W) * Math.PI * waveFreq + phase + 0.4) * waveAmp;
      const y = t + (b - t) * fracEnd + w;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const drawInkFlowLine = (
    frac: number,
    lineWidth: number,
    inkColor: string,
    waveFreq = 5.0,
    waveAmp = 5.0,
    phase = 0,
    startX = 36,
    endX = W - 26
  ) => {
    ctx.beginPath();
    for (let x = startX; x <= endX; x += 14) {
      const t = topY(x);
      const b = botY(x);
      const w = Math.sin((x / W) * Math.PI * waveFreq + phase) * waveAmp;
      const y = t + (b - t) * frac + w;
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  if (style === 'water') {
    // 1. Bold pitch-black sumi-e ink outer silhouette
    traceMainRibbon(-5, -5);
    ctx.fillStyle = '#050911';
    ctx.fill();

    // 2. Base deep Prussian blue water body
    traceMainRibbon(4, 4);
    const baseGrad = ctx.createLinearGradient(0, 0, W, 0);
    baseGrad.addColorStop(0.0, '#082f49');
    baseGrad.addColorStop(0.32, '#0369a1');
    baseGrad.addColorStop(0.72, '#0284c7');
    baseGrad.addColorStop(1.0, '#0ea5e9');
    ctx.fillStyle = baseGrad;
    ctx.fill();

    // 3. Multi-layered Ukiyo-e painted ribbons clipped inside the black outline
    ctx.save();
    traceMainRibbon(5, 5);
    ctx.clip();

    // Vivid turquoise / cyan upper wave stripe (matching reference image!)
    drawFlowBand(0.06, 0.3, '#22d3ee', 4.5, 5.5, 0.2);
    // Pure white painted Ukiyo-e streak
    drawFlowBand(0.28, 0.42, '#ffffff', 4.5, 5.5, 0.35);
    // Deep cobalt shadow channel for dramatic anime contrast
    drawFlowBand(0.42, 0.56, '#075985', 4.5, 5.0, 0.5);
    // Second vivid aqua/cyan ribbon
    drawFlowBand(0.54, 0.74, '#06b6d4', 5.0, 5.0, 0.8);
    // Crisp white inner crest stripe
    drawFlowBand(0.73, 0.85, '#f0f9ff', 5.0, 4.5, 1.0);
    // Deep indigo ink-shaded lower trim
    drawFlowBand(0.85, 1.0, '#0c4a6e', 4.0, 4.0, 1.2);

    // Razor-sharp black sumi-e calligraphy divider lines between the colored bands!
    drawInkFlowLine(0.28, 5.2, '#050911', 4.5, 5.5, 0.3, 44, W - 36);
    drawInkFlowLine(0.42, 4.6, '#050911', 4.5, 5.2, 0.45, 78, W - 26);
    drawInkFlowLine(0.56, 4.4, '#050911', 5.0, 5.0, 0.75, 58, W - 44);
    drawInkFlowLine(0.73, 5.0, '#050911', 5.0, 4.5, 0.95, 96, W - 30);
    drawInkFlowLine(0.86, 3.8, '#050911', 4.0, 4.0, 1.15, 140, W - 54);

    // Leading-edge bright white water flash near tip
    const tipGrad = ctx.createLinearGradient(W * 0.78, 0, W, 0);
    tipGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    tipGrad.addColorStop(0.65, 'rgba(224, 242, 254, 0.58)');
    tipGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.95)');
    ctx.fillStyle = tipGrad;
    ctx.fillRect(W * 0.76, 0, W * 0.24, H);

    ctx.restore();

    // 4. Re-stroke crisp sumi-e border so outline stays bold and uninterrupted
    traceMainRibbon(0, 0);
    ctx.strokeStyle = '#050911';
    ctx.lineWidth = 8.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 5. Iconic Hokusai / Kimetsu curling white seafoam crests along outer & inner rims!
    drawUkiyoeFoamCrest(ctx, 250, topY(250) + 4, 0.86, false);
    drawUkiyoeFoamCrest(ctx, 520, topY(520) - 2, 1.05, false);
    drawUkiyoeFoamCrest(ctx, 790, topY(790) + 4, 0.94, false);
    drawUkiyoeFoamCrest(ctx, 390, botY(390) - 4, 0.76, true);
    drawUkiyoeFoamCrest(ctx, 680, botY(680) - 2, 0.82, true);

    // 6. Crisp calligraphic black ink flicks & outlined white spray droplets outside the arc
    const flecks = [
      { x: 145, y: 42, len: 68, w: 4.2, white: false },
      { x: 380, y: 20, len: 86, w: 4.5, white: false },
      { x: 660, y: 18, len: 92, w: 4.8, white: false },
      { x: 910, y: 48, len: 64, w: 4.0, white: false },
      { x: 215, y: 224, len: 62, w: 4.0, white: true },
      { x: 560, y: 234, len: 72, w: 4.4, white: true },
      { x: 845, y: 214, len: 58, w: 3.8, white: true },
    ];
    for (let i = 0; i < flecks.length; i++) {
      const f = flecks[i];
      ctx.beginPath();
      ctx.moveTo(f.x - f.len * 0.5, f.y + 3);
      ctx.quadraticCurveTo(f.x, f.y - 4, f.x + f.len * 0.5, f.y + 1);
      ctx.lineCap = 'round';
      ctx.lineWidth = f.w + (f.white ? 4.4 : 0);
      ctx.strokeStyle = '#050911';
      ctx.stroke();
      if (f.white) {
        ctx.lineWidth = f.w;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
    }
  } else if (style === 'flame') {
    // 1. Bold charred sumi-e black ink silhouette
    traceMainRibbon(-5, -5);
    ctx.fillStyle = '#0a0404';
    ctx.fill();

    // 2. Deep blazing crimson-orange base body
    traceMainRibbon(4, 4);
    const baseGrad = ctx.createLinearGradient(0, 0, W, 0);
    baseGrad.addColorStop(0.0, '#7f1d1d');
    baseGrad.addColorStop(0.28, '#dc2626');
    baseGrad.addColorStop(0.68, '#ea580c');
    baseGrad.addColorStop(1.0, '#f97316');
    ctx.fillStyle = baseGrad;
    ctx.fill();

    // 3. Layered Ukiyo-e blazing fire ribbons with scorched black calligraphy dividers
    ctx.save();
    traceMainRibbon(5, 5);
    ctx.clip();

    drawFlowBand(0.04, 0.24, '#dc2626', 5.5, 6.0, 0.1);
    drawFlowBand(0.22, 0.44, '#f97316', 5.5, 6.5, 0.4);
    drawFlowBand(0.42, 0.62, '#facc15', 5.0, 5.8, 0.7);
    drawFlowBand(0.56, 0.72, '#fffbeb', 5.0, 5.2, 0.9);
    drawFlowBand(0.72, 0.88, '#fb923c', 4.5, 5.0, 1.1);
    drawFlowBand(0.86, 1.0, '#991b1b', 4.5, 4.5, 1.3);

    // Bold sumi-e ink divider lines carving the licking fire ribbons
    drawInkFlowLine(0.23, 5.2, '#0a0404', 5.5, 6.2, 0.25, 42, W - 36);
    drawInkFlowLine(0.43, 4.8, '#1c0705', 5.0, 6.0, 0.55, 72, W - 26);
    drawInkFlowLine(0.72, 5.0, '#0a0404', 4.8, 5.2, 1.0, 64, W - 32);
    drawInkFlowLine(0.86, 4.2, '#0a0404', 4.5, 4.5, 1.25, 118, W - 48);

    // Incandescent solar-white leading heat flash
    const tipGrad = ctx.createLinearGradient(W * 0.76, 0, W, 0);
    tipGrad.addColorStop(0.0, 'rgba(255, 251, 235, 0)');
    tipGrad.addColorStop(0.6, 'rgba(254, 240, 138, 0.65)');
    tipGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.98)');
    ctx.fillStyle = tipGrad;
    ctx.fillRect(W * 0.74, 0, W * 0.26, H);

    ctx.restore();

    // 4. Bold outer charred sumi-e contour
    traceMainRibbon(0, 0);
    ctx.strokeStyle = '#0a0404';
    ctx.lineWidth = 8.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 5. Curling Ukiyo-e flame tongues along outer & inner edges
    drawUkiyoeFlameCrest(ctx, 235, topY(235) + 4, 0.88, false);
    drawUkiyoeFlameCrest(ctx, 510, topY(510) - 2, 1.08, false);
    drawUkiyoeFlameCrest(ctx, 780, topY(780) + 4, 0.96, false);
    drawUkiyoeFlameCrest(ctx, 370, botY(370) - 4, 0.78, true);
    drawUkiyoeFlameCrest(ctx, 675, botY(675) - 2, 0.84, true);

    // 6. Black-outlined glowing embers & ink scorch streaks
    for (let i = 0; i < 10; i++) {
      const ex = 110 + i * 86;
      const ey = i % 2 === 0 ? 22 + (i % 3) * 8 : 228 - (i % 3) * 8;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 11, 5.2, -0.25, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 === 0 ? '#fffbeb' : '#facc15';
      ctx.fill();
      ctx.lineWidth = 3.8;
      ctx.strokeStyle = '#0a0404';
      ctx.stroke();
    }
  } else {
    // THUNDER (Demon Slayer Anime Style):
    // Pure crackling multi-forked lightning bolts in vivid electric yellow & luminous light-blue
    // pulling strongly into an incandescent blazing white core — NO flat solid ribbon fill!

    // 1. Subtle electric ion plasma glow hugging the bolt trajectory (light sky-blue -> pale yellow -> white)
    ctx.save();
    const traceCenterArc = (offsetY = 0, waveAmp = 5.0) => {
      ctx.beginPath();
      for (let x = 20; x <= W - 14; x += 18) {
        const u = x / W;
        const bell = Math.sin(Math.pow(u, 0.74) * Math.PI);
        const cy = 128 + offsetY * bell + Math.sin(u * Math.PI * 5.0) * waveAmp;
        if (x === 20) ctx.moveTo(x, cy);
        else ctx.lineTo(x, cy);
      }
    };

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    traceCenterArc(0, 4.5);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)'; // Luminous light sky-blue ion haze
    ctx.lineWidth = 104;
    ctx.stroke();

    traceCenterArc(0, 4.0);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.30)'; // Electric pale yellow plasma core glow
    ctx.lineWidth = 62;
    ctx.stroke();

    traceCenterArc(0, 3.5);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.44)'; // Intense white hot discharge spine
    ctx.lineWidth = 26;
    ctx.stroke();
    ctx.restore();

    // Helper to build sharp, angular Demon Slayer zigzag lightning polylines along the slash
    const buildLightningPoints = (
      baseOffsetY: number,
      spreadAmp: number,
      stepX: number,
      seed: number,
      startX = 18,
      endX = W - 12
    ): Array<[number, number]> => {
      const pts: Array<[number, number]> = [];
      let idx = 0;
      for (let x = startX; x <= endX; x += stepX) {
        const u = (x - startX) / Math.max(1, endX - startX);
        const env = Math.sin(Math.pow(u, 0.72) * Math.PI);
        const sign = idx % 2 === 0 ? -1 : 1;
        const hA = Math.abs(Math.sin(idx * 2.91 + seed));
        const hB = Math.cos(idx * 5.37 + seed * 1.7);
        const jag = (sign * (0.48 + hA * 0.68) + hB * 0.26) * spreadAmp * (0.18 + env * 0.88);
        const y = 128 + baseOffsetY * (0.25 + env * 0.75) + jag;
        pts.push([x, Math.max(12, Math.min(H - 12, y))]);
        idx++;
      }
      // Razor-sharp tapering tip convergence
      pts.push([W - 6, 126 + baseOffsetY * 0.12]);
      return pts;
    };

    const strokePolyline = (
      pts: Array<[number, number]>,
      color: string,
      width: number,
      shadowCol?: string,
      shadowBlur = 0
    ) => {
      if (pts.length < 2) return;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'miter';
      ctx.miterLimit = 6;
      ctx.lineCap = 'round';
      if (shadowCol && shadowBlur > 0) {
        ctx.shadowColor = shadowCol;
        ctx.shadowBlur = shadowBlur;
      }
      ctx.stroke();
      ctx.restore();
    };

    // Build 4 intertwined crackling lightning bolt streams:
    //  - Upper luminous light-blue arc (#7dd3fc -> #e0f2fe -> #ffffff)
    //  - Lower electric-yellow arc (#fde047 -> #fef9c3 -> #ffffff)
    //  - Primary blazing white-gold master bolt right down the cutting heart
    //  - Secondary high-frequency crackling light-blue & white filament weaving across it
    const upperBluePts = buildLightningPoints(-44, 24, 30, 1.3, 30, W - 16);
    const lowerYellowPts = buildLightningPoints(44, 24, 28, 3.7, 26, W - 14);
    const masterGoldWhitePts = buildLightningPoints(0, 34, 26, 0.5, 14, W - 10);
    const crossCyanWhitePts = buildLightningPoints(-6, 30, 22, 5.9, 44, W - 18);

    // 2. Branching jagged electric forks shooting outward from major bends
    const drawForksFromBolt = (
      pts: Array<[number, number]>,
      outerCol: string,
      midCol: string,
      dirBias: number,
      stride: number,
      forkLen: number
    ) => {
      for (let i = 2; i < pts.length - 2; i += stride) {
        const [bx, by] = pts[i];
        const side = dirBias !== 0 ? dirBias : i % 2 === 0 ? -1 : 1;
        const dx1 = 18 + ((i * 19) % 16);
        const dy1 = side * (forkLen * 0.52 + ((i * 13) % 12));
        const dx2 = dx1 + 16 + ((i * 11) % 14);
        const dy2 = dy1 + side * (forkLen * 0.45) - side * 4;
        const forkPts: Array<[number, number]> = [
          [bx, by],
          [bx + dx1, Math.max(8, Math.min(H - 8, by + dy1))],
          [bx + dx2, Math.max(6, Math.min(H - 6, by + dy2))],
        ];
        strokePolyline(forkPts, 'rgba(7, 16, 34, 0.65)', 8.5);
        strokePolyline(forkPts, outerCol, 5.4, outerCol, 10);
        strokePolyline(forkPts, midCol, 3.0);
        strokePolyline(forkPts, '#ffffff', 1.6);

        // Micro sub-branch fork for authentic anime electric crackle density
        const subPts: Array<[number, number]> = [
          forkPts[1],
          [
            forkPts[1][0] + 15,
            Math.max(6, Math.min(H - 6, forkPts[1][1] - side * 14)),
          ],
        ];
        strokePolyline(subPts, outerCol, 3.0, outerCol, 6);
        strokePolyline(subPts, '#ffffff', 1.2);
      }
    };

    drawForksFromBolt(upperBluePts, '#7dd3fc', '#e0f2fe', -1, 3, 34);
    drawForksFromBolt(lowerYellowPts, '#fde047', '#fef9c3', 1, 3, 34);
    drawForksFromBolt(masterGoldWhitePts, '#7dd3fc', '#fde047', 0, 4, 42);

    // 3. Render Upper Light-Blue Bolt (thin anime contour -> light sky-blue glow -> ice-blue -> pure white core)
    strokePolyline(upperBluePts, 'rgba(7, 18, 38, 0.68)', 14.5);
    strokePolyline(upperBluePts, '#38bdf8', 11.0, '#7dd3fc', 16);
    strokePolyline(upperBluePts, '#bae6fd', 6.8, '#e0f2fe', 8);
    strokePolyline(upperBluePts, '#ffffff', 3.4);

    // 4. Render Lower Vibrant Yellow Bolt (thin anime contour -> vivid yellow -> pale cream-gold -> pure white core)
    strokePolyline(lowerYellowPts, 'rgba(12, 16, 28, 0.68)', 14.5);
    strokePolyline(lowerYellowPts, '#facc15', 11.2, '#fde047', 16);
    strokePolyline(lowerYellowPts, '#fef08a', 6.8, '#fef9c3', 8);
    strokePolyline(lowerYellowPts, '#ffffff', 3.4);

    // 5. Render Cross-Weaving Crackling Light-Blue/White Arc
    strokePolyline(crossCyanWhitePts, '#7dd3fc', 8.0, '#bae6fd', 12);
    strokePolyline(crossCyanWhitePts, '#ffffff', 3.2);

    // 6. Render Master Center Lightning Bolt (intense yellow + light-blue corona pulling into blinding white!)
    strokePolyline(masterGoldWhitePts, 'rgba(6, 12, 26, 0.78)', 22.0);
    strokePolyline(masterGoldWhitePts, '#7dd3fc', 17.5, '#7dd3fc', 20);
    strokePolyline(masterGoldWhitePts, '#fde047', 13.0, '#fde047', 14);
    strokePolyline(masterGoldWhitePts, '#fef9c3', 8.5);
    strokePolyline(masterGoldWhitePts, '#ffffff', 5.2, '#ffffff', 8);

    // 7. Blinding white-hot leading tip flash & jagged anime starburst crackle nodes
    const drawAnimeSparkStar = (sx: number, sy: number, rOuter: number, haloCol: string) => {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2 + (p % 2 === 0 ? 0.12 : 0);
        const r = p % 2 === 0 ? rOuter * (p % 4 === 0 ? 1.25 : 0.85) : rOuter * 0.18;
        if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.shadowColor = haloCol;
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    };

    for (let k = 4; k < masterGoldWhitePts.length - 3; k += 5) {
      const [nx, ny] = masterGoldWhitePts[k];
      drawAnimeSparkStar(nx, ny, 14 + (k % 3) * 4, k % 2 === 0 ? '#fde047' : '#7dd3fc');
    }
    // Blinding tip discharge flash
    drawAnimeSparkStar(W - 36, 126, 28, '#bae6fd');

    // 8. Razor-sharp flying electric diamond shards & micro-zigzags around the outer edges
    for (let i = 0; i < 16; i++) {
      const sx = 82 + i * 58;
      const sy = i % 2 === 0 ? 22 + (i % 4) * 11 : 232 - (i % 4) * 11;
      const col = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fde047' : '#7dd3fc';
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sx - 18, sy);
      ctx.lineTo(sx - 2, sy - 5.5);
      ctx.lineTo(sx + 18, sy);
      ctx.lineTo(sx + 2, sy + 5.5);
      ctx.closePath();
      ctx.shadowColor = col;
      ctx.shadowBlur = 8;
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = 'rgba(7, 15, 30, 0.72)';
      ctx.stroke();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a high-contrast 256x256 Kimetsu no Yaiba spiky golden-white impact starburst
 * (matching the blade-contact hit flash in the reference artwork) with subtle style tint.
 */
function createAnimeImpactStarburstTexture(style: UkiyoeBreathingStyle): THREE.CanvasTexture {
  const S = 256;
  const cx = S * 0.5;
  const cy = S * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  const outerHex =
    style === 'water' ? '#38bdf8' : style === 'flame' ? '#f97316' : '#7dd3fc';
  const midHex =
    style === 'water' ? '#fde047' : style === 'flame' ? '#fde047' : '#fde047';

  // Soft radial halo behind the sharp spikes (luminous light-blue + yellow -> intense white for Thunder)
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 104);
  if (style === 'thunder') {
    halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    halo.addColorStop(0.32, 'rgba(254, 249, 195, 0.86)');
    halo.addColorStop(0.62, 'rgba(125, 211, 252, 0.45)');
    halo.addColorStop(1.0, 'rgba(125, 211, 252, 0.0)');
  } else {
    halo.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
    halo.addColorStop(0.28, 'rgba(254, 240, 138, 0.72)');
    halo.addColorStop(0.62, 'rgba(251, 191, 36, 0.25)');
    halo.addColorStop(1.0, 'rgba(251, 191, 36, 0.0)');
  }
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, S, S);

  // Outer asymmetrical razor-sharp anime starburst polygon
  const spikeCount = 14;
  const drawStar = (
    outerMin: number,
    outerMax: number,
    innerR: number,
    fill: string,
    stroke?: string,
    strokeW = 0,
    rotOffset = 0
  ) => {
    ctx.beginPath();
    for (let i = 0; i < spikeCount * 2; i++) {
      const isOuter = i % 2 === 0;
      const idx = Math.floor(i / 2);
      const ang = (i / (spikeCount * 2)) * Math.PI * 2 + rotOffset;
      const pseudoRand = ((Math.sin(idx * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const majorBoost = idx % 3 === 0 ? 1.18 : 0.84;
      const r = isOuter
        ? Math.min(122, (outerMin + (outerMax - outerMin) * pseudoRand) * majorBoost)
        : innerR * (0.85 + pseudoRand * 0.35);
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke && strokeW > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = strokeW;
      ctx.lineJoin = 'miter';
      ctx.stroke();
    }
  };

  // Style-tinted sharp outer corona spikes with crisp dark accent edge
  drawStar(74, 114, 22, outerHex, 'rgba(10, 14, 24, 0.65)', 2.4, 0.12);
  // Golden-amber secondary spikes
  drawStar(64, 102, 18, midHex, undefined, 0, -0.04);
  // Blinding pure-white anime impact heart
  drawStar(40, 74, 14, '#ffffff', undefined, 0, 0.05);

  // Crisp flying speed-needles shooting outward from impact point
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.28;
    const r0 = 56 + (i % 3) * 10;
    const r1 = 114 + (i % 2) * 12;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = i % 2 === 0 ? '#fef9c3' : '#ffffff';
    ctx.lineWidth = i % 2 === 0 ? 2.6 : 1.8;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

const SLASH_VERTEX_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uIsThunder;
  uniform float uCrackleSeed;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 pos = position;
    if (uIsThunder > 0.5) {
      // Snappy ~30Hz anime electric trembling & radial crackle displacement along the lightning ribbon
      float snap = floor(uProgress * 15.0 + uCrackleSeed * 3.7);
      float env = sin(uv.x * 3.14159265);
      float jagY = sin(uv.x * 34.0 + snap * 5.7) * cos(uv.y * 9.0 + snap * 3.1);
      float jagR = cos(uv.x * 27.0 - snap * 7.3);
      pos.y += jagY * 0.085 * env;
      pos.xz += normalize(pos.xz + vec2(0.0001)) * (jagR * 0.055 * env);
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const SLASH_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uProgress;
  uniform float uFlipU;
  uniform float uOpacity;
  uniform float uFlowSpeed;
  uniform float uIsThunder;
  uniform float uCrackleSeed;
  uniform vec3 uLeadFlashColor;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float brushStreakNoise(vec2 uv) {
    // Stretched along uv.x so dry-brush bristles dissolve in crisp horizontal ink streaks
    vec2 g = vec2(uv.x * 7.5, uv.y * 34.0);
    vec2 i = floor(g);
    vec2 f = fract(g);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    // Directional sweep coordinate: 0 (tail start) -> 1 (leading blade tip)
    float sweepU = mix(vUv.x, 1.0 - vUv.x, uFlipU);

    // Subtle UV surge forward along the ribbon while painting
    float sampleU = clamp(sweepU - uProgress * uFlowSpeed, 0.0, 1.0);
    float sampleV = vUv.y;

    float thunderSnap = 0.0;
    if (uIsThunder > 0.5) {
      // Snappy anime lightning crackle frame-jitter so bolts visibly zap & whip across the arc
      thunderSnap = floor(uProgress * 16.0 + uCrackleSeed * 5.3);
      float boltJitter = (hash12(vec2(floor(sweepU * 14.0), thunderSnap)) - 0.5) * 0.055;
      sampleV = clamp(vUv.y + boltJitter, 0.0, 1.0);
    }

    vec4 tex = texture2D(uMap, vec2(sampleU, sampleV));
    if (tex.a < 0.04) discard;

    // Fast calligraphic brush-whip reveal at leading edge (Thunder whips even faster like instant lightning!)
    float revealSpeed = uIsThunder > 0.5 ? 4.4 : 3.55;
    float headPos = clamp(uProgress * revealSpeed, 0.02, 1.18);
    float headMask = 1.0 - smoothstep(headPos - 0.11, headPos, sweepU);

    // Dissolve chasing from the tail (crisp jagged spark shatter for Thunder, dry-brush for Water/Flame)
    float bristle = brushStreakNoise(vec2(sweepU + uProgress * 0.35 + thunderSnap * 0.17, vUv.y));
    float tailPos = smoothstep(0.22, 0.98, uProgress) * 1.18 - 0.14;
    float tailThreshold = tailPos + (bristle - 0.5) * (uIsThunder > 0.5 ? 0.32 : 0.24);
    float tailMask = smoothstep(tailThreshold - 0.08, tailThreshold + 0.07, sweepU);

    float globalFade = 1.0 - smoothstep(0.76, 1.0, uProgress);
    float alpha = tex.a * headMask * tailMask * globalFade * uOpacity;
    if (alpha < 0.03) discard;

    // Crisp leading-edge anime highlight flash right behind the moving tip
    float leadBand = exp(-pow((sweepU - (headPos - 0.06)) * 12.0, 2.0)) * (1.0 - smoothstep(0.22, 0.65, uProgress));
    // Protect pitch-black sumi-e ink outlines from washing out during the flash!
    float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    float inkProtect = smoothstep(0.10, 0.28, luma);

    vec3 color = tex.rgb + uLeadFlashColor * leadBand * (uIsThunder > 0.5 ? 0.65 : 0.42) * inkProtect;

    if (uIsThunder > 0.5) {
      // Pull bright yellow & light-blue lightning cores fiercely toward incandescent white with electric flicker!
      float voltagePulse = 0.88 + 0.28 * hash12(vec2(thunderSnap, uCrackleSeed));
      float hotCore = smoothstep(0.58, 0.92, luma);
      color = mix(color, vec3(1.0, 1.0, 1.0), hotCore * 0.55) * voltagePulse;
      // Extra blazing white crackle veins on fresh impact frames
      float earlySurge = (1.0 - smoothstep(0.0, 0.42, uProgress)) * hotCore;
      color += vec3(0.45, 0.52, 0.58) * earlySurge;
    }

    gl_FragColor = vec4(color, alpha);
  }
`;

export interface UkiyoeSlashPool {
  emitBasicSlash: (
    origin: THREE.Vector3,
    fwd: THREE.Vector3,
    right: THREE.Vector3,
    isHeavy: boolean,
    comboStep: number,
    quality?: UkiyoeSlashQuality
  ) => void;
  emitImpactStarburst: (
    pos: THREE.Vector3,
    scale?: number,
    quality?: UkiyoeSlashQuality
  ) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

interface SlashRibbonSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  spinRate: number;
  vx: number;
  vy: number;
  vz: number;
  baseYaw: number;
  basePitch: number;
  baseRoll: number;
}

interface StarburstSlot {
  group: THREE.Group;
  matA: THREE.MeshBasicMaterial;
  matB: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  baseScale: number;
  spinRate: number;
}

/**
 * Creates a pooled, zero-GC Demon Slayer Ukiyo-e 3D Brushstroke Slash & Contact Starburst VFX pool
 * tailored to a specific Breathing Style ('water' | 'flame' | 'thunder').
 */
export function createUkiyoeSlashPool(
  parent: THREE.Object3D,
  style: UkiyoeBreathingStyle,
  maxArcs = 16,
  maxStarbursts = 12
): UkiyoeSlashPool {
  const ribbonTex = createUkiyoeRibbonTexture(style);
  const starburstTex = createAnimeImpactStarburstTexture(style);

  // Two sculptural 3D ribbon geometries: wide bold primary arc & sleek wider accent wake
  const primaryGeo = createUkiyoeBrushRibbonGeometry(Math.PI * 1.24, 1.06, 2.38, 0.24, 42);
  const accentGeo = createUkiyoeBrushRibbonGeometry(Math.PI * 1.38, 1.56, 2.52, 0.3, 40);
  const starGeo = new THREE.PlaneGeometry(1.75, 1.75);

  const leadFlashColor =
    style === 'water'
      ? new THREE.Color(0xe0f2fe)
      : style === 'flame'
      ? new THREE.Color(0xfef08a)
      : new THREE.Color(0xffffff);

  const isThunderStyle = style === 'thunder';
  const flowSpeed = isThunderStyle ? 0.16 : style === 'flame' ? 0.1 : 0.08;

  const arcSlots: SlashRibbonSlot[] = [];
  for (let i = 0; i < maxArcs; i++) {
    const isAdditiveAccent = isThunderStyle && i % 2 === 1;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: ribbonTex },
        uProgress: { value: 0 },
        uFlipU: { value: 0 },
        uOpacity: { value: 1 },
        uFlowSpeed: { value: flowSpeed },
        uIsThunder: { value: isThunderStyle ? 1.0 : 0.0 },
        uCrackleSeed: { value: i * 1.73 + 0.5 },
        uLeadFlashColor: { value: leadFlashColor },
      },
      vertexShader: SLASH_VERTEX_SHADER,
      fragmentShader: SLASH_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      blending: isAdditiveAccent ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(i % 2 === 0 ? primaryGeo : accentGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = isAdditiveAccent ? 11 : 10;
    mesh.rotation.order = 'YXZ';
    parent.add(mesh);
    arcSlots.push({
      mesh,
      mat,
      active: false,
      age: 0,
      maxAge: 0.4,
      startScale: 1,
      endScale: 1.2,
      spinRate: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      baseYaw: 0,
      basePitch: 0,
      baseRoll: 0,
    });
  }

  const starburstSlots: StarburstSlot[] = [];
  for (let i = 0; i < maxStarbursts; i++) {
    const group = new THREE.Group();
    group.visible = false;
    const matA = new THREE.MeshBasicMaterial({
      map: starburstTex,
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
    });
    const matB = new THREE.MeshBasicMaterial({
      map: starburstTex,
      color: 0xfffbeb,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      blending: THREE.NormalBlending,
    });
    const planeA = new THREE.Mesh(starGeo, matA);
    planeA.renderOrder = 15;
    const planeB = new THREE.Mesh(starGeo, matB);
    planeB.rotation.y = Math.PI * 0.5;
    planeB.rotation.z = Math.PI * 0.25;
    planeB.renderOrder = 14;
    const planeC = new THREE.Mesh(starGeo, matA);
    planeC.rotation.x = Math.PI * 0.48;
    planeC.rotation.z = -Math.PI * 0.2;
    planeC.renderOrder = 15;

    group.add(planeA, planeB, planeC);
    parent.add(group);
    starburstSlots.push({
      group,
      matA,
      matB,
      active: false,
      age: 0,
      maxAge: 0.22,
      baseScale: 1,
      spinRate: 0,
    });
  }

  let arcCursor = 0;
  let starCursor = 0;

  const spawnRibbonArc = (
    useAccentGeo: boolean,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    sweepDir: 1 | -1,
    startScale: number,
    endScale: number,
    maxAge: number,
    spinRate: number,
    vx: number,
    vy: number,
    vz: number,
    opacity = 1.0
  ) => {
    // Pick a matching slot geometry parity when available, otherwise advance cursor
    let slot = arcSlots[arcCursor];
    arcCursor = (arcCursor + 1) % maxArcs;
    if (useAccentGeo && slot.mesh.geometry !== accentGeo) {
      slot.mesh.geometry = accentGeo;
    } else if (!useAccentGeo && slot.mesh.geometry !== primaryGeo) {
      slot.mesh.geometry = primaryGeo;
    }

    slot.active = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.spinRate = spinRate;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.baseYaw = yaw;
    slot.basePitch = pitch;
    slot.baseRoll = roll;

    slot.mat.uniforms.uProgress.value = 0.04;
    slot.mat.uniforms.uFlipU.value = sweepDir < 0 ? 1.0 : 0.0;
    slot.mat.uniforms.uOpacity.value = opacity;
    slot.mat.uniforms.uCrackleSeed.value = Math.random() * 17.0 + 0.5;
    if (isThunderStyle) {
      slot.mat.blending = useAccentGeo ? THREE.AdditiveBlending : THREE.NormalBlending;
    }

    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.order = 'YXZ';
    slot.mesh.rotation.set(pitch, yaw, roll);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  };

  const emitBasicSlash: UkiyoeSlashPool['emitBasicSlash'] = (
    origin,
    fwd,
    right,
    isHeavy,
    comboStep,
    quality = 'alta'
  ) => {
    if (quality === 'desativado') return;
    const pose = computeComboSlashPose(comboStep, isHeavy);
    const baseYaw = Math.atan2(fwd.x, fwd.z) + pose.yawOffset;
    const ox = origin.x + fwd.x * pose.forwardOffset;
    const oy = origin.y + pose.yOffset;
    const oz = origin.z + fwd.z * pose.forwardOffset;

    // 1. Primary bold Ukiyo-e sumi-e brushstroke ribbon sweeping around the swordsman
    spawnRibbonArc(
      false,
      ox,
      oy,
      oz,
      baseYaw - pose.sweepDir * 0.24,
      pose.pitch,
      pose.roll,
      pose.sweepDir,
      pose.scale * 0.88,
      pose.scale * 1.16,
      pose.duration,
      pose.sweepDir * 1.45,
      fwd.x * (isHeavy ? 1.55 : 0.92),
      0.06,
      fwd.z * (isHeavy ? 1.55 : 0.92),
      1.0
    );

    // 2. Layered outer accent brushstroke ribbon for true 3D Demon Slayer painting depth
    if (quality !== 'baixa') {
      spawnRibbonArc(
        true,
        ox + fwd.x * 0.14 + right.x * pose.sweepDir * 0.1,
        oy + (pose.roll > 0 ? -0.08 : 0.08),
        oz + fwd.z * 0.14 + right.z * pose.sweepDir * 0.1,
        baseYaw - pose.sweepDir * 0.1,
        pose.pitch + pose.accentPitchDelta,
        pose.roll + pose.accentRollDelta,
        pose.sweepDir,
        pose.scale * pose.accentScaleMult * 0.92,
        pose.scale * pose.accentScaleMult * 1.24,
        pose.duration * 0.92,
        pose.sweepDir * 1.85,
        fwd.x * (isHeavy ? 1.95 : 1.18),
        0.1,
        fwd.z * (isHeavy ? 1.95 : 1.18),
        0.92
      );
    }

    // 3. Combo 4 / Heavy Finisher: unmistakable crossed horizontal shockwave brush arc!
    if (pose.secondaryCrossArc) {
      spawnRibbonArc(
        false,
        ox + fwd.x * 0.22,
        origin.y + 1.04,
        oz + fwd.z * 0.22,
        baseYaw + 0.18,
        -0.06,
        0.18,
        1,
        pose.scale * 0.9,
        pose.scale * 1.28,
        pose.duration * 1.05,
        1.75,
        fwd.x * 2.1,
        0.04,
        fwd.z * 2.1,
        0.96
      );
    }
  };

  const emitImpactStarburst: UkiyoeSlashPool['emitImpactStarburst'] = (
    pos,
    scale = 1.0,
    quality = 'alta'
  ) => {
    if (quality === 'desativado') return;
    const slot = starburstSlots[starCursor];
    starCursor = (starCursor + 1) % maxStarbursts;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.2;
    slot.baseScale = scale * (quality === 'baixa' ? 0.82 : 1.08);
    slot.spinRate = (Math.random() > 0.5 ? 1 : -1) * 2.4;

    slot.group.position.copy(pos);
    slot.group.rotation.set(
      (Math.random() - 0.5) * 0.7,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 0.7
    );
    // Pop immediately at full crisp brightness on frame 0 so the hitstop freeze-frame captures the starburst!
    slot.group.scale.setScalar(slot.baseScale * 0.94);
    slot.matA.opacity = 1.0;
    slot.matB.opacity = 0.95;
    slot.group.visible = true;
  };

  const update: UkiyoeSlashPool['update'] = (dt) => {
    const step = Math.min(0.05, Math.max(0, dt));

    for (let i = 0; i < maxArcs; i++) {
      const s = arcSlots[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.maxAge) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const t = s.age / s.maxAge;
      const easeOut = 1 - Math.pow(1 - t, 2.4);
      s.mat.uniforms.uProgress.value = t;
      s.mesh.position.x += s.vx * step;
      s.mesh.position.y += s.vy * step;
      s.mesh.position.z += s.vz * step;
      s.vx *= 1 - 2.6 * step;
      s.vz *= 1 - 2.6 * step;
      s.mesh.rotation.y = s.baseYaw + s.spinRate * easeOut * 0.32;
      s.mesh.scale.setScalar(THREE.MathUtils.lerp(s.startScale, s.endScale, easeOut));
    }

    for (let i = 0; i < maxStarbursts; i++) {
      const sb = starburstSlots[i];
      if (!sb.active) continue;
      sb.age += step;
      if (sb.age >= sb.maxAge) {
        sb.active = false;
        sb.group.visible = false;
        continue;
      }
      const t = sb.age / sb.maxAge;
      // Snappy pop-out expansion then crisp shrink
      const pop = t < 0.22 ? 0.94 + (t / 0.22) * 0.34 : 1.28 - ((t - 0.22) / 0.78) * 0.52;
      sb.group.scale.setScalar(Math.max(0.05, sb.baseScale * pop));
      sb.group.rotation.z += sb.spinRate * step;
      const fade = t < 0.25 ? 1.0 : Math.pow(1 - (t - 0.25) / 0.75, 1.45);
      sb.matA.opacity = fade;
      sb.matB.opacity = fade * 0.92;
    }
  };

  const dispose: UkiyoeSlashPool['dispose'] = () => {
    for (let i = 0; i < arcSlots.length; i++) {
      parent.remove(arcSlots[i].mesh);
      arcSlots[i].mat.dispose();
    }
    for (let i = 0; i < starburstSlots.length; i++) {
      parent.remove(starburstSlots[i].group);
      starburstSlots[i].matA.dispose();
      starburstSlots[i].matB.dispose();
    }
    primaryGeo.dispose();
    accentGeo.dispose();
    starGeo.dispose();
    ribbonTex.dispose();
    starburstTex.dispose();
  };

  return {
    emitBasicSlash,
    emitImpactStarburst,
    update,
    dispose,
  };
}
