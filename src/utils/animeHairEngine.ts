import * as THREE from 'three';
import { HAIR_STYLES, HairStyleId } from '../types/game';
import { SpringPhysicsNode } from './models3d';

export type HairHatFitStyle = 'none' | 'sandogasa' | 'takugasa';

export type VolumetricProfile =
  | 'booth_plume'
  | 'booth_tuft'
  | 'booth_ribbon'
  | 'booth_chisel'
  | 'booth_braid'
  | 'booth_coil';

export type TipShape = 'needle' | 'chisel' | 'hime_blunt' | 'flame_hook' | 'rounded';

export type HairRegionBucketId =
  | 'rigidBase'
  | 'bangsL'
  | 'bangsR'
  | 'templeL'
  | 'templeR'
  | 'sideL'
  | 'sideR'
  | 'napeL'
  | 'napeR'
  | 'plumeL'
  | 'plumeR'
  | 'plumeC';

export interface HairStrandSpec {
  pts: [number, number, number][];
  width: number;
  depth: number;
  profile: VolumetricProfile;
  tipShape?: TipShape;
  region?: HairRegionBucketId;
  /**
   * 1 = Camada Primária (cobertura 360° encaixada rigidamente ao crânio — zero falhas/descolamento)
   * 2 = Camada Secundária (mechas de sobreposição, franja, laterais e volume estrutural)
   * 3 = Camada Terciária (pontas esculpidas em curva, ganchos frontais e silhueta BOOTH)
   */
  layer?: 1 | 2 | 3;
  baseHex?: number | string;
  midHex?: number | string;
  tipHex?: number | string;
  tipStart?: number;
  tipEnd?: number;
  shadeMul?: number;
  twist?: number;
  waveAmp?: number;
  waveFreq?: number;
  hookX?: number;
  hookN?: number;
  mobility?: number;
  outline?: boolean;
  rootNormalHint?: [number, number, number];
  /** Optional custom radial center for parallel-transport normal stabilization (used for sculpted 3D buns) */
  normalCenter?: [number, number, number];
  /** Whether to push vertices smoothly outside the ears when draping across the ear plane */
  clearEars?: boolean;
  /** Optional explicit rotation anchor in hairGroup space (e.g., braid root for linked braid + tip tassel) */
  bendAnchor?: [number, number, number];
  /** Normalized curve coordinate [0..1] where bending begins (0..bendTStart stays 100% locked) */
  bendTStart?: number;
  /** Explicit min/max skin weight overrides (used when continuing motion smoothly from a parent braid) */
  bendWeightMin?: number;
  bendWeightMax?: number;
  /** Inverts pitch & roll axes for upper fountain arches above tie anchor so they stream backward with lower tail */
  bendInvertAxes?: boolean;
}

export type LinerPartMode =
  | 'swept_back'
  | 'part_center'
  | 'part_left'
  | 'part_right'
  | 'bangs_full'
  | 'pulled_up';

export interface HairBlueprint {
  linerMode: LinerPartMode;
  defaultBaseHex: string;
  signatureMidHex?: string;
  signatureTipHex?: string;
  forceDualToneTip?: boolean;
  hasTopKnot?: boolean;
  hasHighPonytail?: boolean;
  hasLowPonytail?: boolean;
  hasSidePonytail?: boolean;
  hasTwinTails?: boolean;
  hasYakaimakiBun?: boolean;
  hasButterflyPin?: boolean;
  hasNezukoRibbon?: boolean;
  hasSoundHeadband?: boolean;
  strands: HairStrandSpec[];
}

// ============================================================================
// 1. EXACT ANATOMICAL CRANIAL SURFACE & BUG-PROOF GEODESIC HELPERS
// ============================================================================

const _headCenter = new THREE.Vector3(0, 0.02, 0);

/**
 * Normalizes an azimuth angle into (-180, 180].
 */
function normAzim(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a <= -180) a += 360;
  return a;
}

/**
 * Shortest-arc angular interpolation (NEVER jumps 350° across the opposite side of the head!).
 */
function lerpAzimShortest(aDeg: number, bDeg: number, t: number): number {
  const a = normAzim(aDeg);
  const b = normAzim(bDeg);
  let diff = ((b - a + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return normAzim(a + diff * t);
}

/**
 * Back-of-head geodesic interpolation: maps angles into [0, 360) where 0°/360° is the FRONT FACE (+Z)
 * and 180° is the BACK OF THE HEAD (-Z), guaranteeing that gathered locks NEVER sweep across the eyes/face!
 */
function lerpAzimAroundBack(aDeg: number, bDeg: number, t: number): number {
  const a360 = ((aDeg % 360) + 360) % 360;
  const b360 = ((bDeg % 360) + 360) % 360;
  const interp = a360 + (b360 - a360) * t;
  return normAzim(interp);
}

/**
 * SINGLE SOURCE OF TRUTH — Pro Sculpted Anime Head Surface (Demon Slayer / BOOTH / VRChat proportions).
 * Shared directly by `buildSculptedAnimeHeadGeometry` in `models3d.ts` and all 18 volumetric hairstyles here!
 *
 * Proportions (centered at y = +0.02 in `headGroup`):
 * - Compact hair-ready cranium (rBase = 0.202, sleek temples x = ±0.173m, H/W ≈ 1.20)
 * - C1-smooth flat-curved anime forehead & eye plane (zFront ≈ +0.173m) so bangs drape cleanly with zero bulging
 * - Soft youthful anime cheekbones tapering cleanly into a smoothly squared anime jaw & chin
 * - Tucked sub-occipital nape curving cleanly into the neck so short crops, buns & ponytails hug naturally
 * - `animeHeadOutlineGeo` sits at `extraThickness = +0.0065`.
 */
export function getAnatomicalHeadSurfacePoint(
  dx: number,
  dy: number,
  dz: number,
  extraThickness = 0.0
): [number, number, number] {
  const rBase = 0.202 + extraThickness;
  const absDx = Math.abs(dx);
  const absNy = Math.max(0, -dy);

  // C1-smooth transitions (zero sharp creases at dy=0 or dz=0!)
  const frontW = THREE.MathUtils.smoothstep(dz, -0.28, 0.28);
  const lowerW = THREE.MathUtils.smoothstep(-dy, -0.08, 0.08);

  // 1) Lateral Width Profile (sleek temples -> soft cheeks -> balanced gently-tapered soft-square anime chin)
  const upperX = 0.855 - 0.038 * dy * dy;
  const cheekFullness =
    Math.exp(-Math.pow((absNy - 0.25) / 0.17, 2)) * 0.026 * frontW * (0.4 + 0.6 * absDx);
  const jawBase = 0.855 - 0.16 * THREE.MathUtils.smoothstep(absNy, 0.10, 0.88);
  // Subtle rounded-square chin corner support (softer and slimmer than boxy, never pinched to a needle)
  const softSquareChinBoost =
    THREE.MathUtils.smoothstep(absNy, 0.56, 0.94) *
    (0.06 + 0.04 * frontW) *
    (0.55 + 0.45 * THREE.MathUtils.smoothstep(absDx, 0.08, 0.48));
  const xScale = THREE.MathUtils.lerp(
    upperX,
    jawBase + cheekFullness + softSquareChinBoost,
    lowerW
  );

  // 2) Vertical Height Profile (balanced cranium + graceful slightly-tapered rounded-square chin + tucked nape)
  const yScale = THREE.MathUtils.lerp(1.035, 0.985, lowerW);
  const chinSoftCurveDrop =
    THREE.MathUtils.smoothstep(absNy, 0.48, 0.94) *
    0.020 *
    rBase *
    frontW *
    THREE.MathUtils.smoothstep(absDx, 0.56, 0.08);
  const chinPoleSoftFlat =
    THREE.MathUtils.smoothstep(absNy, 0.86, 1.0) *
    0.008 *
    rBase *
    (0.5 + 0.5 * frontW);
  const napeLift =
    THREE.MathUtils.smoothstep(absNy, 0.34, 0.95) * 0.048 * rBase * (1.0 - frontW);

  // 3) Depth Profile (flat-curved anime face/forehead plane + rounded occiput + tucked nape)
  const zFrontUpper = 0.855 + 0.036 * THREE.MathUtils.smoothstep(dy, 0.30, 0.86);
  const zFrontLower = 0.855 - 0.17 * THREE.MathUtils.smoothstep(absNy, 0.05, 0.88);
  const zFront = THREE.MathUtils.lerp(zFrontUpper, zFrontLower, lowerW);

  const occiputCurve = 0.020 * Math.exp(-Math.pow((dy - 0.24) / 0.34, 2));
  const zBackUpper = 0.955 + occiputCurve;
  const zBackLower = 0.955 - 0.53 * THREE.MathUtils.smoothstep(absNy, 0.05, 0.95);
  const zBack = THREE.MathUtils.lerp(zBackUpper, zBackLower, lowerW);

  const zScale = THREE.MathUtils.lerp(zBack, zFront, frontW);

  // Clean gentle forward anime chin contour
  const chinPlateau = THREE.MathUtils.smoothstep(absDx, 0.56, 0.12);
  const chinForward =
    THREE.MathUtils.smoothstep(absNy, 0.54, 0.94) *
    0.017 *
    rBase *
    chinPlateau *
    Math.max(0, dz);

  const x = dx * rBase * xScale;
  const y = 0.02 + dy * rBase * yScale - chinSoftCurveDrop + chinPoleSoftFlat + napeLift;
  const z = dz * rBase * zScale + chinForward;

  return [x, y, z];
}

/**
 * Converts spherical cranial coordinates (azimDeg: 0 = +Z front, +90 = +X viewer-right, ±180 = -Z back;
 * elevDeg: +90 = top crown apex, +35 = forehead hairline, +18 = eyebrows, 0 = eyes/ears, -40 = nape)
 * into snug anatomical head-space coordinates.
 */
function scalpPt(
  azimDeg: number,
  elevDeg: number,
  lift = 0.014,
  dropY = 0.0,
  pushOutXZ = 0.0
): [number, number, number] {
  const az = THREE.MathUtils.degToRad(azimDeg);
  const el = THREE.MathUtils.degToRad(elevDeg);
  const cosEl = Math.cos(el);
  const dx = cosEl * Math.sin(az);
  const dy = Math.sin(el);
  const dz = cosEl * Math.cos(az);
  const [hx, hy, hz] = getAnatomicalHeadSurfacePoint(dx, dy, dz, lift);
  const lenXZ = Math.hypot(hx, hz) || 1;
  return [
    hx + (hx / lenXZ) * pushOutXZ,
    hy + dropY,
    hz + (hz / lenXZ) * pushOutXZ,
  ];
}

interface ScalpStep {
  azim: number;
  elev: number;
  lift: number;
  dropY?: number;
  pushOut?: number;
}

function flowLock(
  steps: ScalpStep[],
  opts: Omit<HairStrandSpec, 'pts' | 'rootNormalHint'>
): HairStrandSpec {
  const pts = steps.map((s) =>
    scalpPt(s.azim, s.elev, s.lift, s.dropY ?? 0, s.pushOut ?? 0)
  );
  const first = steps[0];
  const az = THREE.MathUtils.degToRad(first.azim);
  const el = THREE.MathUtils.degToRad(first.elev);
  const cosEl = Math.cos(el);
  return {
    ...opts,
    pts,
    rootNormalHint: [cosEl * Math.sin(az), Math.sin(el), cosEl * Math.cos(az)],
  };
}

function mirrorLock(s: HairStrandSpec): HairStrandSpec {
  let mirroredRegion = s.region;
  if (s.region) {
    if (s.region.endsWith('L')) mirroredRegion = (s.region.slice(0, -1) + 'R') as HairRegionBucketId;
    else if (s.region.endsWith('R')) mirroredRegion = (s.region.slice(0, -1) + 'L') as HairRegionBucketId;
  }
  return {
    ...s,
    region: mirroredRegion,
    twist: s.twist ? -s.twist : undefined,
    waveAmp: s.waveAmp ? -s.waveAmp : undefined,
    hookX: s.hookX ? -s.hookX : undefined,
    pts: s.pts.map(([x, y, z]) => [-x, y, z] as [number, number, number]),
    rootNormalHint: s.rootNormalHint
      ? [-s.rootNormalHint[0], s.rootNormalHint[1], s.rootNormalHint[2]]
      : undefined,
    normalCenter: s.normalCenter
      ? [-s.normalCenter[0], s.normalCenter[1], s.normalCenter[2]]
      : undefined,
  };
}

function symLock(s: HairStrandSpec): [HairStrandSpec, HairStrandSpec] {
  return [s, mirrorLock(s)];
}

/**
 * LAYER 1 BUILDER — SNUG, POLE-SAFE, FACE-SAFE 360° CRANIAL VOLUMETRIC SHINGLE FOUNDATION
 *
 * Mathematically verified against all 6 geometry bugs:
 * - Uses smooth Cartesian apex dome arcs (NO pole hairpin twist!)
 * - Uses `lerpAzimAroundBack` for all gather modes (NO locks ever shoot across the face/eyes!)
 * - Downward bangs styles start cleanly from the top crown down to the hairline (NO 180° forehead U-turn!)
 * - Locks over the ear zone clear the ear pinna smoothly (`clearEars: true`)
 */
interface CranialFoundationOpts {
  profile: VolumetricProfile;
  tipShape?: TipShape;
  flow: 'back' | 'down' | 'radial' | 'gather_back' | 'gather_high' | 'gather_right' | 'gather_twin';
  crownFit?: number;
  backLength?: number;
  sideLength?: number;
  flareOut?: number;
  hookN?: number;
  tipStart?: number;
  tipEnd?: number;
  waveAmp?: number;
  waveFreq?: number;
  frontClearAzim?: number;
  hairlineElev?: number;
  napeDrop?: number;
  clearEars?: boolean;
  /** Trims Layer 1 cranial foundation cleanly above and behind the ear pinna so ears stay visible on short cuts */
  earClearCutout?: boolean;
}

function buildSnugCranialFoundation(opts: CranialFoundationOpts): HairStrandSpec[] {
  const out: HairStrandSpec[] = [];
  const fit = opts.crownFit ?? 0.020;
  const backLen = opts.backLength ?? 0.11;
  const sideLen = opts.sideLength ?? 0.09;
  const flare = opts.flareOut ?? 0.020;
  const hookN = opts.hookN ?? 0.014;
  const frontClear = opts.frontClearAzim ?? 36;
  const hairlineEl = opts.hairlineElev ?? 34;
  const napeDrop = opts.napeDrop ?? -0.065;
  const isGather =
    opts.flow === 'gather_back' ||
    opts.flow === 'gather_high' ||
    opts.flow === 'gather_right' ||
    opts.flow === 'gather_twin';

  // Helper to resolve gather destination azimuth cleanly per hemisphere
  const getGatherTargetAz = (az: number): number => {
    if (opts.flow === 'gather_right') return 108;
    if (opts.flow === 'gather_twin') return az >= 0 ? 116 : -116;
    return az >= 0 ? 176 : -176;
  };
  const getGatherTargetEl = (): number => {
    if (opts.flow === 'gather_high') return 36;
    if (opts.flow === 'gather_twin') return 15;
    if (opts.flow === 'gather_right') return 16;
    return 4;
  };

  // 1A) POLE-SAFE TOP CROWN CAP STRIPS (7 smooth front-to-back arched volumetric strips sealing the entire top apex!)
  // Uses smooth longitudinal front-to-back arcs computed from getAnatomicalHeadSurfacePoint (ZERO pole singularity!)
  const topOffsetsX = [-0.098, -0.066, -0.033, 0.0, 0.033, 0.066, 0.098];
  topOffsetsX.forEach((ox, i) => {
    const absOx = Math.abs(ox);
    const normX = ox / 0.175;
    const pFront = getAnatomicalHeadSurfacePoint(normX * 0.65, Math.sqrt(Math.max(0.15, 0.60 - normX * normX * 0.35)), 0.64, fit * 0.72);
    const pMid1 = getAnatomicalHeadSurfacePoint(normX * 0.62, Math.sqrt(Math.max(0.25, 0.96 - normX * normX * 0.38)), 0.22, fit * 1.06);
    const pMid2 = getAnatomicalHeadSurfacePoint(normX * 0.62, Math.sqrt(Math.max(0.25, 0.88 - normX * normX * 0.38)), -0.34, fit * 1.04);
    const pBack = getAnatomicalHeadSurfacePoint(normX * 0.64, Math.sqrt(Math.max(0.12, 0.45 - normX * normX * 0.32)), -0.74, fit * 0.94);

    // For gather_right / gather_twin, gently curve rear end toward tie anchor
    const endX =
      opts.flow === 'gather_right'
        ? THREE.MathUtils.lerp(pBack[0], 0.138, 0.55)
        : opts.flow === 'gather_twin'
        ? ox >= 0
          ? THREE.MathUtils.lerp(pBack[0], 0.138, 0.45)
          : THREE.MathUtils.lerp(pBack[0], -0.138, 0.45)
        : pBack[0] * (isGather ? 0.55 : 1.04);

    const midFlareY = isGather ? 0.002 : 0.008 * (1 - absOx * 4.0);
    out.push({
      pts: [
        [pFront[0], pFront[1], pFront[2]],
        [pMid1[0], pMid1[1] + midFlareY, pMid1[2]],
        [THREE.MathUtils.lerp(pMid2[0], endX, 0.42), pMid2[1] + midFlareY * 0.6, pMid2[2]],
        [endX, pBack[1], pBack[2] - (isGather ? 0.0 : flare * 0.35)],
      ],
      width: 0.086,
      depth: 0.032,
      profile: opts.profile,
      tipShape: isGather ? 'rounded' : opts.tipShape ?? 'flame_hook',
      layer: 1,
      region: 'rigidBase',
      shadeMul: 0.87 + (i % 3) * 0.035,
      hookN: isGather ? 0.0 : hookN * 0.45,
      tipStart: opts.tipStart ?? 0.52,
      tipEnd: opts.tipEnd ?? 0.96,
      mobility: 0,
      outline: false,
      rootNormalHint: [ox * 2.2, 1.0, 0.35],
    });
  });

  // 1B) CONTINUOUS FOREHEAD-TO-TEMPLE HAIRLINE SEAL COLLAR (11 locks INCLUDING center az = 0!)
  // Zero gap at center forehead, zero 180° hairpin turns, and back-of-head geodesic routing!
  const hairlineAzims = [-66, -52, -38, -24, -12, 0, 12, 24, 38, 52, 66];
  hairlineAzims.forEach((az, i) => {
    const absAz = Math.abs(az);
    const sign = az === 0 ? 1 : Math.sign(az);
    const startEl = hairlineEl - absAz * 0.20;

    if (opts.flow === 'down' && absAz < frontClear) {
      // MONOTONIC TOP-TO-FOREHEAD SEAL (no 180° U-turn!): smoothly descends from upper crown to hairline
      out.push(
        flowLock(
          [
            { azim: az * 0.82, elev: 72, lift: fit * 0.72 },
            { azim: az * 0.92, elev: 56, lift: fit * 0.96 },
            { azim: az, elev: 40, lift: fit * 0.94 },
            { azim: az, elev: Math.max(19, startEl - 8), lift: fit * 0.78, pushOut: 0.005 },
          ],
          {
            width: 0.092,
            depth: 0.030,
            profile: opts.profile,
            tipShape: 'rounded',
            layer: 1,
            region: 'rigidBase',
            shadeMul: 0.85 + (i % 2) * 0.03,
            tipStart: opts.tipStart ?? 0.65,
            tipEnd: opts.tipEnd ?? 0.98,
            mobility: 0,
            outline: false,
          }
        )
      );
    } else if (absAz <= 14) {
      // Center-front swept-back locks pass cleanly OVER the top crown (never swerving sideways over an ear!)
      const sideBias = az * 0.0020;
      const targetX = opts.flow === 'gather_right' ? 0.055 : sideBias;
      const pTop = getAnatomicalHeadSurfacePoint(targetX * 2.2, 0.98, -0.10, fit * 1.15);
      const pRear = getAnatomicalHeadSurfacePoint(targetX * 2.8, 0.68, -0.72, fit * 0.96);
      out.push({
        pts: [
          scalpPt(az, startEl, 0.006),
          scalpPt(az, startEl + 22, fit * 1.05, 0, 0.005),
          [targetX * 0.6, pTop[1], pTop[2]],
          [targetX, pRear[1], pRear[2] - (isGather ? 0.0 : flare * 0.3)],
        ],
        width: 0.090,
        depth: 0.032,
        profile: opts.profile,
        tipShape: isGather ? 'rounded' : opts.tipShape ?? 'flame_hook',
        layer: 1,
        region: 'rigidBase',
        shadeMul: 0.88 + (i % 2) * 0.03,
        hookN: isGather ? 0.0 : hookN * 0.55,
        tipStart: opts.tipStart ?? 0.44,
        tipEnd: opts.tipEnd ?? 0.94,
        mobility: 0,
        outline: false,
        rootNormalHint: [Math.sin(THREE.MathUtils.degToRad(az)), 0.75, 0.65],
      });
    } else {
      const targetAz = isGather
        ? getGatherTargetAz(az)
        : normAzim(sign * Math.min(166, absAz + 54));
      const targetEl = isGather ? getGatherTargetEl() + 8 : Math.max(16, 36 - absAz * 0.16);
      const midAz1 = isGather
        ? lerpAzimAroundBack(az, targetAz, 0.34)
        : lerpAzimShortest(az, targetAz, 0.34);
      const midAz2 = isGather
        ? lerpAzimAroundBack(az, targetAz, 0.72)
        : lerpAzimShortest(az, targetAz, 0.72);
      out.push(
        flowLock(
          [
            { azim: az, elev: startEl, lift: 0.006 },
            { azim: midAz1, elev: Math.min(72, startEl + 20), lift: fit * 1.04, pushOut: 0.005 },
            { azim: midAz2, elev: Math.max(targetEl + 14, 46 - absAz * 0.12), lift: fit * 1.06, pushOut: isGather ? 0.003 : flare * 0.45 },
            { azim: targetAz, elev: targetEl, lift: fit * 0.88, pushOut: isGather ? 0.0 : flare * 0.78 },
          ],
          {
            width: 0.102,
            depth: 0.032,
            profile: opts.profile,
            tipShape: isGather ? 'rounded' : opts.tipShape ?? 'flame_hook',
            layer: 1,
            region: 'rigidBase',
            shadeMul: 0.86 + (i % 3) * 0.035,
            hookN: isGather ? 0.0 : hookN * 0.65,
            tipStart: opts.tipStart ?? 0.44,
            tipEnd: opts.tipEnd ?? 0.94,
            mobility: 0,
            outline: false,
            clearEars: opts.clearEars,
          }
        )
      );
    }
  });

  // 1C) UPPER-TO-MID CRANIAL 360° SHINGLE BELT (18 wide overlapping locks wrapping temples, sides & upper back)
  // Zero diverging curtain splits & 6-point geodesic routing for gathered styles!
  const upperCount = 18;
  for (let i = 0; i < upperCount; i++) {
    const t = i / (upperCount - 1);
    const az = THREE.MathUtils.lerp(-174, 174, t);
    const absAz = Math.abs(az);
    if (absAz < frontClear) continue;

    const isSide = absAz < 114;

    if (isGather) {
      const targetAz = getGatherTargetAz(az);
      const targetEl = getGatherTargetEl();
      const midEl = Math.min(26, targetEl + 8);
      out.push(
        flowLock(
          [
            { azim: az, elev: 68, lift: 0.012 },
            { azim: lerpAzimAroundBack(az, targetAz, 0.20), elev: 50, lift: fit * 1.05 },
            { azim: lerpAzimAroundBack(az, targetAz, 0.42), elev: 32, lift: fit * 1.04 },
            { azim: lerpAzimAroundBack(az, targetAz, 0.64), elev: midEl, lift: fit * 0.98 },
            { azim: lerpAzimAroundBack(az, targetAz, 0.84), elev: THREE.MathUtils.lerp(midEl, targetEl + 4, 0.6), lift: fit * 0.88 },
            { azim: targetAz, elev: targetEl, lift: fit * 0.72 },
          ],
          {
            width: 0.126,
            depth: 0.034,
            profile: opts.profile,
            tipShape: 'rounded',
            layer: 1,
            region: 'rigidBase',
            shadeMul: 0.85 + (i % 3) * 0.035,
            mobility: 0,
            outline: false,
            clearEars: opts.clearEars,
          }
        )
      );
    } else {
      const subtleDrift = Math.sin(t * Math.PI * 2) * 1.5;
      if (opts.earClearCutout && absAz > 79 && absAz < 106) {
        // Trim cleanly right at the upper ear arch (ear spans ~84°..104°, elev -21°..+5°) with zero temple gap
        out.push(
          flowLock(
            [
              { azim: az, elev: 70, lift: 0.012 },
              { azim: normAzim(az + subtleDrift * 0.4), elev: 46, lift: fit * 1.04, pushOut: flare * 0.18 },
              { azim: normAzim(az + subtleDrift * 0.8), elev: 24, lift: fit * 0.98, pushOut: flare * 0.28 },
              { azim: normAzim(az + subtleDrift), elev: 8, lift: fit * 0.84, pushOut: flare * 0.26 },
            ],
            {
              width: 0.124,
              depth: 0.032,
              profile: opts.profile,
              tipShape: 'rounded',
              layer: 1,
              region: 'rigidBase',
              shadeMul: 0.85 + (i % 3) * 0.035,
              tipStart: 0.62,
              tipEnd: 0.98,
              mobility: 0,
              outline: false,
            }
          )
        );
      } else {
        const lockDrop = isSide ? sideLen : backLen;
        out.push(
          flowLock(
            [
              { azim: az, elev: 70, lift: 0.012 },
              { azim: normAzim(az + subtleDrift * 0.5), elev: 40, lift: fit * 1.06, pushOut: flare * 0.24 },
              { azim: normAzim(az + subtleDrift), elev: 12, lift: fit * 1.00, pushOut: flare * 0.56, dropY: -lockDrop * 0.28 },
              { azim: normAzim(az + subtleDrift), elev: -14, lift: fit * 0.92, pushOut: flare * 0.88, dropY: -lockDrop * 0.72 },
            ],
            {
              width: 0.126,
              depth: 0.034,
              profile: opts.profile,
              tipShape: opts.tipShape ?? 'flame_hook',
              layer: 1,
              region: 'rigidBase',
              shadeMul: 0.85 + (i % 3) * 0.035,
              waveAmp: opts.waveAmp ? opts.waveAmp * 0.7 : undefined,
              waveFreq: opts.waveFreq,
              hookN: hookN * 0.70,
              tipStart: opts.tipStart ?? 0.46,
              tipEnd: opts.tipEnd ?? 0.94,
              mobility: 0,
              outline: false,
              clearEars: opts.clearEars,
            }
          )
        );
      }
    }
  }

  // 1D) LOWER OCCIPITAL, BEHIND-EAR & NAPE HUGGING SKIRT (18 overlapping locks sealing ears-to-nape 100%)
  const napeCount = 18;
  for (let i = 0; i < napeCount; i++) {
    const t = i / (napeCount - 1);
    const az = THREE.MathUtils.lerp(-174, 174, t);
    const absAz = Math.abs(az);
    if (absAz < (isGather ? 64 : 70)) continue;

    if (isGather) {
      const targetAz = getGatherTargetAz(az);
      const targetEl = getGatherTargetEl();
      const skipOverEar = opts.earClearCutout && absAz < 107;
      if (!skipOverEar) {
        const startEl = absAz < 104 ? -24 : -36;
        const midEl1 = absAz < 104 ? -12 : -20;
        const midEl2 = THREE.MathUtils.lerp(2, targetEl, 0.35);
        const midEl3 = THREE.MathUtils.lerp(8, targetEl, 0.72);
        out.push(
          flowLock(
            [
              { azim: az, elev: startEl, lift: 0.011 },
              { azim: lerpAzimAroundBack(az, targetAz, 0.14), elev: midEl1, lift: fit * 0.96 },
              { azim: lerpAzimAroundBack(az, targetAz, 0.34), elev: midEl2, lift: fit * 0.98 },
              { azim: lerpAzimAroundBack(az, targetAz, 0.58), elev: midEl3, lift: fit * 0.94 },
              { azim: lerpAzimAroundBack(az, targetAz, 0.82), elev: targetEl - 2, lift: fit * 0.84 },
              { azim: targetAz, elev: targetEl + 2, lift: fit * 0.68 },
            ],
            {
              width: 0.130,
              depth: 0.034,
              profile: opts.profile,
              tipShape: 'rounded',
              layer: 1,
              region: 'rigidBase',
              shadeMul: 0.82 + (i % 2) * 0.035,
              mobility: 0,
              outline: false,
              clearEars: opts.clearEars,
            }
          )
        );
      }

      // Dedicated behind-ear / supra-ear equator bridging lock for side/mid-band coverage on high-gather styles
      if (absAz >= 64 && absAz <= 120) {
        const eqStartEl = opts.earClearCutout && absAz < 107 ? 9 : 4;
        const eqMidEl1 = opts.earClearCutout && absAz < 107 ? 17 : 8;
        out.push(
          flowLock(
            [
              { azim: az, elev: eqStartEl, lift: 0.012 },
              { azim: lerpAzimAroundBack(az, targetAz, 0.24), elev: eqMidEl1, lift: fit * 0.98 },
              { azim: lerpAzimAroundBack(az, targetAz, 0.54), elev: THREE.MathUtils.lerp(eqMidEl1 + 4, targetEl, 0.5), lift: fit * 0.94 },
              { azim: lerpAzimAroundBack(az, targetAz, 0.80), elev: targetEl - 1, lift: fit * 0.84 },
              { azim: targetAz, elev: targetEl, lift: fit * 0.68 },
            ],
            {
              width: 0.124,
              depth: 0.032,
              profile: opts.profile,
              tipShape: 'rounded',
              layer: 1,
              region: 'rigidBase',
              shadeMul: 0.84 + (i % 2) * 0.03,
              mobility: 0,
              outline: false,
              clearEars: opts.clearEars,
            }
          )
        );
      }
    } else {
      if (opts.earClearCutout && absAz < 108) continue;
      const subtleDrift = Math.sin(t * Math.PI * 2) * 1.2;
      out.push(
        flowLock(
          [
            { azim: az, elev: 16, lift: 0.012 },
            { azim: normAzim(az + subtleDrift * 0.5), elev: -8, lift: fit * 0.96, pushOut: flare * 0.28 },
            { azim: normAzim(az + subtleDrift), elev: -26, lift: fit * 0.88, pushOut: flare * 0.62, dropY: napeDrop * 0.52 },
            { azim: normAzim(az + subtleDrift), elev: -40, lift: fit * 0.80, pushOut: flare * 0.94, dropY: napeDrop },
          ],
          {
            width: 0.124,
            depth: 0.034,
            profile: opts.profile,
            tipShape: opts.tipShape ?? 'flame_hook',
            layer: 1,
            region: 'rigidBase',
            shadeMul: 0.82 + (i % 3) * 0.035,
            waveAmp: opts.waveAmp ? opts.waveAmp * 0.75 : undefined,
            waveFreq: opts.waveFreq,
            hookN: hookN * 0.75,
            tipStart: opts.tipStart ?? 0.46,
            tipEnd: opts.tipEnd ?? 0.95,
            mobility: 0,
            outline: false,
            clearEars: opts.clearEars,
          }
        )
      );
    }
  }

  // 1E) CENTER-BACK SEAM SEAL FOR TWIN-TAILS (seals the 180° center-back split cleanly into both ties!)
  if (opts.flow === 'gather_twin') {
    [-1, 1].forEach((side) => {
      const targetAz = side * 116;
      const startAz = side * 179;
      out.push(
        flowLock(
          [
            { azim: startAz, elev: -32, lift: 0.012 },
            { azim: lerpAzimAroundBack(startAz, targetAz, 0.25), elev: -12, lift: fit * 0.98 },
            { azim: lerpAzimAroundBack(startAz, targetAz, 0.55), elev: 4, lift: fit * 0.96 },
            { azim: lerpAzimAroundBack(startAz, targetAz, 0.80), elev: 13, lift: fit * 0.86 },
            { azim: targetAz, elev: 16, lift: fit * 0.72 },
          ],
          {
            width: 0.140,
            depth: 0.034,
            profile: opts.profile,
            tipShape: 'rounded',
            layer: 1,
            region: 'rigidBase',
            shadeMul: 0.85,
            mobility: 0,
            outline: false,
          }
        ),
        flowLock(
          [
            { azim: startAz, elev: 28, lift: 0.014 },
            { azim: lerpAzimAroundBack(startAz, targetAz, 0.35), elev: 22, lift: fit * 1.00 },
            { azim: lerpAzimAroundBack(startAz, targetAz, 0.70), elev: 17, lift: fit * 0.90 },
            { azim: targetAz, elev: 15, lift: fit * 0.72 },
          ],
          {
            width: 0.136,
            depth: 0.034,
            profile: opts.profile,
            tipShape: 'rounded',
            layer: 1,
            region: 'rigidBase',
            shadeMul: 0.87,
            mobility: 0,
            outline: false,
          }
        ),
        flowLock(
          [
            { azim: side * 179, elev: 8, lift: 0.014 },
            { azim: lerpAzimAroundBack(side * 179, targetAz, 0.35), elev: 11, lift: fit * 1.00 },
            { azim: lerpAzimAroundBack(side * 179, targetAz, 0.70), elev: 14, lift: fit * 0.90 },
            { azim: targetAz, elev: 15, lift: fit * 0.72 },
          ],
          {
            width: 0.136,
            depth: 0.034,
            profile: opts.profile,
            tipShape: 'rounded',
            layer: 1,
            region: 'rigidBase',
            shadeMul: 0.86,
            mobility: 0,
            outline: false,
          }
        )
      );
    });
  }

  // 1F) LEFT-BACK SWEEP REINFORCEMENT FOR SIDE-PONYTAIL (guarantees 100% seal across -155°..-95°)
  if (opts.flow === 'gather_right') {
    [-92, -124, -156].forEach((startAz, idx) => {
      out.push(
        flowLock(
          [
            { azim: startAz, elev: -14 + idx * 4, lift: 0.014 },
            { azim: lerpAzimAroundBack(startAz, 108, 0.22), elev: -4 + idx * 4, lift: fit * 1.04 },
            { azim: lerpAzimAroundBack(startAz, 108, 0.48), elev: 4 + idx * 3, lift: fit * 1.04 },
            { azim: lerpAzimAroundBack(startAz, 108, 0.74), elev: 12, lift: fit * 0.94 },
            { azim: 108, elev: 16, lift: fit * 0.74 },
          ],
          {
            width: 0.132,
            depth: 0.034,
            profile: opts.profile,
            tipShape: 'rounded',
            layer: 1,
            region: 'rigidBase',
            shadeMul: 0.85 + (idx % 2) * 0.03,
            mobility: 0,
            outline: false,
            clearEars: opts.clearEars,
          }
        )
      );
    });
    out.push(
      flowLock(
        [
          { azim: -102, elev: 28, lift: 0.016 },
          { azim: lerpAzimAroundBack(-102, 108, 0.28), elev: 26, lift: fit * 1.06 },
          { azim: lerpAzimAroundBack(-102, 108, 0.56), elev: 22, lift: fit * 1.04 },
          { azim: lerpAzimAroundBack(-102, 108, 0.80), elev: 18, lift: fit * 0.94 },
          { azim: 108, elev: 16, lift: fit * 0.74 },
        ],
        {
          width: 0.132,
          depth: 0.034,
          profile: opts.profile,
          tipShape: 'rounded',
          layer: 1,
          region: 'rigidBase',
          shadeMul: 0.88,
          mobility: 0,
          outline: false,
          clearEars: opts.clearEars,
        }
      )
    );
  }

  return out;
}

/**
 * Generates a smooth, non-twisted sculpted 3D coiled bun (Yakaimaki or Samurai Chonmage Topknot).
 * Uses `normalCenter: center` so every coil's outward normal radiates cleanly from the BUN center!
 */
function buildSculptedHairBunLocks(
  center: [number, number, number],
  radiusX: number,
  radiusY: number,
  radiusZ: number,
  tipStart = 0.65
): HairStrandSpec[] {
  const [cx, cy, cz] = center;
  const locks: HairStrandSpec[] = [];
  const coilCount = 8;

  for (let i = 0; i < coilCount; i++) {
    const baseAngle = (i / coilCount) * Math.PI * 2;
    const pts: [number, number, number][] = [];
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const u = s / (steps - 1);
      const ang = baseAngle + u * Math.PI * 1.15;
      const lat = THREE.MathUtils.lerp(-0.68, 0.72, u);
      const rScale = Math.cos(lat * 0.90) * (0.92 + 0.10 * Math.sin(u * Math.PI));
      pts.push([
        cx + Math.cos(ang) * radiusX * rScale,
        cy + Math.sin(lat) * radiusY * 0.92,
        cz + Math.sin(ang) * radiusZ * rScale,
      ]);
    }
    const p0 = pts[0];
    const rHint: [number, number, number] = [p0[0] - cx, p0[1] - cy, p0[2] - cz];
    locks.push({
      pts,
      width: radiusX * 0.68,
      depth: radiusX * 0.40,
      profile: 'booth_coil',
      tipShape: 'rounded',
      layer: i % 2 === 0 ? 2 : 3,
      region: 'rigidBase',
      shadeMul: 0.89 + (i % 3) * 0.05,
      tipStart,
      tipEnd: 1.0,
      mobility: 0,
      outline: i % 2 === 0,
      rootNormalHint: rHint,
      normalCenter: center,
    });
  }
  return locks;
}

/**
 * Generates a snug, multi-lock 3D volumetric cascading ponytail emerging cleanly from a tie anchor.
 * Includes an internal volume core + radially layered teardrop silhouette so ponytails never splay
 * into flat broom-fans and always swing coherently as one unified mass.
 */
function buildVolumetricPonytail(
  rootPos: [number, number, number],
  opts: {
    lockCount: number;
    length: number;
    spreadX: number;
    backArcZ: number;
    width: number;
    depth: number;
    profile: VolumetricProfile;
    tipShape?: TipShape;
    regionL: HairRegionBucketId;
    regionR: HairRegionBucketId;
    waveAmp?: number;
    waveFreq?: number;
    hookN?: number;
    tipStart?: number;
    tipEnd?: number;
    sideBiasX?: number;
    archLift?: number;
  }
): HairStrandSpec[] {
  const [rx, ry, rz] = rootPos;
  const locks: HairStrandSpec[] = [];
  const sideBias = opts.sideBiasX ?? 0;
  const isHighTie = ry > 0.14;
  const archLift = opts.archLift ?? (isHighTie ? 0.056 : 0.016);
  const unifiedAnchor: [number, number, number] = isHighTie
    ? [rx + sideBias * 0.22, ry + archLift * 0.28, rz - opts.backArcZ * 0.34]
    : rootPos;
  const unifiedTStart = isHighTie ? 0.18 : 0.06;

  // 1) Internal Plush Volume Core (2 thick overlapping core strands sealing any central gap)
  const coreCount = opts.length >= 0.30 ? 2 : 1;
  for (let c = 0; c < coreCount; c++) {
    const cFrac = coreCount === 1 ? 0 : c === 0 ? -0.26 : 0.26;
    const cLen = opts.length * 0.88;
    locks.push({
      pts: [
        [rx + cFrac * 0.012, ry - 0.004, rz],
        [rx + sideBias * 0.30 + cFrac * opts.spreadX * 0.34, ry + archLift * 0.72 - cLen * 0.08, rz - opts.backArcZ * 0.62],
        [rx + sideBias * 0.68 + cFrac * opts.spreadX * 0.44, ry - cLen * 0.36, rz - opts.backArcZ * 0.96],
        [rx + sideBias * 0.84 + cFrac * opts.spreadX * 0.38, ry - cLen * 0.72, rz - opts.backArcZ * 0.86],
        [rx + sideBias * 0.92 + cFrac * opts.spreadX * 0.24, ry - cLen, rz - opts.backArcZ * 0.92],
      ],
      width: opts.width * 1.24,
      depth: opts.depth * 1.22,
      profile: opts.profile,
      tipShape: opts.tipShape ?? 'flame_hook',
      layer: 2,
      region: cFrac <= 0 ? opts.regionL : opts.regionR,
      shadeMul: 0.86,
      waveAmp: opts.waveAmp ? opts.waveAmp * 0.55 : undefined,
      waveFreq: opts.waveFreq,
      hookN: (opts.hookN ?? 0.016) * 0.5,
      tipStart: opts.tipStart ?? 0.58,
      tipEnd: opts.tipEnd ?? 0.96,
      mobility: 1.25,
      outline: false,
      rootNormalHint: [sideBias * 0.5 + cFrac * 0.25, 0.28, -1.0],
      bendAnchor: unifiedAnchor,
      bendTStart: unifiedTStart,
    });
  }

  // 2) Radially Layered Outer & Mid Locks (Teardrop/Plume Silhouette: Swell -> Cohesive Taper)
  for (let i = 0; i < opts.lockCount; i++) {
    const frac = opts.lockCount === 1 ? 0 : (i / (opts.lockCount - 1)) * 2 - 1;
    const absF = Math.abs(frac);
    const isOuter = absF > 0.42 || i % 2 === 1;
    const radialAngle = frac * Math.PI * 0.58;
    const tierOffsetZ = isOuter ? -0.022 * Math.cos(radialAngle * 0.5) : 0.012;
    const staggerDrop = i % 3 === 0 ? 1.04 : i % 3 === 1 ? 0.93 : 0.84;
    const lenMul = staggerDrop * (1.0 - absF * 0.16);
    const L = opts.length * lenMul;
    const archMul = isOuter ? 1.0 : 0.65;

    const p0: [number, number, number] = [
      rx + frac * 0.012,
      ry + (isOuter ? 0.008 : -0.006),
      rz,
    ];
    const p1: [number, number, number] = [
      rx + sideBias * 0.34 + frac * opts.spreadX * 0.46,
      ry + archLift * archMul - L * 0.06,
      rz - opts.backArcZ * 0.64 + tierOffsetZ,
    ];
    const p2: [number, number, number] = [
      rx + sideBias * 0.70 + frac * opts.spreadX * 0.84,
      ry + archLift * 0.20 - L * 0.38,
      rz - opts.backArcZ * 1.04 + tierOffsetZ * 1.35,
    ];
    const p3: [number, number, number] = [
      rx + sideBias * 0.88 + frac * opts.spreadX * 0.72,
      ry - L * 0.74,
      rz - opts.backArcZ * 0.92 + tierOffsetZ * 1.4,
    ];
    const p4: [number, number, number] = [
      rx + sideBias * 0.96 + frac * opts.spreadX * 0.48,
      ry - L,
      rz - opts.backArcZ * 0.96 + tierOffsetZ * 1.35,
    ];

    locks.push({
      pts: [p0, p1, p2, p3, p4],
      width: opts.width * (isOuter ? 0.96 : 1.08),
      depth: opts.depth * (isOuter ? 0.94 : 1.08),
      profile: opts.profile,
      tipShape: opts.tipShape ?? 'flame_hook',
      layer: isOuter ? 3 : 2,
      region: frac <= 0 ? opts.regionL : opts.regionR,
      shadeMul: isOuter ? 1.01 + (i % 2) * 0.04 : 0.90,
      waveAmp: opts.waveAmp ? opts.waveAmp * (i % 2 === 0 ? 1 : -0.82) : undefined,
      waveFreq: opts.waveFreq,
      hookN: opts.hookN,
      hookX: -frac * 0.014,
      tipStart: opts.tipStart ?? 0.56,
      tipEnd: opts.tipEnd ?? 0.95,
      mobility: 1.25,
      outline: isOuter,
      rootNormalHint: [sideBias * 0.6 + frac * 0.35, 0.30, -1.0],
      bendAnchor: unifiedAnchor,
      bendTStart: unifiedTStart,
    });
  }
  return locks;
}

// ============================================================================
// 2. HAT ENVELOPE FITTING (Sandogasa & Takugasa Compatibility)
// ============================================================================

interface HatShellEnvelope {
  posX: number;
  posY: number;
  posZ: number;
  cosX: number;
  sinX: number;
  rTop: number;
  rBot: number;
  yTop: number;
  yBot: number;
}

const HAT_SHELL_ENVELOPES: Record<Exclude<HairHatFitStyle, 'none'>, HatShellEnvelope> = {
  sandogasa: {
    posX: 0,
    posY: 0.245,
    posZ: 0.005,
    cosX: Math.cos(-0.11),
    sinX: Math.sin(-0.11),
    rTop: 0.0,
    rBot: 0.43,
    yTop: 0.105,
    yBot: -0.105,
  },
  takugasa: {
    posX: 0,
    posY: 0.228,
    posZ: 0.004,
    cosX: Math.cos(-0.09),
    sinX: Math.sin(-0.09),
    rTop: 0.115,
    rBot: 0.41,
    yTop: 0.065,
    yBot: -0.065,
  },
};

let _hatOutX = 0;
let _hatOutY = 0;
let _hatOutZ = 0;

function clampPointBelowHat(
  x: number,
  y: number,
  z: number,
  hatStyle: HairHatFitStyle,
  margin = 0.016
): boolean {
  if (hatStyle === 'none') {
    _hatOutX = x;
    _hatOutY = y;
    _hatOutZ = z;
    return false;
  }
  const h = HAT_SHELL_ENVELOPES[hatStyle];
  const dx = x - h.posX;
  const dy = y - h.posY;
  const dz = z - h.posZ;
  const yh = dy * h.cosX + dz * h.sinX;
  const zh = -dy * h.sinX + dz * h.cosX;
  const r = Math.hypot(dx, zh);
  const rimBuffer = 0.024;

  if (r > h.rBot + rimBuffer || yh < h.yBot - margin - 0.035) {
    _hatOutX = x;
    _hatOutY = y;
    _hatOutZ = z;
    return false;
  }

  let roofYh: number;
  let effectiveMargin = margin;
  if (r <= h.rTop) {
    roofYh = h.yTop;
  } else if (r <= h.rBot) {
    const slopeT = (r - h.rTop) / Math.max(0.001, h.rBot - h.rTop);
    roofYh = h.yTop - slopeT * (h.yTop - h.yBot);
  } else {
    const rimT = (r - h.rBot) / rimBuffer;
    const smoothFade = 1 - rimT * rimT * (3 - 2 * rimT);
    roofYh = h.yBot;
    effectiveMargin = margin * smoothFade;
  }

  const maxAllowedYh = roofYh - effectiveMargin;
  if (yh <= maxAllowedYh) {
    _hatOutX = x;
    _hatOutY = y;
    _hatOutZ = z;
    return false;
  }

  _hatOutX = h.posX + dx;
  _hatOutY = h.posY + maxAllowedYh * h.cosX - zh * h.sinX;
  _hatOutZ = h.posZ + maxAllowedYh * h.sinX + zh * h.cosX;
  return true;
}

function reshapeStrandForHat(
  spec: HairStrandSpec,
  bp: HairBlueprint,
  hatStyle: HairHatFitStyle
): HairStrandSpec {
  if (hatStyle === 'none') return spec;
  const n = spec.pts.length;
  const root = spec.pts[0];
  const tip = spec.pts[n - 1];
  const mob = spec.mobility ?? 0.6;
  const isPlumeTail =
    (bp.hasHighPonytail || bp.hasTwinTails || bp.hasSidePonytail) &&
    (mob >= 1.1 || (root[1] > 0.13 && root[2] < -0.05 && tip[1] < -0.08));

  const newPts: [number, number, number][] = spec.pts.map((p, idx) => {
    let [px, py, pz] = p;
    const u = n > 1 ? idx / (n - 1) : 0;

    if (isPlumeTail) {
      const dropStrength = Math.pow(1 - u, 1.35);
      if (bp.hasTwinTails) {
        py -= 0.135 * dropStrength;
        if (u <= 0.55) {
          py = Math.min(py, 0.052 - u * 0.11);
          const signX = px < 0 ? -1 : 1;
          px = signX * Math.min(Math.abs(px), 0.255);
          pz = Math.min(pz, -0.108);
        }
      } else if (bp.hasSidePonytail) {
        py -= 0.132 * dropStrength;
        if (u <= 0.55) py = Math.min(py, 0.055 - u * 0.11);
      } else {
        py -= 0.168 * dropStrength;
        if (u <= 0.55) {
          py = Math.min(py, 0.048 - u * 0.12);
          pz = Math.min(pz, -0.194);
        }
      }
    } else {
      if (py > 0.145) {
        py = 0.145 + (py - 0.145) * 0.40;
      }
      const rXZ = Math.hypot(px, pz);
      if (rXZ > 0.185 && py > 0.06) {
        py -= (rXZ - 0.185) * 0.58;
      }
    }

    const cpMargin = 0.018 + spec.depth * 0.90;
    if (clampPointBelowHat(px, py, pz, hatStyle, cpMargin)) {
      px = _hatOutX;
      py = _hatOutY;
      pz = _hatOutZ;
    }
    return [px, py, pz];
  });

  let reshapedAnchor = spec.bendAnchor;
  if (spec.bendAnchor) {
    let [ax, ay, az] = spec.bendAnchor;
    if (isPlumeTail) {
      if (bp.hasTwinTails) {
        ay = Math.min(ay - 0.10, 0.052);
        const signX = ax < 0 ? -1 : 1;
        ax = signX * Math.min(Math.abs(ax), 0.235);
        az = Math.min(az, -0.108);
      } else if (bp.hasSidePonytail) {
        ay = Math.min(ay - 0.10, 0.055);
      } else {
        ay = Math.min(ay - 0.14, 0.044);
        az = Math.min(az, -0.194);
      }
    } else {
      if (ay > 0.145) ay = 0.145 + (ay - 0.145) * 0.40;
      const rXZ = Math.hypot(ax, az);
      if (rXZ > 0.185 && ay > 0.06) ay -= (rXZ - 0.185) * 0.58;
    }
    const aMargin = 0.018 + spec.depth * 0.90;
    if (clampPointBelowHat(ax, ay, az, hatStyle, aMargin)) {
      ax = _hatOutX;
      ay = _hatOutY;
      az = _hatOutZ;
    }
    reshapedAnchor = [ax, ay, az];
  }

  return {
    ...spec,
    pts: newPts,
    bendAnchor: reshapedAnchor,
    waveAmp:
      !isPlumeTail && root[1] > 0.13 && spec.waveAmp !== undefined
        ? spec.waveAmp * 0.55
        : spec.waveAmp,
  };
}

/**
 * Smoothly pushes long-hair vertices outside the anatomical neck, shoulder, and kimono/haori back
 * envelope (`y < -0.17` in `headGroup` coordinates) and optionally clears the 3D outer ears so
 * ZERO locks ever clip through the character's shoulders, back, or ears!
 */
function enforceBodyAndEarClearance(v: THREE.Vector3, clearEars: boolean) {
  // 1) Optional Ear Pinna Clearance (sleek anime ears sit at x = ±0.166, y = -0.006, z = -0.012, outer tip ±0.194)
  if (clearEars && v.y > -0.062 && v.y < 0.052 && v.z > -0.065 && v.z < 0.042) {
    const absX = Math.abs(v.x);
    if (absX > 0.130 && absX < 0.204) {
      const ey = (v.y + 0.006) / 0.055;
      const ez = (v.z + 0.012) / 0.048;
      const earEnv = Math.max(0, 1 - ey * ey - ez * ez);
      if (earEnv > 0) {
        const minX = 0.180 + 0.022 * earEnv;
        if (absX < minX) {
          v.x = Math.sign(v.x || 1) * minX;
        }
      }
    }
  }

  // 2) Smooth Anatomical Torso, Shoulder & Haori Back Clearance (below chin/neck)
  if (v.y < -0.17) {
    const ramp = THREE.MathUtils.smoothstep(-v.y, 0.17, 0.24);
    const torsoCenterZ = -0.025;
    // Shoulder breadth peaks around y = -0.31m (rx = 0.258m), tapering smoothly down to waist (rx = 0.220m)
    const shoulderBell = Math.exp(-Math.pow((v.y + 0.31) / 0.14, 2));
    const rx = 0.218 + 0.046 * shoulderBell;
    const rz = 0.198 + 0.018 * shoulderBell;
    const dz = v.z - torsoCenterZ;
    const nx = v.x / rx;
    const nz = dz / rz;
    const dist = Math.hypot(nx, nz);
    if (dist < 1.0 && dist > 1e-4) {
      const targetScale = 1.0 + (1.03 / dist - 1.0) * ramp;
      v.x *= targetScale;
      v.z = torsoCenterZ + dz * targetScale;
    }
  }
}

// ============================================================================
// 3. BOOTH / VRCHAT SATIN PBR MATERIAL + ANISOTROPIC SILKY SHEEN
// ============================================================================

let cachedSatinAlbedoTex: THREE.CanvasTexture | null = null;
let cachedSatinRoughTex: THREE.CanvasTexture | null = null;
let cachedBoothPlayerMat: THREE.MeshStandardMaterial | null = null;
let cachedBoothNpcMat: THREE.MeshStandardMaterial | null = null;
let cachedCreviceCoreMat: THREE.MeshStandardMaterial | null = null;
let cachedOrnaments: {
  gold: THREE.MeshStandardMaterial;
  wing: THREE.MeshStandardMaterial;
  crimson: THREE.MeshStandardMaterial;
  silver: THREE.MeshStandardMaterial;
  gem: THREE.MeshStandardMaterial;
} | null = null;

function getBoothSatinTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  if (cachedSatinAlbedoTex && cachedSatinRoughTex) {
    return { map: cachedSatinAlbedoTex, roughnessMap: cachedSatinRoughTex };
  }

  const size = 256;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d')!;

  const grad = cCtx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, '#c4c7d0');
  grad.addColorStop(0.16, '#e2e5ed');
  grad.addColorStop(0.36, '#f5f6fa');
  grad.addColorStop(0.50, '#ffffff');
  grad.addColorStop(0.64, '#f5f6fa');
  grad.addColorStop(0.84, '#e2e5ed');
  grad.addColorStop(1.0, '#c4c7d0');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 9; i++) {
    const x = (i + 0.5) * (size / 9);
    const flute = cCtx.createLinearGradient(x - 10, 0, x + 10, 0);
    flute.addColorStop(0, 'rgba(20, 20, 32, 0)');
    flute.addColorStop(0.5, i % 2 === 0 ? 'rgba(255, 255, 255, 0.10)' : 'rgba(16, 12, 24, 0.08)');
    flute.addColorStop(1, 'rgba(20, 20, 32, 0)');
    cCtx.fillStyle = flute;
    cCtx.fillRect(x - 10, 0, 20, size);
  }

  const rootAO = cCtx.createLinearGradient(0, 0, 0, size * 0.20);
  rootAO.addColorStop(0, 'rgba(10, 6, 12, 0.34)');
  rootAO.addColorStop(1, 'rgba(10, 6, 12, 0)');
  cCtx.fillStyle = rootAO;
  cCtx.fillRect(0, 0, size, size * 0.20);

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = 'rgb(122, 122, 122)';
  rCtx.fillRect(0, 0, size, size);

  const rGrad = rCtx.createLinearGradient(0, 0, size, 0);
  rGrad.addColorStop(0.0, 'rgba(168, 168, 168, 0.45)');
  rGrad.addColorStop(0.5, 'rgba(92, 92, 92, 0.55)');
  rGrad.addColorStop(1.0, 'rgba(168, 168, 168, 0.45)');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, size, size);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.needsUpdate = true;

  cachedSatinAlbedoTex = map;
  cachedSatinRoughTex = roughnessMap;
  return { map, roughnessMap };
}

function getBoothHairMaterial(isNpc: boolean): THREE.MeshStandardMaterial {
  const { map, roughnessMap } = getBoothSatinTextures();

  if (isNpc) {
    if (cachedBoothNpcMat) return cachedBoothNpcMat;
    cachedBoothNpcMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map,
      roughnessMap,
      roughness: 0.90,
      metalness: 0.0,
      vertexColors: true,
      side: THREE.FrontSide,
    });
    cachedBoothNpcMat.userData.isSharedSingleton = true;
    return cachedBoothNpcMat;
  }

  if (cachedBoothPlayerMat) return cachedBoothPlayerMat;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    roughnessMap,
    roughness: 0.86,
    metalness: 0.0,
    vertexColors: true,
    side: THREE.FrontSide,
  });

  mat.customProgramCacheKey = () => 'booth_satin_volumetric_hair_v5';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vBoothHairUv;
        varying vec3 vBoothViewDir;`
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vBoothHairUv = uv;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vBoothViewDir = -mvPosition.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vBoothHairUv;
        varying vec3 vBoothViewDir;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
        // BOOTH/VRChat Satin Anisotropic Sheen + Soft Silhouette Rim + Rich Pigment Preservation
        vec3 bN = normalize(vNormal);
        vec3 bV = normalize(vBoothViewDir);
        float ndotv = clamp(dot(bN, bV), 0.0, 1.0);
        float waveShift = sin(vBoothHairUv.x * 12.56637) * 0.024 + cos(vBoothHairUv.x * 6.28318) * 0.014;
        float band1 = exp(-pow((vBoothHairUv.y - (0.34 + waveShift)) / 0.11, 2.0));
        float band2 = exp(-pow((vBoothHairUv.y - (0.64 - waveShift * 0.7)) / 0.15, 2.0)) * 0.44;
        float satinFacing = pow(ndotv, 1.25) * smoothstep(0.06, 0.24, vBoothHairUv.y) * smoothstep(0.98, 0.76, vBoothHairUv.y);
        float satinBoost = (band1 + band2) * satinFacing * 0.24;
        vec3 satinTint = mix(gl_FragColor.rgb * 1.55 + vec3(0.07), vec3(0.98, 0.96, 1.0), 0.28);
        float fresnelRim = pow(1.0 - ndotv, 2.6) * 0.16;
        gl_FragColor.rgb = min(vec3(1.0), gl_FragColor.rgb * 1.06 + satinTint * satinBoost + (gl_FragColor.rgb + vec3(0.035)) * fresnelRim);
        #include <dithering_fragment>
        `
      );
  };

  cachedBoothPlayerMat = mat;
  return mat;
}

function getHiddenCreviceCoreMaterial(): THREE.MeshStandardMaterial {
  if (cachedCreviceCoreMat) return cachedCreviceCoreMat;
  cachedCreviceCoreMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.0,
    vertexColors: true,
    side: THREE.FrontSide,
  });
  cachedCreviceCoreMat.userData.isSharedSingleton = true;
  return cachedCreviceCoreMat;
}

function getOrnaments(): NonNullable<typeof cachedOrnaments> {
  if (cachedOrnaments) return cachedOrnaments;
  cachedOrnaments = {
    gold: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.65 }),
    wing: new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.36, metalness: 0.14 }),
    crimson: new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.42, metalness: 0.08 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.78 }),
    gem: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.35,
    }),
  };
  cachedOrnaments.gold.userData.isSharedSingleton = true;
  cachedOrnaments.wing.userData.isSharedSingleton = true;
  cachedOrnaments.crimson.userData.isSharedSingleton = true;
  cachedOrnaments.silver.userData.isSharedSingleton = true;
  cachedOrnaments.gem.userData.isSharedSingleton = true;
  return cachedOrnaments;
}

// ============================================================================
// 4. HIDDEN INTERNAL CREVICE-SHADOW CORE (STRICTLY BURIED UNDER LAYER 1!)
// ============================================================================

function buildHiddenCreviceShadowCore(
  bp: HairBlueprint,
  baseColorHex: string,
  hatStyle: HairHatFitStyle
): THREE.BufferGeometry {
  const segU = 32;
  const segV = 20;
  const ringCols = segU + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const isCutout: boolean[] = [];

  const deepRootCol = new THREE.Color(baseColorHex || '#1a1016').multiplyScalar(0.32);

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const phi = 0.008 + v * Math.PI * 0.72;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = (u - 0.5) * Math.PI * 2;
      const dx = sinPhi * Math.sin(theta);
      const dy = cosPhi;
      const dz = sinPhi * Math.cos(theta);
      const absDx = Math.abs(dx);

      // Calibrated right behind the hairline locks (elev ~35° -> sin(35°) ≈ 0.573)
      // so peach skin NEVER leaks through hairline seams while core stays hidden beneath Layer 1!
      let hairlineDy = 0.59 - 0.19 * Math.pow(absDx, 1.4);
      if (bp.linerMode === 'bangs_full') {
        hairlineDy = 0.50 - 0.15 * Math.pow(absDx, 1.35);
      }

      const inFrontFace = dz > 0.22 && absDx < 0.87 && dy < hairlineDy;
      const inLowerJaw = dz > -0.02 && dy < -0.10;
      const inEarPinna = absDx > 0.88 && Math.abs(dz) < 0.16 && dy < 0.08 && dy > -0.18;
      isCutout.push(inFrontFace || inLowerJaw || inEarPinna);

      let [px, py, pz] = getAnatomicalHeadSurfacePoint(dx, dy, dz, 0.0076);
      if (hatStyle !== 'none' && clampPointBelowHat(px, py, pz, hatStyle, 0.022)) {
        px = _hatOutX;
        py = _hatOutY;
        pz = _hatOutZ;
      }

      positions.push(px, py, pz);
      uvs.push(u, v);
      colors.push(deepRootCol.r, deepRootCol.g, deepRootCol.b);
    }
  }

  const indices: number[] = [];
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * ringCols + iu;
      const b = a + 1;
      const c = (iv + 1) * ringCols + iu;
      const d = c + 1;
      if (isCutout[a] || isCutout[b] || isCutout[c] || isCutout[d]) continue;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 5. WATERTIGHT CLOSED 3D VOLUMETRIC LOCK LOFT ENGINE (SINGULARITY-FREE!)
// ============================================================================

interface ProfilePoint {
  x: number;
  n: number;
  u: number;
  shade: number;
}

function getClosedCrossSection(profile: VolumetricProfile, lowDetail: boolean): ProfilePoint[] {
  if (lowDetail) {
    switch (profile) {
      case 'booth_chisel':
        return [
          { x: 0.0, n: 0.62, u: 0.50, shade: 1.05 },
          { x: 0.46, n: 0.30, u: 0.85, shade: 0.92 },
          { x: 0.48, n: -0.22, u: 0.98, shade: 0.72 },
          { x: 0.0, n: -0.38, u: 0.50, shade: 0.60 },
          { x: -0.48, n: -0.22, u: 0.02, shade: 0.72 },
          { x: -0.46, n: 0.30, u: 0.15, shade: 0.92 },
        ];
      case 'booth_coil':
      case 'booth_braid':
        return [
          { x: 0.0, n: 0.58, u: 0.50, shade: 1.05 },
          { x: 0.46, n: 0.28, u: 0.82, shade: 0.92 },
          { x: 0.46, n: -0.28, u: 0.96, shade: 0.70 },
          { x: 0.0, n: -0.50, u: 0.50, shade: 0.58 },
          { x: -0.46, n: -0.28, u: 0.04, shade: 0.70 },
          { x: -0.46, n: 0.28, u: 0.18, shade: 0.92 },
        ];
      case 'booth_ribbon':
        return [
          { x: 0.0, n: 0.44, u: 0.50, shade: 1.04 },
          { x: 0.48, n: 0.16, u: 0.88, shade: 0.92 },
          { x: 0.46, n: -0.22, u: 0.98, shade: 0.72 },
          { x: 0.0, n: -0.32, u: 0.50, shade: 0.62 },
          { x: -0.46, n: -0.22, u: 0.02, shade: 0.72 },
          { x: -0.48, n: 0.16, u: 0.12, shade: 0.92 },
        ];
      case 'booth_plume':
      case 'booth_tuft':
      default:
        return [
          { x: 0.0, n: 0.68, u: 0.50, shade: 1.06 },
          { x: 0.42, n: 0.22, u: 0.84, shade: 0.92 },
          { x: 0.48, n: -0.18, u: 0.98, shade: 0.70 },
          { x: 0.0, n: -0.36, u: 0.50, shade: 0.58 },
          { x: -0.48, n: -0.18, u: 0.02, shade: 0.70 },
          { x: -0.42, n: 0.22, u: 0.16, shade: 0.92 },
        ];
    }
  }

  switch (profile) {
    case 'booth_plume':
      return [
        { x: 0.0, n: 0.72, u: 0.50, shade: 1.08 },
        { x: 0.22, n: 0.54, u: 0.66, shade: 1.02 },
        { x: 0.42, n: 0.24, u: 0.84, shade: 0.91 },
        { x: 0.50, n: -0.06, u: 0.96, shade: 0.76 },
        { x: 0.34, n: -0.32, u: 0.82, shade: 0.64 },
        { x: 0.0, n: -0.36, u: 0.50, shade: 0.56 },
        { x: -0.34, n: -0.32, u: 0.18, shade: 0.64 },
        { x: -0.50, n: -0.06, u: 0.04, shade: 0.76 },
        { x: -0.42, n: 0.24, u: 0.16, shade: 0.91 },
        { x: -0.22, n: 0.54, u: 0.34, shade: 1.02 },
      ];
    case 'booth_tuft':
      return [
        { x: 0.0, n: 0.60, u: 0.50, shade: 1.05 },
        { x: 0.25, n: 0.56, u: 0.68, shade: 1.03 },
        { x: 0.46, n: 0.28, u: 0.86, shade: 0.92 },
        { x: 0.50, n: -0.08, u: 0.97, shade: 0.76 },
        { x: 0.34, n: -0.32, u: 0.80, shade: 0.64 },
        { x: 0.0, n: -0.38, u: 0.50, shade: 0.58 },
        { x: -0.34, n: -0.32, u: 0.20, shade: 0.64 },
        { x: -0.50, n: -0.08, u: 0.03, shade: 0.76 },
        { x: -0.46, n: 0.28, u: 0.14, shade: 0.92 },
        { x: -0.25, n: 0.56, u: 0.32, shade: 1.03 },
      ];
    case 'booth_ribbon':
      return [
        { x: 0.0, n: 0.44, u: 0.50, shade: 1.05 },
        { x: 0.28, n: 0.40, u: 0.70, shade: 1.01 },
        { x: 0.48, n: 0.20, u: 0.88, shade: 0.92 },
        { x: 0.50, n: -0.08, u: 0.98, shade: 0.76 },
        { x: 0.34, n: -0.28, u: 0.82, shade: 0.65 },
        { x: 0.0, n: -0.32, u: 0.50, shade: 0.60 },
        { x: -0.34, n: -0.28, u: 0.18, shade: 0.65 },
        { x: -0.50, n: -0.08, u: 0.02, shade: 0.76 },
        { x: -0.48, n: 0.20, u: 0.12, shade: 0.92 },
        { x: -0.28, n: 0.40, u: 0.30, shade: 1.01 },
      ];
    case 'booth_chisel':
      return [
        { x: 0.0, n: 0.64, u: 0.50, shade: 1.06 },
        { x: 0.30, n: 0.54, u: 0.72, shade: 1.00 },
        { x: 0.48, n: 0.32, u: 0.88, shade: 0.91 },
        { x: 0.50, n: -0.14, u: 0.98, shade: 0.74 },
        { x: 0.34, n: -0.32, u: 0.80, shade: 0.64 },
        { x: 0.0, n: -0.36, u: 0.50, shade: 0.58 },
        { x: -0.34, n: -0.32, u: 0.20, shade: 0.64 },
        { x: -0.50, n: -0.14, u: 0.02, shade: 0.74 },
        { x: -0.48, n: 0.32, u: 0.12, shade: 0.91 },
        { x: -0.30, n: 0.54, u: 0.28, shade: 1.00 },
      ];
    case 'booth_braid':
    case 'booth_coil':
    default:
      return [
        { x: 0.0, n: 0.58, u: 0.50, shade: 1.06 },
        { x: 0.32, n: 0.48, u: 0.68, shade: 1.01 },
        { x: 0.49, n: 0.18, u: 0.84, shade: 0.90 },
        { x: 0.48, n: -0.20, u: 0.96, shade: 0.74 },
        { x: 0.28, n: -0.46, u: 0.80, shade: 0.64 },
        { x: 0.0, n: -0.52, u: 0.50, shade: 0.58 },
        { x: -0.28, n: -0.46, u: 0.20, shade: 0.64 },
        { x: -0.48, n: -0.20, u: 0.04, shade: 0.74 },
        { x: -0.49, n: 0.18, u: 0.16, shade: 0.90 },
        { x: -0.32, n: 0.48, u: 0.32, shade: 1.01 },
      ];
  }
}

function resolvePalette(
  bp: HairBlueprint,
  hairColorHex: string
): { rootCol: THREE.Color; baseCol: THREE.Color; midCol: THREE.Color; tipCol: THREE.Color } {
  const userCol = new THREE.Color(hairColorHex || bp.defaultBaseHex);
  const defCol = new THREE.Color(bp.defaultBaseHex);
  const hslUser = { h: 0, s: 0, l: 0 };
  const hslDef = { h: 0, s: 0, l: 0 };
  userCol.getHSL(hslUser);
  defCol.getHSL(hslDef);

  const hueDiff = Math.min(Math.abs(hslUser.h - hslDef.h), 1 - Math.abs(hslUser.h - hslDef.h));
  const isCloseOrDark = hueDiff < 0.18 || hslUser.s < 0.26 || hslUser.l < 0.18;

  const baseCol = userCol.clone();
  const rootCol = userCol.clone().multiplyScalar(0.42);

  let midCol: THREE.Color;
  if (bp.signatureMidHex && (bp.forceDualToneTip || isCloseOrDark)) {
    midCol = new THREE.Color(bp.signatureMidHex);
    if (!isCloseOrDark) midCol.lerp(userCol, 0.55);
  } else {
    midCol = userCol.clone().offsetHSL(0, 0.04, hslUser.l < 0.2 ? 0.08 : 0.03);
  }

  let tipCol: THREE.Color;
  if (bp.signatureTipHex && (bp.forceDualToneTip || isCloseOrDark)) {
    tipCol = new THREE.Color(bp.signatureTipHex);
    if (!isCloseOrDark) tipCol.lerp(userCol, 0.42);
  } else {
    tipCol = userCol.clone().offsetHSL(0, 0.06, hslUser.l < 0.25 ? 0.14 : -0.05);
  }

  return { rootCol, baseCol, midCol, tipCol };
}

interface LockBendOption {
  mode: 'ponytail' | 'tips_only';
  tStart: number;
  fixedAnchor?: [number, number, number];
  weightMin?: number;
  weightMax?: number;
  tipBoost?: number;
  invertAxes?: boolean;
}

function buildVolumetricLockGeometry(
  spec: HairStrandSpec,
  palette: { rootCol: THREE.Color; baseCol: THREE.Color; midCol: THREE.Color; tipCol: THREE.Color },
  pivotOrigin: THREE.Vector3,
  hatStyle: HairHatFitStyle,
  baseRingCount: number,
  lowDetail: boolean,
  bendOpt?: LockBendOption
): THREE.BufferGeometry {
  const curvePts = spec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.45);

  // Adaptive arc-length ring density so waist-length curtains (Muichiro, Nezuko, Mitsuri) curve silky-smooth!
  const curveLen = curve.getLength();
  const ringCount = lowDetail
    ? Math.max(baseRingCount, Math.min(12, Math.ceil(curveLen / 0.10)))
    : Math.max(baseRingCount, Math.min(22, Math.ceil(curveLen / 0.065)));

  const profilePts = getClosedCrossSection(spec.profile, lowDetail);
  const cols = profilePts.length;
  const colsWrap = cols + 1;

  const rootC = spec.baseHex !== undefined ? new THREE.Color(spec.baseHex).multiplyScalar(0.45) : palette.rootCol;
  const baseC = spec.baseHex !== undefined ? new THREE.Color(spec.baseHex) : palette.baseCol;
  const midC = spec.midHex !== undefined ? new THREE.Color(spec.midHex) : palette.midCol;
  const tipC = spec.tipHex !== undefined ? new THREE.Color(spec.tipHex) : palette.tipCol;

  const tipStart = spec.tipStart ?? 0.50;
  const tipEnd = spec.tipEnd ?? 0.95;
  const layerMul = spec.layer === 1 ? 0.88 : spec.layer === 3 ? 1.06 : 0.98;
  const shadeMul = (spec.shadeMul ?? 1.0) * layerMul;
  const tipShape = spec.tipShape ?? 'needle';
  const twistTotal = spec.twist ?? 0;
  const waveAmp = spec.waveAmp ?? 0;
  const waveFreq = spec.waveFreq ?? 2.0;
  const hookX = spec.hookX ?? 0;
  const hookN = spec.hookN ?? 0;
  const isBraid = spec.profile === 'booth_braid';
  const clearEars = Boolean(spec.clearEars);
  const refCenter = spec.normalCenter
    ? new THREE.Vector3(...spec.normalCenter)
    : _headCenter;

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const ringWeights: number[] | null = bendOpt ? [] : null;
  const clearedRingCenters: THREE.Vector3[] | null = bendOpt && !bendOpt.fixedAnchor ? [] : null;

  const tangents: THREE.Vector3[] = [];
  const centers: THREE.Vector3[] = [];
  for (let i = 0; i <= ringCount; i++) {
    const t = i / ringCount;
    const pt = curve.getPoint(t);

    // Cranial chord-sagitta safeguard: keep spline centerline safely outside animeHeadOutlineGeo (+0.0115m)
    // everywhere over the hair-bearing skull dome/sides/back so ZERO skin ever pokes through swept locks!
    if (!spec.normalCenter && pt.y > -0.145) {
      const inFaceWindow = pt.z > 0.13 && Math.abs(pt.x) < 0.145 && pt.y < 0.11;
      if (!inFaceWindow) {
        const dx = pt.x;
        const dy = pt.y - 0.02;
        const dz = pt.z;
        const len = Math.hypot(dx, dy, dz);
        if (len > 0.04) {
          const [sx, sy, sz] = getAnatomicalHeadSurfacePoint(dx / len, dy / len, dz / len, 0.0138);
          const minDist = Math.hypot(sx, sy - 0.02, sz);
          if (len < minDist) {
            const sc = minDist / len;
            pt.set(dx * sc, 0.02 + dy * sc, dz * sc);
          }
        }
      }
    }

    centers.push(pt);
    tangents.push(curve.getTangent(t).normalize());
  }

  // Singularity-free initial outward normal orthogonalized cleanly against T0
  let initNormal = spec.rootNormalHint
    ? new THREE.Vector3(...spec.rootNormalHint)
    : centers[0].clone().sub(refCenter);
  if (initNormal.lengthSq() < 1e-5) initNormal.set(0, 1, 0);
  initNormal.normalize();

  let prevN = initNormal.clone().addScaledVector(tangents[0], -initNormal.dot(tangents[0]));
  if (prevN.lengthSq() < 0.02) {
    const horiz = new THREE.Vector3(centers[0].x - refCenter.x, 0, centers[0].z - refCenter.z);
    if (horiz.lengthSq() < 1e-4) horiz.set(0, 0, -1);
    horiz.normalize();
    prevN.copy(horiz).addScaledVector(tangents[0], -horiz.dot(tangents[0]));
    if (prevN.lengthSq() < 1e-4) {
      prevN.set(1, 0, 0).addScaledVector(tangents[0], -tangents[0].x);
    }
  }
  prevN.normalize();

  const tmpB = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const tmpPos = new THREE.Vector3();
  const tmpCol = new THREE.Color();
  const finalFirstC = new THREE.Vector3();
  const finalLastC = new THREE.Vector3();

  for (let i = 0; i <= ringCount; i++) {
    const t = i / ringCount;
    const T = tangents[i];
    const C = centers[i].clone();

    if (i > 0) {
      const prevT = tangents[i - 1];
      const axis = new THREE.Vector3().crossVectors(prevT, T);
      const sinA = axis.length();
      if (sinA > 1e-5) {
        const angle = Math.asin(Math.min(1, sinA));
        axis.divideScalar(sinA);
        prevN.applyAxisAngle(axis, angle);
      }
      prevN.addScaledVector(T, -prevN.dot(T));
      if (prevN.lengthSq() > 1e-6) prevN.normalize();
    }

    // Gentle radial stabilization toward refCenter (head center or bun center) — only when safely non-collinear
    const radialVec = C.clone().sub(refCenter);
    if (radialVec.lengthSq() > 0.002) {
      radialVec.normalize();
      const dotRT = Math.abs(radialVec.dot(T));
      if (dotRT < 0.85) {
        radialVec.addScaledVector(T, -radialVec.dot(T)).normalize();
        if (prevN.dot(radialVec) < 0.35) {
          prevN.lerp(radialVec, 0.28).normalize();
        }
      }
    }

    tmpN.copy(prevN);
    tmpB.crossVectors(T, tmpN).normalize();

    const twist = twistTotal * t;
    if (Math.abs(twist) > 1e-4) {
      const cosTw = Math.cos(twist);
      const sinTw = Math.sin(twist);
      const rB = tmpB.clone().multiplyScalar(cosTw).addScaledVector(tmpN, sinTw);
      const rN = tmpN.clone().multiplyScalar(cosTw).addScaledVector(tmpB, -sinTw);
      tmpB.copy(rB).normalize();
      tmpN.copy(rN).normalize();
    }

    if (Math.abs(waveAmp) > 1e-5) {
      const waveEnv = Math.sin(t * Math.PI * 0.92);
      C.addScaledVector(tmpB, Math.sin(t * Math.PI * waveFreq) * waveAmp * waveEnv);
    }

    if (Math.abs(hookX) > 1e-5 || Math.abs(hookN) > 1e-5) {
      const hookEnv = Math.pow(Math.max(0, (t - 0.36) / 0.64), 2.0);
      C.addScaledVector(tmpB, hookX * hookEnv);
      C.addScaledVector(tmpN, hookN * hookEnv);
    }

    if (i === 0) finalFirstC.copy(C);
    if (i === ringCount) finalLastC.copy(C);

    if (clearedRingCenters) {
      const clearedC = C.clone();
      enforceBodyAndEarClearance(clearedC, clearEars);
      if (hatStyle !== 'none' && clampPointBelowHat(clearedC.x, clearedC.y, clearedC.z, hatStyle, 0.014)) {
        clearedC.set(_hatOutX, _hatOutY, _hatOutZ);
      }
      clearedRingCenters.push(clearedC);
    }

    if (ringWeights && bendOpt) {
      let w = 0;
      if (bendOpt.weightMin !== undefined || bendOpt.weightMax !== undefined) {
        const wMin = bendOpt.weightMin ?? 0;
        const wMax = bendOpt.weightMax ?? 1;
        const t0 = bendOpt.weightMin !== undefined ? 0.0 : bendOpt.tStart;
        w = wMin + (wMax - wMin) * THREE.MathUtils.smoothstep(t, t0, 1.0);
      } else if (bendOpt.mode === 'ponytail') {
        const rampEnd = Math.min(1.0, bendOpt.tStart + 0.36);
        const s = THREE.MathUtils.smoothstep(t, bendOpt.tStart, rampEnd);
        w = s * (0.90 + 0.25 * Math.pow(t, 1.4));
      } else {
        const s = THREE.MathUtils.smoothstep(t, bendOpt.tStart, 1.0);
        w = s <= 0 ? 0 : Math.pow(s, 1.32) * (bendOpt.tipBoost ?? 1.0);
      }
      if (bendOpt.invertAxes && w > 0) {
        w = -w;
      }
      ringWeights.push(w);
    }

    let wScale: number;
    let dScale: number;

    if (isBraid) {
      const weave = 0.84 + 0.24 * Math.abs(Math.sin(t * Math.PI * 10.0));
      const rootRamp = t < 0.08 ? 0.72 + (t / 0.08) * 0.28 : 1.0;
      const tipDrop = t > 0.84 ? Math.max(0.08, 1.0 - Math.pow((t - 0.84) / 0.16, 1.55)) : 1.0;
      wScale = rootRamp * weave * tipDrop;
      dScale = rootRamp * (0.86 + 0.20 * Math.abs(Math.cos(t * Math.PI * 10.0))) * tipDrop;
    } else if (tipShape === 'chisel') {
      const rootRamp = t < 0.14 ? 0.78 + (t / 0.14) * 0.22 : 1.0;
      wScale = t < 0.88 ? rootRamp * (1.0 - t * 0.10) : Math.max(0.36, (1 - (t - 0.88) / 0.12) * 0.90);
      dScale = t < 0.90 ? rootRamp * (1.0 - t * 0.22) : Math.max(0.18, (1 - (t - 0.90) / 0.10) * 0.74);
    } else if (tipShape === 'hime_blunt') {
      const rootRamp = t < 0.12 ? 0.82 + (t / 0.12) * 0.18 : 1.0;
      wScale = t < 0.92 ? rootRamp * (1.0 - t * 0.08) : Math.max(0.48, 0.92 - ((t - 0.92) / 0.08) * 0.44);
      dScale = t < 0.92 ? rootRamp * (1.0 - t * 0.24) : Math.max(0.18, 0.76 - ((t - 0.92) / 0.08) * 0.56);
    } else if (tipShape === 'rounded') {
      const arch = Math.sin(Math.min(1, t) * Math.PI);
      wScale = t < 0.92 ? 0.68 + 0.36 * Math.pow(arch, 0.40) : Math.max(0.28, 0.68 - ((t - 0.92) / 0.08) * 0.40);
      dScale = t < 0.92 ? 0.64 + 0.36 * Math.pow(arch, 0.46) : Math.max(0.28, 0.64 - ((t - 0.92) / 0.08) * 0.36);
    } else if (tipShape === 'flame_hook') {
      const swell = t < 0.18 ? 0.82 + (t / 0.18) * 0.24 : 1.06;
      const tipCurve = t > 0.28 ? Math.pow(1 - (t - 0.28) / 0.72, 0.72) : 1.0;
      wScale = Math.max(0.012, swell * tipCurve);
      dScale = Math.max(0.010, (0.82 + 0.26 * Math.sin(t * Math.PI * 0.85)) * tipCurve);
    } else {
      const swell = t < 0.16 ? 0.82 + (t / 0.16) * 0.22 : 1.04;
      const tipCurve = t > 0.30 ? Math.pow(1 - (t - 0.30) / 0.70, 0.76) : 1.0;
      wScale = Math.max(0.012, swell * tipCurve);
      dScale = Math.max(0.010, swell * 0.92 * tipCurve);
    }

    // Only collapse final ring to a sharp apex on needle/flame_hook tips (NEVER on capped rounded/chisel/hime tips!)
    if (i === ringCount && (tipShape === 'needle' || tipShape === 'flame_hook')) {
      wScale = 0.004;
      dScale = 0.004;
    }

    const w = spec.width * wScale;
    const d = spec.depth * dScale;

    if (t < 0.20) {
      tmpCol.copy(rootC).lerp(baseC, THREE.MathUtils.smoothstep(t, 0.0, 0.20));
    } else if (t < tipStart) {
      const mT = THREE.MathUtils.smoothstep(t, 0.20, tipStart);
      tmpCol.copy(baseC).lerp(midC, mT);
    } else {
      const tipT = THREE.MathUtils.smoothstep(t, tipStart, tipEnd);
      tmpCol.copy(midC).lerp(tipC, tipT);
    }

    const lengthAO = 0.74 + 0.26 * THREE.MathUtils.smoothstep(t, 0.0, 0.24);

    for (let j = 0; j < colsWrap; j++) {
      const pp = profilePts[j % cols];
      const braidShift = isBraid ? Math.sin(t * Math.PI * 10.0 + (j / cols) * Math.PI * 2) * 0.08 * w : 0;

      tmpPos
        .copy(C)
        .addScaledVector(tmpB, pp.x * w + braidShift)
        .addScaledVector(tmpN, pp.n * d);

      // Enforce smooth anatomical clearance over shoulders, haori back & ears
      enforceBodyAndEarClearance(tmpPos, clearEars);

      if (hatStyle !== 'none' && clampPointBelowHat(tmpPos.x, tmpPos.y, tmpPos.z, hatStyle, 0.014)) {
        tmpPos.set(_hatOutX, _hatOutY, _hatOutZ);
      }

      positions.push(
        tmpPos.x - pivotOrigin.x,
        tmpPos.y - pivotOrigin.y,
        tmpPos.z - pivotOrigin.z
      );

      uvs.push(j === cols ? 1.0 : pp.u, t);

      const finalShade = shadeMul * lengthAO * pp.shade;
      colors.push(
        Math.min(1, tmpCol.r * finalShade),
        Math.min(1, tmpCol.g * finalShade),
        Math.min(1, tmpCol.b * finalShade)
      );
    }
  }

  for (let i = 0; i < ringCount; i++) {
    const rowA = i * colsWrap;
    const rowB = (i + 1) * colsWrap;
    for (let j = 0; j < cols; j++) {
      const a = rowA + j;
      const b = rowA + j + 1;
      const c = rowB + j;
      const d = rowB + j + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Watertight Root Cap (closes ring 0 cleanly using wave/hook-aligned finalFirstC!)
  {
    const rootCenterIdx = positions.length / 3;
    const c0 = finalFirstC.clone();
    enforceBodyAndEarClearance(c0, clearEars);
    if (hatStyle !== 'none' && clampPointBelowHat(c0.x, c0.y, c0.z, hatStyle, 0.014)) {
      c0.set(_hatOutX, _hatOutY, _hatOutZ);
    }
    positions.push(c0.x - pivotOrigin.x, c0.y - pivotOrigin.y, c0.z - pivotOrigin.z);
    uvs.push(0.5, 0.0);
    colors.push(
      Math.min(1, rootC.r * shadeMul * 0.7),
      Math.min(1, rootC.g * shadeMul * 0.7),
      Math.min(1, rootC.b * shadeMul * 0.7)
    );
    for (let j = 0; j < cols; j++) {
      indices.push(j + 1, j, rootCenterIdx);
    }
  }

  // Watertight Tip Cap for Chisel / Hime-Cut / Rounded Ends (uses displaced finalLastC + smooth dome offset)
  const hasTipCap = tipShape === 'chisel' || tipShape === 'hime_blunt' || tipShape === 'rounded';
  if (hasTipCap) {
    const tipRow = ringCount * colsWrap;
    const centerIdx = positions.length / 3;
    const lastC = finalLastC.clone();
    if (tipShape === 'rounded') {
      lastC.addScaledVector(tangents[ringCount], 0.005);
    }
    enforceBodyAndEarClearance(lastC, clearEars);
    if (hatStyle !== 'none' && clampPointBelowHat(lastC.x, lastC.y, lastC.z, hatStyle, 0.014)) {
      lastC.set(_hatOutX, _hatOutY, _hatOutZ);
    }
    positions.push(
      lastC.x - pivotOrigin.x,
      lastC.y - pivotOrigin.y,
      lastC.z - pivotOrigin.z
    );
    uvs.push(0.5, 1.0);
    colors.push(
      Math.min(1, tipC.r * shadeMul * 0.85),
      Math.min(1, tipC.g * shadeMul * 0.85),
      Math.min(1, tipC.b * shadeMul * 0.85)
    );
    for (let j = 0; j < cols; j++) {
      indices.push(tipRow + j, tipRow + j + 1, centerIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  if (bendOpt && ringWeights) {
    const vertCount = positions.length / 3;
    const tipWeights = new Float32Array(vertCount);
    const tipAnchors = new Float32Array(vertCount * 3);

    let ax = 0;
    let ay = 0;
    let az = 0;
    if (bendOpt.fixedAnchor) {
      ax = bendOpt.fixedAnchor[0] - pivotOrigin.x;
      ay = bendOpt.fixedAnchor[1] - pivotOrigin.y;
      az = bendOpt.fixedAnchor[2] - pivotOrigin.z;
    } else if (clearedRingCenters && clearedRingCenters.length > 0) {
      const startIdx = Math.min(
        ringCount,
        Math.max(0, Math.round(bendOpt.tStart * ringCount))
      );
      const anchorC = clearedRingCenters[startIdx];
      ax = anchorC.x - pivotOrigin.x;
      ay = anchorC.y - pivotOrigin.y;
      az = anchorC.z - pivotOrigin.z;
    }

    let cursor = 0;
    for (let i = 0; i <= ringCount; i++) {
      const rw = ringWeights[i];
      for (let j = 0; j < colsWrap; j++) {
        tipWeights[cursor] = rw;
        tipAnchors[cursor * 3] = ax;
        tipAnchors[cursor * 3 + 1] = ay;
        tipAnchors[cursor * 3 + 2] = az;
        cursor++;
      }
    }
    // Root cap vertex
    if (cursor < vertCount) {
      tipWeights[cursor] = ringWeights[0];
      tipAnchors[cursor * 3] = ax;
      tipAnchors[cursor * 3 + 1] = ay;
      tipAnchors[cursor * 3 + 2] = az;
      cursor++;
    }
    // Tip cap vertex
    if (hasTipCap && cursor < vertCount) {
      tipWeights[cursor] = ringWeights[ringCount];
      tipAnchors[cursor * 3] = ax;
      tipAnchors[cursor * 3 + 1] = ay;
      tipAnchors[cursor * 3 + 2] = az;
    }

    geo.userData.tipWeights = tipWeights;
    geo.userData.tipAnchors = tipAnchors;
  }

  return geo;
}

function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geos.length === 1) return geos[0];

  let totalVerts = 0;
  let totalIdx = 0;
  let hasTipData = true;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
    if (!g.userData.tipWeights || !g.userData.tipAnchors) {
      hasTipData = false;
    }
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const col = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIdx);
  const tipWeights = hasTipData ? new Float32Array(totalVerts) : null;
  const tipAnchors = hasTipData ? new Float32Array(totalVerts * 3) : null;

  let vOff = 0;
  let iOff = 0;

  for (const g of geos) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    const u = g.attributes.uv as THREE.BufferAttribute;
    const c = g.attributes.color as THREE.BufferAttribute;
    const count = p.count;

    pos.set(p.array as Float32Array, vOff * 3);
    norm.set(n.array as Float32Array, vOff * 3);
    uv.set(u.array as Float32Array, vOff * 2);
    if (c) {
      col.set(c.array as Float32Array, vOff * 3);
    } else {
      col.fill(1, vOff * 3, (vOff + count) * 3);
    }

    if (tipWeights && tipAnchors) {
      tipWeights.set(g.userData.tipWeights as Float32Array, vOff);
      tipAnchors.set(g.userData.tipAnchors as Float32Array, vOff * 3);
    }

    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) {
        idx[iOff + k] = gi[k] + vOff;
      }
      iOff += gi.length;
    } else {
      for (let k = 0; k < count; k++) {
        idx[iOff + k] = vOff + k;
      }
      iOff += count;
    }

    vOff += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  if (tipWeights && tipAnchors) {
    merged.userData.tipWeights = tipWeights;
    merged.userData.tipAnchors = tipAnchors;
  }
  return merged;
}

function buildSubtleOutlineGeometry(sourceGeo: THREE.BufferGeometry, thickness = 0.0015): THREE.BufferGeometry {
  const posAttr = sourceGeo.attributes.position as THREE.BufferAttribute;
  const normAttr = sourceGeo.attributes.normal as THREE.BufferAttribute;
  const count = posAttr.count;
  const outPos = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    outPos[i * 3] = posAttr.getX(i) + normAttr.getX(i) * thickness;
    outPos[i * 3 + 1] = posAttr.getY(i) + normAttr.getY(i) * thickness;
    outPos[i * 3 + 2] = posAttr.getZ(i) + normAttr.getZ(i) * thickness;
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  if (sourceGeo.index) {
    outGeo.setIndex(sourceGeo.index.clone());
  }
  if (sourceGeo.userData.tipWeights && sourceGeo.userData.tipAnchors) {
    outGeo.userData.tipWeights = sourceGeo.userData.tipWeights;
    outGeo.userData.tipAnchors = sourceGeo.userData.tipAnchors;
  }
  return outGeo;
}

// ============================================================================
// 6. ALL 18 HEAD-FITTED, ZERO-BUG, 3-LAYER BOOTH VOLUMETRIC HAIRSTYLES
// ============================================================================

const BLUEPRINT_CACHE = new Map<HairStyleId, HairBlueprint>();

function getAnimeHairBlueprint(styleId: HairStyleId): HairBlueprint {
  const cached = BLUEPRINT_CACHE.get(styleId);
  if (cached) return cached;

  let bp: HairBlueprint;

  switch (styleId) {
    // ========================================================================
    // 01. TANJIRO KAMADO — FAITHFUL 3-TIER SCULPTED BOOTH WIG
    // ========================================================================
    case 'anime_sun_breath_spiky': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_plume',
          tipShape: 'flame_hook',
          flow: 'back',
          crownFit: 0.024,
          backLength: 0.105,
          sideLength: 0.085,
          flareOut: 0.026,
          hookN: 0.020,
          frontClearAzim: 44,
          hairlineElev: 34,
          napeDrop: -0.064,
          tipStart: 0.34,
          tipEnd: 0.88,
          clearEars: true,
        })
      );

      // LAYER 2A: Flush Sculpted Arching Hairline Crest (including center az = 0!)
      const hairlineAzims = [-56, -40, -24, -10, 0, 10, 24, 40, 56];
      hairlineAzims.forEach((az, i) => {
        const absAz = Math.abs(az);
        if (absAz <= 10) {
          const sx = az * 0.0025;
          strands.push({
            pts: [
              scalpPt(az, 35, 0.006),
              scalpPt(az, 54, 0.026, 0, 0.009),
              [sx * 1.3, 0.264, 0.015],
              [sx * 1.6, 0.254, -0.080],
            ],
            width: 0.090,
            depth: 0.036,
            profile: 'booth_plume',
            tipShape: 'flame_hook',
            layer: 2,
            region: 'rigidBase',
            shadeMul: 0.96 + (i % 2) * 0.04,
            hookN: 0.024,
            tipStart: 0.30,
            tipEnd: 0.86,
            mobility: 0,
            outline: true,
            rootNormalHint: [sx * 4, 0.8, 0.6],
          });
        } else {
          const sign = Math.sign(az);
          const sweepAz = sign * Math.min(162, absAz + 44);
          strands.push(
            flowLock(
              [
                { azim: az, elev: 35 - absAz * 0.20, lift: 0.006 },
                { azim: normAzim(az + sign * 6), elev: 52 - absAz * 0.16, lift: 0.028, pushOut: 0.012 },
                { azim: lerpAzimShortest(az, sweepAz, 0.55), elev: 62 - absAz * 0.22, lift: 0.038, pushOut: 0.026 },
                { azim: sweepAz, elev: 44 - absAz * 0.24, lift: 0.036, pushOut: 0.046, dropY: 0.008 },
              ],
              {
                width: 0.096,
                depth: 0.038,
                profile: 'booth_plume',
                tipShape: 'flame_hook',
                layer: 2,
                region: 'rigidBase',
                shadeMul: 0.94 + (i % 3) * 0.04,
                hookN: 0.024,
                hookX: sign * 0.012,
                tipStart: 0.30,
                tipEnd: 0.86,
                mobility: 0,
                outline: i % 2 === 0,
                clearEars: true,
              }
            )
          );
        }
      });

      // LAYER 2B: Snug 2-Tier Sculpted Rear & Side Shingled Plumes
      const rearUpperAzims = [-166, -142, -118, -94, -72, 72, 94, 118, 142, 166, 180];
      rearUpperAzims.forEach((az, i) => {
        const sign = az === 180 ? 1 : Math.sign(az);
        strands.push(
          flowLock(
            [
              { azim: az, elev: 52, lift: 0.015 },
              { azim: az, elev: 32, lift: 0.032, pushOut: 0.018 },
              { azim: normAzim(az + sign * 6), elev: 12, lift: 0.038, pushOut: 0.040 },
              { azim: normAzim(az + sign * 10), elev: -4, lift: 0.036, pushOut: 0.062, dropY: -0.014 },
            ],
            {
              width: 0.094,
              depth: 0.038,
              profile: 'booth_plume',
              tipShape: 'flame_hook',
              layer: 2,
              region: Math.abs(az) > 125 ? 'rigidBase' : az < 0 ? 'sideL' : 'sideR',
              shadeMul: 0.96 + (i % 3) * 0.04,
              hookN: 0.028,
              hookX: sign * 0.012,
              tipStart: 0.30,
              tipEnd: 0.86,
              mobility: 0.32,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      const rearLowerAzims = [-168, -144, -120, -96, -74, 74, 96, 120, 144, 168, 180];
      rearLowerAzims.forEach((az, i) => {
        const sign = az === 180 ? -1 : Math.sign(az);
        strands.push(
          flowLock(
            [
              { azim: az, elev: 18, lift: 0.014 },
              { azim: normAzim(az + sign * 4), elev: -2, lift: 0.030, pushOut: 0.020 },
              { azim: normAzim(az + sign * 8), elev: -20, lift: 0.032, pushOut: 0.044, dropY: -0.026 },
              { azim: normAzim(az + sign * 11), elev: -30, lift: 0.030, pushOut: 0.064, dropY: -0.048 },
            ],
            {
              width: 0.090,
              depth: 0.036,
              profile: 'booth_plume',
              tipShape: 'flame_hook',
              layer: 2,
              region: az < 0 ? 'napeL' : 'napeR',
              shadeMul: 0.92 + (i % 3) * 0.04,
              hookN: 0.026,
              hookX: sign * 0.012,
              tipStart: 0.32,
              tipEnd: 0.88,
              mobility: 0.48,
              outline: i % 2 === 0,
              clearEars: true,
            }
          )
        );
      });

      // LAYER 3A: SIGNATURE TANJIRO TWIN INWARD-HOOKED FOREHEAD CURLS
      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 22, elev: 35, lift: 0.008 },
              { azim: 26, elev: 27, lift: 0.017, pushOut: 0.007 },
              { azim: 22, elev: 19, lift: 0.017, pushOut: 0.009 },
              { azim: 13, elev: 14, lift: 0.014, pushOut: 0.005 },
            ],
            {
              width: 0.038,
              depth: 0.020,
              profile: 'booth_coil',
              tipShape: 'needle',
              layer: 3,
              region: 'bangsR',
              shadeMul: 0.82,
              hookX: -0.012,
              hookN: -0.005,
              tipStart: 0.55,
              tipEnd: 0.96,
              mobility: 0.20,
              outline: true,
            }
          )
        )
      );

      // LAYER 3B: Snug Cheek & Sideburn Framing Tips (hugging in front of ears & behind ears)
      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 54, elev: 26, lift: 0.010 },
              { azim: 60, elev: 4, lift: 0.022, pushOut: 0.010 },
              { azim: 56, elev: -18, lift: 0.020, pushOut: 0.014, dropY: -0.030 },
              { azim: 46, elev: -30, lift: 0.016, pushOut: 0.010, dropY: -0.064 },
            ],
            {
              width: 0.060,
              depth: 0.028,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 0.94,
              hookX: -0.014,
              hookN: -0.005,
              tipStart: 0.42,
              tipEnd: 0.92,
              mobility: 0.40,
              outline: true,
            }
          )
        ),
        ...symLock(
          flowLock(
            [
              { azim: 108, elev: 20, lift: 0.016 },
              { azim: 112, elev: -2, lift: 0.028, pushOut: 0.022 },
              { azim: 114, elev: -20, lift: 0.030, pushOut: 0.044, dropY: -0.028 },
              { azim: 108, elev: -28, lift: 0.028, pushOut: 0.058, dropY: -0.050 },
            ],
            {
              width: 0.068,
              depth: 0.032,
              profile: 'booth_plume',
              tipShape: 'flame_hook',
              layer: 3,
              region: 'sideR',
              shadeMul: 1.03,
              hookN: 0.026,
              tipStart: 0.34,
              tipEnd: 0.88,
              mobility: 0.44,
              outline: true,
            }
          )
        )
      );

      // LAYER 3C: Sculpted Rising Crown Crest Plumes (singularity-free smooth C-curves!)
      const heroCrownSpecs: { az: number; targetAz: number; peakLift: number; tipElev: number; hookX: number }[] = [
        { az: -14, targetAz: -24, peakLift: 0.052, tipElev: 74, hookX: -0.014 },
        { az: 10, targetAz: 20, peakLift: 0.060, tipElev: 76, hookX: 0.016 },
        { az: 28, targetAz: 52, peakLift: 0.050, tipElev: 66, hookX: 0.016 },
        { az: -30, targetAz: -54, peakLift: 0.048, tipElev: 64, hookX: -0.016 },
        { az: -52, targetAz: -92, peakLift: 0.046, tipElev: 52, hookX: -0.014 },
        { az: 50, targetAz: 90, peakLift: 0.048, tipElev: 54, hookX: 0.014 },
        { az: -112, targetAz: -146, peakLift: 0.050, tipElev: 46, hookX: -0.014 },
        { az: 114, targetAz: 148, peakLift: 0.050, tipElev: 48, hookX: 0.014 },
        { az: 174, targetAz: 162, peakLift: 0.054, tipElev: 56, hookX: 0.012 },
        { az: -168, targetAz: -154, peakLift: 0.052, tipElev: 52, hookX: -0.012 },
      ];
      heroCrownSpecs.forEach((h, i) => {
        strands.push(
          flowLock(
            [
              { azim: h.az, elev: 60, lift: 0.016 },
              { azim: lerpAzimShortest(h.az, h.targetAz, 0.35), elev: 70, lift: h.peakLift * 0.76, pushOut: 0.014 },
              { azim: lerpAzimShortest(h.az, h.targetAz, 0.72), elev: h.tipElev, lift: h.peakLift, pushOut: 0.036 },
              { azim: h.targetAz, elev: h.tipElev - 10, lift: h.peakLift * 0.92, pushOut: 0.060, dropY: 0.014 },
            ],
            {
              width: 0.074,
              depth: 0.034,
              profile: 'booth_plume',
              tipShape: 'flame_hook',
              layer: 3,
              region: 'rigidBase',
              shadeMul: 1.04 + (i % 2) * 0.04,
              hookN: 0.030,
              hookX: h.hookX,
              tipStart: 0.28,
              tipEnd: 0.84,
              mobility: 0,
              outline: true,
            }
          )
        );
      });

      bp = {
        linerMode: 'swept_back',
        defaultBaseHex: '#240b14',
        signatureMidHex: '#5c1226',
        signatureTipHex: '#861f3b',
        forceDualToneTip: false,
        strands,
      };
      break;
    }

    // ========================================================================
    // 02. ZENITSU AGATSUMA — HEAD-FITTED STACKED CHISEL BLOCKS
    // ========================================================================
    case 'anime_thunder_bolt_crop': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_chisel',
          tipShape: 'chisel',
          flow: 'down',
          crownFit: 0.022,
          backLength: 0.095,
          sideLength: 0.088,
          flareOut: 0.020,
          hookN: 0.010,
          frontClearAzim: 42,
          hairlineElev: 33,
          napeDrop: -0.058,
          tipStart: 0.46,
          tipEnd: 0.90,
          clearEars: true,
        })
      );

      const bangAzims = [-42, -26, -10, 6, 22, 38];
      bangAzims.forEach((az, i) => {
        const drop = i % 2 === 0 ? -0.014 : -0.006;
        strands.push(
          flowLock(
            [
              { azim: az * 0.72, elev: 72, lift: 0.016 },
              { azim: az * 0.88, elev: 48, lift: 0.028, pushOut: 0.010 },
              { azim: az, elev: 26, lift: 0.028, pushOut: 0.018 },
              { azim: az + (i % 2 === 0 ? 3 : -3), elev: 13, lift: 0.026, pushOut: 0.024, dropY: drop },
            ],
            {
              width: 0.078,
              depth: 0.032,
              profile: 'booth_chisel',
              tipShape: 'chisel',
              layer: 2,
              region: az < 0 ? 'bangsL' : 'bangsR',
              shadeMul: 0.96 + (i % 3) * 0.04,
              hookN: 0.010,
              tipStart: 0.48,
              tipEnd: 0.90,
              mobility: 0.24,
              outline: true,
            }
          )
        );
      });

      const outerSteps = [-165, -135, -105, -75, -52, 52, 75, 105, 135, 165, 180];
      outerSteps.forEach((az, i) => {
        const isUpper = i % 2 === 0;
        strands.push(
          flowLock(
            [
              { azim: az, elev: isUpper ? 62 : 42, lift: 0.018 },
              { azim: az, elev: isUpper ? 34 : 16, lift: 0.032, pushOut: 0.020 },
              { azim: az, elev: isUpper ? 10 : -10, lift: 0.032, pushOut: 0.036, dropY: isUpper ? -0.010 : -0.034 },
            ],
            {
              width: 0.086,
              depth: 0.034,
              profile: 'booth_chisel',
              tipShape: 'chisel',
              layer: 3,
              region: Math.abs(az) > 125 ? 'rigidBase' : az < 0 ? 'sideL' : 'sideR',
              shadeMul: 1.02 + (i % 2) * 0.04,
              hookN: 0.014,
              tipStart: 0.42,
              tipEnd: 0.88,
              mobility: 0.30,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      bp = {
        linerMode: 'bangs_full',
        defaultBaseHex: '#f5b82e',
        signatureMidHex: '#f59e0b',
        signatureTipHex: '#ea580c',
        forceDualToneTip: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 03. GIYU TOMIOKA — SNUG SPIKY CROWN + LOW JAGGED VOLUMETRIC PONYTAIL
    // ========================================================================
    case 'anime_water_calm_ponytail': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_plume',
          tipShape: 'rounded',
          flow: 'gather_back',
          crownFit: 0.022,
          flareOut: 0.018,
          frontClearAzim: 40,
          hairlineElev: 34,
          tipStart: 0.65,
          tipEnd: 0.98,
          clearEars: true,
        })
      );

      const crownSpikes = [-145, -110, -76, -42, -16, 12, 38, 72, 108, 145, 178];
      crownSpikes.forEach((az, i) => {
        const isFront = Math.abs(az) < 50;
        const sign = Math.sign(az || 1);
        strands.push(
          flowLock(
            [
              { azim: az * 0.84, elev: 72, lift: 0.016 },
              { azim: az, elev: isFront ? 48 : 54, lift: 0.032, pushOut: 0.014 },
              { azim: normAzim(az + sign * 6), elev: isFront ? 20 : 26, lift: 0.030, pushOut: 0.030, dropY: isFront ? -0.024 : -0.012 },
              { azim: normAzim(az + sign * 9), elev: isFront ? 6 : 8, lift: 0.028, pushOut: 0.044, dropY: isFront ? -0.048 : -0.024 },
            ],
            {
              width: isFront ? 0.068 : 0.082,
              depth: 0.032,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 2,
              region: isFront ? (az < 0 ? 'bangsL' : 'bangsR') : 'rigidBase',
              shadeMul: 0.94 + (i % 3) * 0.04,
              hookN: 0.020,
              hookX: sign * 0.012,
              mobility: isFront ? 0.32 : 0,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 52, elev: 42, lift: 0.012 },
              { azim: 58, elev: 14, lift: 0.024, pushOut: 0.012 },
              { azim: 56, elev: -16, lift: 0.022, pushOut: 0.016, dropY: -0.055 },
              { azim: 48, elev: -32, lift: 0.020, pushOut: 0.014, dropY: -0.120 },
            ],
            {
              width: 0.066,
              depth: 0.030,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.02,
              hookX: -0.012,
              mobility: 0.56,
              outline: true,
            }
          )
        )
      );

      strands.push(
        ...buildVolumetricPonytail([0, 0.032, -0.184], {
          lockCount: 10,
          length: 0.38,
          spreadX: 0.13,
          backArcZ: 0.12,
          width: 0.084,
          depth: 0.040,
          profile: 'booth_plume',
          tipShape: 'flame_hook',
          regionL: 'plumeC',
          regionR: 'plumeC',
          hookN: 0.032,
        })
      );

      bp = {
        linerMode: 'part_left',
        defaultBaseHex: '#151926',
        signatureMidHex: '#1e273d',
        signatureTipHex: '#2d3b59',
        hasLowPonytail: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 04. KYOJURO RENGOKU — HEAD-FITTED IMPERIAL FLAME LION MANE
    // ========================================================================
    case 'anime_flame_lion_mane': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_plume',
          tipShape: 'flame_hook',
          flow: 'back',
          crownFit: 0.026,
          backLength: 0.28,
          sideLength: 0.19,
          flareOut: 0.034,
          hookN: 0.024,
          frontClearAzim: 42,
          hairlineElev: 35,
          napeDrop: -0.22,
          tipStart: 0.56,
          tipEnd: 0.90,
          clearEars: true,
        })
      );

      // Center forehead flame crest so zero split at forehead center
      strands.push({
        pts: [
          scalpPt(0, 36, 0.008),
          scalpPt(0, 56, 0.030, 0, 0.010),
          [0, 0.268, 0.008],
          [0, 0.254, -0.098],
        ],
        width: 0.098,
        depth: 0.040,
        profile: 'booth_plume',
        tipShape: 'flame_hook',
        layer: 2,
        region: 'rigidBase',
        shadeMul: 1.02,
        hookN: 0.024,
        tipStart: 0.54,
        tipEnd: 0.88,
        mobility: 0,
        outline: true,
        rootNormalHint: [0, 0.78, 0.62],
      });

      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 18, elev: 37, lift: 0.008 },
              { azim: 36, elev: 35, lift: 0.030, pushOut: 0.016 },
              { azim: 50, elev: 10, lift: 0.030, pushOut: 0.024, dropY: -0.048 },
              { azim: 48, elev: -20, lift: 0.028, pushOut: 0.030, dropY: -0.155 },
              { azim: 42, elev: -34, lift: 0.026, pushOut: 0.028, dropY: -0.240 },
            ],
            {
              width: 0.096,
              depth: 0.042,
              profile: 'booth_plume',
              tipShape: 'flame_hook',
              layer: 2,
              region: 'templeR',
              shadeMul: 1.02,
              hookN: 0.022,
              hookX: -0.014,
              tipStart: 0.56,
              tipEnd: 0.88,
              mobility: 0.62,
              outline: true,
            }
          )
        )
      );

      const maneAzims = [-172, -148, -124, -100, -76, -54, 54, 76, 100, 124, 148, 172, 180];
      maneAzims.forEach((az, i) => {
        const sign = az === 180 ? 1 : Math.sign(az);
        const absAz = Math.abs(az);
        const longDrop = absAz > 110 ? 0.30 : 0.20;
        strands.push(
          flowLock(
            [
              { azim: az, elev: 64, lift: 0.018 },
              { azim: az, elev: 40, lift: 0.040, pushOut: 0.024 },
              { azim: normAzim(az + sign * 6), elev: 14, lift: 0.044, pushOut: 0.052, dropY: -longDrop * 0.32 },
              { azim: normAzim(az + sign * 9), elev: -12, lift: 0.042, pushOut: 0.072, dropY: -longDrop * 0.68 },
            ],
            {
              width: 0.096,
              depth: 0.042,
              profile: 'booth_plume',
              tipShape: 'flame_hook',
              layer: 3,
              region: absAz > 125 ? 'rigidBase' : az < 0 ? 'sideL' : 'sideR',
              shadeMul: 1.04 + (i % 2) * 0.04,
              hookN: 0.034,
              tipStart: 0.54,
              tipEnd: 0.88,
              mobility: 0.50,
              outline: true,
              clearEars: true,
            }
          )
        );
        if (absAz > 75) {
          strands.push(
            flowLock(
              [
                { azim: az, elev: 14, lift: 0.016 },
                { azim: az, elev: -12, lift: 0.032, pushOut: 0.040, dropY: -0.08 },
                { azim: normAzim(az + sign * 5), elev: -28, lift: 0.036, pushOut: 0.070, dropY: -0.20 },
                { azim: normAzim(az + sign * 8), elev: -38, lift: 0.036, pushOut: 0.094, dropY: -0.34 },
              ],
              {
                width: 0.096,
                depth: 0.040,
                profile: 'booth_plume',
                tipShape: 'flame_hook',
                layer: 2,
                region: az < 0 ? 'plumeL' : 'plumeR',
                shadeMul: 0.96,
                hookN: 0.034,
                tipStart: 0.58,
                tipEnd: 0.90,
                mobility: 0.98,
                outline: i % 2 === 0,
                clearEars: true,
              }
            )
          );
        }
      });

      bp = {
        linerMode: 'swept_back',
        defaultBaseHex: '#fbbf24',
        signatureMidHex: '#f59e0b',
        signatureTipHex: '#dc2626',
        forceDualToneTip: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 05. INOSUKE HASHIBIRA — HEAD-FITTED WILD LAYERED WOLF-CUT
    // ========================================================================
    case 'anime_beast_wild_layered': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_tuft',
          tipShape: 'needle',
          flow: 'down',
          crownFit: 0.022,
          backLength: 0.20,
          sideLength: 0.16,
          flareOut: 0.028,
          hookN: 0.018,
          frontClearAzim: 42,
          hairlineElev: 33,
          napeDrop: -0.18,
          tipStart: 0.56,
          tipEnd: 0.92,
          clearEars: true,
        })
      );

      const inoBangs = [-42, -26, -12, 0, 14, 28, 42];
      inoBangs.forEach((az, i) => {
        const sign = Math.sign(az || 1);
        strands.push(
          flowLock(
            [
              { azim: az * 0.65, elev: 72, lift: 0.016 },
              { azim: az * 0.85, elev: 48, lift: 0.028, pushOut: 0.010 },
              { azim: az, elev: 22, lift: 0.026, pushOut: 0.016 },
              { azim: az + sign * 5, elev: 5, lift: 0.024, pushOut: 0.022, dropY: i % 2 === 0 ? -0.028 : -0.012 },
            ],
            {
              width: 0.074,
              depth: 0.030,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 2,
              region: az < 0 ? 'bangsL' : 'bangsR',
              shadeMul: 0.96 + (i % 3) * 0.04,
              hookN: 0.014,
              hookX: sign * 0.010,
              tipStart: 0.58,
              tipEnd: 0.94,
              mobility: 0.34,
              outline: true,
            }
          )
        );
      });

      const wolfAzims = [-165, -138, -110, -82, -56, 56, 82, 110, 138, 165, 180];
      wolfAzims.forEach((az, i) => {
        const sign = az === 180 ? 1 : Math.sign(az);
        strands.push(
          flowLock(
            [
              { azim: az, elev: 52, lift: 0.016 },
              { azim: normAzim(az + sign * 4), elev: 20, lift: 0.030, pushOut: 0.018 },
              { azim: normAzim(az + sign * 6), elev: -12, lift: 0.030, pushOut: 0.040, dropY: -0.08 },
              { azim: normAzim(az + sign * 8), elev: -28, lift: 0.028, pushOut: 0.064, dropY: -0.18 },
            ],
            {
              width: 0.084,
              depth: 0.034,
              profile: 'booth_plume',
              tipShape: 'flame_hook',
              layer: 3,
              region: Math.abs(az) > 125 ? (az < 0 ? 'napeL' : 'napeR') : az < 0 ? 'sideL' : 'sideR',
              shadeMul: 1.03 + (i % 2) * 0.04,
              hookN: 0.026,
              tipStart: 0.58,
              tipEnd: 0.92,
              mobility: 0.62,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      bp = {
        linerMode: 'bangs_full',
        defaultBaseHex: '#141724',
        signatureMidHex: '#1b264a',
        signatureTipHex: '#2563eb',
        forceDualToneTip: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 06. SHINOBU KOCHO — SNUG SILKY YAKAIMAKI SCULPTED COIL BUN + BUTTERFLY
    // ========================================================================
    case 'anime_butterfly_yakaimaki': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_ribbon',
          tipShape: 'rounded',
          flow: 'gather_back',
          crownFit: 0.020,
          flareOut: 0.012,
          frontClearAzim: 40,
          hairlineElev: 34,
          tipStart: 0.62,
          tipEnd: 0.96,
          clearEars: true,
        })
      );

      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 10, elev: 68, lift: 0.014 },
              { azim: 18, elev: 42, lift: 0.024, pushOut: 0.008 },
              { azim: 22, elev: 16, lift: 0.022, pushOut: 0.010 },
              { azim: 14, elev: 4, lift: 0.018, pushOut: 0.008, dropY: -0.014 },
            ],
            {
              width: 0.068,
              depth: 0.026,
              profile: 'booth_ribbon',
              tipShape: 'needle',
              layer: 2,
              region: 'bangsR',
              shadeMul: 1.0,
              hookX: -0.010,
              tipStart: 0.62,
              tipEnd: 0.95,
              mobility: 0.24,
              outline: true,
            }
          )
        ),
        ...symLock(
          flowLock(
            [
              { azim: 30, elev: 62, lift: 0.015 },
              { azim: 46, elev: 30, lift: 0.024, pushOut: 0.010 },
              { azim: 52, elev: -4, lift: 0.022, pushOut: 0.012, dropY: -0.042 },
              { azim: 42, elev: -24, lift: 0.018, pushOut: 0.010, dropY: -0.102 },
            ],
            {
              width: 0.072,
              depth: 0.028,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.04,
              hookX: -0.018,
              hookN: -0.008,
              tipStart: 0.60,
              tipEnd: 0.94,
              mobility: 0.50,
              outline: true,
            }
          )
        ),
        ...symLock(
          flowLock(
            [
              { azim: 64, elev: 40, lift: 0.014 },
              { azim: 68, elev: 8, lift: 0.024, pushOut: 0.012 },
              { azim: 64, elev: -20, lift: 0.020, pushOut: 0.012, dropY: -0.072 },
            ],
            {
              width: 0.064,
              depth: 0.026,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 2,
              region: 'sideR',
              shadeMul: 0.96,
              hookX: -0.012,
              tipStart: 0.58,
              tipEnd: 0.95,
              mobility: 0.44,
              outline: true,
            }
          )
        )
      );

      // Smooth non-twisted Yakaimaki Bun using bun-centered radial normals!
      strands.push(
        ...buildSculptedHairBunLocks([0, 0.095, -0.194], 0.106, 0.100, 0.084, 0.62)
      );

      bp = {
        linerMode: 'part_center',
        defaultBaseHex: '#181424',
        signatureMidHex: '#2e1d4a',
        signatureTipHex: '#9333ea',
        forceDualToneTip: true,
        hasYakaimakiBun: true,
        hasButterflyPin: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 07. MUICHIRO TOKITO — SNUG WAIST-LENGTH SILKY HIME-CUT CASCADE
    // ========================================================================
    case 'anime_mist_hime_cascade': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_ribbon',
          tipShape: 'hime_blunt',
          flow: 'down',
          crownFit: 0.020,
          backLength: 0.54,
          sideLength: 0.36,
          flareOut: 0.020,
          hookN: 0.006,
          frontClearAzim: 42,
          hairlineElev: 33,
          napeDrop: -0.50,
          tipStart: 0.62,
          tipEnd: 0.92,
          clearEars: true,
        })
      );

      const himeBangs = [-36, -22, -8, 8, 22, 36];
      himeBangs.forEach((az, i) => {
        strands.push(
          flowLock(
            [
              { azim: az * 0.75, elev: 72, lift: 0.016 },
              { azim: az * 0.90, elev: 48, lift: 0.024, pushOut: 0.008 },
              { azim: az, elev: 24, lift: 0.024, pushOut: 0.012 },
              { azim: az, elev: 11, lift: 0.022, pushOut: 0.014, dropY: -0.012 },
            ],
            {
              width: 0.082,
              depth: 0.028,
              profile: 'booth_ribbon',
              tipShape: 'hime_blunt',
              layer: 2,
              region: az < 0 ? 'bangsL' : 'bangsR',
              shadeMul: 0.98 + (i % 2) * 0.04,
              tipStart: 0.74,
              tipEnd: 0.98,
              mobility: 0.22,
              outline: true,
            }
          )
        );
      });

      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 48, elev: 58, lift: 0.016 },
              { azim: 54, elev: 22, lift: 0.024, pushOut: 0.010 },
              { azim: 52, elev: -14, lift: 0.022, pushOut: 0.014, dropY: -0.085 },
              { azim: 48, elev: -30, lift: 0.020, pushOut: 0.018, dropY: -0.195 },
            ],
            {
              width: 0.076,
              depth: 0.028,
              profile: 'booth_ribbon',
              tipShape: 'hime_blunt',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.04,
              tipStart: 0.64,
              tipEnd: 0.94,
              mobility: 0.56,
              outline: true,
            }
          )
        )
      );

      const longAzims = [-168, -142, -116, -90, -68, 68, 90, 116, 142, 168, 180];
      longAzims.forEach((az, i) => {
        const isCenter = Math.abs(az) > 130;
        const drop = isCenter ? 0.60 : 0.50;
        strands.push(
          flowLock(
            [
              { azim: az, elev: 70, lift: 0.018 },
              { azim: az, elev: 32, lift: 0.028, pushOut: 0.018 },
              { azim: az, elev: -8, lift: 0.028, pushOut: 0.036, dropY: -drop * 0.28 },
              { azim: az, elev: -26, lift: 0.028, pushOut: 0.056, dropY: -drop * 0.66 },
              { azim: az, elev: -34, lift: 0.028, pushOut: 0.070, dropY: -drop },
            ],
            {
              width: 0.104,
              depth: 0.032,
              profile: 'booth_ribbon',
              tipShape: 'hime_blunt',
              layer: 3,
              region: isCenter ? (az < 0 ? 'plumeL' : 'plumeR') : az < 0 ? 'sideL' : 'sideR',
              shadeMul: 1.01 + (i % 2) * 0.04,
              waveAmp: 0.007 * (i % 2 === 0 ? 1 : -1),
              waveFreq: 1.5,
              tipStart: 0.64,
              tipEnd: 0.92,
              mobility: isCenter ? 1.05 : 0.78,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      bp = {
        linerMode: 'bangs_full',
        defaultBaseHex: '#161822',
        signatureMidHex: '#1b2b34',
        signatureTipHex: '#2dd4bf',
        forceDualToneTip: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 08. MITSURI KANROJI — HEAD-FITTED LUSH BANGS + 3 WOVEN 3D BRAIDS
    // ========================================================================
    case 'anime_love_triple_braids': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_tuft',
          tipShape: 'rounded',
          flow: 'gather_back',
          crownFit: 0.024,
          flareOut: 0.016,
          frontClearAzim: 42,
          hairlineElev: 33,
          tipStart: 0.85,
          tipEnd: 1.0,
          clearEars: true,
        })
      );

      const mitBangs = [-38, -22, -8, 8, 22, 38];
      mitBangs.forEach((az, i) => {
        strands.push(
          flowLock(
            [
              { azim: az * 0.72, elev: 72, lift: 0.018 },
              { azim: az * 0.88, elev: 48, lift: 0.030, pushOut: 0.012 },
              { azim: az, elev: 24, lift: 0.028, pushOut: 0.016 },
              { azim: az, elev: 11, lift: 0.024, pushOut: 0.012, dropY: -0.010 },
            ],
            {
              width: 0.084,
              depth: 0.036,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 2,
              region: az < 0 ? 'bangsL' : 'bangsR',
              shadeMul: 0.98 + (i % 2) * 0.04,
              hookN: -0.008,
              tipStart: 0.74,
              tipEnd: 0.98,
              mobility: 0.24,
              outline: true,
            }
          )
        );
      });

      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 50, elev: 54, lift: 0.016 },
              { azim: 58, elev: 18, lift: 0.028, pushOut: 0.014 },
              { azim: 56, elev: -12, lift: 0.026, pushOut: 0.016, dropY: -0.055 },
              { azim: 46, elev: -28, lift: 0.022, pushOut: 0.012, dropY: -0.120 },
            ],
            {
              width: 0.074,
              depth: 0.034,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.04,
              hookX: -0.016,
              tipStart: 0.65,
              tipEnd: 0.95,
              mobility: 0.50,
              outline: true,
            }
          )
        )
      );

      // 3 Thick 3D Woven Braids cleanly clearing both shoulders & back!
      const braidConfigs: { az: number; region: HairRegionBucketId; outX: number; outZ: number }[] = [
        { az: -128, region: 'plumeL', outX: -0.17, outZ: -0.06 },
        { az: 128, region: 'plumeR', outX: 0.17, outZ: -0.06 },
        { az: 180, region: 'plumeC', outX: 0.0, outZ: -0.14 },
      ];
      braidConfigs.forEach((b) => {
        const root = scalpPt(b.az, -12, 0.022);
        const rHint: [number, number, number] = [b.outX * 2.5, 0.2, b.outZ * 4 - 0.5];
        strands.push({
          pts: [
            root,
            [root[0] + b.outX * 0.48, root[1] - 0.14, root[2] + b.outZ * 0.60],
            [root[0] + b.outX * 0.85, root[1] - 0.32, root[2] + b.outZ * 0.90],
            [root[0] + b.outX * 0.98, root[1] - 0.50, root[2] + b.outZ * 1.00],
            [root[0] + b.outX * 1.02, root[1] - 0.64, root[2] + b.outZ * 1.06],
          ],
          width: 0.104,
          depth: 0.086,
          profile: 'booth_braid',
          tipShape: 'needle',
          layer: 3,
          region: b.region,
          shadeMul: 1.04,
          tipStart: 0.62,
          tipEnd: 0.88,
          mobility: 1.05,
          outline: true,
          rootNormalHint: rHint,
          bendAnchor: root,
          bendTStart: 0.04,
        });
        strands.push({
          pts: [
            [root[0] + b.outX * 0.98, root[1] - 0.54, root[2] + b.outZ * 1.00],
            [root[0] + b.outX * 1.04, root[1] - 0.64, root[2] + b.outZ * 1.08],
            [root[0] + b.outX * 1.08, root[1] - 0.74, root[2] + b.outZ * 1.12],
          ],
          width: 0.078,
          depth: 0.042,
          profile: 'booth_plume',
          tipShape: 'flame_hook',
          layer: 3,
          region: b.region,
          shadeMul: 1.06,
          tipStart: 0.05,
          tipEnd: 0.35,
          mobility: 1.12,
          outline: true,
          rootNormalHint: rHint,
          bendAnchor: root,
          bendWeightMin: 0.94,
          bendWeightMax: 1.14,
        });
      });

      bp = {
        linerMode: 'bangs_full',
        defaultBaseHex: '#f9a8d4',
        signatureMidHex: '#f472b6',
        signatureTipHex: '#84cc16',
        forceDualToneTip: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 09. SANEMI SHINAZUGAWA — COMPACT ROUNDED SHAGGY CROWN & PARTED BANGS
    //     Rebuilt faithfully from Sanemi reference (zero protruding rod spikes)
    // ========================================================================
    case 'anime_wind_typhoon_spikes': {
      const strands: HairStrandSpec[] = [];

      // Snug cranial shell that clears the ears & keeps nape compact
      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_tuft',
          tipShape: 'needle',
          flow: 'down',
          crownFit: 0.022,
          backLength: 0.095,
          sideLength: 0.072,
          flareOut: 0.015,
          hookN: 0.01,
          frontClearAzim: 36,
          hairlineElev: 34,
          napeDrop: -0.055,
          clearEars: true,
          earClearCutout: true,
        })
      );

      // Iconic parted central bangs framing the brow & scar (thicker softly curved locks)
      const sanemiBangs = [
        { az: -15, sweep: 9, drop: -0.024, w: 0.072, d: 0.034, elEnd: 9 },
        { az: 15, sweep: -9, drop: -0.024, w: 0.072, d: 0.034, elEnd: 9 },
        { az: -29, sweep: 4, drop: -0.016, w: 0.064, d: 0.028, elEnd: 11 },
        { az: 29, sweep: -4, drop: -0.016, w: 0.064, d: 0.028, elEnd: 11 },
        { az: -6, sweep: 3, drop: -0.012, w: 0.044, d: 0.022, elEnd: 16 },
        { az: 6, sweep: -3, drop: -0.012, w: 0.044, d: 0.022, elEnd: 16 },
      ];
      sanemiBangs.forEach((b, i) => {
        strands.push(
          flowLock(
            [
              { azim: b.az * 0.7, elev: 66, lift: 0.018 },
              { azim: b.az, elev: 42, lift: 0.026, pushOut: 0.01 },
              { azim: b.az + b.sweep, elev: b.elEnd, lift: 0.022, pushOut: 0.014, dropY: b.drop },
            ],
            {
              width: b.w,
              depth: b.d,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 3,
              region: b.az < 0 ? 'bangsL' : 'bangsR',
              shadeMul: 1.02 + (i % 2) * 0.03,
              hookN: 0.008,
              hookX: -Math.sign(b.az) * 0.006,
              mobility: 0.14,
              bendTStart: 0.62,
              outline: i < 4,
            }
          )
        );
      });

      // Compact temple / cheek side locks tucked cleanly around the jaw & ears
      const sideTufts = [-46, -68, 46, 68];
      sideTufts.forEach((az) => {
        const sgn = Math.sign(az);
        strands.push(
          flowLock(
            [
              { azim: az * 0.85, elev: 44, lift: 0.014 },
              { azim: az, elev: 24, lift: 0.02, pushOut: 0.012 },
              { azim: az + sgn * 4, elev: 3, lift: 0.018, pushOut: 0.014, dropY: -0.014 },
            ],
            {
              width: 0.068,
              depth: 0.028,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 2,
              region: sgn < 0 ? 'templeL' : 'templeR',
              shadeMul: 0.99,
              hookN: 0.008,
              mobility: 0.12,
              bendTStart: 0.6,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      // Layered fluffy-spiky rounded halo wedges (broad shingled tufts, subtle outward tips — NO needles sticking straight out)
      const haloLayers: {
        startEl: number;
        midEl: number;
        endEl: number;
        lift: number;
        out: number;
        count: number;
        w: number;
        skipFront?: number;
      }[] = [
        { startEl: 58, midEl: 68, endEl: 73, lift: 0.034, out: 0.014, count: 10, w: 0.094 },
        { startEl: 46, midEl: 44, endEl: 38, lift: 0.028, out: 0.022, count: 13, w: 0.098, skipFront: 34 },
        { startEl: 28, midEl: 19, endEl: 10, lift: 0.022, out: 0.02, count: 11, w: 0.092, skipFront: 56 },
      ];
      haloLayers.forEach((ring, rIdx) => {
        for (let i = 0; i < ring.count; i++) {
          const az = normAzim(-180 + ((i + rIdx * 0.42) / ring.count) * 360);
          const absAz = Math.abs(az);
          if (ring.skipFront && absAz < ring.skipFront) continue;
          const sign = Math.sign(az || 1);
          strands.push(
            flowLock(
              [
                { azim: az, elev: ring.startEl, lift: 0.012 },
                { azim: normAzim(az + sign * 3), elev: ring.midEl, lift: ring.lift * 0.78, pushOut: ring.out * 0.5 },
                {
                  azim: normAzim(az + sign * 5),
                  elev: ring.endEl,
                  lift: ring.lift,
                  pushOut: ring.out,
                  dropY: rIdx === 0 ? 0.006 : -0.004,
                },
              ],
              {
                width: ring.w,
                depth: ring.w * 0.42,
                profile: 'booth_tuft',
                tipShape: 'needle',
                layer: rIdx === 0 ? 3 : 2,
                region:
                  rIdx === 0
                    ? 'rigidBase'
                    : absAz > 125
                      ? az < 0
                        ? 'napeL'
                        : 'napeR'
                      : az < 0
                        ? 'sideL'
                        : 'sideR',
                shadeMul: 0.97 + ((i + rIdx) % 3) * 0.04,
                hookN: 0.011,
                hookX: sign * 0.006,
                mobility: rIdx === 0 ? 0 : 0.14,
                bendTStart: 0.62,
                outline: true,
                clearEars: true,
              }
            )
          );
        }
      });

      bp = {
        linerMode: 'part_center',
        defaultBaseHex: '#e2e8f0',
        signatureMidHex: '#f1f5f9',
        signatureTipHex: '#cbd5e1',
        strands,
      };
      break;
    }

    // ========================================================================
    // 10. OBANAI IGURO — HEAD-FITTED SINUOUS ASYMMETRICAL WAVY SERPENT BOB
    // ========================================================================
    case 'anime_serpent_asym_waves': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_tuft',
          tipShape: 'needle',
          flow: 'down',
          crownFit: 0.022,
          backLength: 0.18,
          sideLength: 0.15,
          flareOut: 0.020,
          hookN: 0.010,
          waveAmp: 0.014,
          waveFreq: 2.2,
          frontClearAzim: 42,
          hairlineElev: 33,
          napeDrop: -0.15,
          clearEars: true,
        })
      );

      const serpentBangs = [
        { az: -34, drop: -0.048, sweep: -5, w: 0.074 },
        { az: -16, drop: -0.072, sweep: 5, w: 0.080 },
        { az: 2, drop: -0.036, sweep: 12, w: 0.074 },
        { az: 20, drop: -0.016, sweep: 14, w: 0.070 },
        { az: 38, drop: -0.032, sweep: 10, w: 0.072 },
      ];
      serpentBangs.forEach((b, i) => {
        strands.push(
          flowLock(
            [
              { azim: b.az * 0.68, elev: 72, lift: 0.016 },
              { azim: b.az, elev: 48, lift: 0.028, pushOut: 0.010 },
              { azim: b.az + b.sweep * 0.6, elev: 20, lift: 0.026, pushOut: 0.016 },
              { azim: b.az + b.sweep, elev: 2, lift: 0.024, pushOut: 0.018, dropY: b.drop },
            ],
            {
              width: b.w,
              depth: 0.030,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 2,
              region: b.az < 0 ? 'bangsL' : 'bangsR',
              shadeMul: 0.96 + (i % 2) * 0.05,
              waveAmp: 0.012,
              waveFreq: 2.2,
              mobility: 0.36,
              outline: true,
            }
          )
        );
      });

      const waveAzims = [-164, -134, -104, -74, -50, 50, 74, 104, 134, 164, 180];
      waveAzims.forEach((az, i) => {
        const sign = az === 180 ? 1 : Math.sign(az);
        strands.push(
          flowLock(
            [
              { azim: az, elev: 50, lift: 0.016 },
              { azim: az, elev: 18, lift: 0.028, pushOut: 0.016 },
              { azim: normAzim(az - sign * 4), elev: -12, lift: 0.026, pushOut: 0.024, dropY: -0.070 },
              { azim: normAzim(az - sign * 6), elev: -28, lift: 0.024, pushOut: 0.022, dropY: -0.150 },
            ],
            {
              width: 0.084,
              depth: 0.034,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 3,
              region: Math.abs(az) > 125 ? (az < 0 ? 'napeL' : 'napeR') : az < 0 ? 'sideL' : 'sideR',
              shadeMul: 1.02 + (i % 2) * 0.04,
              waveAmp: 0.016 * (i % 2 === 0 ? 1 : -1),
              waveFreq: 2.5,
              hookX: -sign * 0.012,
              mobility: 0.58,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      bp = {
        linerMode: 'part_right',
        defaultBaseHex: '#13141c',
        signatureMidHex: '#1d202e',
        signatureTipHex: '#2c3247',
        strands,
      };
      break;
    }

    // ========================================================================
    // 11. TENGEN UZUI — SNUG SWEPT-BACK HIGH TIE + SHINOBI HEADBAND
    // ========================================================================
    case 'anime_sound_flamboyant_tie': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_plume',
          tipShape: 'rounded',
          flow: 'gather_high',
          crownFit: 0.024,
          flareOut: 0.014,
          frontClearAzim: 36,
          hairlineElev: 36,
          clearEars: true,
        })
      );

      // Smooth front-to-back combed crown ridges above the shinobi headband (NO sideways ear swerve!)
      const ridgeOffsetsX = [-0.092, -0.062, -0.031, 0.0, 0.031, 0.062, 0.092];
      ridgeOffsetsX.forEach((ox, i) => {
        const domeY = 0.02 + 0.232 * Math.sqrt(Math.max(0.3, 1 - (ox / 0.19) * (ox / 0.19)));
        strands.push({
          pts: [
            [ox * 0.94, 0.158, Math.sqrt(Math.max(0.01, 0.145 * 0.145 - ox * ox))],
            [ox, domeY + 0.014, 0.03],
            [ox * 0.72, domeY + 0.008, -0.08],
            [ox * 0.28, 0.196, -0.168],
          ],
          width: 0.080,
          depth: 0.032,
          profile: 'booth_plume',
          tipShape: 'rounded',
          layer: 2,
          region: 'rigidBase',
          shadeMul: 0.96 + (i % 2) * 0.06,
          mobility: 0,
          outline: i % 2 === 0,
          rootNormalHint: [ox * 2.5, 0.85, 0.55],
        });
      });

      strands.push(
        flowLock(
          [
            { azim: -34, elev: 36, lift: 0.012 },
            { azim: -44, elev: 14, lift: 0.026, pushOut: 0.016 },
            { azim: -40, elev: -10, lift: 0.022, pushOut: 0.020, dropY: -0.062 },
          ],
          {
            width: 0.060,
            depth: 0.028,
            profile: 'booth_plume',
            tipShape: 'needle',
            layer: 3,
            region: 'templeL',
            shadeMul: 1.05,
            hookX: 0.014,
            mobility: 0.52,
            outline: true,
          }
        ),
        flowLock(
          [
            { azim: 48, elev: 32, lift: 0.012 },
            { azim: 56, elev: 6, lift: 0.026, pushOut: 0.016 },
            { azim: 52, elev: -20, lift: 0.022, pushOut: 0.018, dropY: -0.112 },
          ],
          {
            width: 0.064,
            depth: 0.030,
            profile: 'booth_plume',
            tipShape: 'needle',
            layer: 3,
            region: 'templeR',
            shadeMul: 1.05,
            hookX: -0.014,
            mobility: 0.56,
            outline: true,
          }
        )
      );

      strands.push(
        ...buildVolumetricPonytail([0, 0.194, -0.172], {
          lockCount: 10,
          length: 0.34,
          spreadX: 0.14,
          backArcZ: 0.13,
          width: 0.088,
          depth: 0.042,
          profile: 'booth_plume',
          tipShape: 'flame_hook',
          regionL: 'plumeC',
          regionR: 'plumeC',
          hookN: 0.034,
        })
      );

      bp = {
        linerMode: 'pulled_up',
        defaultBaseHex: '#f1f5f9',
        signatureMidHex: '#e2e8f0',
        signatureTipHex: '#cbd5e1',
        hasHighPonytail: true,
        hasSoundHeadband: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 12. KANAO TSUYURI — SNUG BANGS + RIGHT-SIDE PONYTAIL & BUTTERFLY PIN
    // ========================================================================
    case 'anime_flower_side_ponytail': {
      const strands: HairStrandSpec[] = [];

      // Uses fixed back-of-head geodesic gather_right — ZERO cross-face locks!
      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_ribbon',
          tipShape: 'rounded',
          flow: 'gather_right',
          crownFit: 0.021,
          flareOut: 0.012,
          frontClearAzim: 42,
          hairlineElev: 33,
          clearEars: true,
        })
      );

      const kanaoBangs = [-36, -20, -6, 8, 22, 36];
      kanaoBangs.forEach((az, i) => {
        strands.push(
          flowLock(
            [
              { azim: az * 0.72, elev: 72, lift: 0.016 },
              { azim: az * 0.88, elev: 48, lift: 0.026, pushOut: 0.010 },
              { azim: az, elev: 24, lift: 0.024, pushOut: 0.012 },
              { azim: az, elev: 11, lift: 0.022, pushOut: 0.010, dropY: -0.010 },
            ],
            {
              width: 0.080,
              depth: 0.030,
              profile: 'booth_ribbon',
              tipShape: 'needle',
              layer: 2,
              region: az < 0 ? 'bangsL' : 'bangsR',
              shadeMul: 0.98 + (i % 2) * 0.04,
              hookN: -0.008,
              mobility: 0.24,
              outline: true,
            }
          )
        );
      });

      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 48, elev: 56, lift: 0.016 },
              { azim: 56, elev: 20, lift: 0.026, pushOut: 0.012 },
              { azim: 52, elev: -14, lift: 0.024, pushOut: 0.014, dropY: -0.068 },
              { azim: 42, elev: -30, lift: 0.020, pushOut: 0.010, dropY: -0.140 },
            ],
            {
              width: 0.072,
              depth: 0.030,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.04,
              hookX: -0.016,
              mobility: 0.54,
              outline: true,
            }
          )
        )
      );

      strands.push(
        ...buildVolumetricPonytail([0.178, 0.166, -0.074], {
          lockCount: 9,
          length: 0.44,
          spreadX: 0.11,
          backArcZ: 0.08,
          sideBiasX: 0.12,
          width: 0.084,
          depth: 0.038,
          profile: 'booth_ribbon',
          tipShape: 'needle',
          regionL: 'plumeR',
          regionR: 'plumeR',
          waveAmp: 0.014,
          waveFreq: 2.0,
          hookN: 0.016,
        })
      );

      bp = {
        linerMode: 'bangs_full',
        defaultBaseHex: '#191722',
        signatureMidHex: '#252134',
        signatureTipHex: '#3b3352',
        hasSidePonytail: true,
        hasButterflyPin: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 13. NEZUKO KAMADO — SNUG WAIST-LENGTH WAVY TAISHO MANE
    // ========================================================================
    case 'anime_nezuko_wavy_long': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_tuft',
          tipShape: 'flame_hook',
          flow: 'down',
          crownFit: 0.024,
          backLength: 0.56,
          sideLength: 0.42,
          flareOut: 0.026,
          waveAmp: 0.020,
          waveFreq: 3.0,
          hookN: 0.016,
          frontClearAzim: 42,
          hairlineElev: 35,
          napeDrop: -0.52,
          tipStart: 0.60,
          tipEnd: 0.90,
          clearEars: true,
        })
      );

      // Swept-back forehead center crest sealing top hairline smoothly
      strands.push({
        pts: [
          scalpPt(0, 36, 0.008),
          scalpPt(0, 56, 0.026, 0, 0.008),
          [0, 0.260, 0.008],
          [0, 0.246, -0.098],
        ],
        width: 0.096,
        depth: 0.036,
        profile: 'booth_tuft',
        tipShape: 'rounded',
        layer: 2,
        region: 'rigidBase',
        shadeMul: 0.98,
        tipStart: 0.72,
        tipEnd: 0.98,
        mobility: 0,
        outline: false,
        rootNormalHint: [0, 0.8, 0.6],
      });

      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 18, elev: 38, lift: 0.009 },
              { azim: 36, elev: 34, lift: 0.028, pushOut: 0.012 },
              { azim: 50, elev: 10, lift: 0.028, pushOut: 0.018, dropY: -0.048 },
              { azim: 52, elev: -20, lift: 0.026, pushOut: 0.026, dropY: -0.19 },
              { azim: 48, elev: -34, lift: 0.024, pushOut: 0.032, dropY: -0.34 },
            ],
            {
              width: 0.088,
              depth: 0.036,
              profile: 'booth_tuft',
              tipShape: 'flame_hook',
              layer: 2,
              region: 'templeR',
              shadeMul: 1.02,
              waveAmp: 0.018,
              waveFreq: 3.0,
              tipStart: 0.62,
              tipEnd: 0.92,
              mobility: 0.76,
              outline: true,
            }
          )
        )
      );

      const nezAzims = [-168, -142, -116, -90, -66, 66, 90, 116, 142, 168, 180];
      nezAzims.forEach((az, i) => {
        const isBack = Math.abs(az) > 110;
        const drop = isBack ? 0.62 : 0.48;
        strands.push(
          flowLock(
            [
              { azim: az, elev: 70, lift: 0.018 },
              { azim: az, elev: 34, lift: 0.034, pushOut: 0.022 },
              { azim: az, elev: -6, lift: 0.034, pushOut: 0.046, dropY: -drop * 0.28 },
              { azim: az, elev: -26, lift: 0.032, pushOut: 0.068, dropY: -drop * 0.65 },
              { azim: az, elev: -36, lift: 0.030, pushOut: 0.084, dropY: -drop },
            ],
            {
              width: 0.112,
              depth: 0.042,
              profile: 'booth_tuft',
              tipShape: 'flame_hook',
              layer: 3,
              region: isBack ? (az < 0 ? 'plumeL' : 'plumeR') : az < 0 ? 'sideL' : 'sideR',
              shadeMul: 1.02 + (i % 2) * 0.04,
              waveAmp: 0.024 * (i % 2 === 0 ? 1 : -1),
              waveFreq: 3.2,
              hookN: 0.022,
              tipStart: 0.62,
              tipEnd: 0.88,
              mobility: isBack ? 1.10 : 0.84,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      bp = {
        linerMode: 'swept_back',
        defaultBaseHex: '#151218',
        signatureMidHex: '#2b191b',
        signatureTipHex: '#f97316',
        forceDualToneTip: true,
        hasNezukoRibbon: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 14. YORIICHI TSUGIKUNI — 100% TURNAROUND-FAITHFUL VOLUMINOUS SUN MANE
    //     (Swept wavy crown w/ burgundy streaks + open forehead + curved jaw wisp +
    //      S-wave collarbone framers + behind-ear nape wisps + massive S-wave high ponytail)
    // ========================================================================
    case 'anime_yoriichi_sun_mane': {
      const strands: HairStrandSpec[] = [];

      // LAYER 1: Snug cranial foundation pulled upward/backward into the high tie while keeping ears exposed
      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_plume',
          tipShape: 'rounded',
          flow: 'gather_high',
          crownFit: 0.020,
          flareOut: 0.012,
          frontClearAzim: 34,
          hairlineElev: 35,
          tipStart: 0.58,
          tipEnd: 0.94,
          clearEars: true,
          earClearCutout: true,
        })
      );

      // LAYER 2A: Swept-Back Wavy Crown Ridges with signature black-and-burgundy streaks converging to tie [0, 0.194, -0.172]
      const sweptCrownAzims = [-86, -68, -50, -34, -18, -5, 5, 18, 34, 50, 68, 86];
      sweptCrownAzims.forEach((az, i) => {
        const sign = Math.sign(az || 1);
        const absAz = Math.abs(az);
        const targetAz = sign * Math.min(176, 152 + absAz * 0.26);
        const startEl = absAz < 26 ? 39 : 34 - absAz * 0.12;
        const archLift = absAz < 42 ? 0.027 : 0.022;
        const hasCrimsonStreak = i % 2 === 1;
        strands.push(
          flowLock(
            [
              { azim: az, elev: startEl, lift: 0.010 },
              { azim: lerpAzimAroundBack(az, targetAz, 0.30), elev: 62, lift: archLift, pushOut: 0.007 },
              { azim: lerpAzimAroundBack(az, targetAz, 0.68), elev: 52, lift: 0.023, pushOut: 0.005 },
              { azim: targetAz, elev: 36, lift: 0.014 },
            ],
            {
              width: absAz < 30 ? 0.068 : 0.072,
              depth: 0.027,
              profile: 'booth_plume',
              tipShape: 'rounded',
              layer: 2,
              region: 'rigidBase',
              tipStart: hasCrimsonStreak ? 0.36 : 0.72,
              tipEnd: hasCrimsonStreak ? 0.96 : 1.32,
              shadeMul: hasCrimsonStreak ? 1.04 : 0.88,
              waveAmp: 0.004 * sign,
              waveFreq: 1.6,
              mobility: 0,
              outline: absAz >= 46 && i % 2 === 0,
              clearEars: true,
            }
          )
        );
      });

      // Side-to-back pulled ridges above the ear funneling crisply into the high tie
      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 92, elev: 19, lift: 0.012 },
              { azim: 120, elev: 26, lift: 0.018, pushOut: 0.004 },
              { azim: 150, elev: 32, lift: 0.017 },
              { azim: 175, elev: 36, lift: 0.014 },
            ],
            {
              width: 0.068,
              depth: 0.025,
              profile: 'booth_plume',
              tipShape: 'rounded',
              layer: 2,
              region: 'rigidBase',
              tipStart: 0.42,
              tipEnd: 1.02,
              shadeMul: 0.96,
              mobility: 0,
              outline: false,
              clearEars: true,
            }
          )
        )
      );

      // LAYER 3B: Organic Wavy Forehead & Temple Framing Strands (leaves center forehead & flame mark cleanly visible!)
      strands.push(
        // Character's right forehead wavy lock (viewer's left): gently arches off hairline past outer brow
        flowLock(
          [
            { azim: -24, elev: 40, lift: 0.012 },
            { azim: -31, elev: 31, lift: 0.026, pushOut: 0.013 },
            { azim: -34, elev: 18, lift: 0.025, pushOut: 0.015 },
            { azim: -30, elev: 6, lift: 0.020, pushOut: 0.012, dropY: -0.008 },
          ],
          {
            width: 0.050,
            depth: 0.023,
            profile: 'booth_plume',
            tipShape: 'needle',
            layer: 3,
            region: 'bangsL',
            shadeMul: 1.04,
            waveAmp: 0.006,
            waveFreq: 1.8,
            hookX: 0.006,
            tipStart: 0.48,
            tipEnd: 0.90,
            mobility: 0.22,
            outline: true,
          }
        ),
        // Subtle wavy upper-right temple crest framing above/outside the flame mark without obscuring it
        flowLock(
          [
            { azim: 26, elev: 41, lift: 0.012 },
            { azim: 34, elev: 33, lift: 0.025, pushOut: 0.012 },
            { azim: 40, elev: 21, lift: 0.024, pushOut: 0.014 },
            { azim: 38, elev: 10, lift: 0.019, pushOut: 0.011 },
          ],
          {
            width: 0.048,
            depth: 0.022,
            profile: 'booth_plume',
            tipShape: 'needle',
            layer: 3,
            region: 'bangsR',
            shadeMul: 1.03,
            waveAmp: -0.005,
            waveFreq: 1.8,
            hookX: -0.005,
            tipStart: 0.50,
            tipEnd: 0.90,
            mobility: 0.20,
            outline: true,
          }
        )
      );

      // LAYER 3C: Wavy Jawline Wisp + Dual Long S-Wave Collarbone Face-Framing Locks + Behind-Ear Nape Wisps
      strands.push(
        // 1) Shorter curved cheek/jaw-angle wisp (matches Top-Mid Side & 3/4 view curling at jaw height!)
        ...symLock(
          flowLock(
            [
              { azim: 45, elev: 32, lift: 0.013 },
              { azim: 50, elev: 12, lift: 0.022, pushOut: 0.013 },
              { azim: 47, elev: -12, lift: 0.020, pushOut: 0.015, dropY: -0.022 },
              { azim: 39, elev: -25, lift: 0.018, pushOut: 0.014, dropY: -0.048 },
            ],
            {
              width: 0.048,
              depth: 0.021,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.05,
              waveAmp: 0.008,
              waveFreq: 2.0,
              hookX: -0.010,
              tipStart: 0.48,
              tipEnd: 0.90,
              mobility: 0.34,
              outline: true,
            }
          )
        ),
        // 2) Main long S-wave collarbone face-framing lock in front of ear
        ...symLock(
          flowLock(
            [
              { azim: 48, elev: 34, lift: 0.013 },
              { azim: 54, elev: 8, lift: 0.023, pushOut: 0.014 },
              { azim: 52, elev: -18, lift: 0.022, pushOut: 0.020, dropY: -0.072 },
              { azim: 43, elev: -34, lift: 0.023, pushOut: 0.026, dropY: -0.156 },
            ],
            {
              width: 0.062,
              depth: 0.025,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.06,
              waveAmp: 0.012,
              waveFreq: 2.2,
              hookX: -0.014,
              tipStart: 0.54,
              tipEnd: 0.92,
              mobility: 0.54,
              outline: true,
            }
          )
        ),
        // 3) Secondary outer wavy temple-to-neck lock layering naturally beside/behind the main lock
        ...symLock(
          flowLock(
            [
              { azim: 60, elev: 30, lift: 0.013 },
              { azim: 66, elev: 4, lift: 0.021, pushOut: 0.015 },
              { azim: 65, elev: -20, lift: 0.021, pushOut: 0.022, dropY: -0.062 },
              { azim: 58, elev: -34, lift: 0.021, pushOut: 0.028, dropY: -0.118 },
            ],
            {
              width: 0.056,
              depth: 0.023,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.02,
              waveAmp: -0.010,
              waveFreq: 2.1,
              hookX: 0.008,
              tipStart: 0.54,
              tipEnd: 0.92,
              mobility: 0.50,
              outline: true,
              clearEars: true,
            }
          )
        ),
        // 4) Crisp behind-ear nape wisps tucked right beneath the ear pinna (exact SIDE VIEW detail)
        ...symLock(
          flowLock(
            [
              { azim: 112, elev: -8, lift: 0.010 },
              { azim: 116, elev: -22, lift: 0.012, pushOut: 0.008, dropY: -0.012 },
              { azim: 120, elev: -30, lift: 0.011, pushOut: 0.013, dropY: -0.020 },
            ],
            {
              width: 0.032,
              depth: 0.015,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'rigidBase',
              shadeMul: 1.00,
              hookN: 0.006,
              tipStart: 0.45,
              tipEnd: 0.90,
              mobility: 0,
              outline: true,
              clearEars: true,
            }
          )
        ),
        ...symLock(
          flowLock(
            [
              { azim: 128, elev: -12, lift: 0.010 },
              { azim: 135, elev: -26, lift: 0.013, pushOut: 0.010, dropY: -0.020 },
              { azim: 142, elev: -34, lift: 0.012, pushOut: 0.016, dropY: -0.042 },
            ],
            {
              width: 0.040,
              depth: 0.017,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'rigidBase',
              shadeMul: 0.98,
              waveAmp: 0.006,
              waveFreq: 1.8,
              hookN: 0.008,
              tipStart: 0.48,
              tipEnd: 0.90,
              mobility: 0,
              outline: true,
              clearEars: true,
            }
          )
        ),
        // 5) Lower nape-shoulder transition locks visible flanking the ponytail in Back & Side views
        ...symLock(
          flowLock(
            [
              { azim: 148, elev: -16, lift: 0.012 },
              { azim: 154, elev: -30, lift: 0.016, pushOut: 0.014, dropY: -0.048 },
              { azim: 158, elev: -38, lift: 0.016, pushOut: 0.022, dropY: -0.105 },
            ],
            {
              width: 0.056,
              depth: 0.022,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 2,
              region: 'rigidBase',
              shadeMul: 0.94,
              waveAmp: -0.009,
              waveFreq: 2.0,
              hookN: 0.010,
              tipStart: 0.52,
              tipEnd: 0.90,
              mobility: 0,
              outline: true,
              clearEars: true,
            }
          )
        )
      );

      // LAYER 2 & 3D: Monumental Voluminous S-Wave Yoriichi High Ponytail (32 cohesive locks!)
      // Origin matches tie at [0, 0.194, -0.172]. All cascading tiers share one unified pivot
      // behind the upper arch ([0, 0.214, -0.226]) so the ENTIRE ponytail flows as ONE coherent mane!
      const tie: [number, number, number] = [0, 0.194, -0.172];
      const unifiedTailAnchor: [number, number, number] = [0, 0.214, -0.226];
      const upperCrestAnchor: [number, number, number] = [0, 0.285, -0.246];

      const addTailWave = (
        pts: [number, number, number][],
        w: number,
        d: number,
        frac: number,
        opts?: {
          layer?: 2 | 3;
          waveAmp?: number;
          waveFreq?: number;
          hookN?: number;
          hookX?: number;
          shade?: number;
          outline?: boolean;
          tipStart?: number;
          tipEnd?: number;
          bendAnchor?: [number, number, number];
          bendTStart?: number;
          bendWeightMax?: number;
          midHex?: string;
          tipHex?: string;
        }
      ) => {
        strands.push({
          pts,
          width: w,
          depth: d,
          profile: 'booth_plume',
          tipShape: 'needle',
          layer: opts?.layer ?? 3,
          region: 'plumeC',
          midHex: opts?.midHex,
          tipHex: opts?.tipHex,
          shadeMul: opts?.shade ?? (1.00 + Math.abs(frac) * 0.04),
          waveAmp: opts?.waveAmp ?? 0.014 * (frac >= 0 ? 1 : -1),
          waveFreq: opts?.waveFreq ?? 2.2,
          hookN: opts?.hookN ?? 0.016,
          hookX: opts?.hookX ?? -frac * 0.012,
          tipStart: opts?.tipStart ?? 0.50,
          tipEnd: opts?.tipEnd ?? 0.90,
          mobility: 1.25,
          outline: opts?.outline ?? true,
          rootNormalHint: [frac * 0.30, 0.45, -0.92],
          bendAnchor: opts?.bendAnchor ?? unifiedTailAnchor,
          bendTStart: opts?.bendTStart ?? 0.22,
          bendWeightMax: opts?.bendWeightMax,
        });
      };

      // Tier 0: Inner Dense Core (5 thick overlapping dark plum-black locks sealing the entire spine)
      for (let i = 0; i < 5; i++) {
        const frac = (i / 4) * 2 - 1;
        const absF = Math.abs(frac);
        const coreLen = 0.62 - absF * 0.08;
        addTailWave(
          [
            [tie[0] + frac * 0.012, tie[1] - 0.004, tie[2] + 0.004],
            [frac * 0.042, 0.274 - absF * 0.016, -0.236],
            [frac * 0.092, 0.132 - absF * 0.018, -0.326],
            [frac * 0.104, -0.105, -0.328],
            [frac * 0.068, tie[1] - coreLen, -0.312 + absF * 0.018],
          ],
          0.114,
          0.050,
          frac,
          {
            layer: 2,
            shade: 0.86,
            outline: false,
            waveAmp: 0.010 * (i % 2 === 0 ? 1 : -1),
            waveFreq: 2.0,
            hookN: 0.010,
            tipStart: 0.58,
            bendTStart: 0.22,
          }
        );
      }

      // Tier A: Tall Iconic Rounded Crest Plumes (6 arched locks rising ABOVE head height, visible from Front & 3/4!)
      const topCrest = [
        { frac: -0.82, peakX: -0.064, peakY: 0.292, peakZ: -0.232, endX: -0.106, endY: 0.214, endZ: -0.322, w: 0.078 },
        { frac: -0.44, peakX: -0.036, peakY: 0.318, peakZ: -0.228, endX: -0.062, endY: 0.246, endZ: -0.334, w: 0.084 },
        { frac: -0.10, peakX: -0.010, peakY: 0.328, peakZ: -0.224, endX: -0.018, endY: 0.252, endZ: -0.342, w: 0.086 },
        { frac: 0.18, peakX: 0.018, peakY: 0.324, peakZ: -0.226, endX: 0.028, endY: 0.242, endZ: -0.340, w: 0.084 },
        { frac: 0.54, peakX: 0.048, peakY: 0.308, peakZ: -0.230, endX: 0.076, endY: 0.226, endZ: -0.330, w: 0.080 },
        { frac: 0.88, peakX: 0.070, peakY: 0.284, peakZ: -0.234, endX: 0.112, endY: 0.198, endZ: -0.316, w: 0.076 },
      ];
      topCrest.forEach((f, idx) => {
        addTailWave(
          [
            [tie[0] + f.frac * 0.014, tie[1] + 0.008, tie[2]],
            [f.peakX * 0.55, tie[1] + (f.peakY - tie[1]) * 0.65, -0.205],
            [f.peakX, f.peakY, f.peakZ],
            [f.endX, f.endY, f.endZ],
          ],
          f.w,
          0.038,
          f.frac,
          {
            hookN: 0.020,
            tipStart: 0.52,
            waveAmp: 0.008 * (idx % 2 === 0 ? 1 : -1),
            waveFreq: 1.6,
            bendAnchor: upperCrestAnchor,
            bendTStart: 0.42,
            bendWeightMax: 0.42,
          }
        );
      });

      // Tier B: Upper-Back Wavy Layered Plumes (7 staggered locks swelling over upper back down to y = +0.01..+0.11)
      for (let i = 0; i < 7; i++) {
        const frac = (i / 6) * 2 - 1;
        const absF = Math.abs(frac);
        const endY = 0.025 + (i % 2 === 0 ? 0.028 : -0.022) + absF * 0.052;
        addTailWave(
          [
            [tie[0] + frac * 0.015, tie[1] + 0.004, tie[2]],
            [frac * 0.068, 0.284 - absF * 0.020, -0.238],
            [frac * 0.138, 0.186 - absF * 0.018, -0.348 + absF * 0.022],
            [frac * 0.168, endY, -0.376 + absF * 0.034],
          ],
          0.088,
          0.040,
          frac,
          {
            hookN: 0.024,
            waveAmp: 0.016 * (i % 2 === 0 ? 1 : -1),
            waveFreq: 2.0,
            tipStart: 0.48,
            bendTStart: 0.22,
          }
        );
      }

      // Tier C: Mid-Back Full S-Wave Cascade (7 broadest layered locks creating the lush mid silhouette!)
      for (let i = 0; i < 7; i++) {
        const frac = (i / 6) * 2 - 1;
        const absF = Math.abs(frac);
        const endY = -0.185 + (i % 2 === 0 ? 0.032 : -0.028) + absF * 0.065;
        addTailWave(
          [
            [tie[0] + frac * 0.015, tie[1] - 0.002, tie[2]],
            [frac * 0.070, 0.264 - absF * 0.018, -0.242],
            [frac * 0.156, 0.078 + absF * 0.022, -0.358 + absF * 0.024],
            [frac * 0.182, -0.072 + absF * 0.026, -0.342 + absF * 0.028],
            [frac * 0.172, endY, -0.368 + absF * 0.036],
          ],
          0.092,
          0.042,
          frac,
          {
            hookN: 0.022,
            waveAmp: 0.019 * (i % 2 === 0 ? 1 : -1),
            waveFreq: 2.4,
            tipStart: 0.50,
            bendTStart: 0.22,
          }
        );
      }

      // Tier D: Long Trailing S-Wave Tail & Crimson Flame Tips (7 tapered flowing locks down to y = -0.36..-0.47!)
      for (let i = 0; i < 7; i++) {
        const frac = (i / 6) * 2 - 1;
        const absF = Math.abs(frac);
        const tailLen = 0.65 - absF * 0.13 + (i % 2 === 1 ? 0.028 : 0);
        const endY = tie[1] - tailLen;
        addTailWave(
          [
            [tie[0] + frac * 0.014, tie[1] - 0.005, tie[2] + 0.002],
            [frac * 0.062, 0.246 - absF * 0.016, -0.240],
            [frac * 0.132, 0.028, -0.346 + absF * 0.018],
            [frac * 0.138, tie[1] - tailLen * 0.62, -0.318 + absF * 0.018],
            [frac * 0.098, endY, -0.348 + absF * 0.026],
          ],
          0.090,
          0.038,
          frac,
          {
            layer: 3,
            shade: 1.03 + (i % 2) * 0.03,
            hookN: 0.020,
            waveAmp: 0.021 * (i % 2 === 0 ? 1 : -1),
            waveFreq: 2.6,
            tipStart: 0.50,
            tipEnd: 0.88,
            bendTStart: 0.22,
          }
        );
      }

      bp = {
        linerMode: 'swept_back',
        defaultBaseHex: '#13090c',
        signatureMidHex: '#4f111a',
        signatureTipHex: '#a3202c',
        forceDualToneTip: true,
        hasHighPonytail: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 15. SUNG JIN-WOO — 100% STUDY-FAITHFUL 6-VIEW LAYERED SHADOW MONARCH CUT
    //     (Asymmetric double-crest crown + dense jagged bangs + visible-ear sideburns + 3-tier nape feathers)
    // ========================================================================
    case 'anime_shadow_monarch_part': {
      const strands: HairStrandSpec[] = [];

      // LAYER 1: Snug 360° cranial shingle foundation with clean ear-arch cutout & high mid-neck nape
      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_tuft',
          tipShape: 'needle',
          flow: 'down',
          crownFit: 0.019,
          backLength: 0.040,
          sideLength: 0.028,
          flareOut: 0.008,
          hookN: 0.007,
          frontClearAzim: 46,
          hairlineElev: 34,
          napeDrop: -0.018,
          clearEars: true,
          earClearCutout: true,
        })
      );

      // LAYER 2A: Rounded Upper-Crown Volume Mantle (rich layered plumage over top crown, zero flat cap)
      const crownFanAzims = [-168, -140, -112, -84, -56, -24, 14, 46, 78, 108, 138, 166];
      crownFanAzims.forEach((az, i) => {
        const biasSign = az < -10 ? -1 : az > 25 ? 1 : -1;
        const endAz = normAzim(az + biasSign * 4);
        strands.push(
          flowLock(
            [
              { azim: az, elev: 80, lift: 0.017 },
              { azim: lerpAzimShortest(az, endAz, 0.45), elev: 62, lift: 0.024, pushOut: 0.004 },
              { azim: endAz, elev: 40, lift: 0.021, pushOut: 0.010 },
            ],
            {
              width: 0.084,
              depth: 0.030,
              profile: 'booth_plume',
              tipShape: 'flame_hook',
              layer: 2,
              region: 'rigidBase',
              shadeMul: 0.94 + (i % 3) * 0.04,
              hookN: 0.010,
              tipStart: 0.48,
              tipEnd: 0.92,
              mobility: 0,
              outline: i % 2 === 0,
            }
          )
        );
      });

      // LAYER 3A: Signature Sung Jin-Woo Asymmetric Top Crescent Cowlicks & Flared Crown Wings
      // Exact match to Front, Side, 3/4 Left, 3/4 Right & Back perspectives!
      const signatureCrests: { pts: [number, number, number][]; w: number; d: number; shade: number; hookN?: number }[] = [
        // 1) Main upper-top crescent cowlick sweeping upward & left-back (-X, -Z) with crisp lifted tip
        {
          pts: [
            [0.024, 0.214, -0.014],
            [-0.032, 0.256, -0.040],
            [-0.108, 0.280, -0.062],
            [-0.156, 0.292, -0.072],
          ],
          w: 0.064,
          d: 0.028,
          shade: 1.08,
          hookN: 0.012,
        },
        // 2) Secondary inner-top crescent spike curving right beside/behind the main crescent
        {
          pts: [
            [0.052, 0.210, -0.044],
            [0.006, 0.248, -0.068],
            [-0.052, 0.272, -0.090],
            [-0.092, 0.282, -0.100],
          ],
          w: 0.058,
          d: 0.026,
          shade: 1.05,
          hookN: 0.010,
        },
        // 3) Forward-upper crown crescent tuft arching cleanly over top apex
        {
          pts: [
            [0.012, 0.216, 0.030],
            [-0.028, 0.252, 0.004],
            [-0.082, 0.254, -0.028],
            [-0.128, 0.236, -0.046],
          ],
          w: 0.060,
          d: 0.026,
          shade: 1.05,
        },
        // 4) Upper-left (-X) protruding crown wing (visible at top-left in FRONT, top-right in BACK)
        {
          pts: [
            [-0.070, 0.194, -0.024],
            [-0.148, 0.208, -0.044],
            [-0.222, 0.194, -0.052],
          ],
          w: 0.062,
          d: 0.026,
          shade: 1.07,
          hookN: 0.011,
        },
        // 5) Mid-left (-X) iconic flared outer wing spike
        {
          pts: [
            [-0.106, 0.154, -0.032],
            [-0.178, 0.136, -0.050],
            [-0.230, 0.116, -0.064],
          ],
          w: 0.058,
          d: 0.025,
          shade: 1.06,
        },
        // 6) Lower-left rear feather flick (distinct rear-side wing in SIDE & BACK views)
        {
          pts: [
            [-0.112, 0.114, -0.098],
            [-0.168, 0.088, -0.128],
            [-0.202, 0.066, -0.150],
          ],
          w: 0.062,
          d: 0.026,
          shade: 1.03,
        },
        // 7) Upper-right (+X) sleek tucked counter-feather (matches cleaner right contour in FRONT & 3/4 RIGHT)
        {
          pts: [
            [0.088, 0.184, -0.024],
            [0.158, 0.168, -0.040],
            [0.196, 0.144, -0.046],
          ],
          w: 0.062,
          d: 0.026,
          shade: 1.04,
        },
        // 8) Mid-right (+X) subtle side-crown feather break
        {
          pts: [
            [0.112, 0.138, -0.042],
            [0.168, 0.112, -0.062],
            [0.195, 0.088, -0.074],
          ],
          w: 0.058,
          d: 0.025,
          shade: 1.02,
        },
        // 9) Upper-rear crown stepped silhouette spike (visible behind top apex in SIDE & 3/4 RIGHT views)
        {
          pts: [
            [0.006, 0.196, -0.088],
            [-0.012, 0.214, -0.156],
            [-0.028, 0.198, -0.214],
          ],
          w: 0.068,
          d: 0.028,
          shade: 1.05,
          hookN: 0.012,
        },
        // 10) Secondary rear-crown off-center spike flanking right-rear profile
        {
          pts: [
            [0.054, 0.184, -0.084],
            [0.072, 0.182, -0.152],
            [0.082, 0.160, -0.204],
          ],
          w: 0.062,
          d: 0.026,
          shade: 1.03,
        },
      ];
      signatureCrests.forEach((c) => {
        strands.push({
          pts: c.pts,
          width: c.w,
          depth: c.d,
          profile: 'booth_plume',
          tipShape: 'needle',
          layer: 3,
          region: 'rigidBase',
          shadeMul: c.shade,
          hookN: c.hookN ?? 0.008,
          tipStart: 0.48,
          tipEnd: 0.90,
          mobility: 0,
          outline: true,
        });
      });

      // LAYER 2B: Dense Upper-Forehead Bangs Under-Layer (builds full anime fringe volume, zero brow leaks)
      const underFringe = [
        { sAz: -46, eAz: -44, drop: -0.003, w: 0.072 },
        { sAz: -28, eAz: -25, drop: -0.006, w: 0.074 },
        { sAz: -10, eAz: -6, drop: -0.008, w: 0.076 },
        { sAz: 8, eAz: 5, drop: -0.008, w: 0.076 },
        { sAz: 26, eAz: 24, drop: -0.006, w: 0.074 },
        { sAz: 44, eAz: 42, drop: -0.003, w: 0.072 },
      ];
      underFringe.forEach((f, i) => {
        strands.push(
          flowLock(
            [
              { azim: f.sAz * 0.92, elev: 68, lift: 0.016 },
              { azim: lerpAzimShortest(f.sAz, f.eAz, 0.45), elev: 44, lift: 0.025, pushOut: 0.009 },
              { azim: f.eAz, elev: 14, lift: 0.022, pushOut: 0.011, dropY: f.drop },
            ],
            {
              width: f.w,
              depth: 0.026,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 2,
              region: f.eAz < 0 ? 'bangsL' : 'bangsR',
              shadeMul: 0.92 + (i % 2) * 0.03,
              mobility: 0.18,
              outline: false,
            }
          )
        );
      });

      // LAYER 3B: Primary Foreground Jagged Bangs Curtain (10 crisp pointed blades dipping across the eye line!)
      const mainBangs: {
        sAz: number;
        eAz: number;
        endEl: number;
        lift: number;
        push: number;
        drop: number;
        w: number;
        d: number;
        hookX: number;
        shade: number;
      }[] = [
        // Left temple sweep
        { sAz: -52, eAz: -48, endEl: 4, lift: 0.024, push: 0.012, drop: -0.012, w: 0.062, d: 0.026, hookX: 0.008, shade: 1.00 },
        // Left outer brow blade
        { sAz: -40, eAz: -35, endEl: 2, lift: 0.026, push: 0.014, drop: -0.010, w: 0.066, d: 0.028, hookX: 0.010, shade: 1.04 },
        // Left mid eye blade (curves softly inward toward nose bridge)
        { sAz: -27, eAz: -20, endEl: 0, lift: 0.028, push: 0.016, drop: -0.012, w: 0.068, d: 0.029, hookX: 0.014, shade: 1.06 },
        // Left-center V-converging blade (dips cleanly over eye line above nose bridge)
        { sAz: -14, eAz: 2, endEl: -1, lift: 0.029, push: 0.018, drop: -0.014, w: 0.066, d: 0.029, hookX: 0.010, shade: 1.05 },
        // Right-center overlapping cross V-blade
        { sAz: 10, eAz: -5, endEl: 0, lift: 0.031, push: 0.019, drop: -0.013, w: 0.066, d: 0.029, hookX: -0.012, shade: 1.08 },
        // Right inner eye blade
        { sAz: 21, eAz: 14, endEl: 1, lift: 0.028, push: 0.016, drop: -0.011, w: 0.068, d: 0.028, hookX: -0.013, shade: 1.04 },
        // Right mid brow blade
        { sAz: 33, eAz: 28, endEl: 2, lift: 0.026, push: 0.015, drop: -0.010, w: 0.066, d: 0.028, hookX: -0.010, shade: 1.06 },
        // Right outer temple blade
        { sAz: 44, eAz: 41, endEl: 4, lift: 0.025, push: 0.013, drop: -0.012, w: 0.062, d: 0.026, hookX: -0.008, shade: 1.01 },
        // Fine foreground center-left & center-right splinter locks (crispy anime silhouette breaks)
        { sAz: -20, eAz: -12, endEl: 7, lift: 0.033, push: 0.018, drop: -0.004, w: 0.044, d: 0.022, hookX: 0.008, shade: 1.08 },
        { sAz: 22, eAz: 17, endEl: 6, lift: 0.033, push: 0.018, drop: -0.005, w: 0.044, d: 0.022, hookX: -0.008, shade: 1.08 },
      ];
      mainBangs.forEach((b) => {
        strands.push(
          flowLock(
            [
              { azim: b.sAz * 0.90, elev: 66, lift: 0.018 },
              { azim: lerpAzimShortest(b.sAz, b.eAz, 0.42), elev: 44, lift: b.lift, pushOut: b.push * 0.65 },
              { azim: lerpAzimShortest(b.sAz, b.eAz, 0.78), elev: 20, lift: b.lift * 0.98, pushOut: b.push },
              { azim: b.eAz, elev: b.endEl, lift: b.lift * 0.88, pushOut: b.push * 0.90, dropY: b.drop },
            ],
            {
              width: b.w,
              depth: b.d,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: b.eAz < 0 ? 'bangsL' : 'bangsR',
              shadeMul: b.shade,
              hookX: b.hookX,
              hookN: -0.006,
              tipStart: 0.50,
              tipEnd: 0.92,
              mobility: 0.24,
              outline: true,
            }
          )
        );
      });

      // LAYER 3C: Sleek Ear-Level Pre-Ear Sideburns & Clean Supra-Ear Arch (exposes ears cleanly!)
      strands.push(
        ...symLock(
          // Primary sleek pointed sideburn tapering right beside the earlobe / upper jaw corner
          flowLock(
            [
              { azim: 62, elev: 34, lift: 0.014 },
              { azim: 66, elev: 10, lift: 0.019, pushOut: 0.007 },
              { azim: 65, elev: -14, lift: 0.015, pushOut: 0.005, dropY: -0.014 },
            ],
            {
              width: 0.050,
              depth: 0.022,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.03,
              hookX: -0.005,
              tipStart: 0.50,
              tipEnd: 0.92,
              mobility: 0.24,
              outline: true,
            }
          )
        ),
        ...symLock(
          // Inner temple wisp tapering neatly beside the outer eye / upper cheek
          flowLock(
            [
              { azim: 52, elev: 34, lift: 0.015 },
              { azim: 53, elev: 8, lift: 0.019, pushOut: 0.007 },
              { azim: 51, elev: -8, lift: 0.015, pushOut: 0.006, dropY: -0.006 },
            ],
            {
              width: 0.046,
              depth: 0.021,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.01,
              hookX: -0.004,
              tipStart: 0.50,
              tipEnd: 0.92,
              mobility: 0.20,
              outline: true,
            }
          )
        ),
        ...symLock(
          // Crisp supra-ear feather arch capping right above the ear helix
          flowLock(
            [
              { azim: 74, elev: 40, lift: 0.018 },
              { azim: 86, elev: 21, lift: 0.023, pushOut: 0.009 },
              { azim: 100, elev: 11, lift: 0.021, pushOut: 0.012 },
            ],
            {
              width: 0.060,
              depth: 0.025,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'rigidBase',
              shadeMul: 1.02,
              hookN: 0.012,
              tipStart: 0.50,
              tipEnd: 0.92,
              mobility: 0,
              outline: true,
            }
          )
        )
      );

      // LAYER 2C & 3D: 3-Tier Staggered Back & Side Feather Shingles (exact BACK VIEW & SIDE VIEW silhouette!)
      // Tier 2: Mid-Occipital Ring (9 thick overlapping pointed feathers curving down from crown)
      const midOccAzims = [-164, -138, -112, -88, 88, 112, 138, 164, 180];
      midOccAzims.forEach((az, i) => {
        const isBehindEar = Math.abs(az) >= 108;
        const startEl = isBehindEar ? 52 : 56;
        const endEl = isBehindEar ? 10 : 18; // Keep side lock cleanly above ear top!
        strands.push(
          flowLock(
            [
              { azim: az, elev: startEl, lift: 0.018 },
              { azim: az, elev: (startEl + endEl) * 0.54, lift: 0.028, pushOut: 0.014 },
              { azim: az, elev: endEl, lift: 0.025, pushOut: 0.021 },
            ],
            {
              width: 0.086,
              depth: 0.032,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 2,
              region: 'rigidBase',
              shadeMul: 0.98 + (i % 2) * 0.04,
              hookN: 0.017,
              tipStart: 0.48,
              tipEnd: 0.92,
              mobility: 0,
              outline: true,
            }
          )
        );
      });

      // Tier 3: Lower-Occipital Staggered Plume Ring (sweeps subtly inward behind ears to hug the neck cleanly!)
      const lowOccAzims = [-166, -146, -128, -110, 110, 128, 146, 166, 180];
      lowOccAzims.forEach((az, i) => {
        const absAz = Math.abs(az);
        const isRear = absAz >= 134;
        const endAz = isRear ? az : normAzim(az + Math.sign(az) * 14);
        strands.push(
          flowLock(
            [
              { azim: az, elev: 30, lift: 0.014 },
              { azim: lerpAzimShortest(az, endAz, 0.45), elev: 6, lift: isRear ? 0.021 : 0.016, pushOut: isRear ? 0.010 : 0.003 },
              { azim: endAz, elev: -12, lift: isRear ? 0.018 : 0.013, pushOut: isRear ? 0.014 : 0.003, dropY: isRear ? -0.008 : -0.002 },
            ],
            {
              width: isRear ? 0.078 : 0.058,
              depth: isRear ? 0.028 : 0.022,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: absAz > 130 ? 'rigidBase' : az < 0 ? 'sideL' : 'sideR',
              shadeMul: 1.03 + (i % 2) * 0.04,
              hookN: isRear ? 0.013 : 0.005,
              tipStart: 0.50,
              tipEnd: 0.92,
              mobility: 0.14,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      // Tier 4: Clean Mid-Neck Jagged Nape Skirt (sweeps inward along sub-occipital neck behind jaw — sleek FRONT VIEW!)
      const napeSpikes = [-164, -146, -130, -114, 114, 130, 146, 164, 180];
      napeSpikes.forEach((az, i) => {
        const absAz = Math.abs(az);
        const isSideNeck = absAz < 140;
        const endAz = isSideNeck ? normAzim(az + Math.sign(az) * 16) : az;
        const dropAmt = absAz > 148 ? -0.022 : -0.008;
        const sideTuck = isSideNeck ? 0.002 : 0.008;
        strands.push(
          flowLock(
            [
              { azim: az, elev: -6, lift: 0.012 },
              { azim: lerpAzimShortest(az, endAz, 0.50), elev: -22, lift: 0.013, pushOut: sideTuck * 0.5, dropY: dropAmt * 0.45 },
              { azim: endAz, elev: -36, lift: 0.011, pushOut: sideTuck, dropY: dropAmt },
            ],
            {
              width: isSideNeck ? 0.048 : 0.064,
              depth: 0.022,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: absAz > 145 ? (az <= 0 ? 'napeL' : 'napeR') : az < 0 ? 'sideL' : 'sideR',
              shadeMul: 1.00 + (i % 2) * 0.04,
              hookN: isSideNeck ? 0.004 : 0.007,
              tipStart: 0.50,
              tipEnd: 0.92,
              mobility: 0.20,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      bp = {
        linerMode: 'bangs_full',
        defaultBaseHex: '#121622',
        signatureMidHex: '#1f2840',
        signatureTipHex: '#354363',
        forceDualToneTip: false,
        strands,
      };
      break;
    }

    // ========================================================================
    // 16. SATORU GOJO — SLEEK CROPPED TEMPLES & UPWARD-SWEPT FEATHERED CROWN
    //     Rebuilt faithfully from blindfolded Gojo reference
    // ========================================================================
    case 'anime_six_eyes_spiky_crown': {
      const strands: HairStrandSpec[] = [];

      // Close-cropped temples & nape behind ears — zero cheek/side bristles protruding out
      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_tuft',
          tipShape: 'needle',
          flow: 'back',
          crownFit: 0.021,
          backLength: 0.078,
          sideLength: 0.062,
          flareOut: 0.01,
          hookN: 0.008,
          frontClearAzim: 44,
          hairlineElev: 35,
          napeDrop: -0.048,
          clearEars: true,
          earClearCutout: true,
        })
      );

      // Cohesive upward-swept sculpted feather locks rising cleanly above the blindfold line
      const frontCrownTufts = [
        { az: -42, endAz: -36, startEl: 34, endEl: 56, lift: 0.044, out: 0.016, w: 0.088 },
        { az: -27, endAz: -20, startEl: 35, endEl: 61, lift: 0.052, out: 0.014, w: 0.094 },
        { az: -12, endAz: -5, startEl: 36, endEl: 65, lift: 0.056, out: 0.013, w: 0.098 },
        { az: 3, endAz: 10, startEl: 36, endEl: 66, lift: 0.056, out: 0.013, w: 0.098 },
        { az: 18, endAz: 25, startEl: 35, endEl: 61, lift: 0.052, out: 0.014, w: 0.094 },
        { az: 33, endAz: 40, startEl: 34, endEl: 56, lift: 0.046, out: 0.016, w: 0.088 },
        { az: 46, endAz: 52, startEl: 35, endEl: 52, lift: 0.038, out: 0.015, w: 0.082 },
      ];
      frontCrownTufts.forEach((t, i) => {
        const midAz = lerpAzimShortest(t.az, t.endAz, 0.5);
        strands.push(
          flowLock(
            [
              { azim: t.az, elev: t.startEl, lift: 0.012 },
              { azim: midAz, elev: (t.startEl + t.endEl) * 0.52, lift: t.lift * 0.72, pushOut: t.out * 0.65 },
              { azim: t.endAz, elev: t.endEl, lift: t.lift, pushOut: t.out, dropY: 0.014 },
            ],
            {
              width: t.w,
              depth: 0.034,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 3,
              region: 'rigidBase',
              shadeMul: 1.0 + (i % 3) * 0.03,
              hookN: 0.012,
              hookX: 0.007,
              mobility: 0,
              outline: true,
            }
          )
        );
      });

      // Layered back & upper-side overlapping crown locks (swept upward smoothly into the spiky crest)
      const backCrownAzims = [-165, -135, -104, -74, -56, 62, 86, 114, 144, 174];
      backCrownAzims.forEach((az, i) => {
        const shift = az < 0 ? 4 : -4;
        const tall = i % 2 === 0 ? 0.048 : 0.04;
        strands.push(
          flowLock(
            [
              { azim: az, elev: 36, lift: 0.012 },
              { azim: normAzim(az + shift * 0.5), elev: 50, lift: tall * 0.72, pushOut: 0.014 },
              { azim: normAzim(az + shift), elev: 64, lift: tall, pushOut: 0.018, dropY: 0.012 },
            ],
            {
              width: 0.092,
              depth: 0.034,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 2,
              region: 'rigidBase',
              shadeMul: 0.97 + (i % 3) * 0.03,
              hookN: 0.01,
              mobility: 0,
              outline: true,
              clearEars: true,
            }
          )
        );
      });

      bp = {
        linerMode: 'swept_back',
        defaultBaseHex: '#f8fafc',
        signatureMidHex: '#e2e8f0',
        signatureTipHex: '#dbeafe',
        strands,
      };
      break;
    }

    // ========================================================================
    // 17. TAISHO SAMURAI TOPKNOT — SNUG COMBED CROWN + SCULPTED 3D CHONMAGE
    // ========================================================================
    case 'anime_samurai_topknot_taisho': {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_ribbon',
          tipShape: 'rounded',
          flow: 'gather_high',
          crownFit: 0.019,
          flareOut: 0.008,
          frontClearAzim: 36,
          hairlineElev: 35,
          clearEars: true,
        })
      );

      // Clean radial combed locks converging smoothly straight to topknot tie [0, 0.244, -0.068] (NO ±180° jump!)
      const combedAzims = [-150, -120, -90, -60, -34, -12, 12, 34, 60, 90, 120, 150, 180];
      const knotAnchor: [number, number, number] = [0, 0.246, -0.068];
      combedAzims.forEach((az, i) => {
        const p0 = scalpPt(az, Math.abs(az) < 50 ? 38 : 14, 0.010);
        const p1 = scalpPt(az, 56, 0.022);
        const p2: [number, number, number] = [
          THREE.MathUtils.lerp(p1[0], knotAnchor[0], 0.56),
          Math.max(p1[1], 0.236),
          THREE.MathUtils.lerp(p1[2], knotAnchor[2], 0.56),
        ];
        strands.push({
          pts: [p0, p1, p2, knotAnchor],
          width: 0.086,
          depth: 0.030,
          profile: 'booth_ribbon',
          tipShape: 'rounded',
          layer: 2,
          region: 'rigidBase',
          shadeMul: 0.94 + (i % 3) * 0.04,
          mobility: 0,
          outline: i % 2 === 0,
          rootNormalHint: [p0[0], p0[1] - 0.02, p0[2]],
        });
      });

      // Smooth non-twisted 3D sculpted Chonmage Topknot Bun
      strands.push(
        ...buildSculptedHairBunLocks([0, 0.278, -0.068], 0.082, 0.094, 0.084, 0.65)
      );
      strands.push(
        ...buildVolumetricPonytail([0, 0.256, -0.088], {
          lockCount: 6,
          length: 0.19,
          spreadX: 0.068,
          backArcZ: 0.12,
          width: 0.072,
          depth: 0.036,
          profile: 'booth_plume',
          tipShape: 'flame_hook',
          regionL: 'rigidBase',
          regionR: 'rigidBase',
          hookN: 0.024,
        })
      );

      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 54, elev: 30, lift: 0.010 },
              { azim: 60, elev: 4, lift: 0.020, pushOut: 0.010 },
              { azim: 54, elev: -20, lift: 0.018, pushOut: 0.010, dropY: -0.055 },
            ],
            {
              width: 0.052,
              depth: 0.024,
              profile: 'booth_plume',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.02,
              hookX: -0.012,
              mobility: 0.44,
              outline: true,
            }
          )
        )
      );

      bp = {
        linerMode: 'pulled_up',
        defaultBaseHex: '#16161d',
        signatureMidHex: '#21222e',
        signatureTipHex: '#2f3242',
        hasTopKnot: true,
        strands,
      };
      break;
    }

    // ========================================================================
    // 18. AOI KANZAKI — SNUG VOLUMETRIC BUTTERFLY TWIN-TAILS
    // ========================================================================
    case 'anime_twin_tails_butterfly':
    default: {
      const strands: HairStrandSpec[] = [];

      strands.push(
        ...buildSnugCranialFoundation({
          profile: 'booth_ribbon',
          tipShape: 'rounded',
          flow: 'gather_twin',
          crownFit: 0.021,
          flareOut: 0.012,
          frontClearAzim: 42,
          hairlineElev: 33,
          clearEars: true,
        })
      );

      const aoiBangs = [-36, -20, -6, 6, 20, 36];
      aoiBangs.forEach((az, i) => {
        strands.push(
          flowLock(
            [
              { azim: az * 0.72, elev: 72, lift: 0.016 },
              { azim: az * 0.88, elev: 48, lift: 0.026, pushOut: 0.010 },
              { azim: az, elev: 24, lift: 0.024, pushOut: 0.012 },
              { azim: az, elev: 11, lift: 0.022, pushOut: 0.010, dropY: -0.010 },
            ],
            {
              width: 0.080,
              depth: 0.030,
              profile: 'booth_ribbon',
              tipShape: 'needle',
              layer: 2,
              region: az < 0 ? 'bangsL' : 'bangsR',
              shadeMul: 0.98 + (i % 2) * 0.04,
              hookN: -0.008,
              mobility: 0.24,
              outline: true,
            }
          )
        );
      });

      strands.push(
        ...symLock(
          flowLock(
            [
              { azim: 48, elev: 56, lift: 0.016 },
              { azim: 56, elev: 20, lift: 0.026, pushOut: 0.012 },
              { azim: 52, elev: -14, lift: 0.024, pushOut: 0.014, dropY: -0.064 },
              { azim: 42, elev: -28, lift: 0.020, pushOut: 0.010, dropY: -0.130 },
            ],
            {
              width: 0.072,
              depth: 0.030,
              profile: 'booth_tuft',
              tipShape: 'needle',
              layer: 3,
              region: 'templeR',
              shadeMul: 1.04,
              hookX: -0.016,
              mobility: 0.52,
              outline: true,
            }
          )
        )
      );

      strands.push(
        ...buildVolumetricPonytail([-0.168, 0.166, -0.092], {
          lockCount: 8,
          length: 0.42,
          spreadX: 0.095,
          backArcZ: 0.08,
          sideBiasX: -0.12,
          width: 0.080,
          depth: 0.036,
          profile: 'booth_ribbon',
          tipShape: 'needle',
          regionL: 'plumeL',
          regionR: 'plumeL',
          waveAmp: 0.014,
          waveFreq: 2.2,
          hookN: 0.016,
        }),
        ...buildVolumetricPonytail([0.168, 0.166, -0.092], {
          lockCount: 8,
          length: 0.42,
          spreadX: 0.095,
          backArcZ: 0.08,
          sideBiasX: 0.12,
          width: 0.080,
          depth: 0.036,
          profile: 'booth_ribbon',
          tipShape: 'needle',
          regionL: 'plumeR',
          regionR: 'plumeR',
          waveAmp: -0.014,
          waveFreq: 2.2,
          hookN: 0.016,
        })
      );

      bp = {
        linerMode: 'bangs_full',
        defaultBaseHex: '#181a28',
        signatureMidHex: '#232942',
        signatureTipHex: '#364166',
        hasTwinTails: true,
        hasButterflyPin: true,
        strands,
      };
      break;
    }
  }

  BLUEPRINT_CACHE.set(styleId, bp);
  return bp;
}

// ============================================================================
// 7. SMART ROOT-PINNED TIP-SKINNING & PONYTAIL TIE PHYSICS + AUTOMATIC NPC LOD
// ============================================================================

type SmartHairPhysicsMode = 'ponytail' | 'tips_only' | 'rigid';

interface RegionalBucketConfig {
  id: Exclude<HairRegionBucketId, 'rigidBase'>;
  pivotPos: THREE.Vector3;
  mobility: number;
  phaseOffset: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const TIP_SKIN_BINS = 40;
const TIP_SKIN_STRIDE = TIP_SKIN_BINS + 1;
const TIP_SKIN_MAX_W = 1.6;
const _tipMatLut = new Float32Array(2 * TIP_SKIN_STRIDE * 9);
const _tipBinComputed = new Uint8Array(2 * TIP_SKIN_STRIDE);

interface TipSkinTarget {
  posAttr: THREE.BufferAttribute;
  normAttr: THREE.BufferAttribute | null;
  restPos: Float32Array;
  restNorm: Float32Array | null;
  tipWeights: Float32Array;
  tipAnchors: Float32Array;
}

function extractTipSkinTargets(geos: THREE.BufferGeometry[]): TipSkinTarget[] {
  const targets: TipSkinTarget[] = [];
  for (const g of geos) {
    const tipWeights = g.userData.tipWeights as Float32Array | undefined;
    const tipAnchors = g.userData.tipAnchors as Float32Array | undefined;
    if (!tipWeights || !tipAnchors) continue;
    const posAttr = g.attributes.position as THREE.BufferAttribute;
    const normAttr = (g.attributes.normal as THREE.BufferAttribute | undefined) ?? null;
    targets.push({
      posAttr,
      normAttr,
      restPos: new Float32Array(posAttr.array as Float32Array),
      restNorm: normAttr ? new Float32Array(normAttr.array as Float32Array) : null,
      tipWeights,
      tipAnchors,
    });
  }
  return targets;
}

function createTipSkinStep(targets: TipSkinTarget[]): (node: SpringPhysicsNode) => void {
  let lastRx = 0;
  let lastRy = 0;
  let lastRz = 0;
  let wasAtRest = true;

  return (node: SpringPhysicsNode) => {
    const rx = node.rotX;
    const ry = node.rotY ?? 0;
    const rz = node.rotZ;
    const isNearRest = Math.abs(rx) + Math.abs(ry) + Math.abs(rz) < 1e-4;

    if (isNearRest && wasAtRest) return;
    if (!isNearRest && Math.abs(rx - lastRx) + Math.abs(ry - lastRy) + Math.abs(rz - lastRz) < 1e-4) {
      return;
    }

    lastRx = isNearRest ? 0 : rx;
    lastRy = isNearRest ? 0 : ry;
    lastRz = isNearRest ? 0 : rz;
    wasAtRest = isNearRest;

    if (isNearRest) {
      for (let t = 0; t < targets.length; t++) {
        const trg = targets[t];
        (trg.posAttr.array as Float32Array).set(trg.restPos);
        trg.posAttr.needsUpdate = true;
        if (trg.normAttr && trg.restNorm) {
          (trg.normAttr.array as Float32Array).set(trg.restNorm);
          trg.normAttr.needsUpdate = true;
        }
      }
      return;
    }

    _tipBinComputed.fill(0);

    for (let t = 0; t < targets.length; t++) {
      const trg = targets[t];
      const posArr = trg.posAttr.array as Float32Array;
      const normArr = trg.normAttr ? (trg.normAttr.array as Float32Array) : null;
      const { restPos, restNorm, tipWeights, tipAnchors } = trg;
      const count = tipWeights.length;

      for (let i = 0; i < count; i++) {
        const w = tipWeights[i];
        const absW = w < 0 ? -w : w;
        if (absW <= 1e-5) continue;

        let bin = Math.round((absW / TIP_SKIN_MAX_W) * TIP_SKIN_BINS);
        if (bin < 1) bin = 1;
        else if (bin > TIP_SKIN_BINS) bin = TIP_SKIN_BINS;

        const isInv = w < 0;
        const lutIdx = isInv ? bin + TIP_SKIN_STRIDE : bin;
        const mOff = lutIdx * 9;
        if (_tipBinComputed[lutIdx] === 0) {
          const bwMag = (bin / TIP_SKIN_BINS) * TIP_SKIN_MAX_W;
          const bwXZ = isInv ? -bwMag : bwMag;
          const ax = rx * bwXZ;
          const ay = ry * bwMag;
          const az = rz * bwXZ;
          const cx = Math.cos(ax);
          const sx = Math.sin(ax);
          const cy = Math.cos(ay);
          const sy = Math.sin(ay);
          const cz = Math.cos(az);
          const sz = Math.sin(az);
          // Three.js Euler XYZ orthonormal 3x3 matrix
          _tipMatLut[mOff] = cy * cz;
          _tipMatLut[mOff + 1] = -cy * sz;
          _tipMatLut[mOff + 2] = sy;
          _tipMatLut[mOff + 3] = cx * sz + cz * sx * sy;
          _tipMatLut[mOff + 4] = cx * cz - sx * sy * sz;
          _tipMatLut[mOff + 5] = -cy * sx;
          _tipMatLut[mOff + 6] = sx * sz - cx * cz * sy;
          _tipMatLut[mOff + 7] = cz * sx + cx * sy * sz;
          _tipMatLut[mOff + 8] = cx * cy;
          _tipBinComputed[lutIdx] = 1;
        }

        const m00 = _tipMatLut[mOff];
        const m01 = _tipMatLut[mOff + 1];
        const m02 = _tipMatLut[mOff + 2];
        const m10 = _tipMatLut[mOff + 3];
        const m11 = _tipMatLut[mOff + 4];
        const m12 = _tipMatLut[mOff + 5];
        const m20 = _tipMatLut[mOff + 6];
        const m21 = _tipMatLut[mOff + 7];
        const m22 = _tipMatLut[mOff + 8];

        const p3 = i * 3;
        const ancX = tipAnchors[p3];
        const ancY = tipAnchors[p3 + 1];
        const ancZ = tipAnchors[p3 + 2];

        const dx = restPos[p3] - ancX;
        const dy = restPos[p3 + 1] - ancY;
        const dz = restPos[p3 + 2] - ancZ;

        posArr[p3] = ancX + m00 * dx + m01 * dy + m02 * dz;
        posArr[p3 + 1] = ancY + m10 * dx + m11 * dy + m12 * dz;
        posArr[p3 + 2] = ancZ + m20 * dx + m21 * dy + m22 * dz;

        if (normArr && restNorm) {
          const nx = restNorm[p3];
          const ny = restNorm[p3 + 1];
          const nz = restNorm[p3 + 2];
          normArr[p3] = m00 * nx + m01 * ny + m02 * nz;
          normArr[p3 + 1] = m10 * nx + m11 * ny + m12 * nz;
          normArr[p3 + 2] = m20 * nx + m21 * ny + m22 * nz;
        }
      }

      trg.posAttr.needsUpdate = true;
      if (trg.normAttr) trg.normAttr.needsUpdate = true;
    }
  };
}

function getSmartHairPhysicsMode(bp: HairBlueprint): SmartHairPhysicsMode {
  if (bp.hasTopKnot) return 'rigid';
  if (bp.hasHighPonytail || bp.hasLowPonytail || bp.hasSidePonytail || bp.hasTwinTails) {
    return 'ponytail';
  }
  if (bp.strands.some((s) => s.profile === 'booth_braid')) {
    return 'ponytail';
  }
  return 'tips_only';
}

function resolvePonytailAnchor(
  bp: HairBlueprint,
  spec: HairStrandSpec,
  hatStyle: HairHatFitStyle
): [number, number, number] {
  if (spec.bendAnchor) return spec.bendAnchor;
  const hasHat = hatStyle !== 'none';
  if (bp.hasTwinTails) {
    const sign = spec.pts[0][0] <= 0 ? -1 : 1;
    return [sign * 0.168, hasHat ? 0.048 : 0.166, hasHat ? -0.102 : -0.092];
  }
  if (bp.hasSidePonytail) {
    return hasHat ? [0.174, 0.052, -0.068] : [0.178, 0.166, -0.074];
  }
  if (bp.hasHighPonytail) {
    return hasHat ? [0, 0.034, -0.184] : [0, 0.194, -0.172];
  }
  return [0, 0.032, -0.184];
}

function classifyStrandBucket(spec: HairStrandSpec): HairRegionBucketId {
  if (spec.region) return spec.region;
  if (spec.layer === 1 || (spec.mobility !== undefined && spec.mobility <= 0.05)) {
    return 'rigidBase';
  }
  const [rx, ry, rz] = spec.pts[0];
  const tipY = spec.pts[spec.pts.length - 1][1];
  const mob = spec.mobility ?? 0.55;
  if (mob >= 1.0 || tipY < -0.18) return rx <= 0 ? 'plumeL' : 'plumeR';
  if (rz > 0.03) {
    if (Math.abs(rx) > 0.112) return rx < 0 ? 'templeL' : 'templeR';
    return rx <= 0 ? 'bangsL' : 'bangsR';
  }
  if (ry < 0.12 && rz < -0.08) return rx <= 0 ? 'napeL' : 'napeR';
  if (Math.abs(rx) > 0.075) return rx < 0 ? 'sideL' : 'sideR';
  return 'rigidBase';
}

function smartClassifyStrandBucket(
  spec: HairStrandSpec,
  physicsMode: SmartHairPhysicsMode
): HairRegionBucketId {
  if (physicsMode === 'rigid') {
    return 'rigidBase';
  }

  if (physicsMode === 'ponytail') {
    // Ponytail styles: ONLY ponytails / braids move; scalp wrap, bangs & cheek locks stay 100% rigid!
    const isTail =
      spec.region === 'plumeC' ||
      spec.region === 'plumeL' ||
      spec.region === 'plumeR' ||
      (spec.mobility ?? 0) >= 1.0 ||
      spec.profile === 'booth_braid';
    if (!isTail) return 'rigidBase';
    if (spec.region === 'plumeC' || spec.region === 'plumeL' || spec.region === 'plumeR') {
      return spec.region;
    }
    return 'plumeC';
  }

  // Non-ponytail loose/spiky styles: ONLY tips bend smoothly, NEVER scalp roots!
  const baseBucket = classifyStrandBucket(spec);
  if (baseBucket !== 'rigidBase') {
    return baseBucket;
  }

  // Route long Layer 1 under-locks (Nezuko, Muichiro, Rengoku, Inosuke, Obanai) so their lower cascades
  // move harmoniously with Layer 2/3 while their cranial root wrap (0..tStart) stays 100% locked!
  if (spec.layer === 1) {
    const tipY = spec.pts[spec.pts.length - 1][1];
    if (tipY < -0.14) {
      const rx = spec.pts[0][0];
      if (Math.abs(rx) > 0.11) return rx < 0 ? 'sideL' : 'sideR';
      if (tipY < -0.24) return rx <= 0 ? 'plumeL' : 'plumeR';
      return rx <= 0 ? 'napeL' : 'napeR';
    }
  }

  return 'rigidBase';
}

function computeStrandApproxLength(pts: [number, number, number][]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(
      pts[i][0] - pts[i - 1][0],
      pts[i][1] - pts[i - 1][1],
      pts[i][2] - pts[i - 1][2]
    );
  }
  return len;
}

function resolveStrandBendOption(
  spec: HairStrandSpec,
  physicsMode: SmartHairPhysicsMode,
  bp: HairBlueprint,
  hatStyle: HairHatFitStyle
): LockBendOption {
  if (physicsMode === 'ponytail') {
    return {
      mode: 'ponytail',
      tStart: spec.bendTStart ?? 0.04,
      fixedAnchor: resolvePonytailAnchor(bp, spec, hatStyle),
      weightMin: spec.bendWeightMin,
      weightMax: spec.bendWeightMax,
      invertAxes: spec.bendInvertAxes,
    };
  }

  const approxLen = computeStrandApproxLength(spec.pts);
  let tStart = spec.bendTStart;
  if (tStart === undefined) {
    if (spec.layer === 1) {
      tStart = approxLen >= 0.42 ? 0.44 : 0.48;
    } else if (approxLen < 0.25) {
      tStart = 0.56;
    } else if (approxLen < 0.44) {
      tStart = 0.44;
    } else {
      tStart = 0.34;
    }
  }

  const tipBoost =
    approxLen < 0.24 ? 1.45 : approxLen < 0.44 ? 1.20 : 1.08;

  return {
    mode: 'tips_only',
    tStart,
    weightMin: spec.bendWeightMin,
    weightMax: spec.bendWeightMax,
    tipBoost,
  };
}

function addButterflyOrnament(parent: THREE.Object3D, pos: THREE.Vector3, rotY = 0) {
  const { gold, wing } = getOrnaments();
  const pinGroup = new THREE.Group();
  pinGroup.position.copy(pos);
  pinGroup.rotation.y = rotY;
  [-1, 1].forEach((side) => {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.055, 0.011), wing);
    upper.position.set(side * 0.034, 0.018, 0);
    upper.rotation.z = -side * 0.36;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.040, 0.011), gold);
    lower.position.set(side * 0.025, -0.016, -0.004);
    lower.rotation.z = side * 0.28;
    pinGroup.add(upper, lower);
  });
  parent.add(pinGroup);
}

interface CachedNpcHairGeos {
  coreGeo: THREE.BufferGeometry;
  staticGeo: THREE.BufferGeometry | null;
  flowL: THREE.BufferGeometry | null;
  flowR: THREE.BufferGeometry | null;
  flowC: THREE.BufferGeometry | null;
}

const NPC_HAIR_GEO_CACHE = new Map<string, CachedNpcHairGeos>();

function cloneHairGeoWithTipData(
  geo: THREE.BufferGeometry | null
): THREE.BufferGeometry | null {
  if (!geo) return null;
  const cloned = geo.clone();
  if (geo.userData.tipWeights) {
    cloned.userData.tipWeights = geo.userData.tipWeights;
  }
  if (geo.userData.tipAnchors) {
    cloned.userData.tipAnchors = geo.userData.tipAnchors;
  }
  if (geo.boundingSphere) {
    cloned.boundingSphere = geo.boundingSphere.clone();
  }
  return cloned;
}

/**
 * Rebuilds the complete 3D anime hair group using the Bug-Audited, Snug Head-Fitted BOOTH/VRChat
 * 3-Layer Volumetric Sculpted Lock Engine with Smart Root-Pinned Tip & Ponytail Physics.
 */
export function buildCharacterAnimeHair(
  hairGroup: THREE.Group,
  hairSpringNodes: SpringPhysicsNode[],
  styleId: HairStyleId,
  hairColorHex: string,
  _toonGrad: THREE.DataTexture,
  obiMat: THREE.Material,
  inkOutlineMat: THREE.Material,
  hatStyle: HairHatFitStyle = 'none',
  isNpc = false
) {
  while (hairGroup.children.length > 0) {
    const child = hairGroup.children[0];
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      }
    });
    hairGroup.remove(child);
  }
  hairSpringNodes.length = 0;

  const validStyle = HAIR_STYLES.some((h) => h.id === styleId)
    ? styleId
    : 'anime_sun_breath_spiky';
  const bp = getAnimeHairBlueprint(validStyle);
  const effectiveHex = hairColorHex || bp.defaultBaseHex;
  const palette = resolvePalette(bp, effectiveHex);
  const hasHat = hatStyle !== 'none';
  const physicsMode = getSmartHairPhysicsMode(bp);

  const hairMat = getBoothHairMaterial(isNpc);
  const creviceCoreMat = getHiddenCreviceCoreMaterial();

  // Fast NPC hair cache key: style + color + hat fit determine 100% of strand geometry & vertex colors
  const npcCacheKey = isNpc ? `${validStyle}|${effectiveHex.toLowerCase()}|${hatStyle}` : '';
  const cachedNpcHair = isNpc ? NPC_HAIR_GEO_CACHE.get(npcCacheKey) : undefined;

  // 1) Hidden Internal Crevice-Shadow Core (strictly buried beneath Layer 1)
  const coreGeo = cachedNpcHair
    ? cachedNpcHair.coreGeo.clone()
    : buildHiddenCreviceShadowCore(bp, effectiveHex, hatStyle);
  hairGroup.add(new THREE.Mesh(coreGeo, creviceCoreMat));

  // 2) Traditional Taisho Ties & 3D Hair Ornaments (recalibrated to sleek Pro Anime Head!)
  if (bp.hasTopKnot) {
    const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.032, 12), obiMat);
    tie.position.set(0, hasHat ? 0.055 : 0.236, hasHat ? -0.184 : -0.068);
    hairGroup.add(tie);
  }

  if (bp.hasYakaimakiBun && bp.hasButterflyPin) {
    addButterflyOrnament(
      hairGroup,
      new THREE.Vector3(0, hasHat ? 0.088 : 0.152, hasHat ? -0.258 : -0.272)
    );
  }

  if (bp.hasHighPonytail || bp.hasLowPonytail) {
    const tieY = bp.hasHighPonytail && !hasHat ? 0.196 : 0.034;
    const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.038, 12), obiMat);
    tie.position.set(0, tieY, hasHat ? -0.184 : -0.174);
    tie.rotation.x = hasHat ? 0.28 : 0.48;
    hairGroup.add(tie);
  }

  if (bp.hasSidePonytail) {
    const sideTie = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.034, 10), obiMat);
    sideTie.position.set(0.174, hasHat ? 0.052 : 0.168, -0.068);
    sideTie.rotation.z = -0.55;
    hairGroup.add(sideTie);
    if (bp.hasButterflyPin) {
      addButterflyOrnament(
        hairGroup,
        new THREE.Vector3(0.196, hasHat ? 0.068 : 0.198, -0.062),
        -0.45
      );
    }
  }

  if (bp.hasTwinTails) {
    [-1, 1].forEach((side) => {
      const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 10), obiMat);
      tie.position.set(side * 0.168, hasHat ? 0.048 : 0.168, hasHat ? -0.102 : -0.090);
      tie.rotation.z = side * 0.5;
      hairGroup.add(tie);
      if (bp.hasButterflyPin) {
        addButterflyOrnament(
          hairGroup,
          new THREE.Vector3(side * 0.190, hasHat ? 0.064 : 0.196, hasHat ? -0.094 : -0.084),
          -side * 0.45
        );
      }
    });
  }

  if (bp.hasNezukoRibbon) {
    const { crimson } = getOrnaments();
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.024, 0.016), crimson);
    rib.position.set(-0.126, 0.146, 0.118);
    rib.rotation.set(-0.22, -0.55, 0.24);
    hairGroup.add(rib);
  }

  if (bp.hasSoundHeadband && !hasHat) {
    const { silver, gem } = getOrnaments();
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.194, 0.015, 8, 28), obiMat);
    band.scale.set(0.96, 1.04, 1.0);
    band.rotation.x = Math.PI / 2 - 0.12;
    band.position.set(0, 0.116, -0.008);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.044, 0.014), silver);
    plate.position.set(0, 0.120, 0.186);
    plate.rotation.x = -0.12;
    const gemCenter = new THREE.Mesh(new THREE.OctahedronGeometry(0.017, 0), gem);
    gemCenter.position.set(0, 0.122, 0.198);
    hairGroup.add(band, plate, gemCenter);
  }

  // 3) Partition Strands: Rigid Cranial Base vs Smart Root-Pinned Tip/Ponytail Buckets
  const zeroOrigin = new THREE.Vector3(0, 0, 0);
  const isPonytailMode = physicsMode === 'ponytail';
  const plumeMaxX = isPonytailMode
    ? styleId === 'anime_yoriichi_sun_mane'
      ? 0.78
      : styleId === 'anime_love_triple_braids'
        ? 0.68
        : 0.96
    : 0.44;
  const plumeMob = isPonytailMode ? (hasHat ? 0.78 : 1.15) : hasHat ? 0.68 : 1.05;

  // VILLAGE NPC LOD PATH (cached by style + color + hat to eliminate startup freeze!)
  if (isNpc) {
    const attachNpcFlowGeo = (
      name: string,
      mergedGeo: THREE.BufferGeometry | null,
      phase: number,
      minZ: number,
      maxZ: number
    ) => {
      if (!mergedGeo) return;
      const pivot = new THREE.Group();
      pivot.name = name;
      pivot.add(new THREE.Mesh(mergedGeo, hairMat));
      hairGroup.add(pivot);
      const targets = extractTipSkinTargets([mergedGeo]);
      hairSpringNodes.push({
        pivot,
        restRotX: 0,
        restRotZ: 0,
        rotX: 0,
        rotZ: 0,
        velX: 0,
        velZ: 0,
        stiffness: 26,
        damping: 2.3,
        windSensitivity: 1.05,
        phaseOffset: phase,
        chainOrder: 1,
        minX: -0.02,
        maxX: plumeMaxX,
        minZ,
        maxZ,
        useTipSkin: true,
        isPonytail: isPonytailMode,
        onStep: targets.length > 0 ? createTipSkinStep(targets) : undefined,
      });
    };

    if (cachedNpcHair) {
      if (cachedNpcHair.staticGeo) {
        hairGroup.add(new THREE.Mesh(cachedNpcHair.staticGeo.clone(), hairMat));
      }
      attachNpcFlowGeo('plumeL', cloneHairGeoWithTipData(cachedNpcHair.flowL), 4.4, -0.22, 0.08);
      attachNpcFlowGeo(
        'plumeR',
        cloneHairGeoWithTipData(cachedNpcHair.flowR),
        5.1,
        bp.hasSidePonytail ? -0.16 : -0.08,
        0.22
      );
      attachNpcFlowGeo('plumeC', cloneHairGeoWithTipData(cachedNpcHair.flowC), 5.45, -0.18, 0.18);
      return;
    }

    const staticGeos: THREE.BufferGeometry[] = [];
    const flowLGeos: THREE.BufferGeometry[] = [];
    const flowRGeos: THREE.BufferGeometry[] = [];
    const flowCGeos: THREE.BufferGeometry[] = [];

    for (const rawSpec of bp.strands) {
      const spec = hasHat ? reshapeStrandForHat(rawSpec, bp, hatStyle) : rawSpec;
      const id = smartClassifyStrandBucket(spec, physicsMode);
      const rings = spec.profile === 'booth_braid' ? 10 : 6;
      if (id === 'plumeL') {
        const bendOpt = resolveStrandBendOption(spec, physicsMode, bp, hatStyle);
        flowLGeos.push(buildVolumetricLockGeometry(spec, palette, zeroOrigin, hatStyle, rings, true, bendOpt));
      } else if (id === 'plumeR') {
        const bendOpt = resolveStrandBendOption(spec, physicsMode, bp, hatStyle);
        flowRGeos.push(buildVolumetricLockGeometry(spec, palette, zeroOrigin, hatStyle, rings, true, bendOpt));
      } else if (id === 'plumeC') {
        const bendOpt = resolveStrandBendOption(spec, physicsMode, bp, hatStyle);
        flowCGeos.push(buildVolumetricLockGeometry(spec, palette, zeroOrigin, hatStyle, rings, true, bendOpt));
      } else {
        staticGeos.push(buildVolumetricLockGeometry(spec, palette, zeroOrigin, hatStyle, rings, true));
      }
    }

    const mergedStatic = staticGeos.length > 0 ? mergeGeometries(staticGeos) : null;
    const finalizeFlow = (geos: THREE.BufferGeometry[]): THREE.BufferGeometry | null => {
      if (geos.length === 0) return null;
      const mg = mergeGeometries(geos);
      mg.computeBoundingSphere();
      if (mg.boundingSphere) mg.boundingSphere.radius += 0.30;
      return mg;
    };
    const mergedFlowL = finalizeFlow(flowLGeos);
    const mergedFlowR = finalizeFlow(flowRGeos);
    const mergedFlowC = finalizeFlow(flowCGeos);

    if (NPC_HAIR_GEO_CACHE.size < 180) {
      NPC_HAIR_GEO_CACHE.set(npcCacheKey, {
        coreGeo: coreGeo.clone(),
        staticGeo: mergedStatic ? mergedStatic.clone() : null,
        flowL: cloneHairGeoWithTipData(mergedFlowL),
        flowR: cloneHairGeoWithTipData(mergedFlowR),
        flowC: cloneHairGeoWithTipData(mergedFlowC),
      });
    }

    if (mergedStatic) {
      hairGroup.add(new THREE.Mesh(mergedStatic, hairMat));
    }
    attachNpcFlowGeo('plumeL', mergedFlowL, 4.4, -0.22, 0.08);
    attachNpcFlowGeo('plumeR', mergedFlowR, 5.1, bp.hasSidePonytail ? -0.16 : -0.08, 0.22);
    attachNpcFlowGeo('plumeC', mergedFlowC, 5.45, -0.18, 0.18);
    return;
  }

  const bucketConfigs: RegionalBucketConfig[] = [
    { id: 'bangsL', pivotPos: zeroOrigin, mobility: hasHat ? 0.12 : 0.26, phaseOffset: 0.45, minX: -0.10, maxX: 0.01, minZ: -0.08, maxZ: 0.02 },
    { id: 'bangsR', pivotPos: zeroOrigin, mobility: hasHat ? 0.12 : 0.26, phaseOffset: 0.95, minX: -0.10, maxX: 0.01, minZ: -0.02, maxZ: 0.08 },
    { id: 'templeL', pivotPos: zeroOrigin, mobility: hasHat ? 0.22 : 0.46, phaseOffset: 1.4, minX: -0.12, maxX: 0.08, minZ: -0.16, maxZ: 0.02 },
    { id: 'templeR', pivotPos: zeroOrigin, mobility: hasHat ? 0.22 : 0.46, phaseOffset: 1.85, minX: -0.12, maxX: 0.08, minZ: -0.02, maxZ: 0.16 },
    { id: 'sideL', pivotPos: zeroOrigin, mobility: hasHat ? 0.14 : 0.38, phaseOffset: 2.3, minX: -0.06, maxX: 0.14, minZ: -0.15, maxZ: 0.02 },
    { id: 'sideR', pivotPos: zeroOrigin, mobility: hasHat ? 0.14 : 0.38, phaseOffset: 2.75, minX: -0.06, maxX: 0.14, minZ: -0.02, maxZ: 0.15 },
    { id: 'napeL', pivotPos: zeroOrigin, mobility: hasHat ? 0.34 : 0.58, phaseOffset: 4.2, minX: -0.02, maxX: 0.26, minZ: -0.16, maxZ: 0.02 },
    { id: 'napeR', pivotPos: zeroOrigin, mobility: hasHat ? 0.34 : 0.58, phaseOffset: 4.7, minX: -0.02, maxX: 0.26, minZ: -0.02, maxZ: 0.16 },
    { id: 'plumeL', pivotPos: zeroOrigin, mobility: plumeMob, phaseOffset: 5.2, minX: -0.02, maxX: plumeMaxX, minZ: -0.24, maxZ: 0.08 },
    { id: 'plumeR', pivotPos: zeroOrigin, mobility: plumeMob, phaseOffset: 5.7, minX: -0.02, maxX: plumeMaxX, minZ: bp.hasSidePonytail ? -0.16 : -0.08, maxZ: 0.24 },
    { id: 'plumeC', pivotPos: zeroOrigin, mobility: plumeMob, phaseOffset: 5.45, minX: -0.02, maxX: plumeMaxX, minZ: -0.18, maxZ: 0.18 },
  ];

  const rigidSpecs: HairStrandSpec[] = [];
  const bucketMap = new Map<
    Exclude<HairRegionBucketId, 'rigidBase'>,
    { cfg: RegionalBucketConfig; strands: HairStrandSpec[] }
  >();
  for (const cfg of bucketConfigs) {
    bucketMap.set(cfg.id, { cfg, strands: [] });
  }

  for (const rawSpec of bp.strands) {
    const spec = hasHat ? reshapeStrandForHat(rawSpec, bp, hatStyle) : rawSpec;
    const id = smartClassifyStrandBucket(spec, physicsMode);
    if (id === 'rigidBase') {
      rigidSpecs.push(spec);
    } else {
      bucketMap.get(id)!.strands.push(spec);
    }
  }

  // PLAYER & CHARACTER PREVIEW HD PATH
  if (rigidSpecs.length > 0) {
    const rigidGeos: THREE.BufferGeometry[] = [];
    const rigidOutlineGeos: THREE.BufferGeometry[] = [];
    for (const spec of rigidSpecs) {
      const rings = spec.layer === 1 ? 8 : 10;
      const g = buildVolumetricLockGeometry(spec, palette, zeroOrigin, hatStyle, rings, false);
      rigidGeos.push(g);
      if (spec.outline) {
        rigidOutlineGeos.push(g.clone());
      }
    }
    hairGroup.add(new THREE.Mesh(mergeGeometries(rigidGeos), hairMat));
    if (rigidOutlineGeos.length > 0) {
      const mergedSrc = mergeGeometries(rigidOutlineGeos);
      const outGeo = buildSubtleOutlineGeometry(mergedSrc, 0.0014);
      mergedSrc.dispose();
      hairGroup.add(new THREE.Mesh(outGeo, inkOutlineMat));
    }
  }

  for (const { cfg, strands } of bucketMap.values()) {
    if (strands.length === 0) continue;
    const pivot = new THREE.Group();
    pivot.name = cfg.id;
    pivot.position.copy(cfg.pivotPos);

    const geos: THREE.BufferGeometry[] = [];
    const outlineSrcGeos: THREE.BufferGeometry[] = [];
    for (const spec of strands) {
      const rings = spec.profile === 'booth_braid' ? 18 : 10;
      const bendOpt = resolveStrandBendOption(spec, physicsMode, bp, hatStyle);
      const g = buildVolumetricLockGeometry(
        spec,
        palette,
        zeroOrigin,
        hatStyle,
        rings,
        false,
        bendOpt
      );
      geos.push(g);
      if (spec.outline) {
        const og = g.clone();
        og.userData.tipWeights = g.userData.tipWeights;
        og.userData.tipAnchors = g.userData.tipAnchors;
        outlineSrcGeos.push(og);
      }
    }

    const mergedMain = mergeGeometries(geos);
    mergedMain.computeBoundingSphere();
    if (mergedMain.boundingSphere) mergedMain.boundingSphere.radius += 0.30;
    pivot.add(new THREE.Mesh(mergedMain, hairMat));

    const skinGeos: THREE.BufferGeometry[] = [mergedMain];

    if (outlineSrcGeos.length > 0) {
      const mergedOutlineSrc = mergeGeometries(outlineSrcGeos);
      const outlineGeo = buildSubtleOutlineGeometry(mergedOutlineSrc, 0.0015);
      mergedOutlineSrc.dispose();
      outlineGeo.computeBoundingSphere();
      if (outlineGeo.boundingSphere) outlineGeo.boundingSphere.radius += 0.30;
      pivot.add(new THREE.Mesh(outlineGeo, inkOutlineMat));
      skinGeos.push(outlineGeo);
    }

    hairGroup.add(pivot);

    const isPlume = cfg.id.startsWith('plume');
    const isNape = cfg.id.startsWith('nape');
    const isBraidStyle = styleId === 'anime_love_triple_braids';
    const stiffness = cfg.mobility < 0.4 ? 64 : isPlume ? (isBraidStyle ? 34 : 25) : isNape ? 42 : 50;
    const damping = cfg.mobility < 0.4 ? 4.5 : isPlume ? (isBraidStyle ? 2.8 : 2.3) : isNape ? 3.1 : 3.5;
    const targets = extractTipSkinTargets(skinGeos);

    hairSpringNodes.push({
      pivot,
      restRotX: 0,
      restRotZ: 0,
      rotX: 0,
      rotZ: 0,
      velX: 0,
      velZ: 0,
      stiffness,
      damping,
      windSensitivity: cfg.mobility * 0.9,
      phaseOffset: cfg.phaseOffset,
      chainOrder: isPlume ? 1 : isNape ? 0.5 : 0,
      minX: cfg.minX,
      maxX: cfg.maxX,
      minZ: cfg.minZ,
      maxZ: cfg.maxZ,
      useTipSkin: true,
      isPonytail: isPonytailMode && isPlume,
      onStep: targets.length > 0 ? createTipSkinStep(targets) : undefined,
    });
  }
}
