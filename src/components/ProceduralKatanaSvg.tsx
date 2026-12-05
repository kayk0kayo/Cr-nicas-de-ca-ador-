import React, { useId, useMemo } from 'react';
import { KatanaProceduralSpec } from '../types/game';

interface ProceduralKatanaSvgProps {
  spec: KatanaProceduralSpec;
  variant?: 'showcase' | 'icon';
  className?: string;
}

/**
 * Generates a high-resolution procedural SVG path for a katana blade's hamon temper line
 * including the boshi turn-back inside the kissaki tip.
 */
function buildProceduralHamonPath(
  xStart: number,
  xEnd: number,
  tipEndX: number,
  yMidBase: number,
  curvaturePx: number,
  spec: KatanaProceduralSpec
): string {
  const samples = 56;
  const pts: string[] = [];
  const totalSpan = Math.max(10, tipEndX - xStart);

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = xStart + (xEnd - xStart) * t;
    const f = (x - xStart) / totalSpan;
    const curveY = yMidBase - curvaturePx * f * f;
    let wave = 0;
    if (spec.hamonPattern === 'lightning_zag') {
      const tri1 = Math.abs(((t * 14) % 2) - 1) * 2 - 1;
      const tri2 = Math.abs(((t * 28 + 0.35) % 2) - 1) * 2 - 1;
      wave = (tri1 * 2.4 + tri2 * 0.85) * spec.hamonAmplitude;
    } else if (spec.hamonPattern === 'flame_lick') {
      const lick = Math.pow(Math.abs(Math.sin(t * Math.PI * 8)), 0.62) * 3.4 - 1.3;
      const sub = Math.sin(t * Math.PI * 19) * 0.75;
      wave = (lick + sub) * spec.hamonAmplitude;
    } else if (spec.hamonPattern === 'water_flow') {
      wave =
        (Math.sin(t * Math.PI * 6.5) * 2.35 +
          Math.cos(t * Math.PI * 14) * 0.9 +
          Math.sin(t * Math.PI * 23) * 0.35) *
        spec.hamonAmplitude;
    } else if (spec.hamonPattern === 'gunome_midare') {
      wave =
        (Math.abs(Math.sin(t * Math.PI * 14 * (spec.hamonFrequency / 0.14))) * 3.0 -
          1.35 +
          Math.sin(t * Math.PI * 5) * 0.45) *
        spec.hamonAmplitude;
    } else if (spec.hamonPattern === 'choji_midare') {
      wave =
        (Math.sin(t * Math.PI * 10 * (spec.hamonFrequency / 0.095)) * 2.4 +
          Math.abs(Math.cos(t * Math.PI * 22)) * 1.35 -
          0.65) *
        spec.hamonAmplitude;
    } else if (spec.hamonPattern === 'notare') {
      wave =
        (Math.sin(t * Math.PI * 6) * 2.1 + Math.cos(t * Math.PI * 12) * 0.55) *
        spec.hamonAmplitude;
    } else if (spec.hamonPattern === 'suguha') {
      wave = Math.sin(t * Math.PI * 2.5) * 0.35;
    } else if (spec.hamonPattern === 'wood_grain') {
      wave = Math.sin(t * Math.PI * 4.5) * 1.35 * spec.hamonAmplitude;
    }
    const y = curveY + wave;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }

  // Boshi turn-back inside the Kissaki point
  const boshiTipX = tipEndX - 2.2;
  const boshiTipY = yMidBase - curvaturePx - 1.4;
  pts.push(`Q${((xEnd + boshiTipX) * 0.5).toFixed(1)},${(boshiTipY + 1.8).toFixed(1)} ${boshiTipX.toFixed(1)},${boshiTipY.toFixed(1)}`);

  return pts.join(' ');
}

function buildBladeMoldPath(
  mold: KatanaProceduralSpec['bladeMold'],
  tsubaX: number,
  bladeEndX: number,
  tipStartX: number,
  baseY: number,
  halfW: number,
  curvePx: number
): string {
  const bladeLenPx = bladeEndX - tsubaX;
  const midX = tsubaX + bladeLenPx * 0.5;
  const spineStartY = baseY - halfW * 0.74;
  const edgeStartY = baseY + halfW * 0.9;
  const spineMidY = spineStartY - curvePx * 0.34;
  const edgeMidY = edgeStartY - curvePx * 0.34;
  const spineEndY = spineStartY - curvePx;
  const edgeTipStartY = edgeStartY - curvePx * 0.92;
  const tipPointY = spineEndY + halfW * 0.32;

  if (mold === 'shinai_staves') {
    return `M${tsubaX + 4},${baseY - halfW * 0.72} L${bladeEndX},${baseY - halfW * 0.52} L${bladeEndX},${baseY + halfW * 0.52} L${tsubaX + 4},${baseY + halfW * 0.72} Z`;
  }
  if (mold === 'wide_bokken') {
    return `M${tsubaX + 4},${(baseY - halfW * 0.85).toFixed(1)} Q${midX.toFixed(1)},${(spineMidY - 0.6).toFixed(1)} ${(bladeEndX - 3).toFixed(1)},${(spineEndY - 0.3).toFixed(1)} L${bladeEndX.toFixed(1)},${(tipPointY + 1).toFixed(1)} L${(bladeEndX - 4).toFixed(1)},${(edgeTipStartY + 0.5).toFixed(1)} Q${midX.toFixed(1)},${(edgeMidY + 0.8).toFixed(1)} ${tsubaX + 4},${(baseY + halfW * 0.95).toFixed(1)} Z`;
  }
  if (mold === 'serrated_lightning') {
    const pts: string[] = [`M${tsubaX + 5},${spineStartY.toFixed(1)}`];
    for (let i = 1; i <= 6; i++) {
      const f = i * 0.14;
      const sx = tsubaX + bladeLenPx * f;
      const sy = spineStartY - curvePx * f * f;
      pts.push(`L${(sx - 2.6).toFixed(1)},${(sy - 2.3).toFixed(1)}`);
      pts.push(`L${(sx + 1.8).toFixed(1)},${(sy + 0.35).toFixed(1)}`);
    }
    pts.push(`L${bladeEndX.toFixed(1)},${(tipPointY - 1.2).toFixed(1)}`);
    pts.push(`Q${((tipStartX + bladeEndX) * 0.52).toFixed(1)},${((edgeTipStartY + tipPointY) * 0.52).toFixed(1)} ${tipStartX.toFixed(1)},${edgeTipStartY.toFixed(1)}`);
    pts.push(`Q${midX.toFixed(1)},${edgeMidY.toFixed(1)} ${tsubaX + 5},${edgeStartY.toFixed(1)} Z`);
    return pts.join(' ');
  }
  if (mold === 'broad_flame_odachi') {
    return `M${tsubaX + 5},${(spineStartY - 0.6).toFixed(1)} Q${midX.toFixed(1)},${(spineMidY - 0.9).toFixed(1)} ${bladeEndX.toFixed(1)},${(tipPointY - 2).toFixed(1)} Q${(tipStartX + 5).toFixed(1)},${(edgeTipStartY + 1.6).toFixed(1)} ${tipStartX.toFixed(1)},${(edgeTipStartY + 1.4).toFixed(1)} Q${midX.toFixed(1)},${(edgeMidY + 2.2).toFixed(1)} ${tsubaX + 5},${(edgeStartY + 1.5).toFixed(1)} Z`;
  }
  if (mold === 'wave_flowing') {
    const pts: string[] = [
      `M${tsubaX + 5},${spineStartY.toFixed(1)}`,
      `Q${midX.toFixed(1)},${spineMidY.toFixed(1)} ${bladeEndX.toFixed(1)},${tipPointY.toFixed(1)}`,
    ];
    for (let i = 8; i >= 0; i--) {
      const f = (i / 8) * 0.89;
      const wx = tsubaX + 5 + bladeLenPx * f;
      const wy = edgeStartY - curvePx * f * f + Math.sin(f * Math.PI * 5) * 1.75;
      pts.push(`L${wx.toFixed(1)},${wy.toFixed(1)}`);
    }
    pts.push('Z');
    return pts.join(' ');
  }
  // Authentic Japanese Shinogi-Zukuri Uchigatana / Tachi with curved Fukura cutting tip
  return `M${tsubaX + 5},${spineStartY.toFixed(1)} Q${midX.toFixed(1)},${spineMidY.toFixed(1)} ${bladeEndX.toFixed(1)},${tipPointY.toFixed(1)} Q${((tipStartX + bladeEndX) * 0.54).toFixed(1)},${((edgeTipStartY + tipPointY) * 0.55).toFixed(1)} ${tipStartX.toFixed(1)},${edgeTipStartY.toFixed(1)} Q${midX.toFixed(1)},${edgeMidY.toFixed(1)} ${tsubaX + 5},${edgeStartY.toFixed(1)} Z`;
}

/**
 * Generates the upper Shinogi-ji spine flat polygon (from Mune spine down to the Shinogi ridge & Yokote line)
 * to create authentic two-tone Japanese sword polish contrast.
 */
function buildShinogiJiPath(
  tsubaX: number,
  bladeEndX: number,
  tipStartX: number,
  baseY: number,
  halfW: number,
  curvePx: number
): string {
  const bladeLenPx = bladeEndX - tsubaX;
  const midX = tsubaX + bladeLenPx * 0.5;
  const spineStartY = baseY - halfW * 0.74;
  const spineMidY = spineStartY - curvePx * 0.34;
  const spineEndY = spineStartY - curvePx;
  const tipPointY = spineEndY + halfW * 0.32;

  const shinogiStartY = spineStartY + halfW * 0.56;
  const shinogiMidY = spineMidY + halfW * 0.56;
  const shinogiYokoteY = spineEndY + halfW * 0.58;

  return `M${tsubaX + 5},${spineStartY.toFixed(1)} Q${midX.toFixed(1)},${spineMidY.toFixed(1)} ${bladeEndX.toFixed(1)},${tipPointY.toFixed(1)} L${(tipStartX + 1.5).toFixed(1)},${shinogiYokoteY.toFixed(1)} Q${midX.toFixed(1)},${shinogiMidY.toFixed(1)} ${tsubaX + 5},${shinogiStartY.toFixed(1)} Z`;
}

export const ProceduralKatanaSvg: React.FC<ProceduralKatanaSvgProps> = React.memo(({
  spec,
  variant = 'showcase',
  className = 'w-full h-14',
}) => {
  const uid = useId().replace(/:/g, '');
  const bladeGradId = `kblade-${uid}`;
  const shinogiGradId = `kshinogi-${uid}`;
  const sayaGradId = `ksaya-${uid}`;
  const goldGradId = `kgold-${uid}`;
  const bladeClipId = `kclip-${uid}`;

  const {
    hiltPx,
    tsubaX,
    bladeEndX,
    halfW,
    curvePx,
    baseY,
    midX,
    bladeBodyPath,
    shinogiJiPath,
    shinogiRidgePath,
    yokotePath,
    hamonPath,
    boHiPath,
  } = useMemo(() => {
    // Proportional dimensions normalized around [1.02m .. 1.40m] blade range
    const lengthRatio = Math.max(0.7, Math.min(1.06, (spec.bladeLength - 0.85) / 0.48));
    const computedHiltPx = 41 + (spec.hiltLength - 0.27) * 135;
    const computedTsubaX = 16 + computedHiltPx;
    const bladeLenPx = 109 + lengthRatio * 55;
    const computedBladeEndX = Math.min(243, computedTsubaX + bladeLenPx);
    const computedHalfW = Math.max(4.6, Math.min(9.2, spec.bladeWidth * 188));
    const computedCurvePx = spec.isBundledStaves ? 0 : spec.bladeCurvature * 208;
    const tipStartX =
      computedBladeEndX - (computedBladeEndX - computedTsubaX) * Math.max(0.075, spec.tipLengthFraction);

    const computedBaseY = 27.5;
    const spineStartY = computedBaseY - computedHalfW * 0.74;
    const spineMidY = spineStartY - computedCurvePx * 0.34;
    const spineEndY = spineStartY - computedCurvePx;
    const edgeStartY = computedBaseY + computedHalfW * 0.9;
    const edgeTipStartY = edgeStartY - computedCurvePx * 0.92;
    const computedMidX = computedTsubaX + (computedBladeEndX - computedTsubaX) * 0.5;

    const computedBladeBodyPath = buildBladeMoldPath(
      spec.bladeMold,
      computedTsubaX,
      computedBladeEndX,
      tipStartX,
      computedBaseY,
      computedHalfW,
      computedCurvePx
    );

    const computedShinogiJiPath = !spec.isBundledStaves
      ? buildShinogiJiPath(
          computedTsubaX,
          computedBladeEndX,
          tipStartX,
          computedBaseY,
          computedHalfW,
          computedCurvePx
        )
      : '';

    const computedShinogiRidgePath = !spec.isBundledStaves
      ? `M${computedTsubaX + 6},${(spineStartY + computedHalfW * 0.56).toFixed(1)} Q${computedMidX.toFixed(1)},${(spineMidY + computedHalfW * 0.56).toFixed(1)} ${(tipStartX + 1.5).toFixed(1)},${(spineEndY + computedHalfW * 0.58).toFixed(1)} L${(computedBladeEndX - 0.6).toFixed(1)},${(spineEndY + computedHalfW * 0.33).toFixed(1)}`
      : '';

    const computedYokotePath = !spec.isBundledStaves
      ? `M${(tipStartX + 1.5).toFixed(1)},${(spineEndY + computedHalfW * 0.58).toFixed(1)} L${tipStartX.toFixed(1)},${edgeTipStartY.toFixed(1)}`
      : '';

    const computedHamonPath =
      spec.hamonPattern !== 'none_bamboo'
        ? buildProceduralHamonPath(
            computedTsubaX + 11,
            tipStartX - 1.5,
            computedBladeEndX,
            computedBaseY + computedHalfW * 0.22,
            computedCurvePx * 0.89,
            spec
          )
        : '';

    const computedBoHiPath = spec.boHiColorHex
      ? `M${computedTsubaX + 11.5},${(spineStartY + computedHalfW * 0.31).toFixed(1)} Q${computedMidX.toFixed(1)},${(spineMidY + computedHalfW * 0.31).toFixed(1)} ${(tipStartX - 6).toFixed(1)},${(spineEndY + computedHalfW * 0.35).toFixed(1)}`
      : '';

    return {
      hiltPx: computedHiltPx,
      tsubaX: computedTsubaX,
      bladeEndX: computedBladeEndX,
      halfW: computedHalfW,
      curvePx: computedCurvePx,
      baseY: computedBaseY,
      midX: computedMidX,
      bladeBodyPath: computedBladeBodyPath,
      shinogiJiPath: computedShinogiJiPath,
      shinogiRidgePath: computedShinogiRidgePath,
      yokotePath: computedYokotePath,
      hamonPath: computedHamonPath,
      boHiPath: computedBoHiPath,
    };
  }, [spec]);

  const tsubaHeight = Math.max(15, Math.min(25, spec.tsubaRadius * 295));
  const tsubaWidth = spec.tsubaStyle === 'round_leather' ? 5.8 : 8.2;

  const hiltStartX = 16;
  const hiltHalfH = 4.75;
  const wrapCount = 7;
  const wrapStep = (hiltPx - 7) / wrapCount;
  const habakiW = spec.hasHabakiCollar ? 9.5 : 6.2;

  const renderTsubaSvg = (scaleFactor: number) => {
    const seppaLowX = tsubaX - 2.6;
    const seppaHighX = tsubaX + 1.4;
    const seppaH = hiltHalfH * 2 + 2.8;

    const seppaElements = spec.hasHabakiCollar ? (
      <>
        <rect
          x={seppaLowX}
          y={baseY - seppaH * 0.5}
          width="1.5"
          height={seppaH}
          rx="0.5"
          fill="#fbbf24"
          stroke="#121316"
          strokeWidth={0.7 * scaleFactor}
        />
        <rect
          x={seppaHighX}
          y={baseY - seppaH * 0.5}
          width="1.5"
          height={seppaH}
          rx="0.5"
          fill="#fbbf24"
          stroke="#121316"
          strokeWidth={0.7 * scaleFactor}
        />
      </>
    ) : null;

    if (spec.tsubaStyle === 'hexagon_forged') {
      return (
        <g>
          {seppaElements}
          <polygon
            points={`${tsubaX},${baseY - tsubaHeight * 0.6} ${tsubaX + 4.8},${baseY - tsubaHeight * 0.32} ${tsubaX + 4.8},${baseY + tsubaHeight * 0.32} ${tsubaX},${baseY + tsubaHeight * 0.6} ${tsubaX - 4.8},${baseY + tsubaHeight * 0.32} ${tsubaX - 4.8},${baseY - tsubaHeight * 0.32}`}
            fill={spec.tsubaPrimaryHex}
            stroke={spec.tsubaAccentHex}
            strokeWidth={1.7 * scaleFactor}
          />
          <line
            x1={tsubaX - 3.6}
            y1={baseY - tsubaHeight * 0.25}
            x2={tsubaX + 3.6}
            y2={baseY + tsubaHeight * 0.25}
            stroke={spec.tsubaAccentHex}
            strokeWidth={1.1 * scaleFactor}
          />
          <line
            x1={tsubaX + 3.6}
            y1={baseY - tsubaHeight * 0.25}
            x2={tsubaX - 3.6}
            y2={baseY + tsubaHeight * 0.25}
            stroke={spec.tsubaAccentHex}
            strokeWidth={1.1 * scaleFactor}
          />
          <ellipse
            cx={tsubaX}
            cy={baseY}
            rx={2.1}
            ry={3.2}
            fill={spec.fittingsColorHex}
            stroke="#121316"
            strokeWidth={0.8 * scaleFactor}
          />
        </g>
      );
    }
    if (spec.tsubaStyle === 'lightning_wheel') {
      return (
        <g>
          {seppaElements}
          <polygon
            points={`${tsubaX},${baseY - tsubaHeight * 0.68} ${tsubaX + 2.8},${baseY - tsubaHeight * 0.25} ${tsubaX + 6.2},${baseY} ${tsubaX + 2.8},${baseY + tsubaHeight * 0.25} ${tsubaX},${baseY + tsubaHeight * 0.68} ${tsubaX - 2.8},${baseY + tsubaHeight * 0.25} ${tsubaX - 6.2},${baseY} ${tsubaX - 2.8},${baseY - tsubaHeight * 0.25}`}
            fill={spec.tsubaPrimaryHex}
            stroke={spec.tsubaAccentHex}
            strokeWidth={1.8 * scaleFactor}
          />
          <circle
            cx={tsubaX}
            cy={baseY - tsubaHeight * 0.34}
            r={1.35 * Math.min(1.2, scaleFactor)}
            fill="#38bdf8"
          />
          <circle
            cx={tsubaX}
            cy={baseY + tsubaHeight * 0.34}
            r={1.35 * Math.min(1.2, scaleFactor)}
            fill="#38bdf8"
          />
          <circle
            cx={tsubaX}
            cy={baseY}
            r={2.2 * Math.min(1.25, scaleFactor)}
            fill="#fde047"
            stroke="#0f172a"
            strokeWidth={0.8 * scaleFactor}
          />
        </g>
      );
    }
    if (spec.tsubaStyle === 'flame_ring') {
      return (
        <g>
          {seppaElements}
          <path
            d={`M${tsubaX - 4.2},${baseY - tsubaHeight * 0.5} L${tsubaX},${baseY - tsubaHeight * 0.74} L${tsubaX + 4.2},${baseY - tsubaHeight * 0.5} L${tsubaX + 6.5},${baseY - tsubaHeight * 0.16} L${tsubaX + 5.2},${baseY} L${tsubaX + 6.5},${baseY + tsubaHeight * 0.16} L${tsubaX + 4.2},${baseY + tsubaHeight * 0.5} L${tsubaX},${baseY + tsubaHeight * 0.74} L${tsubaX - 4.2},${baseY + tsubaHeight * 0.5} L${tsubaX - 6.5},${baseY + tsubaHeight * 0.16} L${tsubaX - 5.2},${baseY} L${tsubaX - 6.5},${baseY - tsubaHeight * 0.16} Z`}
            fill={spec.tsubaPrimaryHex}
            stroke={spec.tsubaAccentHex}
            strokeWidth={1.75 * scaleFactor}
            strokeLinejoin="round"
          />
          <circle cx={tsubaX} cy={baseY - tsubaHeight * 0.34} r="1.4" fill="#fef08a" />
          <circle cx={tsubaX} cy={baseY + tsubaHeight * 0.34} r="1.4" fill="#fef08a" />
          <ellipse
            cx={tsubaX}
            cy={baseY}
            rx="2.3"
            ry="3.4"
            fill="#f97316"
            stroke="#fef08a"
            strokeWidth={0.9 * scaleFactor}
          />
        </g>
      );
    }
    if (spec.tsubaStyle === 'water_crest') {
      return (
        <g>
          {seppaElements}
          <ellipse
            cx={tsubaX}
            cy={baseY}
            rx={5.1}
            ry={tsubaHeight * 0.58}
            fill={spec.tsubaPrimaryHex}
            stroke={spec.tsubaAccentHex}
            strokeWidth={1.8 * scaleFactor}
          />
          <path
            d={`M${tsubaX - 2.2},${baseY - 4.6} Q${tsubaX + 3.4},${baseY} ${tsubaX - 2.2},${baseY + 4.6}`}
            fill="none"
            stroke="#f0f9ff"
            strokeWidth={1.45 * scaleFactor}
          />
          <circle cx={tsubaX} cy={baseY - tsubaHeight * 0.33} r="1.25" fill="#e0f2fe" />
          <circle cx={tsubaX} cy={baseY + tsubaHeight * 0.33} r="1.25" fill="#e0f2fe" />
        </g>
      );
    }
    if (spec.tsubaStyle === 'mokko_clover') {
      return (
        <g>
          {seppaElements}
          <path
            d={`M${tsubaX - 3.8},${baseY - tsubaHeight * 0.52} Q${tsubaX},${baseY - tsubaHeight * 0.67} ${tsubaX + 3.8},${baseY - tsubaHeight * 0.52} Q${tsubaX + 5.4},${baseY} ${tsubaX + 3.8},${baseY + tsubaHeight * 0.52} Q${tsubaX},${baseY + tsubaHeight * 0.67} ${tsubaX - 3.8},${baseY + tsubaHeight * 0.52} Q${tsubaX - 5.4},${baseY} ${tsubaX - 3.8},${baseY - tsubaHeight * 0.52} Z`}
            fill={spec.tsubaPrimaryHex}
            stroke={spec.fittingsColorHex}
            strokeWidth={1.7 * scaleFactor}
          />
          <circle cx={tsubaX} cy={baseY - tsubaHeight * 0.33} r="1.2" fill={spec.tsubaAccentHex} />
          <circle cx={tsubaX} cy={baseY + tsubaHeight * 0.33} r="1.2" fill={spec.tsubaAccentHex} />
        </g>
      );
    }
    if (spec.tsubaStyle === 'sakura_imperial') {
      return (
        <g>
          {seppaElements}
          <ellipse
            cx={tsubaX}
            cy={baseY}
            rx={4.9}
            ry={tsubaHeight * 0.6}
            fill={spec.tsubaPrimaryHex}
            stroke={spec.tsubaAccentHex}
            strokeWidth={1.9 * scaleFactor}
          />
          <circle cx={tsubaX} cy={baseY - tsubaHeight * 0.36} r="1.5" fill={spec.tsubaJewelHex || '#ef4444'} />
          <circle cx={tsubaX} cy={baseY + tsubaHeight * 0.36} r="1.5" fill={spec.tsubaJewelHex || '#ef4444'} />
          <ellipse
            cx={tsubaX}
            cy={baseY}
            rx="2.1"
            ry="3.1"
            fill={spec.tsubaAccentHex}
            stroke="#121316"
            strokeWidth={0.8 * scaleFactor}
          />
        </g>
      );
    }
    return (
      <g>
        {seppaElements}
        <ellipse
          cx={tsubaX}
          cy={baseY}
          rx={tsubaWidth * 0.52}
          ry={tsubaHeight * 0.52}
          fill={spec.tsubaPrimaryHex}
          stroke="#121316"
          strokeWidth={1.6 * scaleFactor}
        />
      </g>
    );
  };

  if (variant === 'icon') {
    const isAbyssalBlade = spec.bladeAura === 'abyss_black';
    const edgeStopHex = isAbyssalBlade ? '#52525b' : '#ffffff';
    const auraColorHex =
      spec.bladeAura === 'thunder'
        ? '#facc15'
        : spec.bladeAura === 'flame_taisho'
        ? '#fb923c'
        : spec.bladeAura === 'water_contour'
        ? '#38bdf8'
        : spec.bladeAura === 'abyss_black'
        ? '#94a3b8'
        : null;

    // Purpose-built crisp 64x64 Katana Emblem framed diagonally across ~88% of viewport
    // Drawn horizontally in local [-37..+39] space around (32, 32) and rotated -45 deg -> spans (6,58) to (58,6) cleanly!
    const iconTsubaX = -10.5;
    const iconHiltStart = -34.5;
    const iconHiltLen = iconTsubaX - iconHiltStart - 1.2;
    const iconBladeStart = iconTsubaX + 2.4;
    const iconBladeEnd = 37.8;
    const iconBladeHalfH =
      spec.bladeMold === 'broad_flame_odachi'
        ? 5.2
        : spec.bladeMold === 'wide_bokken'
        ? 4.6
        : spec.bladeMold === 'shinai_staves'
        ? 3.8
        : 4.3;
    const iconCurve = spec.isBundledStaves ? 0 : Math.max(1.8, Math.min(4.2, spec.bladeCurvature * 135));

    const iconBladePath = (() => {
      const x0 = iconBladeStart;
      const x1 = iconBladeEnd;
      const xm = (x0 + x1) * 0.5;
      const tipX = x1 - 7.5;
      const yTop0 = -iconBladeHalfH * 0.78;
      const yBot0 = iconBladeHalfH * 0.92;
      const yTopMid = yTop0 - iconCurve * 0.36;
      const yBotMid = yBot0 - iconCurve * 0.36;
      const yTopEnd = yTop0 - iconCurve;
      const yBotTip = yBot0 - iconCurve * 0.88;
      const yTip = yTopEnd + iconBladeHalfH * 0.32;

      if (spec.bladeMold === 'shinai_staves') {
        return `M${x0},${yTop0.toFixed(1)} L${x1},${(yTop0 + 0.9).toFixed(1)} L${x1},${(yBot0 - 0.9).toFixed(1)} L${x0},${yBot0.toFixed(1)} Z`;
      }
      if (spec.bladeMold === 'serrated_lightning') {
        return `M${x0},${yTop0.toFixed(1)} L${(x0 + 8).toFixed(1)},${(yTop0 - 2.3).toFixed(1)} L${(x0 + 11).toFixed(1)},${(yTop0 - 0.2).toFixed(1)} L${(x0 + 19).toFixed(1)},${(yTopMid - 2.4).toFixed(1)} L${(x0 + 22).toFixed(1)},${(yTopMid - 0.3).toFixed(1)} L${(x0 + 30).toFixed(1)},${(yTopEnd - 1.9).toFixed(1)} L${x1},${(yTip - 0.8).toFixed(1)} Q${((tipX + x1) * 0.52).toFixed(1)},${((yBotTip + yTip) * 0.52).toFixed(1)} ${tipX.toFixed(1)},${yBotTip.toFixed(1)} Q${xm.toFixed(1)},${yBotMid.toFixed(1)} ${x0},${yBot0.toFixed(1)} Z`;
      }
      if (spec.bladeMold === 'wave_flowing') {
        return `M${x0},${yTop0.toFixed(1)} Q${xm.toFixed(1)},${yTopMid.toFixed(1)} ${x1},${yTip.toFixed(1)} Q${(tipX + 3).toFixed(1)},${(yBotTip + 1.1).toFixed(1)} ${tipX.toFixed(1)},${yBotTip.toFixed(1)} Q${(xm + 7).toFixed(1)},${(yBotMid + 1.6).toFixed(1)} ${xm.toFixed(1)},${(yBotMid - 0.6).toFixed(1)} Q${(x0 + 9).toFixed(1)},${(yBot0 + 1.4).toFixed(1)} ${x0},${yBot0.toFixed(1)} Z`;
      }
      return `M${x0},${yTop0.toFixed(1)} Q${xm.toFixed(1)},${yTopMid.toFixed(1)} ${x1},${yTip.toFixed(1)} Q${((tipX + x1) * 0.54).toFixed(1)},${((yBotTip + yTip) * 0.55).toFixed(1)} ${tipX.toFixed(1)},${yBotTip.toFixed(1)} Q${xm.toFixed(1)},${yBotMid.toFixed(1)} ${x0},${yBot0.toFixed(1)} Z`;
    })();

    const iconShinogiPath = !spec.isBundledStaves
      ? `M${iconBladeStart},${(-iconBladeHalfH * 0.78).toFixed(1)} Q${((iconBladeStart + iconBladeEnd) * 0.5).toFixed(1)},${(-iconBladeHalfH * 0.78 - iconCurve * 0.36).toFixed(1)} ${iconBladeEnd},${(-iconBladeHalfH * 0.78 - iconCurve + iconBladeHalfH * 0.32).toFixed(1)} L${(iconBladeEnd - 7.2).toFixed(1)},${(-iconBladeHalfH * 0.16 - iconCurve).toFixed(1)} Q${((iconBladeStart + iconBladeEnd) * 0.5).toFixed(1)},${(-iconBladeHalfH * 0.18 - iconCurve * 0.36).toFixed(1)} ${iconBladeStart},${(-iconBladeHalfH * 0.18).toFixed(1)} Z`
      : '';

    const iconHamonPath =
      spec.hamonPattern !== 'none_bamboo'
        ? (() => {
            const pts: string[] = [];
            const x0 = iconBladeStart + 4.8;
            const x1 = iconBladeEnd - 5.5;
            const steps = 16;
            for (let i = 0; i <= steps; i++) {
              const t = i / steps;
              const x = x0 + (x1 - x0) * t;
              const f = (x - iconBladeStart) / (iconBladeEnd - iconBladeStart);
              const cy = iconBladeHalfH * 0.34 - iconCurve * f * f;
              let w = 0;
              if (spec.hamonPattern === 'lightning_zag') {
                w = (i % 2 === 0 ? -1.45 : 1.35);
              } else if (spec.hamonPattern === 'flame_lick') {
                w = Math.sin(t * Math.PI * 7) * 1.35 - 0.3;
              } else if (spec.hamonPattern === 'water_flow') {
                w = Math.sin(t * Math.PI * 5.5) * 1.2;
              } else if (spec.hamonPattern === 'suguha' || spec.hamonPattern === 'wood_grain') {
                w = Math.sin(t * Math.PI * 2) * 0.3;
              } else {
                w = Math.sin(t * Math.PI * 8) * 1.05;
              }
              pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${(cy + w).toFixed(1)}`);
            }
            return pts.join(' ');
          })()
        : '';

    const renderIconTsuba = () => {
      const tx = iconTsubaX;
      if (spec.tsubaStyle === 'flame_ring') {
        const pts: string[] = [];
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const r = i % 2 === 0 ? 10.6 : 6.6;
          pts.push(`${(tx + Math.cos(a) * r * 0.44).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
        }
        return (
          <g>
            <polygon points={pts.join(' ')} fill={spec.tsubaPrimaryHex} stroke="#0b0c10" strokeWidth={1.8} strokeLinejoin="round" />
            <ellipse cx={tx} cy={0} rx={2.5} ry={6.0} fill={spec.tsubaAccentHex} stroke="#0b0c10" strokeWidth={1.0} />
          </g>
        );
      }
      if (spec.tsubaStyle === 'lightning_wheel' || spec.tsubaStyle === 'hexagon_forged') {
        const pts = [
          [tx, -10.0],
          [tx + 3.6, -5.2],
          [tx + 3.6, 5.2],
          [tx, 10.0],
          [tx - 3.6, 5.2],
          [tx - 3.6, -5.2],
        ]
          .map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`)
          .join(' ');
        return (
          <g>
            <polygon points={pts} fill={spec.tsubaPrimaryHex} stroke="#0b0c10" strokeWidth={1.8} strokeLinejoin="round" />
            <ellipse cx={tx} cy={0} rx={1.9} ry={5.4} fill={spec.tsubaAccentHex} stroke="#0b0c10" strokeWidth={0.9} />
          </g>
        );
      }
      if (spec.tsubaStyle === 'sakura_imperial' || spec.tsubaStyle === 'water_crest' || spec.tsubaStyle === 'mokko_clover') {
        return (
          <g>
            {[-7.2, -3.5, 0, 3.5, 7.2].map((py, i) => (
              <ellipse
                key={i}
                cx={tx}
                cy={py}
                rx={i === 2 ? 3.8 : 3.2}
                ry={3.4}
                fill={spec.tsubaPrimaryHex}
                stroke="#0b0c10"
                strokeWidth={1.6}
              />
            ))}
            <ellipse cx={tx} cy={0} rx={2.2} ry={6.2} fill={spec.tsubaAccentHex} stroke="#0b0c10" strokeWidth={1.0} />
          </g>
        );
      }
      if (spec.tsubaStyle === 'round_leather') {
        return (
          <rect
            x={tx - 2.6}
            y={-8.8}
            width={5.2}
            height={17.6}
            rx={2.2}
            fill={spec.tsubaPrimaryHex}
            stroke="#0b0c10"
            strokeWidth={1.7}
          />
        );
      }
      return (
        <g>
          <ellipse cx={tx} cy={0} rx={3.6} ry={9.2} fill={spec.tsubaPrimaryHex} stroke="#0b0c10" strokeWidth={1.8} />
          <ellipse cx={tx} cy={0} rx={1.8} ry={5.6} fill={spec.tsubaAccentHex} opacity={0.85} />
        </g>
      );
    };

    return (
      <svg viewBox="0 0 64 64" className={className} shapeRendering="geometricPrecision" aria-hidden="true">
        <defs>
          <linearGradient id={bladeGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={spec.spineColorHex} />
            <stop offset="38%" stopColor={spec.midBodyColorHex} />
            <stop offset="78%" stopColor={spec.edgeColorHex} />
            <stop offset="100%" stopColor={edgeStopHex} />
          </linearGradient>
          <linearGradient id={shinogiGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#090c14" />
            <stop offset="50%" stopColor={spec.spineColorHex} />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>
          <radialGradient id={sayaGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={auraColorHex || '#f5d08a'} stopOpacity={auraColorHex ? 0.34 : 0.16} />
            <stop offset="68%" stopColor={auraColorHex || '#c5a059'} stopOpacity={auraColorHex ? 0.12 : 0.04} />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle circular forge aura halo behind emblem for high contrast on dark or light slots */}
        <circle cx="32" cy="32" r="29" fill={`url(#${sayaGradId})`} />

        {/* Crisp Centered Diagonal Katana Emblem (-45 deg from bottom-left hilt to top-right kissaki tip) */}
        <g transform="translate(32.5 32.5) rotate(-45)">
          {/* Optional Elemental Blade Rim Gleam for Rare Katanas */}
          {spec.bladeAura === 'thunder' ? (
            <g>
              <path
                d={iconBladePath}
                fill="none"
                stroke="#0ea5e9"
                strokeWidth={9.0}
                strokeOpacity={0.34}
                strokeLinejoin="round"
              />
              <path
                d={iconBladePath}
                fill="none"
                stroke="#facc15"
                strokeWidth={5.8}
                strokeOpacity={0.55}
                strokeLinejoin="round"
              />
            </g>
          ) : spec.bladeAura === 'flame_taisho' ? (
            <g>
              <path
                d={iconBladePath}
                fill="none"
                stroke="#dc2626"
                strokeWidth={9.2}
                strokeOpacity={0.38}
                strokeLinejoin="round"
              />
              <path
                d={iconBladePath}
                fill="none"
                stroke="#f97316"
                strokeWidth={6.0}
                strokeOpacity={0.58}
                strokeLinejoin="round"
              />
              <path
                d={iconBladePath}
                fill="none"
                stroke="#fde047"
                strokeWidth={3.2}
                strokeOpacity={0.52}
                strokeLinejoin="round"
              />
            </g>
          ) : spec.bladeAura === 'water_contour' ? (
            <g>
              <path
                d={iconBladePath}
                fill="none"
                stroke="#0369a1"
                strokeWidth={9.2}
                strokeOpacity={0.38}
                strokeLinejoin="round"
              />
              <path
                d={iconBladePath}
                fill="none"
                stroke="#22d3ee"
                strokeWidth={5.8}
                strokeOpacity={0.56}
                strokeLinejoin="round"
              />
              <path
                d={iconBladePath}
                fill="none"
                stroke="#e0f2fe"
                strokeWidth={2.8}
                strokeOpacity={0.5}
                strokeLinejoin="round"
              />
            </g>
          ) : (
            auraColorHex && (
              <path
                d={iconBladePath}
                fill="none"
                stroke={auraColorHex}
                strokeWidth={4.2}
                strokeOpacity={0.36}
                strokeLinejoin="round"
              />
            )
          )}

          {/* Tsuka Hilt Core (Samegawa Rayskin) */}
          <rect
            x={iconHiltStart}
            y={-3.6}
            width={iconHiltLen}
            height={7.2}
            rx={1.5}
            fill={spec.samegawaColorHex}
            stroke="#0b0c10"
            strokeWidth={1.9}
          />

          {/* Tsukamaki Diamond Braid or Shinai Leather Grip */}
          {spec.hiltWrapStyle === 'shinai_leather' ? (
            <line
              x1={iconHiltStart + 3}
              y1={0}
              x2={iconTsubaX - 2.5}
              y2={0}
              stroke="#991b1b"
              strokeWidth={1.8}
              strokeDasharray="3 2"
            />
          ) : (
            [0, 1, 2, 3, 4].map((idx) => {
              const x0 = iconHiltStart + 2.5 + idx * 3.85;
              return (
                <g key={idx}>
                  <path
                    d={`M${x0.toFixed(1)},-3.5 L${(x0 + 2.8).toFixed(1)},3.5 M${(x0 + 2.8).toFixed(1)},-3.5 L${x0.toFixed(1)},3.5`}
                    stroke={spec.hiltWrapColorHex}
                    strokeWidth={1.9}
                    strokeLinecap="round"
                  />
                  {idx === 2 && (
                    <circle cx={x0 + 1.4} cy={0} r={1.2} fill={spec.menukiGoldHex || '#f5b841'} />
                  )}
                </g>
              );
            })
          )}

          {/* Kashira Pommel Cap & Optional Pommel Ring */}
          <rect
            x={iconHiltStart - 2.6}
            y={-4.1}
            width={4.2}
            height={8.2}
            rx={1.3}
            fill={spec.fittingsColorHex}
            stroke="#0b0c10"
            strokeWidth={1.6}
          />
          {spec.hasPommelRing && (
            <circle
              cx={iconHiltStart - 4.8}
              cy={0}
              r={2.5}
              fill="none"
              stroke={spec.fittingsColorHex}
              strokeWidth={1.6}
            />
          )}

          {/* Main Forged Blade Profile with Crisp Ink Contour */}
          <path
            d={iconBladePath}
            fill={`url(#${bladeGradId})`}
            stroke="#0b0c10"
            strokeWidth={2.0}
            strokeLinejoin="round"
          />

          {/* Two-Tone Shinogi-ji Spine Flat */}
          {iconShinogiPath && (
            <path d={iconShinogiPath} fill={`url(#${shinogiGradId})`} opacity={0.82} />
          )}

          {/* Bo-Hi Fuller Groove */}
          {spec.boHiColorHex && !spec.isBundledStaves && (
            <path
              d={`M${iconBladeStart + 4.5},${(-iconBladeHalfH * 0.42).toFixed(1)} Q${((iconBladeStart + iconBladeEnd) * 0.5).toFixed(1)},${(-iconBladeHalfH * 0.42 - iconCurve * 0.36).toFixed(1)} ${(iconBladeEnd - 9.5).toFixed(1)},${(-iconBladeHalfH * 0.42 - iconCurve * 0.85).toFixed(1)}`}
              fill="none"
              stroke={spec.boHiColorHex}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          )}

          {/* Vivid Hamon Temper Line */}
          {iconHamonPath && (
            <>
              <path
                d={iconHamonPath}
                fill="none"
                stroke={spec.hamonHighlightHex}
                strokeWidth={2.3}
                strokeOpacity={0.78}
                strokeLinecap="round"
              />
              <path
                d={iconHamonPath}
                fill="none"
                stroke={isAbyssalBlade ? '#a1a1aa' : '#ffffff'}
                strokeWidth={1.0}
                strokeOpacity={0.9}
                strokeLinecap="round"
              />
            </>
          )}

          {/* Habaki Blade Collar */}
          {!spec.isBundledStaves && (
            <rect
              x={iconBladeStart - 0.6}
              y={-iconBladeHalfH * 0.88}
              width={4.6}
              height={iconBladeHalfH * 1.8}
              rx={0.7}
              fill={spec.fittingsColorHex}
              stroke="#0b0c10"
              strokeWidth={1.4}
            />
          )}

          {/* Unmistakable Sculpted Tsuba Crossguard */}
          {renderIconTsuba()}

          {/* Dense Crackling Thunder Vortex Arcs Wrapping the Blade (Icon Variant) */}
          {spec.bladeAura === 'thunder' && (
            <g fill="none" strokeLinecap="round" strokeLinejoin="miter">
              {/* Outer Electric Cyan Vortex Coil */}
              <path
                d={`M${(iconBladeStart + 2).toFixed(1)},6.2 L${(iconBladeStart + 10).toFixed(1)},-6.8 L${(iconBladeStart + 16).toFixed(1)},4.8 L${(iconBladeStart + 25).toFixed(1)},-8.4 L${(iconBladeStart + 32).toFixed(1)},3.2 L${(iconBladeEnd - 2).toFixed(1)},-7.6`}
                stroke="#090d1a"
                strokeWidth={3.1}
                strokeOpacity={0.78}
              />
              <path
                d={`M${(iconBladeStart + 2).toFixed(1)},6.2 L${(iconBladeStart + 10).toFixed(1)},-6.8 L${(iconBladeStart + 16).toFixed(1)},4.8 L${(iconBladeStart + 25).toFixed(1)},-8.4 L${(iconBladeStart + 32).toFixed(1)},3.2 L${(iconBladeEnd - 2).toFixed(1)},-7.6`}
                stroke="#38bdf8"
                strokeWidth={1.75}
              />
              {/* Intense Jagged Gold/White Crackling Leader Bolt */}
              <path
                d={`M${(iconBladeStart + 1).toFixed(1)},-5.8 L${(iconBladeStart + 8).toFixed(1)},6.8 L${(iconBladeStart + 14).toFixed(1)},-6.5 L${(iconBladeStart + 22).toFixed(1)},6.2 L${(iconBladeStart + 29).toFixed(1)},-7.8 L${(iconBladeEnd - 1).toFixed(1)},1.2`}
                stroke="#090d1a"
                strokeWidth={3.3}
                strokeOpacity={0.82}
              />
              <path
                d={`M${(iconBladeStart + 1).toFixed(1)},-5.8 L${(iconBladeStart + 8).toFixed(1)},6.8 L${(iconBladeStart + 14).toFixed(1)},-6.5 L${(iconBladeStart + 22).toFixed(1)},6.2 L${(iconBladeStart + 29).toFixed(1)},-7.8 L${(iconBladeEnd - 1).toFixed(1)},1.2`}
                stroke="#fde047"
                strokeWidth={1.95}
              />
              <path
                d={`M${(iconBladeStart + 1).toFixed(1)},-5.8 L${(iconBladeStart + 8).toFixed(1)},6.8 L${(iconBladeStart + 14).toFixed(1)},-6.5 L${(iconBladeStart + 22).toFixed(1)},6.2 L${(iconBladeStart + 29).toFixed(1)},-7.8 L${(iconBladeEnd - 1).toFixed(1)},1.2`}
                stroke="#ffffff"
                strokeWidth={0.75}
              />
            </g>
          )}

          {/* Dense Living Flame Scrolls Wrapping the Blade (Icon Variant) */}
          {spec.bladeAura === 'flame_taisho' && (
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {/* Outer Crimson-Orange Billowing Flame Ribbons */}
              <path
                d={`M${(iconBladeStart + 1).toFixed(1)},6.4 Q${(iconBladeStart + 11).toFixed(1)},-8.4 ${(iconBladeStart + 19).toFixed(1)},5.2 Q${(iconBladeStart + 28).toFixed(1)},-9.2 ${(iconBladeEnd - 1).toFixed(1)},-4.8`}
                stroke="#140403"
                strokeWidth={3.4}
                strokeOpacity={0.8}
              />
              <path
                d={`M${(iconBladeStart + 1).toFixed(1)},6.4 Q${(iconBladeStart + 11).toFixed(1)},-8.4 ${(iconBladeStart + 19).toFixed(1)},5.2 Q${(iconBladeStart + 28).toFixed(1)},-9.2 ${(iconBladeEnd - 1).toFixed(1)},-4.8`}
                stroke="#dc2626"
                strokeWidth={2.2}
              />
              <path
                d={`M${(iconBladeStart + 1).toFixed(1)},6.4 Q${(iconBladeStart + 11).toFixed(1)},-8.4 ${(iconBladeStart + 19).toFixed(1)},5.2 Q${(iconBladeStart + 28).toFixed(1)},-9.2 ${(iconBladeEnd - 1).toFixed(1)},-4.8`}
                stroke="#f97316"
                strokeWidth={1.25}
              />
              {/* Inner Solar-Gold & White-Hot Living Fire Lick */}
              <path
                d={`M${(iconBladeStart + 2).toFixed(1)},-5.8 Q${(iconBladeStart + 10).toFixed(1)},8.2 ${(iconBladeStart + 18).toFixed(1)},-6.6 Q${(iconBladeStart + 27).toFixed(1)},6.8 ${(iconBladeEnd - 1).toFixed(1)},1.0`}
                stroke="#140403"
                strokeWidth={3.2}
                strokeOpacity={0.78}
              />
              <path
                d={`M${(iconBladeStart + 2).toFixed(1)},-5.8 Q${(iconBladeStart + 10).toFixed(1)},8.2 ${(iconBladeStart + 18).toFixed(1)},-6.6 Q${(iconBladeStart + 27).toFixed(1)},6.8 ${(iconBladeEnd - 1).toFixed(1)},1.0`}
                stroke="#facc15"
                strokeWidth={1.9}
              />
              <path
                d={`M${(iconBladeStart + 2).toFixed(1)},-5.8 Q${(iconBladeStart + 10).toFixed(1)},8.2 ${(iconBladeStart + 18).toFixed(1)},-6.6 Q${(iconBladeStart + 27).toFixed(1)},6.8 ${(iconBladeEnd - 1).toFixed(1)},1.0`}
                stroke="#fffbeb"
                strokeWidth={0.75}
              />
              {/* Glowing Ember Dots */}
              <circle cx={iconBladeStart + 14} cy={-8.2} r={1.45} fill="#fde047" stroke="#140403" strokeWidth={0.6} />
              <circle cx={iconBladeStart + 26} cy={7.2} r={1.35} fill="#fb923c" stroke="#140403" strokeWidth={0.6} />
            </g>
          )}

          {/* Dense Fluid Ocean Wave & Foam Whirlpool Wrapping the Blade (Icon Variant) */}
          {spec.bladeAura === 'water_contour' && (
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {/* Deep Prussian-Blue & Cyan Current Ribbon */}
              <path
                d={`M${(iconBladeStart + 1).toFixed(1)},6.0 C${(iconBladeStart + 9).toFixed(1)},-8.4 ${(iconBladeStart + 15).toFixed(1)},-7.6 ${(iconBladeStart + 20).toFixed(1)},5.6 C${(iconBladeStart + 26).toFixed(1)},-8.8 ${(iconBladeStart + 33).toFixed(1)},-7.2 ${(iconBladeEnd - 1).toFixed(1)},-4.4`}
                stroke="#040914"
                strokeWidth={3.4}
                strokeOpacity={0.82}
              />
              <path
                d={`M${(iconBladeStart + 1).toFixed(1)},6.0 C${(iconBladeStart + 9).toFixed(1)},-8.4 ${(iconBladeStart + 15).toFixed(1)},-7.6 ${(iconBladeStart + 20).toFixed(1)},5.6 C${(iconBladeStart + 26).toFixed(1)},-8.8 ${(iconBladeStart + 33).toFixed(1)},-7.2 ${(iconBladeEnd - 1).toFixed(1)},-4.4`}
                stroke="#0284c7"
                strokeWidth={2.2}
              />
              <path
                d={`M${(iconBladeStart + 1).toFixed(1)},6.0 C${(iconBladeStart + 9).toFixed(1)},-8.4 ${(iconBladeStart + 15).toFixed(1)},-7.6 ${(iconBladeStart + 20).toFixed(1)},5.6 C${(iconBladeStart + 26).toFixed(1)},-8.8 ${(iconBladeStart + 33).toFixed(1)},-7.2 ${(iconBladeEnd - 1).toFixed(1)},-4.4`}
                stroke="#22d3ee"
                strokeWidth={1.15}
              />
              {/* Counter-Swirling Foamy White Sea-Crest Ribbon */}
              <path
                d={`M${(iconBladeStart + 2).toFixed(1)},-5.6 C${(iconBladeStart + 9).toFixed(1)},7.8 ${(iconBladeStart + 15).toFixed(1)},7.2 ${(iconBladeStart + 20).toFixed(1)},-6.2 C${(iconBladeStart + 27).toFixed(1)},7.2 ${(iconBladeStart + 33).toFixed(1)},5.4 ${(iconBladeEnd - 1).toFixed(1)},0.8`}
                stroke="#040914"
                strokeWidth={3.1}
                strokeOpacity={0.78}
              />
              <path
                d={`M${(iconBladeStart + 2).toFixed(1)},-5.6 C${(iconBladeStart + 9).toFixed(1)},7.8 ${(iconBladeStart + 15).toFixed(1)},7.2 ${(iconBladeStart + 20).toFixed(1)},-6.2 C${(iconBladeStart + 27).toFixed(1)},7.2 ${(iconBladeStart + 33).toFixed(1)},5.4 ${(iconBladeEnd - 1).toFixed(1)},0.8`}
                stroke="#bae6fd"
                strokeWidth={1.85}
              />
              <path
                d={`M${(iconBladeStart + 2).toFixed(1)},-5.6 C${(iconBladeStart + 9).toFixed(1)},7.8 ${(iconBladeStart + 15).toFixed(1)},7.2 ${(iconBladeStart + 20).toFixed(1)},-6.2 C${(iconBladeStart + 27).toFixed(1)},7.2 ${(iconBladeStart + 33).toFixed(1)},5.4 ${(iconBladeEnd - 1).toFixed(1)},0.8`}
                stroke="#ffffff"
                strokeWidth={0.85}
              />
              {/* Curling Foam Spray Beads */}
              <circle cx={iconBladeStart + 14} cy={-8.0} r={1.45} fill="#ffffff" stroke="#040914" strokeWidth={0.65} />
              <circle cx={iconBladeStart + 27} cy={6.8} r={1.35} fill="#67e8f9" stroke="#040914" strokeWidth={0.65} />
            </g>
          )}
        </g>

        {/* Crisp Kissaki Specular Star Glint for Forged Steel/Nichirin Blades */}
        {!spec.isBundledStaves && spec.bladeMold !== 'wide_bokken' && (
          <path
            d="M52.5,11.5 L53.4,8.6 L54.3,11.5 L57.2,12.4 L54.3,13.3 L53.4,16.2 L52.5,13.3 L49.6,12.4 Z"
            fill={auraColorHex || '#ffffff'}
            opacity={auraColorHex ? 0.92 : 0.72}
          />
        )}
      </svg>
    );
  }

  // Full Horizontal Procedural Armory Showcase (High-Detail Nihonto Blueprint Presentation)
  const isAbyssalShowcase = spec.bladeAura === 'abyss_black';
  const sayaThick =
    spec.sayaProfile === 'ember_wide_sheath'
      ? 6.1
      : spec.sayaProfile === 'wave_slender_sheath'
      ? 3.7
      : 4.5;

  return (
    <svg
      viewBox="6 2 238 52"
      className={className}
      shapeRendering="geometricPrecision"
      role="img"
      aria-label={`Katana ${spec.hamonLabel}`}
    >
      <defs>
        <linearGradient id={bladeGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={spec.spineColorHex} />
          <stop offset="38%" stopColor={spec.midBodyColorHex} />
          <stop offset="78%" stopColor={spec.edgeColorHex} />
          <stop offset="100%" stopColor={isAbyssalShowcase ? '#52525b' : '#ffffff'} />
        </linearGradient>
        <linearGradient id={shinogiGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#070a11" />
          <stop offset="55%" stopColor={spec.spineColorHex} />
          <stop offset="100%" stopColor="#111827" />
        </linearGradient>
        <linearGradient id={sayaGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
          <stop offset="25%" stopColor={spec.scabbardPrimaryHex} />
          <stop offset="78%" stopColor={spec.scabbardPrimaryHex} />
          <stop offset="100%" stopColor="#090a0f" />
        </linearGradient>
        <linearGradient id={goldGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor={spec.fittingsColorHex} />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <clipPath id={bladeClipId}>
          <path d={bladeBodyPath} />
        </clipPath>
      </defs>

      {/* Swordsmith Measurement Scale Baseline */}
      <line
        x1="12"
        y1="52.5"
        x2="238"
        y2="52.5"
        stroke="#121316"
        strokeOpacity="0.18"
        strokeWidth="0.9"
      />
      {[0, 0.2, 0.4, 0.6, 0.8, 1].map((m, idx) => (
        <line
          key={idx}
          x1={14 + m * 222}
          y1="50.5"
          x2={14 + m * 222}
          y2="53.5"
          stroke="#121316"
          strokeOpacity="0.28"
          strokeWidth="0.9"
        />
      ))}

      {/* Ornate Saya Scabbard Profile Underneath with Koiguchi, Kurigata, Braided Sageo & Kojiri */}
      <path
        d={`M${tsubaX + 4},41.6 Q${midX},41.0 ${(bladeEndX - 2).toFixed(1)},${(41.6 - curvePx * 0.45).toFixed(1)} L${(bladeEndX - 2).toFixed(1)},${(41.6 + sayaThick - curvePx * 0.45).toFixed(1)} Q${midX},${(41.6 + sayaThick).toFixed(1)} ${tsubaX + 4},${(42.0 + sayaThick).toFixed(1)} Z`}
        fill={spec.scabbardPrimaryHex}
        stroke="#121316"
        strokeWidth="1.25"
      />
      <path
        d={`M${tsubaX + 4},41.6 Q${midX},41.0 ${(bladeEndX - 2).toFixed(1)},${(41.6 - curvePx * 0.45).toFixed(1)} L${(bladeEndX - 2).toFixed(1)},${(41.6 + sayaThick - curvePx * 0.45).toFixed(1)} Q${midX},${(41.6 + sayaThick).toFixed(1)} ${tsubaX + 4},${(42.0 + sayaThick).toFixed(1)} Z`}
        fill={`url(#${sayaGradId})`}
      />

      {/* Koiguchi mouth collar + Kurigata cord knob + Braided Sageo presentation cord + Kojiri cap */}
      <rect
        x={tsubaX + 4}
        y="41.4"
        width="4.5"
        height={sayaThick + 1.0}
        rx="0.6"
        fill={`url(#${goldGradId})`}
        stroke="#121316"
        strokeWidth="0.8"
      />
      <rect
        x={tsubaX + 18}
        y="41.1"
        width="10.5"
        height={sayaThick + 1.4}
        rx="1.2"
        fill={spec.sageoColorHex}
        stroke="#121316"
        strokeWidth="0.9"
      />
      {/* Kurigata golden Shitodome eyelet & hanging braided Sageo loop */}
      <circle
        cx={tsubaX + 23.2}
        cy="41.2"
        r="1.4"
        fill="#fbbf24"
        stroke="#121316"
        strokeWidth="0.6"
      />
      <path
        d={`M${tsubaX + 20},46.8 Q${tsubaX + 15},51.2 ${tsubaX + 11},49.8 M${tsubaX + 25},46.8 Q${tsubaX + 31},51.0 ${tsubaX + 36},49.5`}
        fill="none"
        stroke={spec.sageoColorHex}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <rect
        x={bladeEndX - 6.5}
        y={41.3 - curvePx * 0.45}
        width="5.5"
        height={sayaThick + 0.8}
        rx="1.1"
        fill={`url(#${goldGradId})`}
        stroke="#121316"
        strokeWidth="0.85"
      />

      {/* Saya Lacquer Artwork */}
      {spec.scabbardPattern === 'thunder_cloud_indigo' ? (
        <path
          d={`M${tsubaX + 32},43.8 L${tsubaX + 54},42.1 L${tsubaX + 68},45.1 L${tsubaX + 94},42.1 L${tsubaX + 112},44.4 L${bladeEndX - 10},${(43.0 - curvePx * 0.42).toFixed(1)}`}
          fill="none"
          stroke="#facc15"
          strokeWidth="1.35"
        />
      ) : spec.scabbardPattern === 'flame_lacquer_crimson' ? (
        <path
          d={`M${tsubaX + 32},44.8 Q${tsubaX + 55},41.2 ${tsubaX + 78},44.8 Q${tsubaX + 102},41.0 ${bladeEndX - 10},${(43.8 - curvePx * 0.42).toFixed(1)}`}
          fill="none"
          stroke="#fb923c"
          strokeWidth="1.5"
        />
      ) : spec.scabbardPattern === 'water_seigaiha_blue' ? (
        <path
          d={`M${tsubaX + 32},43.8 C${tsubaX + 46},41.3 ${tsubaX + 60},46.0 ${tsubaX + 75},43.5 C${tsubaX + 90},41.0 ${tsubaX + 105},45.0 ${bladeEndX - 10},${(43.4 - curvePx * 0.42).toFixed(1)}`}
          fill="none"
          stroke="#e0f2fe"
          strokeWidth="1.35"
        />
      ) : spec.scabbardPattern !== 'rattan_bands' ? (
        <line
          x1={tsubaX + 34}
          y1="43.8"
          x2={bladeEndX - 11}
          y2={43.6 - curvePx * 0.45}
          stroke={spec.scabbardAccentHex}
          strokeWidth="1.4"
          strokeDasharray={spec.scabbardPattern === 'urushi_gold_makie' ? '6 3 2 3' : '4 5'}
        />
      ) : (
        [0.32, 0.55, 0.78].map((rf, rIdx) => (
          <rect
            key={rIdx}
            x={tsubaX + (bladeEndX - tsubaX) * rf}
            y={41.6 - curvePx * 0.45 * rf * rf}
            width="2.6"
            height={sayaThick}
            fill="#5c3a16"
          />
        ))
      )}

      {/* Procedural Hilt (Tsuka) with Nodded Samegawa Ray-Skin, Sculpted Menuki & 3D Hineri-Maki Silk Wrap */}
      <rect
        x={hiltStartX}
        y={baseY - hiltHalfH}
        width={hiltPx}
        height={hiltHalfH * 2}
        rx="1.8"
        fill={spec.samegawaColorHex}
        stroke="#121316"
        strokeWidth="1.6"
      />
      {/* Samegawa pearl nodules along center line */}
      {spec.hiltWrapStyle !== 'shinai_leather' &&
        Array.from({ length: 12 }).map((_, nIdx) => (
          <circle
            key={nIdx}
            cx={hiltStartX + 4 + nIdx * ((hiltPx - 8) / 12)}
            cy={baseY + (nIdx % 2 === 0 ? -0.9 : 0.9)}
            r="0.75"
            fill="#ffffff"
            opacity="0.7"
          />
        ))}

      {spec.hiltWrapStyle === 'ribbed_cord' ? (
        Array.from({ length: 8 }).map((_, idx) => {
          const rx = hiltStartX + 3.2 + idx * ((hiltPx - 6.4) / 8);
          return (
            <rect
              key={idx}
              x={rx}
              y={baseY - hiltHalfH}
              width={(hiltPx - 6.4) / 10.5}
              height={hiltHalfH * 2}
              rx="0.6"
              fill={spec.hiltWrapColorHex}
              stroke="#121316"
              strokeWidth="0.65"
            />
          );
        })
      ) : spec.hiltWrapStyle === 'crossed_spiral' ? (
        Array.from({ length: wrapCount }).map((_, idx) => {
          const x0 = hiltStartX + 3.5 + idx * wrapStep;
          return (
            <g key={idx}>
              <line
                x1={x0}
                y1={baseY - hiltHalfH}
                x2={x0 + wrapStep * 0.72}
                y2={baseY + hiltHalfH}
                stroke={spec.hiltWrapColorHex}
                strokeWidth="2.5"
              />
              <line
                x1={x0 + wrapStep * 0.28}
                y1={baseY - hiltHalfH}
                x2={x0 + wrapStep}
                y2={baseY + hiltHalfH}
                stroke={spec.menukiGoldHex}
                strokeWidth="1.15"
              />
            </g>
          );
        })
      ) : spec.hiltWrapStyle === 'silk_diamond' ? (
        Array.from({ length: wrapCount }).map((_, idx) => {
          const x0 = hiltStartX + 3.5 + idx * wrapStep;
          const cx = x0 + wrapStep * 0.34;
          return (
            <g key={idx}>
              {(idx === 2 || idx === 4) && (
                <ellipse
                  cx={cx}
                  cy={baseY}
                  rx="1.9"
                  ry="1.25"
                  fill={spec.menukiGoldHex}
                  stroke="#78350f"
                  strokeWidth="0.45"
                />
              )}
              <path
                d={`M${x0},${baseY - hiltHalfH} L${x0 + wrapStep * 0.68},${baseY + hiltHalfH} M${x0 + wrapStep * 0.68},${baseY - hiltHalfH} L${x0},${baseY + hiltHalfH}`}
                stroke="#090a0f"
                strokeWidth="2.75"
                strokeLinecap="round"
              />
              <path
                d={`M${x0},${baseY - hiltHalfH} L${x0 + wrapStep * 0.68},${baseY + hiltHalfH} M${x0 + wrapStep * 0.68},${baseY - hiltHalfH} L${x0},${baseY + hiltHalfH}`}
                stroke={spec.hiltWrapColorHex}
                strokeWidth="2.0"
                strokeLinecap="round"
              />
            </g>
          );
        })
      ) : (
        <>
          <rect
            x={hiltStartX + 1}
            y={baseY - hiltHalfH + 0.5}
            width={hiltPx - 2}
            height={hiltHalfH * 2 - 1}
            fill={spec.hiltWrapColorHex}
          />
          <line
            x1={hiltStartX + 4}
            y1={baseY}
            x2={tsubaX - 4}
            y2={baseY}
            stroke="#92400e"
            strokeWidth="1.2"
            strokeDasharray="2.5 2.2"
          />
          <rect
            x={hiltStartX + 2}
            y={baseY - hiltHalfH}
            width="3.2"
            height={hiltHalfH * 2}
            fill="#b91c1c"
          />
          <rect
            x={tsubaX - 6.2}
            y={baseY - hiltHalfH}
            width="3.2"
            height={hiltHalfH * 2}
            fill="#b91c1c"
          />
        </>
      )}

      {/* Kashira Pommel Cap & Fuchi Guard Collar */}
      <rect
        x={hiltStartX - 2.6}
        y={baseY - hiltHalfH - 0.5}
        width="4.8"
        height={hiltHalfH * 2 + 1}
        rx="1.2"
        fill={`url(#${goldGradId})`}
        stroke="#121316"
        strokeWidth="1.2"
      />
      {spec.hasPommelRing && (
        <circle
          cx={hiltStartX - 6.2}
          cy={baseY}
          r="3.2"
          fill="none"
          stroke={spec.fittingsColorHex}
          strokeWidth="1.6"
        />
      )}
      <rect
        x={tsubaX - 5.6}
        y={baseY - hiltHalfH - 0.5}
        width="4.6"
        height={hiltHalfH * 2 + 1}
        rx="0.6"
        fill={`url(#${goldGradId})`}
        stroke="#121316"
        strokeWidth="1.1"
      />

      {/* Dense Elemental Energy Vortex Back-Glow behind Blade (Showcase Variant) */}
      {spec.bladeAura === 'thunder' && (
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          <path
            d={bladeBodyPath}
            stroke="#0ea5e9"
            strokeWidth="12.5"
            strokeOpacity="0.24"
          />
          <path
            d={bladeBodyPath}
            stroke="#facc15"
            strokeWidth="7.8"
            strokeOpacity="0.34"
          />
          <path
            d={`M${(tsubaX + 8).toFixed(1)},${(baseY + 8.5).toFixed(1)} Q${(tsubaX + 42).toFixed(1)},${(baseY - 12.5).toFixed(1)} ${(tsubaX + 76).toFixed(1)},${(baseY + 7.2).toFixed(1)} Q${(tsubaX + 112).toFixed(1)},${(baseY - 12.2).toFixed(1)} ${(tsubaX + 148).toFixed(1)},${(baseY + 4.8).toFixed(1)} Q${(bladeEndX - 18).toFixed(1)},${(baseY - 11.2 - curvePx * 0.7).toFixed(1)} ${(bladeEndX - 2).toFixed(1)},${(baseY - curvePx * 0.85).toFixed(1)}`}
            stroke="#38bdf8"
            strokeWidth="4.6"
            strokeOpacity="0.42"
          />
        </g>
      )}
      {spec.bladeAura === 'flame_taisho' && (
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          <path
            d={bladeBodyPath}
            stroke="#dc2626"
            strokeWidth="13.2"
            strokeOpacity="0.28"
          />
          <path
            d={bladeBodyPath}
            stroke="#f97316"
            strokeWidth="8.2"
            strokeOpacity="0.38"
          />
          <path
            d={`M${(tsubaX + 8).toFixed(1)},${(baseY + 8.6).toFixed(1)} Q${(tsubaX + 40).toFixed(1)},${(baseY - 13.4).toFixed(1)} ${(tsubaX + 74).toFixed(1)},${(baseY + 7.4).toFixed(1)} Q${(tsubaX + 110).toFixed(1)},${(baseY - 13.0).toFixed(1)} ${(tsubaX + 146).toFixed(1)},${(baseY + 5.2).toFixed(1)} Q${(bladeEndX - 18).toFixed(1)},${(baseY - 11.8 - curvePx * 0.7).toFixed(1)} ${(bladeEndX - 2).toFixed(1)},${(baseY - curvePx * 0.85).toFixed(1)}`}
            stroke="#fb923c"
            strokeWidth="5.2"
            strokeOpacity="0.44"
          />
        </g>
      )}
      {spec.bladeAura === 'water_contour' && (
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          <path
            d={bladeBodyPath}
            stroke="#0369a1"
            strokeWidth="13.0"
            strokeOpacity="0.28"
          />
          <path
            d={bladeBodyPath}
            stroke="#22d3ee"
            strokeWidth="7.8"
            strokeOpacity="0.36"
          />
          <path
            d={`M${(tsubaX + 8).toFixed(1)},${(baseY + 8.2).toFixed(1)} C${(tsubaX + 34).toFixed(1)},${(baseY - 13.2).toFixed(1)} ${(tsubaX + 54).toFixed(1)},${(baseY - 11.5).toFixed(1)} ${(tsubaX + 76).toFixed(1)},${(baseY + 7.4).toFixed(1)} C${(tsubaX + 104).toFixed(1)},${(baseY - 12.6).toFixed(1)} ${(tsubaX + 128).toFixed(1)},${(baseY - 10.4).toFixed(1)} ${(tsubaX + 148).toFixed(1)},${(baseY + 5.0).toFixed(1)} Q${(bladeEndX - 18).toFixed(1)},${(baseY - 11.0 - curvePx * 0.7).toFixed(1)} ${(bladeEndX - 2).toFixed(1)},${(baseY - curvePx * 0.85).toFixed(1)}`}
            stroke="#38bdf8"
            strokeWidth="4.8"
            strokeOpacity="0.42"
          />
        </g>
      )}

      {/* Main Curved Blade Body (Ji & Ha Cutting Bevel) */}
      <path
        d={bladeBodyPath}
        fill={`url(#${bladeGradId})`}
        stroke="#121316"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />

      {/* Internal Blade Anatomy Clipped to Exact Blade Silhouette: Shinogi-ji Flat, Hamon, Shinogi Ridge & Yokote */}
      <g clipPath={`url(#${bladeClipId})`}>
        {shinogiJiPath && <path d={shinogiJiPath} fill={`url(#${shinogiGradId})`} opacity="0.88" />}

        {hamonPath && (
          <>
            {/* Nioi-guchi soft temper glow */}
            <path
              d={hamonPath}
              fill="none"
              stroke={spec.hamonHighlightHex}
              strokeWidth="2.9"
              strokeOpacity="0.48"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Bright Nie martensite crystal line */}
            <path
              d={hamonPath}
              fill="none"
              stroke={spec.hamonHighlightHex}
              strokeWidth="1.35"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={hamonPath}
              fill="none"
              stroke="#ffffff"
              strokeWidth="0.65"
              strokeOpacity="0.92"
              strokeLinecap="round"
            />
          </>
        )}

        {boHiPath && (
          <>
            <path
              d={boHiPath}
              fill="none"
              stroke="#040711"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d={boHiPath}
              fill="none"
              stroke={spec.boHiColorHex!}
              strokeWidth="1.45"
              strokeLinecap="round"
            />
            <path
              d={boHiPath}
              fill="none"
              stroke="#ffffff"
              strokeWidth="0.45"
              strokeOpacity="0.7"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Crisp Shinogi Ridge Line & Yokote Kissaki Chisel Line */}
        {shinogiRidgePath && (
          <path
            d={shinogiRidgePath}
            fill="none"
            stroke="#ffffff"
            strokeWidth="0.85"
            strokeOpacity="0.82"
          />
        )}
        {yokotePath && (
          <path
            d={yokotePath}
            fill="none"
            stroke="#ffffff"
            strokeWidth="0.95"
            strokeOpacity="0.88"
          />
        )}
      </g>

      {/* Re-stroke outer blade contour so clipping leaves a razor-clean sumi-e ink border */}
      <path
        d={bladeBodyPath}
        fill="none"
        stroke="#121316"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />

      {/* Bundled 4-Stave Bamboo Shinai Fittings (Sakigawa leather cap, Nakayui tie & Tsuru taut string) */}
      {spec.isBundledStaves && (
        <>
          <line
            x1={tsubaX + 4}
            y1={baseY}
            x2={bladeEndX - 18}
            y2={baseY}
            stroke="#78350f"
            strokeOpacity="0.65"
            strokeWidth="1"
          />
          {[0.24, 0.48, 0.72].map((nf, idx) => (
            <line
              key={idx}
              x1={tsubaX + (bladeEndX - tsubaX) * nf}
              y1={baseY - halfW * 0.62}
              x2={tsubaX + (bladeEndX - tsubaX) * nf}
              y2={baseY + halfW * 0.62}
              stroke="#78350f"
              strokeWidth="1.6"
            />
          ))}
          <rect
            x={bladeEndX - 19}
            y={baseY - halfW * 0.56}
            width="19"
            height={halfW * 1.12}
            rx="1.2"
            fill="#f5efe0"
            stroke="#121316"
            strokeWidth="1.3"
          />
          <rect
            x={tsubaX + (bladeEndX - tsubaX) * 0.56}
            y={baseY - halfW * 0.66}
            width="7"
            height={halfW * 1.32}
            fill="#f5efe0"
            stroke="#991b1b"
            strokeWidth="1.2"
          />
          <line
            x1={tsubaX + 6}
            y1={baseY - halfW * 0.7}
            x2={bladeEndX - 18}
            y2={baseY - halfW * 0.54}
            stroke="#dc2626"
            strokeWidth="1.3"
          />
        </>
      )}

      {/* Metallic Habaki Blade Collar with Neko-Gaki Rain-Scratch Grooves */}
      {!spec.isBundledStaves && (
        <g>
          <rect
            x={tsubaX + 2.5}
            y={baseY - halfW * 0.78}
            width={habakiW}
            height={halfW * 1.62}
            rx="0.8"
            fill={`url(#${goldGradId})`}
            stroke="#121316"
            strokeWidth="1.15"
          />
          {spec.hasHabakiCollar && (
            <>
              <line
                x1={tsubaX + 5.2}
                y1={baseY - halfW * 0.68}
                x2={tsubaX + 4.4}
                y2={baseY + halfW * 0.72}
                stroke="#451a03"
                strokeWidth="0.7"
                opacity="0.7"
              />
              <line
                x1={tsubaX + 7.8}
                y1={baseY - halfW * 0.68}
                x2={tsubaX + 7.0}
                y2={baseY + halfW * 0.72}
                stroke="#451a03"
                strokeWidth="0.7"
                opacity="0.7"
              />
              <line
                x1={tsubaX + 10.2}
                y1={baseY - halfW * 0.68}
                x2={tsubaX + 9.4}
                y2={baseY + halfW * 0.72}
                stroke="#451a03"
                strokeWidth="0.7"
                opacity="0.7"
              />
            </>
          )}
        </g>
      )}

      {/* Chiseled Rare Swordsmith Mei (銘) Signature & Kao (花押) Forge Seal near Habaki */}
      {spec.bladeMeiKanji && (
        <g>
          <rect
            x={tsubaX + habakiW + 3.5}
            y={baseY - halfW * 0.45 - curvePx * 0.03}
            width={22.5}
            height={halfW * 0.88}
            rx="0.9"
            fill="#090a0f"
            fillOpacity="0.46"
            stroke={spec.bladeMeiInlayHex || '#fde68a'}
            strokeOpacity="0.55"
            strokeWidth="0.4"
          />
          <text
            x={tsubaX + habakiW + 5.2}
            y={baseY + halfW * 0.14 - curvePx * 0.03}
            fill={spec.bladeMeiInlayHex || '#fde68a'}
            stroke="#090a0f"
            strokeWidth="0.3"
            fontSize="4.2"
            fontWeight="900"
            fontFamily="serif"
            letterSpacing="0.55"
          >
            {spec.bladeMeiKanji}
          </text>
          {spec.bladeMeiSealKanji && (
            <g>
              <rect
                x={tsubaX + habakiW + 20.6}
                y={baseY - halfW * 0.34 - curvePx * 0.03}
                width="4.6"
                height="4.6"
                rx="0.5"
                fill="#7f1d1d"
                fillOpacity="0.72"
                stroke={spec.bladeMeiInlayHex || '#fde68a'}
                strokeWidth="0.45"
              />
              <text
                x={tsubaX + habakiW + 22.9}
                y={baseY - halfW * 0.34 + 3.4 - curvePx * 0.03}
                textAnchor="middle"
                fill={spec.bladeMeiInlayHex || '#fde68a'}
                fontSize="3.2"
                fontWeight="900"
                fontFamily="serif"
              >
                {spec.bladeMeiSealKanji}
              </text>
            </g>
          )}
        </g>
      )}

      {/* Gold-Inlaid Demon Slayer Corps Kanji 「惡鬼滅殺」 cleanly spaced past Mei */}
      {spec.hasKanjiEngraving && (
        <text
          x={tsubaX + habakiW + (spec.bladeMeiKanji ? 29.5 : 5)}
          y={baseY + halfW * 0.14 - curvePx * 0.06}
          fill={spec.menukiGoldHex || '#fbbf24'}
          stroke="#090a0f"
          strokeWidth="0.35"
          fontSize="4.6"
          fontWeight="900"
          fontFamily="serif"
          letterSpacing="0.8"
        >
          惡鬼滅殺
        </text>
      )}

      {/* Sculpted Tsuba Crossguard & Twin Seppa Washers */}
      {renderTsubaSvg(1.0)}

      {/* Intense Foreground Crackling Thunder Vortex & Jagged Electric Arcs (Showcase Variant) */}
      {spec.bladeAura === 'thunder' && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="miter">
          {/* Outer Electric-Cyan Vortex Arc */}
          <path
            d={`M${(tsubaX + 6).toFixed(1)},${(baseY - 8.2).toFixed(1)} L${(tsubaX + 24).toFixed(1)},${(baseY + 9.4).toFixed(1)} L${(tsubaX + 41).toFixed(1)},${(baseY - 9.8).toFixed(1)} L${(tsubaX + 64).toFixed(1)},${(baseY + 8.6).toFixed(1)} L${(tsubaX + 86).toFixed(1)},${(baseY - 10.6).toFixed(1)} L${(tsubaX + 110).toFixed(1)},${(baseY + 7.2).toFixed(1)} L${(tsubaX + 134).toFixed(1)},${(baseY - 10.2 - curvePx * 0.45).toFixed(1)} L${(bladeEndX - 16).toFixed(1)},${(baseY + 4.8 - curvePx * 0.72).toFixed(1)} L${(bladeEndX - 1).toFixed(1)},${(baseY - 6.4 - curvePx * 0.92).toFixed(1)}`}
            stroke="#090d1a"
            strokeWidth="3.2"
            strokeOpacity="0.72"
          />
          <path
            d={`M${(tsubaX + 6).toFixed(1)},${(baseY - 8.2).toFixed(1)} L${(tsubaX + 24).toFixed(1)},${(baseY + 9.4).toFixed(1)} L${(tsubaX + 41).toFixed(1)},${(baseY - 9.8).toFixed(1)} L${(tsubaX + 64).toFixed(1)},${(baseY + 8.6).toFixed(1)} L${(tsubaX + 86).toFixed(1)},${(baseY - 10.6).toFixed(1)} L${(tsubaX + 110).toFixed(1)},${(baseY + 7.2).toFixed(1)} L${(tsubaX + 134).toFixed(1)},${(baseY - 10.2 - curvePx * 0.45).toFixed(1)} L${(bladeEndX - 16).toFixed(1)},${(baseY + 4.8 - curvePx * 0.72).toFixed(1)} L${(bladeEndX - 1).toFixed(1)},${(baseY - 6.4 - curvePx * 0.92).toFixed(1)}`}
            stroke="#38bdf8"
            strokeWidth="1.75"
          />
          <path
            d={`M${(tsubaX + 6).toFixed(1)},${(baseY - 8.2).toFixed(1)} L${(tsubaX + 24).toFixed(1)},${(baseY + 9.4).toFixed(1)} L${(tsubaX + 41).toFixed(1)},${(baseY - 9.8).toFixed(1)} L${(tsubaX + 64).toFixed(1)},${(baseY + 8.6).toFixed(1)} L${(tsubaX + 86).toFixed(1)},${(baseY - 10.6).toFixed(1)} L${(tsubaX + 110).toFixed(1)},${(baseY + 7.2).toFixed(1)} L${(tsubaX + 134).toFixed(1)},${(baseY - 10.2 - curvePx * 0.45).toFixed(1)} L${(bladeEndX - 16).toFixed(1)},${(baseY + 4.8 - curvePx * 0.72).toFixed(1)} L${(bladeEndX - 1).toFixed(1)},${(baseY - 6.4 - curvePx * 0.92).toFixed(1)}`}
            stroke="#e0f2fe"
            strokeWidth="0.65"
          />

          {/* Primary Blazing Gold/White Jagged Lightning Arc + Branch Forks */}
          <path
            d={`M${(tsubaX + 4).toFixed(1)},${(baseY + 7.6).toFixed(1)} L${(tsubaX + 18).toFixed(1)},${(baseY - 10.4).toFixed(1)} L${(tsubaX + 35).toFixed(1)},${(baseY + 8.9).toFixed(1)} L${(tsubaX + 54).toFixed(1)},${(baseY - 11.2).toFixed(1)} L${(tsubaX + 76).toFixed(1)},${(baseY + 9.2).toFixed(1)} L${(tsubaX + 99).toFixed(1)},${(baseY - 11.4).toFixed(1)} L${(tsubaX + 123).toFixed(1)},${(baseY + 6.4 - curvePx * 0.35).toFixed(1)} L${(bladeEndX - 24).toFixed(1)},${(baseY - 10.5 - curvePx * 0.68).toFixed(1)} L${(bladeEndX + 1).toFixed(1)},${(baseY + 1.2 - curvePx * 0.95).toFixed(1)}`}
            stroke="#090d1a"
            strokeWidth="3.6"
            strokeOpacity="0.8"
          />
          <path
            d={`M${(tsubaX + 4).toFixed(1)},${(baseY + 7.6).toFixed(1)} L${(tsubaX + 18).toFixed(1)},${(baseY - 10.4).toFixed(1)} L${(tsubaX + 35).toFixed(1)},${(baseY + 8.9).toFixed(1)} L${(tsubaX + 54).toFixed(1)},${(baseY - 11.2).toFixed(1)} L${(tsubaX + 76).toFixed(1)},${(baseY + 9.2).toFixed(1)} L${(tsubaX + 99).toFixed(1)},${(baseY - 11.4).toFixed(1)} L${(tsubaX + 123).toFixed(1)},${(baseY + 6.4 - curvePx * 0.35).toFixed(1)} L${(bladeEndX - 24).toFixed(1)},${(baseY - 10.5 - curvePx * 0.68).toFixed(1)} L${(bladeEndX + 1).toFixed(1)},${(baseY + 1.2 - curvePx * 0.95).toFixed(1)}`}
            stroke="#fde047"
            strokeWidth="2.1"
          />
          <path
            d={`M${(tsubaX + 4).toFixed(1)},${(baseY + 7.6).toFixed(1)} L${(tsubaX + 18).toFixed(1)},${(baseY - 10.4).toFixed(1)} L${(tsubaX + 35).toFixed(1)},${(baseY + 8.9).toFixed(1)} L${(tsubaX + 54).toFixed(1)},${(baseY - 11.2).toFixed(1)} L${(tsubaX + 76).toFixed(1)},${(baseY + 9.2).toFixed(1)} L${(tsubaX + 99).toFixed(1)},${(baseY - 11.4).toFixed(1)} L${(tsubaX + 123).toFixed(1)},${(baseY + 6.4 - curvePx * 0.35).toFixed(1)} L${(bladeEndX - 24).toFixed(1)},${(baseY - 10.5 - curvePx * 0.68).toFixed(1)} L${(bladeEndX + 1).toFixed(1)},${(baseY + 1.2 - curvePx * 0.95).toFixed(1)}`}
            stroke="#ffffff"
            strokeWidth="0.85"
          />

          {/* Sharp Crackling Offshoot Forks & Anime Star Sparks */}
          <path
            d={`M${(tsubaX + 18).toFixed(1)},${(baseY - 10.4).toFixed(1)} L${(tsubaX + 27).toFixed(1)},${(baseY - 15.2).toFixed(1)} M${(tsubaX + 76).toFixed(1)},${(baseY + 9.2).toFixed(1)} L${(tsubaX + 86).toFixed(1)},${(baseY + 14.4).toFixed(1)} M${(tsubaX + 134).toFixed(1)},${(baseY - 10.2 - curvePx * 0.45).toFixed(1)} L${(tsubaX + 145).toFixed(1)},${(baseY - 14.8 - curvePx * 0.5).toFixed(1)}`}
            stroke="#fde047"
            strokeWidth="1.25"
          />
          {[
            { x: tsubaX + 54, y: baseY - 11.2, r: 3.0, fill: '#ffffff' },
            { x: tsubaX + 110, y: baseY + 7.2, r: 2.5, fill: '#fde047' },
            { x: bladeEndX - 18, y: baseY - 9.8 - curvePx * 0.7, r: 3.1, fill: '#ffffff' },
          ].map((sp, sIdx) => (
            <path
              key={sIdx}
              d={`M${sp.x.toFixed(1)},${(sp.y - sp.r).toFixed(1)} L${(sp.x + sp.r * 0.28).toFixed(1)},${(sp.y - sp.r * 0.28).toFixed(1)} L${(sp.x + sp.r).toFixed(1)},${sp.y.toFixed(1)} L${(sp.x + sp.r * 0.28).toFixed(1)},${(sp.y + sp.r * 0.28).toFixed(1)} L${sp.x.toFixed(1)},${(sp.y + sp.r).toFixed(1)} L${(sp.x - sp.r * 0.28).toFixed(1)},${(sp.y + sp.r * 0.28).toFixed(1)} L${(sp.x - sp.r).toFixed(1)},${sp.y.toFixed(1)} L${(sp.x - sp.r * 0.28).toFixed(1)},${(sp.y - sp.r * 0.28).toFixed(1)} Z`}
              fill={sp.fill}
              stroke="#090d1a"
              strokeWidth="0.4"
            />
          ))}
        </g>
      )}

      {/* Intense Foreground Roaring Living Flame Scrolls & Embers (Showcase Variant) */}
      {spec.bladeAura === 'flame_taisho' && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Outer Crimson-to-Orange Roaring Flame Ribbon */}
          <path
            d={`M${(tsubaX + 6).toFixed(1)},${(baseY - 7.8).toFixed(1)} Q${(tsubaX + 26).toFixed(1)},${(baseY + 11.5).toFixed(1)} ${(tsubaX + 48).toFixed(1)},${(baseY - 10.6).toFixed(1)} Q${(tsubaX + 74).toFixed(1)},${(baseY + 10.4).toFixed(1)} ${(tsubaX + 100).toFixed(1)},${(baseY - 11.4).toFixed(1)} Q${(tsubaX + 126).toFixed(1)},${(baseY + 8.6 - curvePx * 0.35).toFixed(1)} ${(bladeEndX - 24).toFixed(1)},${(baseY - 10.8 - curvePx * 0.65).toFixed(1)} Q${(bladeEndX - 10).toFixed(1)},${(baseY + 3.2 - curvePx * 0.85).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY - 6.0 - curvePx * 0.92).toFixed(1)}`}
            stroke="#140403"
            strokeWidth="3.8"
            strokeOpacity="0.82"
          />
          <path
            d={`M${(tsubaX + 6).toFixed(1)},${(baseY - 7.8).toFixed(1)} Q${(tsubaX + 26).toFixed(1)},${(baseY + 11.5).toFixed(1)} ${(tsubaX + 48).toFixed(1)},${(baseY - 10.6).toFixed(1)} Q${(tsubaX + 74).toFixed(1)},${(baseY + 10.4).toFixed(1)} ${(tsubaX + 100).toFixed(1)},${(baseY - 11.4).toFixed(1)} Q${(tsubaX + 126).toFixed(1)},${(baseY + 8.6 - curvePx * 0.35).toFixed(1)} ${(bladeEndX - 24).toFixed(1)},${(baseY - 10.8 - curvePx * 0.65).toFixed(1)} Q${(bladeEndX - 10).toFixed(1)},${(baseY + 3.2 - curvePx * 0.85).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY - 6.0 - curvePx * 0.92).toFixed(1)}`}
            stroke="#dc2626"
            strokeWidth="2.55"
          />
          <path
            d={`M${(tsubaX + 6).toFixed(1)},${(baseY - 7.8).toFixed(1)} Q${(tsubaX + 26).toFixed(1)},${(baseY + 11.5).toFixed(1)} ${(tsubaX + 48).toFixed(1)},${(baseY - 10.6).toFixed(1)} Q${(tsubaX + 74).toFixed(1)},${(baseY + 10.4).toFixed(1)} ${(tsubaX + 100).toFixed(1)},${(baseY - 11.4).toFixed(1)} Q${(tsubaX + 126).toFixed(1)},${(baseY + 8.6 - curvePx * 0.35).toFixed(1)} ${(bladeEndX - 24).toFixed(1)},${(baseY - 10.8 - curvePx * 0.65).toFixed(1)} Q${(bladeEndX - 10).toFixed(1)},${(baseY + 3.2 - curvePx * 0.85).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY - 6.0 - curvePx * 0.92).toFixed(1)}`}
            stroke="#f97316"
            strokeWidth="1.45"
          />
          {/* Inner Solar-Yellow & Incandescent White-Gold Fire Stream */}
          <path
            d={`M${(tsubaX + 4).toFixed(1)},${(baseY + 7.4).toFixed(1)} Q${(tsubaX + 24).toFixed(1)},${(baseY - 12.2).toFixed(1)} ${(tsubaX + 46).toFixed(1)},${(baseY + 9.2).toFixed(1)} Q${(tsubaX + 72).toFixed(1)},${(baseY - 12.6).toFixed(1)} ${(tsubaX + 98).toFixed(1)},${(baseY + 8.8).toFixed(1)} Q${(tsubaX + 126).toFixed(1)},${(baseY - 11.8 - curvePx * 0.38).toFixed(1)} ${(bladeEndX - 20).toFixed(1)},${(baseY + 5.8 - curvePx * 0.68).toFixed(1)} Q${(bladeEndX - 8).toFixed(1)},${(baseY - 8.2 - curvePx * 0.88).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY + 0.8 - curvePx * 0.94).toFixed(1)}`}
            stroke="#140403"
            strokeWidth="3.5"
            strokeOpacity="0.82"
          />
          <path
            d={`M${(tsubaX + 4).toFixed(1)},${(baseY + 7.4).toFixed(1)} Q${(tsubaX + 24).toFixed(1)},${(baseY - 12.2).toFixed(1)} ${(tsubaX + 46).toFixed(1)},${(baseY + 9.2).toFixed(1)} Q${(tsubaX + 72).toFixed(1)},${(baseY - 12.6).toFixed(1)} ${(tsubaX + 98).toFixed(1)},${(baseY + 8.8).toFixed(1)} Q${(tsubaX + 126).toFixed(1)},${(baseY - 11.8 - curvePx * 0.38).toFixed(1)} ${(bladeEndX - 20).toFixed(1)},${(baseY + 5.8 - curvePx * 0.68).toFixed(1)} Q${(bladeEndX - 8).toFixed(1)},${(baseY - 8.2 - curvePx * 0.88).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY + 0.8 - curvePx * 0.94).toFixed(1)}`}
            stroke="#facc15"
            strokeWidth="2.1"
          />
          <path
            d={`M${(tsubaX + 4).toFixed(1)},${(baseY + 7.4).toFixed(1)} Q${(tsubaX + 24).toFixed(1)},${(baseY - 12.2).toFixed(1)} ${(tsubaX + 46).toFixed(1)},${(baseY + 9.2).toFixed(1)} Q${(tsubaX + 72).toFixed(1)},${(baseY - 12.6).toFixed(1)} ${(tsubaX + 98).toFixed(1)},${(baseY + 8.8).toFixed(1)} Q${(tsubaX + 126).toFixed(1)},${(baseY - 11.8 - curvePx * 0.38).toFixed(1)} ${(bladeEndX - 20).toFixed(1)},${(baseY + 5.8 - curvePx * 0.68).toFixed(1)} Q${(bladeEndX - 8).toFixed(1)},${(baseY - 8.2 - curvePx * 0.88).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY + 0.8 - curvePx * 0.94).toFixed(1)}`}
            stroke="#fffbeb"
            strokeWidth="0.85"
          />
          {/* Floating Incandescent Flame Embers */}
          {[
            { x: tsubaX + 34, y: baseY - 12.4, r: 2.0, fill: '#fde047' },
            { x: tsubaX + 78, y: baseY + 10.8, r: 1.8, fill: '#f97316' },
            { x: tsubaX + 114, y: baseY - 12.8, r: 2.2, fill: '#fffbeb' },
            { x: bladeEndX - 24, y: baseY - 11.2 - curvePx * 0.68, r: 1.9, fill: '#fde047' },
          ].map((em, eIdx) => (
            <circle
              key={eIdx}
              cx={em.x}
              cy={em.y}
              r={em.r}
              fill={em.fill}
              stroke="#140403"
              strokeWidth="0.55"
            />
          ))}
        </g>
      )}

      {/* Intense Foreground Swirling Hokusai Water Currents & Foam Crests (Showcase Variant) */}
      {spec.bladeAura === 'water_contour' && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Deep Ocean-Blue & Vibrant Cyan Fluid Wave Ribbon */}
          <path
            d={`M${(tsubaX + 6).toFixed(1)},${(baseY - 7.6).toFixed(1)} C${(tsubaX + 24).toFixed(1)},${(baseY + 11.8).toFixed(1)} ${(tsubaX + 36).toFixed(1)},${(baseY + 10.4).toFixed(1)} ${(tsubaX + 50).toFixed(1)},${(baseY - 10.2).toFixed(1)} C${(tsubaX + 70).toFixed(1)},${(baseY + 11.0).toFixed(1)} ${(tsubaX + 86).toFixed(1)},${(baseY + 9.4).toFixed(1)} ${(tsubaX + 102).toFixed(1)},${(baseY - 10.8).toFixed(1)} C${(tsubaX + 124).toFixed(1)},${(baseY + 9.0 - curvePx * 0.32).toFixed(1)} ${(tsubaX + 140).toFixed(1)},${(baseY + 6.8 - curvePx * 0.45).toFixed(1)} ${(bladeEndX - 22).toFixed(1)},${(baseY - 10.2 - curvePx * 0.65).toFixed(1)} Q${(bladeEndX - 8).toFixed(1)},${(baseY + 2.8 - curvePx * 0.85).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY - 5.6 - curvePx * 0.92).toFixed(1)}`}
            stroke="#040914"
            strokeWidth="3.8"
            strokeOpacity="0.82"
          />
          <path
            d={`M${(tsubaX + 6).toFixed(1)},${(baseY - 7.6).toFixed(1)} C${(tsubaX + 24).toFixed(1)},${(baseY + 11.8).toFixed(1)} ${(tsubaX + 36).toFixed(1)},${(baseY + 10.4).toFixed(1)} ${(tsubaX + 50).toFixed(1)},${(baseY - 10.2).toFixed(1)} C${(tsubaX + 70).toFixed(1)},${(baseY + 11.0).toFixed(1)} ${(tsubaX + 86).toFixed(1)},${(baseY + 9.4).toFixed(1)} ${(tsubaX + 102).toFixed(1)},${(baseY - 10.8).toFixed(1)} C${(tsubaX + 124).toFixed(1)},${(baseY + 9.0 - curvePx * 0.32).toFixed(1)} ${(tsubaX + 140).toFixed(1)},${(baseY + 6.8 - curvePx * 0.45).toFixed(1)} ${(bladeEndX - 22).toFixed(1)},${(baseY - 10.2 - curvePx * 0.65).toFixed(1)} Q${(bladeEndX - 8).toFixed(1)},${(baseY + 2.8 - curvePx * 0.85).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY - 5.6 - curvePx * 0.92).toFixed(1)}`}
            stroke="#0284c7"
            strokeWidth="2.5"
          />
          <path
            d={`M${(tsubaX + 6).toFixed(1)},${(baseY - 7.6).toFixed(1)} C${(tsubaX + 24).toFixed(1)},${(baseY + 11.8).toFixed(1)} ${(tsubaX + 36).toFixed(1)},${(baseY + 10.4).toFixed(1)} ${(tsubaX + 50).toFixed(1)},${(baseY - 10.2).toFixed(1)} C${(tsubaX + 70).toFixed(1)},${(baseY + 11.0).toFixed(1)} ${(tsubaX + 86).toFixed(1)},${(baseY + 9.4).toFixed(1)} ${(tsubaX + 102).toFixed(1)},${(baseY - 10.8).toFixed(1)} C${(tsubaX + 124).toFixed(1)},${(baseY + 9.0 - curvePx * 0.32).toFixed(1)} ${(tsubaX + 140).toFixed(1)},${(baseY + 6.8 - curvePx * 0.45).toFixed(1)} ${(bladeEndX - 22).toFixed(1)},${(baseY - 10.2 - curvePx * 0.65).toFixed(1)} Q${(bladeEndX - 8).toFixed(1)},${(baseY + 2.8 - curvePx * 0.85).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY - 5.6 - curvePx * 0.92).toFixed(1)}`}
            stroke="#22d3ee"
            strokeWidth="1.3"
          />
          {/* Counter-Flowing Foamy White & Aqua Whirlpool Ribbon */}
          <path
            d={`M${(tsubaX + 4).toFixed(1)},${(baseY + 7.2).toFixed(1)} C${(tsubaX + 22).toFixed(1)},${(baseY - 12.0).toFixed(1)} ${(tsubaX + 36).toFixed(1)},${(baseY - 10.2).toFixed(1)} ${(tsubaX + 48).toFixed(1)},${(baseY + 8.8).toFixed(1)} C${(tsubaX + 68).toFixed(1)},${(baseY - 12.2).toFixed(1)} ${(tsubaX + 84).toFixed(1)},${(baseY - 10.4).toFixed(1)} ${(tsubaX + 100).toFixed(1)},${(baseY + 8.4).toFixed(1)} C${(tsubaX + 122).toFixed(1)},${(baseY - 11.4 - curvePx * 0.36).toFixed(1)} ${(tsubaX + 138).toFixed(1)},${(baseY - 9.2 - curvePx * 0.50).toFixed(1)} ${(bladeEndX - 18).toFixed(1)},${(baseY + 5.4 - curvePx * 0.68).toFixed(1)} Q${(bladeEndX - 7).toFixed(1)},${(baseY - 7.6 - curvePx * 0.88).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY + 0.8 - curvePx * 0.94).toFixed(1)}`}
            stroke="#040914"
            strokeWidth="3.4"
            strokeOpacity="0.8"
          />
          <path
            d={`M${(tsubaX + 4).toFixed(1)},${(baseY + 7.2).toFixed(1)} C${(tsubaX + 22).toFixed(1)},${(baseY - 12.0).toFixed(1)} ${(tsubaX + 36).toFixed(1)},${(baseY - 10.2).toFixed(1)} ${(tsubaX + 48).toFixed(1)},${(baseY + 8.8).toFixed(1)} C${(tsubaX + 68).toFixed(1)},${(baseY - 12.2).toFixed(1)} ${(tsubaX + 84).toFixed(1)},${(baseY - 10.4).toFixed(1)} ${(tsubaX + 100).toFixed(1)},${(baseY + 8.4).toFixed(1)} C${(tsubaX + 122).toFixed(1)},${(baseY - 11.4 - curvePx * 0.36).toFixed(1)} ${(tsubaX + 138).toFixed(1)},${(baseY - 9.2 - curvePx * 0.50).toFixed(1)} ${(bladeEndX - 18).toFixed(1)},${(baseY + 5.4 - curvePx * 0.68).toFixed(1)} Q${(bladeEndX - 7).toFixed(1)},${(baseY - 7.6 - curvePx * 0.88).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY + 0.8 - curvePx * 0.94).toFixed(1)}`}
            stroke="#67e8f9"
            strokeWidth="2.0"
          />
          <path
            d={`M${(tsubaX + 4).toFixed(1)},${(baseY + 7.2).toFixed(1)} C${(tsubaX + 22).toFixed(1)},${(baseY - 12.0).toFixed(1)} ${(tsubaX + 36).toFixed(1)},${(baseY - 10.2).toFixed(1)} ${(tsubaX + 48).toFixed(1)},${(baseY + 8.8).toFixed(1)} C${(tsubaX + 68).toFixed(1)},${(baseY - 12.2).toFixed(1)} ${(tsubaX + 84).toFixed(1)},${(baseY - 10.4).toFixed(1)} ${(tsubaX + 100).toFixed(1)},${(baseY + 8.4).toFixed(1)} C${(tsubaX + 122).toFixed(1)},${(baseY - 11.4 - curvePx * 0.36).toFixed(1)} ${(tsubaX + 138).toFixed(1)},${(baseY - 9.2 - curvePx * 0.50).toFixed(1)} ${(bladeEndX - 18).toFixed(1)},${(baseY + 5.4 - curvePx * 0.68).toFixed(1)} Q${(bladeEndX - 7).toFixed(1)},${(baseY - 7.6 - curvePx * 0.88).toFixed(1)} ${(bladeEndX + 1).toFixed(1)},${(baseY + 0.8 - curvePx * 0.94).toFixed(1)}`}
            stroke="#ffffff"
            strokeWidth="0.95"
          />
          {/* Floating Foamy Sea-Spray Beads */}
          {[
            { x: tsubaX + 32, y: baseY - 12.2, r: 2.1, fill: '#ffffff' },
            { x: tsubaX + 76, y: baseY + 10.4, r: 1.9, fill: '#67e8f9' },
            { x: tsubaX + 114, y: baseY - 12.4, r: 2.2, fill: '#ffffff' },
            { x: bladeEndX - 22, y: baseY - 10.8 - curvePx * 0.66, r: 2.0, fill: '#e0f2fe' },
          ].map((dr, dIdx) => (
            <circle
              key={dIdx}
              cx={dr.x}
              cy={dr.y}
              r={dr.r}
              fill={dr.fill}
              stroke="#040914"
              strokeWidth="0.6"
            />
          ))}
        </g>
      )}
    </svg>
  );
});
